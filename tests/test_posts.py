"""Posts: a guest sends one, staff approve it, and only then the big screen gets it."""

import pytest
from fastapi.testclient import TestClient

from app import main, staff
from app.db import open_db
from app.main import create_app

POST = {"kind": "thanks", "message": "Thankful for the choir", "name": "Ana", "email": "ana@example.com"}


@pytest.fixture
def app(tmp_path):
    return create_app(open_db(f"sqlite:///{tmp_path}/test.db"))


@pytest.fixture
def guest(app):
    return TestClient(app)


@pytest.fixture
def staff_member(app, monkeypatch):
    """A second browser, signed in as staff (Planning Center is faked)."""
    monkeypatch.setattr(staff, "find_staff", lambda email: {"id": "1", "name": "Bea Boss"})
    monkeypatch.setattr(staff, "_tries", [])
    client = TestClient(app)
    assert client.post("/api/staff/login", json={"email": "boss@example.com"}).status_code == 200
    return client


def test_a_new_post_waits_for_staff(guest):
    res = guest.post("/api/posts", json=POST)
    assert res.status_code == 201
    post = res.json()
    assert post["status"] == "pending" and post["kind"] == "thanks" and post["message"] == POST["message"]
    assert post["createdAt"].endswith("+00:00")  # says it is UTC, so browsers show the right hour
    assert guest.get("/api/posts").json() == []  # not on the big screen yet


def test_post_to_tree_and_back(guest, staff_member):
    post_id = guest.post("/api/posts", json=POST).json()["id"]

    waiting = staff_member.get("/api/staff/posts").json()
    assert waiting[0]["createdAt"].endswith("+00:00")
    assert [(p["id"], p["status"], p["email"]) for p in waiting] == [(post_id, "pending", "ana@example.com")]

    done = staff_member.post(f"/api/staff/posts/{post_id}/status", json={"status": "approved"})
    assert done.status_code == 200 and done.json()["status"] == "approved"
    on_tree = guest.get("/api/posts").json()
    assert [(p["id"], p["name"], p["status"]) for p in on_tree] == [(post_id, "Ana", "approved")]

    staff_member.post(f"/api/staff/posts/{post_id}/status", json={"status": "rejected"})
    assert guest.get("/api/posts").json() == []
    assert staff_member.get("/api/staff/posts").json()[0]["status"] == "rejected"

    staff_member.post(f"/api/staff/posts/{post_id}/status", json={"status": "pending"})
    assert staff_member.get("/api/staff/posts").json()[0]["status"] == "pending"


def test_the_big_screen_never_gets_emails(guest, staff_member):
    post_id = guest.post("/api/posts", json=POST).json()["id"]
    staff_member.post(f"/api/staff/posts/{post_id}/status", json={"status": "approved"})
    assert "email" not in guest.post("/api/posts", json=POST).json()
    assert "ana@example.com" not in guest.get("/api/posts").text


def test_name_and_email_are_optional(guest, staff_member):
    guest.post("/api/posts", json={"kind": "prayer", "message": "Peace for my family"})
    post = staff_member.get("/api/staff/posts").json()[0]
    assert post["name"] == "" and "email" not in post and post["kind"] == "prayer"


def test_order_oldest_first_on_the_tree_newest_first_for_staff(guest, staff_member):
    ids = [guest.post("/api/posts", json={"kind": "praise", "message": f"Post {n}"}).json()["id"] for n in range(3)]
    for post_id in ids:
        staff_member.post(f"/api/staff/posts/{post_id}/status", json={"status": "approved"})
    assert [p["id"] for p in guest.get("/api/posts").json()] == ids
    assert [p["id"] for p in staff_member.get("/api/staff/posts").json()] == ids[::-1]


def test_a_full_length_post_is_saved_whole(guest, staff_member):
    words = "x" * 140
    guest.post("/api/posts", json={"kind": "thanks", "message": words})
    assert staff_member.get("/api/staff/posts").json()[0]["message"] == words


@pytest.mark.parametrize(
    "bad",
    [
        {"kind": "rant", "message": "hello"},
        {"kind": "thanks", "message": ""},
        {"kind": "thanks", "message": "x" * 141},
        {"kind": "thanks", "message": "hi", "email": "not-an-email"},
        {"kind": "thanks", "message": "hi", "status": "approved"},  # can't approve your own post
    ],
)
def test_bad_posts_are_refused(guest, bad):
    assert guest.post("/api/posts", json=bad).status_code == 422
    assert guest.get("/api/posts").json() == []


def test_only_staff_can_see_or_change_posts(guest):
    post_id = guest.post("/api/posts", json=POST).json()["id"]
    assert guest.get("/api/staff/posts").status_code == 401
    assert guest.post(f"/api/staff/posts/{post_id}/status", json={"status": "approved"}).status_code == 401
    assert guest.get("/api/users").status_code == 401  # it lists emails
    assert guest.get("/api/posts").json() == []


def test_staff_get_clear_answers_for_mistakes(staff_member):
    assert staff_member.post("/api/staff/posts/999/status", json={"status": "approved"}).status_code == 404
    assert staff_member.post("/api/staff/posts/1/status", json={"status": "maybe"}).status_code == 422


def test_users_list_works_for_staff(guest, staff_member):
    guest.post("/api/posts", json=POST)
    users = staff_member.get("/api/users")
    assert users.status_code == 200 and users.json()[0]["email"] == "ana@example.com"


def test_too_many_posts_at_once_are_slowed_down(guest, monkeypatch):
    monkeypatch.setattr(main, "MAX_POSTS_PER_MINUTE", 3)
    codes = [guest.post("/api/posts", json=POST).status_code for _ in range(4)]
    assert codes == [201, 201, 201, 429]


def test_the_three_kinds_are_set_up_once(tmp_path):
    url = f"sqlite:///{tmp_path}/test.db"
    create_app(open_db(url))
    client = TestClient(create_app(open_db(url)))  # a restart must not add them again
    for kind in ("thanks", "praise", "prayer"):
        assert client.post("/api/posts", json={"kind": kind, "message": "hello"}).status_code == 201


def test_davids_approval_routes_share_the_same_decisions(guest, staff_member):
    first = guest.post("/api/posts", json=POST).json()["id"]
    second = guest.post("/api/posts", json=POST).json()["id"]
    assert [a["entryID"] for a in staff_member.get("/api/entryApprovalRequests").json()] == [first, second]

    done = staff_member.post("/entryApproval", data={"entryID": first, "approved": "true"}, follow_redirects=False)
    assert done.status_code == 303
    assert [p["id"] for p in guest.get("/api/posts").json()] == [first]  # it is on the tree
    assert [a["entryID"] for a in staff_member.get("/api/approvedEntries").json()] == [first]
    assert [a["entryID"] for a in staff_member.get("/api/entryApprovalRequests").json()] == [second]

    staff_member.post("/entryApproval", data={"entryID": second, "approved": "false"})
    assert staff_member.get("/api/staff/posts").json()[0]["status"] == "rejected"
    assert staff_member.post("/entryApproval", data={"entryID": 999, "approved": "true"}).status_code == 400


def test_davids_approval_routes_are_staff_only(guest):
    post_id = guest.post("/api/posts", json=POST).json()["id"]
    assert guest.post("/entryApproval", data={"entryID": post_id, "approved": "true"}).status_code == 401
    assert guest.get("/api/entryApprovalRequests").status_code == 401
    assert guest.get("/api/approvedEntries").status_code == 401
    assert guest.get("/api/posts").json() == []
