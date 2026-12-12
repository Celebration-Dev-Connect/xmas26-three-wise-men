from fastapi.testclient import TestClient

from app.db import open_db
from app.main import create_app
from app.theme import THEME


def client(tmp_path):
    return TestClient(create_app(open_db(f"sqlite:///{tmp_path}/test.db")))


def test_home_page_is_the_health_check(tmp_path):
    res = client(tmp_path).get("/")
    # Only checks that the page works, so you can change every word on it.
    assert res.status_code == 200
    assert res.headers["content-type"].startswith("text/html")


def test_hello_json(tmp_path):
    res = client(tmp_path).get("/api/hello")
    assert res.status_code == 200
    assert res.json() == {"message": THEME["greeting"]}


def test_guestbook_saves_and_shows_entries(tmp_path):
    c = client(tmp_path)
    post = c.post("/entries", data={"name": "Ana", "message": "Merry Christmas"}, follow_redirects=False)
    assert post.status_code == 303
    assert c.get("/api/entries").json()[0]["name"] == "Ana"


def test_page_works_before_the_browser_files_are_built(tmp_path):
    app = create_app(open_db(f"sqlite:///{tmp_path}/test.db"), static_dir=tmp_path / "not-built")
    c = TestClient(app)
    assert c.get("/").status_code == 200
    assert "/static/" not in c.get("/").text
    assert c.get("/static/assets/main.js").status_code == 404


def test_page_links_to_the_built_browser_files(tmp_path):
    static = tmp_path / "static"
    (static / ".vite").mkdir(parents=True)
    (static / "assets").mkdir()
    (static / "assets" / "main-abc.js").write_text("console.log('hi')")
    (static / ".vite" / "manifest.json").write_text(
        '{"src/main.tsx": {"file": "assets/main-abc.js", "css": ["assets/main-abc.css"]}}'
    )
    c = TestClient(create_app(open_db(f"sqlite:///{tmp_path}/test.db"), static_dir=static))
    page = c.get("/").text
    assert '<script type="module" src="/static/assets/main-abc.js">' in page
    assert '<link rel="stylesheet" href="/static/assets/main-abc.css"' in page
    assert c.get("/static/assets/main-abc.js").status_code == 200


def test_every_screen_has_the_box_react_mounts_into(tmp_path):
    c = client(tmp_path)
    for address in ("/", "/add", "/staff"):
        res = c.get(address)
        assert res.status_code == 200
        assert '<div id="app"' in res.text


def test_an_unknown_address_gets_our_own_not_found_page(tmp_path):
    res = client(tmp_path).get("/no-such-page")
    assert res.status_code == 404
    assert res.headers["content-type"].startswith("text/html")
    assert "Page not found" in res.text
    assert '<div id="app"' in res.text


def test_unknown_api_and_static_addresses_keep_the_plain_404(tmp_path):
    c = client(tmp_path)
    assert c.get("/api/no-such-thing").json() == {"detail": "Not Found"}
    assert c.get("/static/no-such-file.js").status_code == 404
    assert not c.get("/static/no-such-file.js").headers["content-type"].startswith("text/html")
