"""Finds the browser files (JavaScript and CSS) that the Node build in web/ produces.

`npm run build` in web/ writes them to app/static, with a manifest listing their names. If that
folder isn't there (you haven't built yet, or you're running the tests), the page simply loads
without them.
"""

import json
from pathlib import Path

STATIC_DIR = Path(__file__).parent / "static"
ENTRY = "src/main.tsx"


def built_assets(static_dir: Path = STATIC_DIR) -> dict[str, list[str]]:
    """The URLs of the built script and stylesheets, or empty lists if nothing is built."""
    try:
        entry = json.loads((static_dir / ".vite" / "manifest.json").read_text())[ENTRY]
    except (OSError, ValueError, KeyError):
        return {"scripts": [], "styles": []}
    return {
        "scripts": [f"/static/{entry['file']}"],
        "styles": [f"/static/{name}" for name in entry.get("css", [])],
    }
