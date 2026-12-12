import re
from pathlib import Path

import pytest
from pydantic import ValidationError

from app.validation import MAX_EMAIL, MAX_MESSAGE, MAX_NAME, NewPost, clean_text


def post(**changes):
    return NewPost(**{"kind": "thanks", "message": "Thankful for my family.", **changes})


def test_a_good_post_is_accepted_and_tidied():
    p = post(message="  Thankful   for\nmy family.  ", name="  Ana ", email=" ana@example.com ")
    assert (p.message, p.name, p.email) == ("Thankful for my family.", "Ana", "ana@example.com")


def test_name_and_email_are_optional():
    p = post()
    assert (p.name, p.email) == ("", "")


@pytest.mark.parametrize("kind", ["", "gossip", "THANKS", None, 3])
def test_only_the_three_kinds_are_allowed(kind):
    with pytest.raises(ValidationError):
        post(kind=kind)


@pytest.mark.parametrize("message", ["", "   ", "\n\t", "​​"])
def test_an_empty_message_is_refused(message):
    with pytest.raises(ValidationError, match="Write a few words first."):
        post(message=message)


def test_a_message_that_is_too_long_is_refused_not_cut_short():
    assert post(message="a" * MAX_MESSAGE).message == "a" * MAX_MESSAGE
    with pytest.raises(ValidationError, match="characters or fewer"):
        post(message="a" * (MAX_MESSAGE + 1))


def test_a_name_that_is_too_long_is_refused():
    with pytest.raises(ValidationError, match="name"):
        post(name="a" * (MAX_NAME + 1))


@pytest.mark.parametrize(
    "email",
    ["not-an-email", "a@b", "two@@example.com", "spaces in@example.com", "a@example.com, b@example.com",
     "<script>@example.com", "a" * MAX_EMAIL + "@example.com"],
)
def test_a_bad_email_is_refused(email):
    with pytest.raises(ValidationError, match="email"):
        post(email=email)


def test_wrong_types_and_unknown_fields_are_refused():
    with pytest.raises(ValidationError):
        post(message=12345)
    with pytest.raises(ValidationError):
        post(status="approved")  # a guest can't approve their own post


def test_invisible_characters_are_removed():
    # A null byte, an escape code, and a right-to-left override that could disguise the text.
    assert clean_text("Mer\x00ry\x1b[31m Christ‮mas") == "Merry[31m Christmas"


def test_emoji_made_of_joined_parts_survive():
    family = "\U0001f468\u200d\U0001f469\u200d\U0001f467"
    assert clean_text(f"Thankful for {family}") == f"Thankful for {family}"


def test_html_is_kept_as_plain_text():
    # Nothing is stripped or "cleaned" here: React shows it as text, never as HTML.
    assert post(message="<b>Joy</b> to the world").message == "<b>Joy</b> to the world"


def test_the_browser_and_the_server_agree_on_the_limits():
    api = (Path(__file__).parent.parent / "web" / "src" / "api.ts").read_text()
    limits = dict(re.findall(r"export const (MAX_\w+) = (\d+);", api))
    assert limits == {"MAX_MESSAGE": str(MAX_MESSAGE), "MAX_NAME": str(MAX_NAME), "MAX_EMAIL": str(MAX_EMAIL)}
