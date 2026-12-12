import pytest


@pytest.fixture(autouse=True)
def no_real_ai(monkeypatch):
    """Tests never talk to a real AI service, even if your terminal has a key set."""
    for name in ("LLM_API_KEY", "LLM_BASE_URL", "LLM_MODEL"):
        monkeypatch.delenv(name, raising=False)
