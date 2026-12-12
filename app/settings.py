"""Switches staff can flip for every screen at once. So far there is one: the falling snow.

Each switch is one row in the settings table. A switch nobody has touched uses its default.
"""

from sqlalchemy import Engine, String
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.db import Base

# name → what it is until staff change it
DEFAULTS = {"snow": True}


class Setting(Base):
    __tablename__ = "settings"

    name: Mapped[str] = mapped_column(String(40), primary_key=True)
    value: Mapped[str] = mapped_column(String(40))


def read_settings(engine: Engine) -> dict[str, bool]:
    with Session(engine) as session:
        saved = {row.name: row.value == "on" for row in session.query(Setting)}
    return {name: saved.get(name, default) for name, default in DEFAULTS.items()}


def save_setting(engine: Engine, name: str, on: bool) -> dict[str, bool]:
    with Session(engine) as session:
        session.merge(Setting(name=name, value="on" if on else "off"))
        session.commit()
    return read_settings(engine)
