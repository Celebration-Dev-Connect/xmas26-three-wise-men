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

from sqlalchemy import Engine, and_, func, not_, or_, select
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


PER_PAGE = 20

# How each status looks in the entryApproval table (see the top of this file).
_REVIEWED = and_(EntryApproval.id.is_not(None), EntryApproval.reviewed.is_(True))
_IS = {
    "pending": not_(_REVIEWED),
    "approved": and_(_REVIEWED, EntryApproval.approved.is_(True)),
    "rejected": and_(_REVIEWED, EntryApproval.approved.is_(False)),
}
# What the AI helper said: flagged it, passed it, or never read it.
_AI = {
    "flagged": PostReview.flag.is_(True),
    "passed": PostReview.flag.is_(False),
    "unchecked": PostReview.id.is_(None),
}


def _contains(words: str):
    """Posts whose message or writer's name contains these words (any capitals)."""
    safe = words.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    pattern = f"%{safe}%"
    return or_(Requests.request.ilike(pattern, escape="\\"), Users.name.ilike(pattern, escape="\\"))


def list_for_staff(
    engine: Engine,
    status: str | None = None,
    page: int = 1,
    per_page: int = PER_PAGE,
    search: str = "",
    ai: str | None = None,
) -> dict:
    """One page of posts for the staff page, with emails and AI notes, plus the totals it needs.

    status   "pending", "approved" or "rejected"; leave out for every post
    search   only posts whose message or name contains these words
    ai       "flagged", "passed" or "unchecked": only posts the AI helper judged that way
    Waiting posts come oldest first (a queue); everything else newest first.
    """
    filters = []
    if status in _IS:
        filters.append(_IS[status])
    if search:
        filters.append(_contains(search))
    if ai in _AI:
        filters.append(_AI[ai])
    order = Requests.id.asc() if status == "pending" else Requests.id.desc()

    with Session(engine) as session:
        total = session.scalar(select(func.count()).select_from(_query().where(*filters).subquery())) or 0
        pages = max(1, -(-total // per_page))
        page = min(max(1, page), pages)  # a page that no longer exists shows the last one
        rows = session.execute(_query().where(*filters).order_by(order).limit(per_page).offset((page - 1) * per_page)).all()
        counts = {
            name: session.scalar(select(func.count()).select_from(_query().where(rule).subquery())) or 0
            for name, rule in _IS.items()
        }
        return {
            "posts": [_as_post(r, u, kind, a, with_email=True, review=review) for r, u, kind, a, review in rows],
            "total": total,  # how many posts match, across all pages
            "page": page,
            "pages": pages,
            "perPage": per_page,
            "counts": counts,  # how many posts have each status, whatever the search
        }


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
