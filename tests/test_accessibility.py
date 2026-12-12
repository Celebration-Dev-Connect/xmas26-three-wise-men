"""Keeps the screens usable for everyone: readable colours, and no picture without a description.

These read the files in web/src, so a change that breaks them stops the deploy.
"""

import re
from pathlib import Path

WEB = Path(__file__).parent.parent / "web" / "src"
CSS = (WEB / "style.css").read_text(encoding="utf-8")


def token(name: str) -> str:
    return re.search(rf"--{name}:\s*(#[0-9a-fA-F]{{6}})", CSS).group(1)


def rgb(colour: str) -> tuple[float, ...]:
    return tuple(int(colour[i : i + 2], 16) for i in (1, 3, 5))


def over(top: tuple, alpha: float, bottom: tuple) -> tuple[float, ...]:
    """The colour you see when `top` is painted at `alpha` over `bottom`."""
    return tuple(alpha * t + (1 - alpha) * b for t, b in zip(top, bottom))


def contrast(a: tuple, b: tuple) -> float:
    """The WCAG contrast ratio between two colours (1 = the same, 21 = black on white)."""

    def light(colour):
        parts = [v / 255 for v in colour]
        r, g, b = [v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4 for v in parts]
        return 0.2126 * r + 0.7152 * g + 0.0722 * b

    hi, lo = sorted([light(a), light(b)], reverse=True)
    return (hi + 0.05) / (lo + 0.05)


WHITE = (255, 255, 255)
NIGHT = rgb(token("night"))
# The lightest surface text sits on: the glass form, white at 9% over the page's lightest blue.
PANEL = over(WHITE, 0.09, rgb("#0d2343"))


def test_text_colours_are_readable():
    for name in ("cream", "muted", "gold"):
        for surface in (NIGHT, PANEL):
            assert contrast(rgb(token(name)), surface) >= 4.5, f"--{name} is too faint"
    assert contrast(rgb("#ffb4ab"), PANEL) >= 4.5  # error messages


def test_button_words_are_readable():
    primary = re.search(r"\.primary \{.*?\}", CSS, re.S).group(0)
    words = rgb(re.search(r"[^-]color:\s*(#[0-9a-f]{6})", primary).group(1))
    for shade in ("#ffe6a3", token("gold"), token("gold-deep")):
        assert contrast(words, rgb(shade)) >= 4.5
    approve = re.search(r"button\.approve \{.*?\}", CSS, re.S).group(0)
    for shade in re.findall(r"#[0-9a-f]{6}", approve.split("color:")[0]):
        assert contrast(WHITE, rgb(shade)) >= 4.5, f"white on {shade} is too faint"


def test_the_edges_of_text_boxes_can_be_seen():
    alpha = int(re.search(r"--field-line:\s*rgb\(255 255 255 / (\d+)%\)", CSS).group(1)) / 100
    assert contrast(over(WHITE, alpha, PANEL), PANEL) >= 3


def test_focus_ring_is_kept():
    assert re.search(r":focus-visible \{ outline: \dpx solid var\(--gold\)", CSS)
    assert contrast(rgb(token("gold")), NIGHT) >= 3


def test_reduced_motion_is_respected():
    assert "prefers-reduced-motion: reduce" in CSS


def test_every_picture_is_described_or_hidden():
    for file in WEB.rglob("*.tsx"):
        for tag in re.findall(r"<svg\s[^>]*>", file.read_text(encoding="utf-8")):
            assert 'aria-hidden="true"' in tag or ('role="img"' in tag and "aria-label=" in tag), f"{file.name}: {tag[:80]}"
        assert "<img" not in file.read_text(encoding="utf-8") or "alt=" in file.read_text(encoding="utf-8")


def test_page_says_its_language():
    page = (WEB.parent.parent / "app" / "templates" / "index.html").read_text(encoding="utf-8")
    assert '<html lang="en">' in page
