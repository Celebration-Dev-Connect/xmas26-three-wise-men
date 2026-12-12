"""The whole app: one FastAPI server that serves both pages and JSON from one container."""

from pathlib import Path

import time
from typing import Literal

from fastapi import Depends, FastAPI, Form, Request, Response
from fastapi.exception_handlers import http_exception_handler
from fastapi.responses import HTMLResponse, JSONResponse, PlainTextResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel, ConfigDict
from sqlalchemy import Engine
from starlette.exceptions import HTTPException

from app import posts, staff
from app.assets import STATIC_DIR, built_assets
from app.db import open_db
from app.entries import add_entry, list_entries
from app.users import add_user, list_users
from app.entryApproval import add_entryApproval, list_entryApprovalRequests, list_approvedEntries
from app.theme import THEME
from app.validation import NewPost

templates = Jinja2Templates(directory=Path(__file__).parent / "templates")


MAX_POSTS_PER_MINUTE = 120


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

    # Every screen is the same page: React (web/src/App.tsx) shows the right one for the address.
    #   /        the big lobby screen with the tree (also the Launchpad's health check)
    #   /add     the phone page the QR code opens, where guests post
    #   /staff   where staff approve posts
    @app.get("/", response_class=HTMLResponse)
    @app.get("/add", response_class=HTMLResponse)
    @app.get("/staff", response_class=HTMLResponse)
    def page(request: Request):
        context = {"theme": THEME, "assets": built_assets(static_dir), "not_found": False}
        return templates.TemplateResponse(request, "index.html", context)

    # An address that doesn't exist gets our own "page not found" screen (React draws it, see
    # web/src/pages/NotFoundPage.tsx) with a 404 status. Addresses under /api and /static keep
    # the plain 404, since programs and browsers ask for those, not people.
    @app.exception_handler(HTTPException)
    async def not_found(request: Request, error: HTTPException):
        is_page = not request.url.path.startswith(("/api/", "/static/"))
        if error.status_code == 404 and is_page and request.method in ("GET", "HEAD"):
            context = {"theme": THEME, "assets": built_assets(static_dir), "not_found": True}
            return templates.TemplateResponse(request, "index.html", context, status_code=404)
        return await http_exception_handler(request, error)

    # ---- The posts on the tree (app/posts.py). The screens in web/src/api.ts call these. ----

    # A guest sends a post from the phone page. It waits for staff before it shows anywhere.
    @app.post("/api/posts", status_code=201)
    def create_post(new: NewPost):
        # A cap on new posts per minute, across everyone, so a script can't flood the staff page.
        now = time.monotonic()
        recent_posts[:] = [t for t in recent_posts if now - t < 60]
        if len(recent_posts) >= MAX_POSTS_PER_MINUTE:
            return JSONResponse({"detail": "Lots of people are posting. Try again in a minute."}, status_code=429)
        recent_posts.append(now)
        return posts.add_post(engine, new)

    # The big screen: approved posts only, and never anyone's email.
    @app.get("/api/posts")
    def approved_posts():
        return posts.list_approved(engine)

    # The staff page: every post, with emails. Needs a staff sign-in.
    @app.get("/api/staff/posts")
    def all_posts(person: dict = Depends(staff.require_staff)):
        return posts.list_all(engine)

    # Staff put a post on the tree ("approved"), remove it ("rejected") or move it back ("pending").
    @app.post("/api/staff/posts/{post_id}/status")
    def change_status(post_id: int, body: NewStatus, person: dict = Depends(staff.require_staff)):
        post = posts.set_status(engine, post_id, body.status)
        if post is None:
            return JSONResponse({"detail": "There's no post with that number."}, status_code=404)
        return post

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

    @app.post("/users")
    def post_user(name: str = Form(""), email: str=Form(""), ip: str = Form("")):
        try:
            add_user(engine, name, email, ip)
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

    @app.get("/api/hello")
    def hello():
        return {"message": THEME["greeting"]}

    return app


app = create_app()
