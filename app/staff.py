"""Staff sign-in, checked against Planning Center (the Practice Planning Center, see PCO.md).

How it works:
  1. A staff member types their email on /staff.
  2. We ask Planning Center for the person with that email.
  3. They get in only if Planning Center says they're staff: a site administrator, or a
     People "Editor" or "Manager". Everyone else gets the same "not on the staff list" answer.
  4. We remember them with a random token in a cookie. Only a hash of it is kept in the
     database, so no signing key (secret) is needed anywhere.

Protect a staff-only route with:  person = Depends(require_staff)

Note: this checks *who Planning Center says is staff*, not a password. The practice server has
no passwords or OAuth. With real Planning Center, swap step 2 for "Sign in with Planning Center"
(OAuth) and keep the rest.
"""

import hashlib
import re
import secrets
import time
from datetime import datetime, timedelta, timezone
from urllib.parse import quote

from fastapi import HTTPException, Request
from sqlalchemy import DateTime, Engine, Integer, String, delete, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from app import pco
from app.db import Base
from app.validation import MAX_EMAIL, clean_text

COOKIE = "staff_session"
SESSION_HOURS = 12
STAFF_PERMISSIONS = {"Editor", "Manager"}

# Sign-in tries allowed per window, across everyone. Stops someone guessing emails quickly.
MAX_TRIES = 20
TRIES_WINDOW_SECONDS = 60

# Stricter than the form's email check: nothing here can act as a wildcard in a PCO search.
_EMAIL = re.compile(r"^[A-Za-z0-9._+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$")


class StaffSession(Base):
    __tablename__ = "staff_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    person_id: Mapped[str] = mapped_column(String(32))
    name: Mapped[str] = mapped_column(String(200))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class NotStaff(Exception):
    """The email isn't a staff member's (or isn't in Planning Center at all)."""


class PlanningCenterDown(Exception):
    """Planning Center didn't answer."""


class TooManyTries(Exception):
    pass


_tries: list[float] = []


def _count_try() -> None:
    now = time.monotonic()
    _tries[:] = [t for t in _tries if now - t < TRIES_WINDOW_SECONDS]
    if len(_tries) >= MAX_TRIES:
        raise TooManyTries()
    _tries.append(now)


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _now() -> datetime:
    return datetime.now(timezone.utc)


def find_staff(email: str) -> dict:
    """Return {"id", "name"} for the staff member with this email, or raise NotStaff."""
    email = clean_text(email).lower()
    if len(email) > MAX_EMAIL or not _EMAIL.fullmatch(email):
        raise NotStaff()
    path = f"/people/v2/people?where[emails][address]={quote(email, safe='@')}&include=emails&per_page=25"
    try:
        found = pco.pco_get(path)
    except Exception as error:  # not running, timed out, or it refused us
        raise PlanningCenterDown() from error

    addresses = {
        item["id"]: str(item["attributes"].get("address", "")).lower()
        for item in found.get("included", [])
        if item.get("type") == "Email"
    }
    for person in found.get("data", []):
        attrs = person["attributes"]
        linked = person.get("relationships", {}).get("emails", {}).get("data") or []
        has_email = any(addresses.get(link["id"]) == email for link in linked)
        is_staff = attrs.get("site_administrator") is True or attrs.get("people_permissions") in STAFF_PERMISSIONS
        if has_email and is_staff and attrs.get("status") == "active" and not attrs.get("child"):
            return {"id": person["id"], "name": attrs.get("name") or attrs.get("first_name") or "Staff"}
    raise NotStaff()


def sign_in(engine: Engine, email: str) -> tuple[str, dict]:
    """Check the email with Planning Center and start a session. Returns (cookie token, person)."""
    _count_try()
    person = find_staff(email)
    token = secrets.token_urlsafe(32)
    with Session(engine) as session:
        session.execute(delete(StaffSession).where(StaffSession.expires_at < _now()))
        session.add(
            StaffSession(
                token_hash=_hash(token),
                person_id=person["id"],
                name=person["name"][:200],
                expires_at=_now() + timedelta(hours=SESSION_HOURS),
            )
        )
        session.commit()
    return token, person


def current_staff(engine: Engine, token: str | None) -> dict | None:
    """The signed-in staff member for this cookie token, or None."""
    if not token:
        return None
    with Session(engine) as session:
        row = session.scalar(select(StaffSession).where(StaffSession.token_hash == _hash(token)))
        if row is None:
            return None
        expires = row.expires_at if row.expires_at.tzinfo else row.expires_at.replace(tzinfo=timezone.utc)
        if expires < _now():
            return None
        return {"id": row.person_id, "name": row.name}


def sign_out(engine: Engine, token: str | None) -> None:
    if not token:
        return
    with Session(engine) as session:
        session.execute(delete(StaffSession).where(StaffSession.token_hash == _hash(token)))
        session.commit()


def require_staff(request: Request) -> dict:
    """FastAPI dependency: the signed-in staff member, or a 401."""
    person = current_staff(request.app.state.engine, request.cookies.get(COOKIE))
    if person is None:
        raise HTTPException(status_code=401, detail="Sign in as staff first.")
    return person
