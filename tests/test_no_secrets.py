"""Stops a deploy if a password, key or token has been saved in the repo.

Every deploy runs the tests first, so a secret that slips into a commit is caught before anything
goes online. Secrets belong in GitHub repo secrets, never in code.
"""

import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).parent.parent

# Each pattern is split in two so this file doesn't match itself.
SECRET_SHAPES = {
    "AWS access key": r"AKIA" + r"[0-9A-Z]{16}",
    "private key": r"-----BEGIN [A-Z ]*PRIVATE" + r" KEY-----",
    "GitHub token": r"(gh[pousr]_|github_pat_)" + r"[A-Za-z0-9_]{30,}",
    "Slack token": r"xox[baprs]-" + r"[A-Za-z0-9-]{10,}",
    "Stripe key": r"[sr]k_(live|test)_" + r"[A-Za-z0-9]{16,}",
    "Google API key": r"AIza" + r"[0-9A-Za-z_-]{35}",
    "Anthropic or OpenAI key": r"sk-(ant-|proj-)?" + r"[A-Za-z0-9_-]{32,}",
    "database address with a password": r"postgres(ql)?(\+\w+)?://[^:@/\s]+:" + r"[^@\s]{3,}@",
    "password or key written in code": r"(?i)\b(password|passwd|secret|api[_-]?key|access[_-]?key|auth[_-]?token)\b"
    + r"""\s*[:=]\s*["'][^"'\s]{8,}["']""",
}

# Made-up values used by the tests themselves.
ALLOWED = ["postgres://u:p@h:5432/d"]

# Files that should never be saved in the repo at all.
SECRET_FILES = re.compile(r"(^|/)(\.env(\..+)?|.*\.pem|.*\.key|.*\.p12|id_rsa|id_ed25519|credentials\.json)$")
SKIP = {"web/package-lock.json"}


def tracked_files() -> list[str]:
    """Every file git is saving. Falls back to walking the folder if git isn't around."""
    try:
        out = subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True, text=True, check=True).stdout
        return [line for line in out.splitlines() if line]
    except (OSError, subprocess.CalledProcessError):
        ignore = {".git", ".venv", "node_modules", "__pycache__", ".data", "static", ".pytest_cache"}
        return [
            str(p.relative_to(ROOT))
            for p in ROOT.rglob("*")
            if p.is_file() and not ignore.intersection(p.relative_to(ROOT).parts)
        ]


def test_no_secret_files_are_saved_in_the_repo():
    found = [name for name in tracked_files() if SECRET_FILES.search(name) and not name.endswith(".env.example")]
    assert found == [], f"These files look like secrets and must not be committed: {found}"


def test_no_passwords_keys_or_tokens_in_the_code():
    found = []
    for name in tracked_files():
        if name in SKIP:
            continue
        try:
            text = (ROOT / name).read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue  # pictures and other non-text files
        for allowed in ALLOWED:
            text = text.replace(allowed, "")
        for line_number, line in enumerate(text.splitlines(), start=1):
            for label, shape in SECRET_SHAPES.items():
                if re.search(shape, line):
                    found.append(f"{name}:{line_number} looks like a {label}")
    assert found == [], "Possible secrets found. Move them to GitHub repo secrets:\n" + "\n".join(found)
