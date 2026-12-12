"""The whole app: one FastAPI server that serves both pages and JSON from one container."""

from pathlib import Path

import time
from typing import Literal

from fastapi import BackgroundTasks, Depends, FastAPI, Form, Query, Request, Response
from fastapi.exception_handlers import http_exception_handler
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, PlainTextResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import Engine
from starlette.exceptions import HTTPException

from app.env import load_env_file

load_env_file()  # settings from .env on a laptop; must run before the rest of the app loads

from app import moderation, posts, settings, staff  # noqa: E402
from app.assets import STATIC_DIR, built_assets
from app.db import open_db
from app.entries import add_entry, list_entries
from app.users import add_user, list_users
from app.entryApproval import add_entryApproval, list_entryApprovalRequests, list_approvedEntries
from app.theme import THEME
from app.validation import NewPost, clean_text

templates = Jinja2Templates(directory=Path(__file__).parent / "templates")

# The tab icon, phone home-screen icons and the picture shown when the link is shared.
# They are saved in the repo (not built), so they work even before web/ is built.
ICONS_DIR = Path(__file__).parent / "icons"


def page_context(request: Request, static_dir: Path, not_found: bool) -> dict:
    """What templates/index.html needs to draw the page's <head>."""
    # Shared links need full addresses. Behind the Launchpad the visitor used https even though
    # the request reaches us as http, so trust the forwarded scheme.
    scheme = request.headers.get("x-forwarded-proto", request.url.scheme).split(",")[0].strip()
    origin = f"{scheme}://{request.url.netloc}"
    path = request.url.path.rstrip("/")
    return {
        "theme": THEME,
        "assets": built_assets(static_dir),
        "not_found": not_found,
        "origin": origin,
        "page_url": origin + (path or "/"),
        # Keep the staff page and "not found" pages out of search results.
        "hide_from_search": not_found or path == "/staff",
    }


MAX_POSTS_PER_MINUTE = 120


class ApproveMany(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    ids: list[int] = Field(max_length=1000)


class NewSettings(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    snow: bool


class NewStatus(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    status: Literal["pending", "approved", "rejected"]


class StaffLogin(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    email: str


def create_app(engine: Engine | None = None, static_dir: Path = STATIC_DIR) -> FastAPI:
    engine = engine if engine is not None else open_db()
    app = FastAPI(title=THEME["event_name"])
    app.state.engine = engine  # so app/staff.py's require_staff can find the database
    posts.ensure_kinds(engine)
    recent_posts: list[float] = []

    # The JavaScript and CSS built from web/ (see app/assets.py). Empty until you build them.
    static_dir.mkdir(parents=True, exist_ok=True)
    app.mount("/static", StaticFiles(directory=static_dir), name="static")
    app.mount("/icons", StaticFiles(directory=ICONS_DIR), name="icons")

    # Browsers ask for this address by themselves, whatever the page says.
    @app.get("/favicon.ico", include_in_schema=False)
    def favicon():
        return FileResponse(ICONS_DIR / "favicon.ico", media_type="image/x-icon")

    # Every screen is the same page: React (web/src/App.tsx) shows the right one for the address.
    #   /        the big lobby screen with the tree (also the Launchpad's health check)
    #   /add     the phone page the QR code opens, where guests post
    #   /staff   where staff approve posts
    @app.get("/", response_class=HTMLResponse)
    @app.get("/add", response_class=HTMLResponse)
    @app.get("/staff", response_class=HTMLResponse)
    def page(request: Request):
        return templates.TemplateResponse(request, "index.html", page_context(request, static_dir, not_found=False))

    # An address that doesn't exist gets our own "page not found" screen (React draws it, see
    # web/src/pages/NotFoundPage.tsx) with a 404 status. Addresses under /api and /static keep
    # the plain 404, since programs and browsers ask for those, not people.
    @app.exception_handler(HTTPException)
    async def not_found(request: Request, error: HTTPException):
        is_page = not request.url.path.startswith(("/api/", "/static/", "/icons/"))
        if error.status_code == 404 and is_page and request.method in ("GET", "HEAD"):
            context = page_context(request, static_dir, not_found=True)
            return templates.TemplateResponse(request, "index.html", context, status_code=404)
        return await http_exception_handler(request, error)

    # ---- The posts on the tree (app/posts.py). The screens in web/src/api.ts call these. ----

    # A guest sends a post from the phone page. It waits for staff before it shows anywhere.
    @app.post("/api/posts", status_code=201)
    def create_post(new: NewPost, later: BackgroundTasks):
        # A cap on new posts per minute, across everyone, so a script can't flood the staff page.
        now = time.monotonic()
        recent_posts[:] = [t for t in recent_posts if now - t < 60]
        if len(recent_posts) >= MAX_POSTS_PER_MINUTE:
            return JSONResponse({"detail": "Lots of people are posting. Try again in a minute."}, status_code=429)
        recent_posts.append(now)
        post = posts.add_post(engine, new)
        # After the guest has their answer, the AI helper reads the post and leaves a note for
        # staff (app/moderation.py). Only the kind and message are sent, never the name or email.
        later.add_task(moderation.review_and_save, engine, post["id"], new.kind, new.message)
        return post

    # The big screen: approved posts only, and never anyone's email.
    @app.get("/api/posts")
    def approved_posts():
        return posts.list_approved(engine)

    # The staff page: posts with emails, one page at a time. Needs a staff sign-in.
    #   status  pending | approved | rejected (leave out for all)
    #   page    which page, starting at 1          search  words in the message or name
    #   ai      flagged | passed | unchecked: what the AI helper said
    @app.get("/api/staff/posts")
    def staff_posts(
        status: Literal["pending", "approved", "rejected"] | None = None,
        page: int = Query(1, ge=1, le=100_000),
        per_page: int = Query(posts.PER_PAGE, ge=1, le=100),
        search: str = Query("", max_length=100),
        ai: Literal["flagged", "passed", "unchecked"] | None = None,
        person: dict = Depends(staff.require_staff),
    ):
        return posts.list_for_staff(engine, status, page, per_page, clean_text(search), ai)

    # Staff press "put all the AI passed on the tree". Only the posts they were looking at
    # (ids) are considered, and only those still waiting that the AI helper read and did not
    # flag. Flagged posts, and posts the AI never read, stay waiting for a person.
    @app.post("/api/staff/posts/approve-passed")
    def approve_passed(body: ApproveMany, person: dict = Depends(staff.require_staff)):
        return {"approved": posts.approve_passed(engine, body.ids)}

    # Staff put a post on the tree ("approved"), remove it ("rejected") or move it back ("pending").
    @app.post("/api/staff/posts/{post_id}/status")
    def change_status(post_id: int, body: NewStatus, person: dict = Depends(staff.require_staff)):
        post = posts.set_status(engine, post_id, body.status)
        if post is None:
            return JSONResponse({"detail": "There's no post with that number."}, status_code=404)
        return post

    # Switches for every screen (app/settings.py). Anyone can read them, since every screen
    # needs to know whether to show snow; only staff can change them.
    @app.get("/api/settings")
    def read_settings():
        return settings.read_settings(engine)

    @app.post("/api/staff/settings")
    def change_settings(body: NewSettings, person: dict = Depends(staff.require_staff)):
        return settings.save_setting(engine, "snow", body.snow)

    # Staff sign-in, checked against Planning Center (see app/staff.py). The /staff page itself
    # is public; it shows the sign-in form until /api/staff/me says who you are.
    # Any staff-only route should take:  person: dict = Depends(staff.require_staff)
    @app.post("/api/staff/login")
    def staff_login(body: StaffLogin, request: Request):
        try:
            token, person = staff.sign_in(engine, body.email)
        except staff.NotStaff:
            return JSONResponse({"detail": "That email isn't on the staff list."}, status_code=401)
        except staff.TooManyTries:
            return JSONResponse({"detail": "Too many tries. Wait a minute, then try again."}, status_code=429)
        except staff.PlanningCenterDown:
            return JSONResponse({"detail": "Planning Center isn't answering. Try again soon."}, status_code=503)
        response = JSONResponse({"name": person["name"]})
        https = request.headers.get("x-forwarded-proto", request.url.scheme) == "https"
        response.set_cookie(
            staff.COOKIE,
            token,
            max_age=staff.SESSION_HOURS * 3600,
            httponly=True,  # page scripts can't read it
            samesite="strict",  # other sites can't send it
            secure=https,
            path="/",
        )
        return response

    @app.get("/api/staff/me")
    def staff_me(person: dict = Depends(staff.require_staff)):
        return {"name": person["name"]}

    @app.post("/api/staff/logout")
    def staff_logout(request: Request):
        staff.sign_out(engine, request.cookies.get(staff.COOKIE))
        response = Response(status_code=204)
        response.delete_cookie(staff.COOKIE, path="/")
        return response

    # Form posts come here, then go back to the page.
    @app.post("/entries")
    def post_entry(name: str = Form(""), message: str = Form("")):
        try:
            add_entry(engine, name, message)
        except ValueError as error:
            return PlainTextResponse(str(error), status_code=400)
        return RedirectResponse("/", status_code=303)
    
    # Staff only: this lists people's emails.
    @app.get("/api/users")
    def api_users(person: dict = Depends(staff.require_staff)):
        return [
            {"id": e.id, "name": e.name, "email": e.email, "createdDate": e.createdDate.isoformat()}
            for e in list_users(engine)
        ]

    # The same data as JSON, to build on.
    @app.get("/api/entries")
    def api_entries():
        return [
            {"id": e.id, "name": e.name, "message": e.message, "createdAt": e.created_at.isoformat()}
            for e in list_entries(engine)
        ]

    # David's approval routes. They read and write the same decisions as the staff routes
    # above (app/posts.py), just in the table's own shape. Staff only, like those.
    @app.post("/entryApproval")
    def post_entryApproval(entryID: int = Form(...), approved: bool = Form(False), person: dict = Depends(staff.require_staff)):
        try:
            add_entryApproval(engine, entryID, approved)
        except ValueError as error:
            return PlainTextResponse(str(error), status_code=400)
        return RedirectResponse("/staff", status_code=303)

    # Posts still waiting for staff, oldest first.
    @app.get("/api/entryApprovalRequests")
    def api_entryApprovalRequests(person: dict = Depends(staff.require_staff)):
        return [
            {"id": e.id, "entryID": e.entryID, "reviewed": e.reviewed, "approved": e.approved, "createdDate": e.createdDate.isoformat()}
            for e in list_entryApprovalRequests(engine)
        ]

    # Posts staff have approved, newest first.
    @app.get("/api/approvedEntries")
    def api_entryApprovedEntryIDs(person: dict = Depends(staff.require_staff)):
        return [
            {"id": e.id, "entryID": e.entryID, "reviewed": e.reviewed, "approved": e.approved, "createdDate": e.createdDate.isoformat()}
            for e in list_approvedEntries(engine)
        ]

    return app


app = create_app()
