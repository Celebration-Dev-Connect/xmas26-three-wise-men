from sqlalchemy import Engine, select
from sqlalchemy.orm import Session

from app.db import Users

MAX_NAME = 100
MAX_EMAIL = 150
MAX_IP = 45

def add_user(engine: Engine, name: str, email: str, ip: str) -> Users:
    name = name.strip()[:MAX_NAME] or "Anonymous"
    email = email.strip()[:MAX_EMAIL]
    ip = ip.strip()[:MAX_IP]
    with Session(engine, expire_on_commit=False) as session:
        users = Users(name=name, email=email, ip=ip)
        session.add(users)
        session.commit()
        return users

def list_users(engine: Engine, limit: int = 100) -> list[Users]:
    with Session(engine) as session:
        query = select(Users).order_by(Users.createdDate.desc(), Users.id.desc()).limit(limit)
        return list(session.scalars(query))
        