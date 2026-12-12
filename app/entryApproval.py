from sqlalchemy import Engine, select
from sqlalchemy.orm import Session

from app.db import EntryApproval

def add_entryApproval(engine: Engine, approved: bool) -> EntryApproval:
    reviewed = reviewed
    approved = approved or False
    with Session(engine, expire_on_commit=False) as session:
        entryApproval = EntryApproval(reviewed=1, approved=approved)
        session.add(entryApproval)
        session.commit()
        return entryApproval

def list_entryApprovalRequests(engine: Engine, limit: int = 50) -> list[EntryApproval]:
    """The older entry approvals first."""
    with Session(engine) as session:
        query = select(EntryApproval).where(reviewed=0).order_by(EntryApproval.created_at.asc(), EntryApproval.id.asc()).limit(limit)
        return list(session.scalars(query))

def list_approvedEntries(engine: Engine, limit: int = 50) -> list[EntryApproval]:
    """The newest entry approvals first."""
    with Session(engine) as session:
        query = select(EntryApproval).where(reviewed=1).order_by(EntryApproval.created_at.desc(), EntryApproval.id.desc()).limit(limit)
        return list(session.scalars(query))
