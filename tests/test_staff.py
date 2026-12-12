"""Staff sign-in. Planning Center is faked here; the last test uses the real stand-in."""

import pytest
from fastapi.testclient import TestClient

from app import pco, staff
from app.db import open_db
from app.main import create_app
from tests.test_pco import stand_in  # noqa: F401  (starts the Practice Planning Center)

STAFF_EMAIL = "mary.example@example.com"  # invented: a People "Manager" in pco-data/


def person(pid, name, email_id, **attrs):
    base = {"name": name, "status": "active", "child": False, "site_administrator": False, "people_permissions": None}
    return {
        "type": "Person",
        "id": pid,
        "attributes": {**base, **attrs},
        "relationships": {"emails": {"data": [{"type": "Email", "id": email_id}]}},
    }


PEOPLE = {
    "boss@example.com": person("1", "Bea Boss", "11", people_permissions="Manager"),
    "admin@example.com": person("2", "Ada Admin", "12", site_administrator=True),
    "guest@example.com": person("3", "Gus Guest", "13"),
    "viewer@example.com": person("4", "Vi Viewer", "14", people_permissions="Viewer"),
    "gone@example.com": person("5", "Old Staff", "15", people_permissions="Manager", status="inactive"),
}


@pytest.fixture
def client(tmp_path, monkeypatch):
    asked = []

    def fake_pco_get(path):
        asked.append(path)
        hits = [(e, p) for e, p in PEOPLE.items() if f"[address]={e}&" in path]
        return {
            "data": [p for _, p in hits],
            "included": [
                {"type": "Email", "id": p["relationships"]["emails"]["data"][0]["id"], "attributes": {"address": e}}
                for e, p in hits
            ],
        }

    monkeypatch.setattr(pco, "pco_get", fake_pco_get)
    monkeypatch.setattr(staff, "_tries", [])
    c = TestClient(create_app(open_db(f"sqlite:///{tmp_path}/test.db")))
    c.asked = asked
    return c


def login(c, email):
    return c.post("/api/staff/login", json={"email": email})


def test_not_signed_in_is_401(client):
    assert client.get("/api/staff/me").status_code == 401


@pytest.mark.parametrize("email, name", [("boss@example.com", "Bea Boss"), ("  ADMIN@Example.com ", "Ada Admin")])
def test_staff_can_sign_in_and_out(client, email, name):
    res = login(client, email)
    assert res.status_code == 200
    assert res.json() == {"name": name}
    cookie = res.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=strict" in cookie
    assert client.get("/api/staff/me").json() == {"name": name}

    assert client.post("/api/staff/logout").status_code == 204
    assert client.get("/api/staff/me").status_code == 401


@pytest.mark.parametrize("email", ["guest@example.com", "viewer@example.com", "gone@example.com", "nobody@example.com"])
def test_people_who_are_not_staff_are_turned_away(client, email):
    res = login(client, email)
    assert res.status_code == 401
    assert res.json() == {"detail": "That email isn't on the staff list."}
    assert "set-cookie" not in res.headers
    assert client.get("/api/staff/me").status_code == 401


@pytest.mark.parametrize("email", ["", "not-an-email", "%@example.com", "bo%@example.com", "a b@example.com", "x" * 300 + "@example.com"])
def test_odd_emails_never_reach_planning_center(client, email):
    assert login(client, email).status_code == 401
    assert client.asked == []


def test_wrong_shape_is_rejected(client):
    assert client.post("/api/staff/login", json={"email": 5}).status_code == 422
    assert client.post("/api/staff/login", json={"email": "boss@example.com", "admin": True}).status_code == 422


def test_a_made_up_or_stale_cookie_does_not_work(client):
    client.cookies.set(staff.COOKIE, "made-up")
    assert client.get("/api/staff/me").status_code == 401


def test_session_ends_after_its_time(client, monkeypatch):
    login(client, "boss@example.com")
    later = staff._now() + staff.timedelta(hours=staff.SESSION_HOURS, minutes=1)
    monkeypatch.setattr(staff, "_now", lambda: later)
    assert client.get("/api/staff/me").status_code == 401


def test_the_token_is_not_stored_as_is(client):
    token = login(client, "boss@example.com").cookies[staff.COOKIE]
    with staff.Session(client.app.state.engine) as session:
        row = session.scalar(staff.select(staff.StaffSession))
    assert row.token_hash != token and len(row.token_hash) == 64


def test_too_many_tries_are_slowed_down(client):
    for _ in range(staff.MAX_TRIES):
        assert login(client, "nobody@example.com").status_code == 401
    assert login(client, "boss@example.com").status_code == 429


def test_planning_center_down_is_a_clear_error(client, monkeypatch):
    def down(path):
        raise RuntimeError("connection refused")

    monkeypatch.setattr(pco, "pco_get", down)
    assert login(client, "boss@example.com").status_code == 503


def test_against_the_practice_planning_center(stand_in, tmp_path, monkeypatch):  # noqa: F811
    monkeypatch.setattr(staff, "_tries", [])
    c = TestClient(create_app(open_db(f"sqlite:///{tmp_path}/test.db")))
    assert login(c, STAFF_EMAIL).json() == {"name": "Mary Example"}
    assert login(c, "nathan.keller@example.org").status_code == 200  # site administrator
    assert login(c, "lucas.example@example.com").status_code == 401  # a member, not staff
    assert login(c, "mary%").status_code == 401
