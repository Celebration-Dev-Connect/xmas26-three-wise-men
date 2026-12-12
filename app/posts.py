"""The posts guests hang on the tree, saved in David's tables (app/db.py):

  users          who wrote it: name and email, both optional
  requestType    the three kinds: thanks, praise, prayer
  requests       the post itself: its words, its writer and its kind
  entryApproval  what staff decided about it
  postReview     what the AI helper thought of it (app/moderation.py), if it was asked

A post's status comes from its entryApproval row:
  not reviewed yet            → "pending"   (waiting for staff)
  reviewed and approved       → "approved"  (on the tree)
  reviewed and not approved   → "rejected"  (removed)
"""

from datetime import timezone

from sqlalchemy import Engine, select
from sqlalchemy.orm import Session

from app.db import EntryApproval, Requests, RequestType, Users
from app.moderation import PostReview
from app.validation import NewPost

KINDS = ("thanks", "praise", "prayer")
STATUSES = ("pending", "approved", "rejected")


def ensure_kinds(engine: Engine) -> None:
    """Make sure the requestType table holds the three kinds. Safe to run on every start."""
    with Session(engine) as session:
        have = set(session.scalars(select(RequestType.type)))
        session.add_all(RequestType(type=kind) for kind in KINDS if kind not in have)
        session.commit()


def _status(approval: EntryApproval | None) -> str:
    if approval is None or not approval.reviewed:
        return "pending"
    return "approved" if approval.approved else "rejected"


def _as_post(
    request: Requests, user: Users, kind: str, approval: EntryApproval | None, with_email: bool, review: PostReview | None = None
) -> dict:
    # Times are saved in UTC. SQLite hands them back without saying so; add it, or browsers
    # would read them as local time and show the wrong hour.
    created = request.createdDate
    if created.tzinfo is None:
        created = created.replace(tzinfo=timezone.utc)
    post = {
        "id": request.id,
        "kind": kind,
        "message": request.request,
        "name": user.name,
        "status": _status(approval),
        "createdAt": created.isoformat(),
    }
    if with_email and user.email:
        post["email"] = user.email  # staff only: never sent to the big screen
    if with_email and review is not None:
        post["review"] = {"flag": review.flag, "reason": review.reason}  # staff only too
    return post


def _query():
    return (
        select(Requests, Users, RequestType.type, EntryApproval, PostReview)
        .join(Users, Users.id == Requests.userID)
        .join(RequestType, RequestType.id == Requests.requestTypeID)
        .outerjoin(EntryApproval, EntryApproval.entryID == Requests.id)
        .outerjoin(PostReview, PostReview.entryID == Requests.id)
    )


def add_post(engine: Engine, new: NewPost) -> dict:
    """Save a new post. It waits for staff ("pending") before it can appear on the tree."""
    with Session(engine, expire_on_commit=False) as session:
        kind_id = session.scalar(select(RequestType.id).where(RequestType.type == new.kind))
        # We don't keep the guest's IP address: it is personal data and nothing here needs it.
        user = Users(name=new.name, email=new.email, ip="")
        session.add(user)
        session.flush()
        request = Requests(userID=user.id, requestTypeID=kind_id, request=new.message)
        session.add(request)
        session.flush()
        approval = EntryApproval(entryID=request.id, reviewed=False, approved=False)
        session.add(approval)
        session.commit()
        return _as_post(request, user, new.kind, approval, with_email=False)


def list_approved(engine: Engine, limit: int = 600) -> list[dict]:
    """What the big screen shows: approved posts, oldest first, without emails."""
    with Session(engine) as session:
        rows = session.execute(
            _query()
            .where(EntryApproval.reviewed.is_(True), EntryApproval.approved.is_(True))
            .order_by(Requests.id.desc())
            .limit(limit)  # a very full tree keeps its newest posts
        ).all()
        return [_as_post(r, u, kind, a, with_email=False) for r, u, kind, a, _ in reversed(rows)]


def list_all(engine: Engine, limit: int = 1000) -> list[dict]:
    """What staff see: every post, newest first, with emails."""
    with Session(engine) as session:
        rows = session.execute(_query().order_by(Requests.id.desc()).limit(limit)).all()
        return [_as_post(r, u, kind, a, with_email=True, review=review) for r, u, kind, a, review in rows]


def set_status(engine: Engine, post_id: int, status: str) -> dict | None:
    """Record what staff decided. Returns the updated post, or None if there is no such post."""
    with Session(engine, expire_on_commit=False) as session:
        row = session.execute(_query().where(Requests.id == post_id)).first()
        if row is None:
            return None
        request, user, kind, approval, review = row
        if approval is None:
            approval = EntryApproval(entryID=request.id)
            session.add(approval)
        approval.reviewed = status != "pending"
        approval.approved = status == "approved"
        session.commit()
        return _as_post(request, user, kind, approval, with_email=True, review=review)


def approve_passed(engine: Engine, post_ids: list[int]) -> list[int]:
    """Put several posts on the tree at once: the ones staff ask for that are still waiting AND
    that the AI helper read and did not flag. Anything flagged, or never read by the AI, is
    left waiting for a person to decide. Returns the numbers of the posts it approved."""
    if not post_ids:
        return []
    with Session(engine) as session:
        rows = session.execute(
            select(Requests.id, EntryApproval)
            .join(PostReview, PostReview.entryID == Requests.id)
            .outerjoin(EntryApproval, EntryApproval.entryID == Requests.id)
            .where(Requests.id.in_(post_ids), PostReview.flag.is_(False))
            .order_by(Requests.id)
        ).all()
        approved = []
        for post_id, approval in rows:
            if approval is not None and approval.reviewed:
                continue  # staff already decided this one
            if approval is None:
                approval = EntryApproval(entryID=post_id)
                session.add(approval)
            approval.reviewed = True
            approval.approved = True
            approved.append(post_id)
        session.commit()
        return approved
