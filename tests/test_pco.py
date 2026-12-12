"""Starts the Practice Planning Center with this repo's pco-data/ and checks the client.
A broken pco-data/ fails here, so it fails the deploy before going live."""

import os
import re
import shutil
import subprocess
from pathlib import Path

import pytest

from app.pco import pco_get

ROOT = Path(__file__).resolve().parent.parent
CMD = os.environ.get("PCO_PRACTICE_CMD", "npx -y github:Celebration-Dev-Connect/pco-practice-api")


@pytest.fixture(scope="module")
def stand_in():
    if not shutil.which(CMD.split()[0]):
        pytest.skip(f"{CMD.split()[0]} isn't installed; the deploy's test runner has it")
    proc = subprocess.Popen(
        f"{CMD} --data pco-data --port 0",
        shell=True,
        cwd=ROOT,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )
    output = ""
    for line in proc.stdout:
        output += line
        m = re.search(r"on (http://\S+)", line)
        if m:
            os.environ["PCO_BASE_URL"] = m.group(1)
            break
    else:
        raise RuntimeError(f"The Practice Planning Center didn't start:\n{output}")
    yield
    proc.terminate()


def test_lists_people_in_pco_layout(stand_in):
    res = pco_get("/people/v2/people?per_page=5")
    assert len(res["data"]) > 0
    assert res["data"][0]["type"] == "Person"
    assert isinstance(res["data"][0]["id"], str)
    assert res["meta"]["total_count"] > 0
