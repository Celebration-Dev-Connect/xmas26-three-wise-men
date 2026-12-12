"""One database for local and deployed.

- Deployed: the Launchpad sets DATABASE_URL to your team's own Postgres database.
- On your laptop: no DATABASE_URL, so it uses a SQLite file in ./.data (nothing to install).
  Set DATABASE_URL yourself to use any other database.
"""

import os
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import DateTime, Engine, Integer, String, ForeignKey, Boolean, create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Entry(Base):
    """Your tables. Add columns or new classes here; they're created on startup."""

    __tablename__ = "entries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(60))
    message: Mapped[str] = mapped_column(String(500))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

class Users(Base):

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(150))
    ip: Mapped[str] = mapped_column(String(45))
    createdDate: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda:datetime.now(timezone.utc)
    )

class RequestType(Base):
    __tablename__ = "requestType"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    type: Mapped[str] = mapped_column(String(50))

# The longest post a guest can write. Keep the same as MAX_MESSAGE in app/validation.py.
MAX_REQUEST = 140

class Requests(Base):
    __tablename__ = "requests"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    userID: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable = False)
    requestTypeID: Mapped[int] = mapped_column(Integer, ForeignKey("requestType.id", ondelete="CASCADE"), nullable=True)
    request: Mapped[str] = mapped_column(String(MAX_REQUEST))
    createdDate: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda:datetime.now(timezone.utc)
    )

class EntryApproval(Base):
    __tablename__ = "entryApproval"

    id: Mapped[int] = mapped_column(Integer, primary_key = True)
    # The post this decision is about: a row in requests (see app/posts.py). One decision per post.
    entryID: Mapped[int] = mapped_column(Integer, ForeignKey("requests.id", ondelete="CASCADE"), unique=True, nullable=False)
    reviewed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    approved: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    createdDate: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda:datetime.now(timezone.utc)
    )

def database_url(url: str | None = None) -> str:
    url = url if url is not None else os.environ.get("DATABASE_URL", "")
    if not url:
        Path(".data").mkdir(exist_ok=True)
        return "sqlite:///./.data/app.db"
    # The Launchpad gives postgres://…; SQLAlchemy wants the driver named.
    for old in ("postgres://", "postgresql://"):
        if url.startswith(old):
            return "postgresql+psycopg://" + url[len(old) :]
    return url


def open_db(url: str | None = None) -> Engine:
    """Open the database and make sure the tables exist."""
    engine = create_engine(database_url(url), pool_pre_ping=True)
    Base.metadata.create_all(engine)
    _widen_request_column(engine)
    return engine


def _widen_request_column(engine: Engine) -> None:
    """The deployed database first made requests.request 50 characters wide. Tables that already
    exist are never changed by create_all, so make room for a full post here. Only Postgres
    needs it (SQLite doesn't limit text length), and it only ever makes the column wider."""
    if engine.dialect.name != "postgresql":
        return
    column = next(c for c in inspect(engine).get_columns("requests") if c["name"] == "request")
    length = getattr(column["type"], "length", None)
    if length is not None and length < MAX_REQUEST:
        with engine.begin() as connection:
            connection.execute(text(f"ALTER TABLE requests ALTER COLUMN request TYPE VARCHAR({MAX_REQUEST})"))
