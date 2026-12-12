"""Planning Center client. Talks to the Practice Planning Center by default; point PCO_BASE_URL,
PCO_APP_ID and PCO_SECRET at real PCO (your own Personal Access Token) to switch.
Guide: PCO.md
"""

import base64
import json
import os
import time
import urllib.error
import urllib.request


def pco_get(path: str) -> dict:
    """GET a PCO path such as "/people/v2/people?per_page=10". Raises on errors."""
    base = os.environ.get("PCO_BASE_URL", "http://127.0.0.1:4010")
    app_id = os.environ.get("PCO_APP_ID", "pco_practice_app")
    secret = os.environ.get("PCO_SECRET", "pco_practice_secret")
    token = base64.b64encode(f"{app_id}:{secret}".encode()).decode()
    req = urllib.request.Request(
        base + path,
        headers={"Authorization": f"Basic {token}", "User-Agent": "launchpad-team-app"},
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as res:
            return json.load(res)
    except urllib.error.HTTPError as e:
        if e.code == 429:
            time.sleep(int(e.headers.get("Retry-After", "1")))
            return pco_get(path)
        raise RuntimeError(f"PCO {e.code} for {path}: {e.read().decode()}") from e
