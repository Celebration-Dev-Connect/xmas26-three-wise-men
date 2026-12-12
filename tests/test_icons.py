"""The tab icon, phone icons and the details shown when the link is shared."""

import json
import struct

import pytest
from fastapi.testclient import TestClient

from app.db import open_db
from app.main import ICONS_DIR, create_app


@pytest.fixture
def client(tmp_path):
    return TestClient(create_app(open_db(f"sqlite:///{tmp_path}/test.db"), static_dir=tmp_path / "not-built"))


def png_size(data: bytes) -> tuple[int, int]:
    assert data[:8] == b"\x89PNG\r\n\x1a\n"
    return struct.unpack(">II", data[16:24])


def test_browsers_get_a_favicon(client):
    ico = client.get("/favicon.ico")
    assert ico.status_code == 200 and ico.headers["content-type"] == "image/x-icon"
    assert ico.content[:4] == b"\x00\x00\x01\x00"  # a real .ico file
    svg = client.get("/icons/favicon.svg")
    assert svg.status_code == 200 and svg.headers["content-type"].startswith("image/svg+xml")


@pytest.mark.parametrize(
    "name, size",
    [("apple-touch-icon.png", (180, 180)), ("icon-192.png", (192, 192)), ("icon-512.png", (512, 512)),
     ("icon-maskable-512.png", (512, 512)), ("share.png", (1200, 630))],
)
def test_each_picture_is_the_size_it_says(client, name, size):
    res = client.get(f"/icons/{name}")
    assert res.status_code == 200 and res.headers["content-type"] == "image/png"
    assert png_size(res.content) == size


def test_manifest_points_at_real_icons(client):
    res = client.get("/icons/manifest.json")
    manifest = res.json()
    assert manifest["name"] == "Light the Tree" and manifest["start_url"] == "/add"
    assert {icon["purpose"] for icon in manifest["icons"]} == {"any", "maskable"}
    for icon in manifest["icons"]:
        assert client.get(icon["src"]).status_code == 200


def test_every_page_has_icons_and_sharing_details(client):
    for path in ("/", "/add", "/staff"):
        page = client.get(path, headers={"host": "tree.example.org", "x-forwarded-proto": "https"}).text
        for needed in (
            '<link rel="icon" href="/favicon.ico"',
            '<link rel="icon" href="/icons/favicon.svg" type="image/svg+xml"',
            '<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png"',
            '<link rel="manifest" href="/icons/manifest.json"',
            '<meta name="theme-color"',
            '<meta name="description"',
            '<meta name="viewport"',
            '<meta property="og:title" content="Light the Tree"',
            '<meta property="og:image" content="https://tree.example.org/icons/share.png"',
            '<meta name="twitter:card" content="summary_large_image"',
        ):
            assert needed in page, f"{path} is missing {needed}"
    home = client.get("/", headers={"host": "tree.example.org", "x-forwarded-proto": "https"}).text
    assert '<meta property="og:url" content="https://tree.example.org/"' in home
    assert '<link rel="canonical" href="https://tree.example.org/"' in home


def test_staff_and_missing_pages_stay_out_of_search_results(client):
    assert 'name="robots" content="noindex"' in client.get("/staff").text
    assert 'name="robots" content="noindex"' in client.get("/nope").text
    assert 'name="robots"' not in client.get("/").text
    assert 'name="robots"' not in client.get("/add").text


def test_a_strange_host_name_cannot_inject_markup(client):
    page = client.get("/", headers={"host": 'evil"><script>alert(1)</script>'}).text
    assert "<script>alert(1)</script>" not in page


def test_icon_files_are_all_in_the_repo():
    for name in ("favicon.ico", "favicon.svg", "apple-touch-icon.png", "icon-192.png", "icon-512.png",
                 "icon-maskable-512.png", "share.png", "manifest.json"):
        assert (ICONS_DIR / name).is_file(), name
    json.loads((ICONS_DIR / "manifest.json").read_text())
