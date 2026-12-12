"""The snow switch: on by default, anyone can read it, only staff can flip it."""

import pytest
from fastapi.testclient import TestClient

from app import staff
from app.db import open_db
from app.main import create_app


@pytest.fixture
def app(tmp_path):
    return create_app(open_db(f"sqlite:///{tmp_path}/test.db"))


@pytest.fixture
def boss(app, monkeypatch):
    monkeypatch.setattr(staff, "find_staff", lambda email: {"id": "1", "name": "Bea Boss"})
    monkeypatch.setattr(staff, "_tries", [])
    client = TestClient(app)
    assert client.post("/api/staff/login", json={"email": "boss@example.com"}).status_code == 200
    return client


def test_snow_is_on_until_someone_turns_it_off(app):
    assert TestClient(app).get("/api/settings").json() == {"snow": True}


def test_staff_can_turn_snow_off_and_on_for_everyone(app, boss):
    guest = TestClient(app)
    assert boss.post("/api/staff/settings", json={"snow": False}).json() == {"snow": False}
    assert guest.get("/api/settings").json() == {"snow": False}
    assert boss.post("/api/staff/settings", json={"snow": False}).json() == {"snow": False}  # twice is fine
    assert boss.post("/api/staff/settings", json={"snow": True}).json() == {"snow": True}
    assert guest.get("/api/settings").json() == {"snow": True}


def test_only_staff_can_change_it(app):
    guest = TestClient(app)
    assert guest.post("/api/staff/settings", json={"snow": False}).status_code == 401
    assert guest.get("/api/settings").json() == {"snow": True}


def test_the_choice_survives_a_restart(tmp_path, monkeypatch):
    url = f"sqlite:///{tmp_path}/test.db"
    monkeypatch.setattr(staff, "find_staff", lambda email: {"id": "1", "name": "Bea Boss"})
    monkeypatch.setattr(staff, "_tries", [])
    first = TestClient(create_app(open_db(url)))
    first.post("/api/staff/login", json={"email": "boss@example.com"})
    first.post("/api/staff/settings", json={"snow": False})
    assert TestClient(create_app(open_db(url))).get("/api/settings").json() == {"snow": False}


def test_odd_values_are_refused(boss):
    assert boss.post("/api/staff/settings", json={"snow": "off"}).status_code == 422
    assert boss.post("/api/staff/settings", json={"snow": False, "rain": True}).status_code == 422
