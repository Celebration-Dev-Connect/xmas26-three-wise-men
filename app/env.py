"""Reads settings from a .env file on your laptop, so keys don't have to be typed each time.

Copy .env.example to .env and fill it in. .env is never saved to GitHub (see .gitignore) and
never goes into the deployed app: there, settings come from the Launchpad and repo secrets.
"""

import os
import sys
from pathlib import Path


def load_env_file(path: Path = Path(".env")) -> None:
    """Set each NAME=value line as a setting, unless that setting is already set."""
    if "pytest" in sys.modules or not path.is_file():
        return  # tests always run with their own settings
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        name, value = line.split("=", 1)
        name, value = name.strip().removeprefix("export ").strip(), value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        if name and value:
            os.environ.setdefault(name, value)
