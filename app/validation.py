"""Checks everything a guest sends before the app trusts it.

The browser checks the same things (web/src/validation.ts) so guests see problems straight away,
but a browser can be bypassed, so the server must check again. A route that takes a new post only
needs to declare `post: NewPost`: FastAPI then refuses bad input with a 422 and a clear message.
"""

import re
import unicodedata
from typing import Literal

from pydantic import BaseModel, ConfigDict, field_validator

# Keep these the same as web/src/api.ts (tests/test_validation.py checks that they match).
MAX_MESSAGE = 140
MAX_NAME = 30
MAX_EMAIL = 254

Kind = Literal["thanks", "praise", "prayer"]

_EMAIL = re.compile(r"^[^\s@<>\"',;]+@[^\s@<>\"',;]+\.[^\s@<>\"',;]{2,}$")


def clean_text(text: str) -> str:
    """Tidy typed text: drop invisible control characters and squeeze runs of spaces and newlines.

    Control characters (and things like right-to-left overrides) can break a display or hide
    what a message really says, so they never reach the database or the big screen.
    """
    visible = "".join(
        " " if ch.isspace() else ch
        for ch in unicodedata.normalize("NFC", text)
        # U+200D joins emoji such as family or flag emoji into one picture, so it stays.
        if ch.isspace() or ch == "\u200d" or unicodedata.category(ch) not in ("Cc", "Cf", "Cs", "Co", "Cn")
    )
    return " ".join(visible.split())


class NewPost(BaseModel):
    """A praise, thanks or prayer a guest wants to hang on the tree."""

    # Refuse fields we don't know about, and never quietly turn a number into text.
    model_config = ConfigDict(extra="forbid", strict=True)

    kind: Kind
    message: str
    name: str = ""
    email: str = ""

    @field_validator("message")
    @classmethod
    def _message(cls, value: str) -> str:
        value = clean_text(value)
        if not value:
            raise ValueError("Write a few words first.")
        if len(value) > MAX_MESSAGE:
            raise ValueError(f"Keep it to {MAX_MESSAGE} characters or fewer.")
        return value

    @field_validator("name")
    @classmethod
    def _name(cls, value: str) -> str:
        value = clean_text(value)
        if len(value) > MAX_NAME:
            raise ValueError(f"Keep your name to {MAX_NAME} characters or fewer.")
        return value

    @field_validator("email")
    @classmethod
    def _email(cls, value: str) -> str:
        value = clean_text(value)
        if not value:
            return ""
        if len(value) > MAX_EMAIL or not _EMAIL.fullmatch(value):
            raise ValueError("That email address doesn't look right.")
        return value
