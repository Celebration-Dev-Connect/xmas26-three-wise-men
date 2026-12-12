"""The whole app: one FastAPI server that serves both pages and JSON from one container."""

from pathlib import Path

from fastapi import FastAPI, Form, Request
from fastapi.responses import HTMLResponse, PlainTextResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from sqlalchemy import Engine

from app.assets import STATIC_DIR, built_assets
from app.db import open_db
from app.entries import MAX_MESSAGE, MAX_NAME, add_entry, list_entries
from app.theme import THEME

templates = Jinja2Templates(directory=Path(__file__).parent / "templates")


def create_app(engine: Engine | None = None, static_dir: Path = STATIC_DIR) -> FastAPI:
    engine = engine if engine is not None else open_db()
    app = FastAPI(title=THEME["event_name"])

    # The JavaScript and CSS built from web/ (see app/assets.py). Empty until you build them.
    static_dir.mkdir(parents=True, exist_ok=True)
    app.mount("/static", StaticFiles(directory=static_dir), name="static")

    @app.get("/", response_class=HTMLResponse)
    def home(request: Request):
        context = {
            "theme": THEME,
            "entries": list_entries(engine),
            "max_name": MAX_NAME,
            "max_message": MAX_MESSAGE,
            "assets": built_assets(static_dir),
        }
        return templates.TemplateResponse(request, "index.html", context)

    # Form posts come here, then go back to the page.
    @app.post("/entries")
    def post_entry(name: str = Form(""), message: str = Form("")):
        try:
            add_entry(engine, name, message)
        except ValueError as error:
            return PlainTextResponse(str(error), status_code=400)
        return RedirectResponse("/", status_code=303)

    # The same data as JSON, to build on.
    @app.get("/api/entries")
    def api_entries():
        return [
            {"id": e.id, "name": e.name, "message": e.message, "createdAt": e.created_at.isoformat()}
            for e in list_entries(engine)
        ]

    @app.get("/api/hello")
    def hello():
        return {"message": THEME["greeting"]}

    return app


app = create_app()
