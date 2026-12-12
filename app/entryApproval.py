"""Staff decisions about posts. Each post (a row in requests) has one entryApproval row:
reviewed says whether staff have looked at it, approved says whether it may go on the tree.
app/posts.py uses the same rows to work out a post's status for the screens."""

from sqlalchemy import Engine, select
from sqlalchemy.orm import Session

from app.db import EntryApproval, Requests

def add_entryApproval(engine: Engine, entryID: int, approved: bool) -> EntryApproval:
    """Record what staff decided about one post. A second decision replaces the first."""
    with Session(engine, expire_on_commit=False) as session:
        if session.get(Requests, entryID) is None:
            raise ValueError("There's no post with that number.")
        entryApproval = session.scalar(select(EntryApproval).where(EntryApproval.entryID == entryID))
        if entryApproval is None:
            entryApproval = EntryApproval(entryID=entryID)
            session.add(entryApproval)
        entryApproval.reviewed = True
        entryApproval.approved = bool(approved)
        session.commit()
        return entryApproval

def list_entryApprovalRequests(engine: Engine, limit: int = 50) -> list[EntryApproval]:
    """Posts still waiting for staff. The older ones first."""
    with Session(engine) as session:
        query = select(EntryApproval).where(EntryApproval.reviewed.is_(False)).order_by(EntryApproval.createdDate.asc(), EntryApproval.id.asc()).limit(limit)
        return list(session.scalars(query))

def list_approvedEntries(engine: Engine, limit: int = 50) -> list[EntryApproval]:
    """Posts staff have approved. The newest first."""
    with Session(engine) as session:
        query = select(EntryApproval).where(EntryApproval.reviewed.is_(True), EntryApproval.approved.is_(True)).order_by(EntryApproval.createdDate.desc(), EntryApproval.id.desc()).limit(limit)
        return list(session.scalars(query))
