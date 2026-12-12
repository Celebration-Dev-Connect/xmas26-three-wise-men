import os

from app import env


def test_env_file_fills_in_missing_settings_only(tmp_path, monkeypatch):
    monkeypatch.delitem(env.sys.modules, "pytest")  # the loader stays out of the way in tests
    monkeypatch.setenv("ALREADY_SET", "from-terminal")
    monkeypatch.delenv("FROM_FILE", raising=False)
    monkeypatch.delenv("EMPTY_ONE", raising=False)
    file = tmp_path / ".env"
    file.write_text('# a comment\nFROM_FILE="hello there"\nALREADY_SET=from-file\nEMPTY_ONE=\nnot a setting\n')
    env.load_env_file(file)
    try:
        assert os.environ["FROM_FILE"] == "hello there"
        assert os.environ["ALREADY_SET"] == "from-terminal"
        assert "EMPTY_ONE" not in os.environ
    finally:
        os.environ.pop("FROM_FILE", None)


def test_no_env_file_is_fine(tmp_path):
    env.load_env_file(tmp_path / "missing.env")
