"""Tests for `job-filter import-db` migration command."""
from __future__ import annotations

import sqlite3
from pathlib import Path

from job_filter import cli, config


def _create_sample_db(path: Path, value: str, wal: bool = False) -> None:
    conn = sqlite3.connect(path)
    if wal:
        conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT)")
    conn.execute("INSERT INTO items (name) VALUES (?)", (value,))
    conn.commit()
    conn.close()


def _read_items(path: Path) -> list[str]:
    conn = sqlite3.connect(path)
    try:
        return [row[0] for row in conn.execute("SELECT name FROM items").fetchall()]
    finally:
        conn.close()


def test_import_db_copies_wal_database_and_env(tmp_path: Path, monkeypatch):
    old_dir = tmp_path / "old_repo"
    old_dir.mkdir()
    src_db = old_dir / "jobs.db"
    _create_sample_db(src_db, "migrated-job", wal=True)
    (old_dir / ".env").write_text("HIRIFY_API_KEY=secret123\n", encoding="utf-8")

    data_dir = tmp_path / "app_data"
    target_db = data_dir / "jobs.db"
    monkeypatch.setattr(config, "DATA_DIR", data_dir)
    monkeypatch.setattr(config, "DB_PATH", target_db)

    parser = cli.build_parser()
    args = parser.parse_args(["import-db", str(old_dir)])
    rc = args.func(args)

    assert rc == 0
    assert target_db.is_file()
    assert _read_items(target_db) == ["migrated-job"]
    assert (data_dir / ".env").read_text(encoding="utf-8") == "HIRIFY_API_KEY=secret123\n"


def test_import_db_backs_up_existing_database(tmp_path: Path, monkeypatch):
    src_db = tmp_path / "src" / "jobs.db"
    src_db.parent.mkdir()
    _create_sample_db(src_db, "new-data")

    data_dir = tmp_path / "dst"
    data_dir.mkdir()
    target_db = data_dir / "jobs.db"
    _create_sample_db(target_db, "old-data")

    monkeypatch.setattr(config, "DATA_DIR", data_dir)
    monkeypatch.setattr(config, "DB_PATH", target_db)

    parser = cli.build_parser()
    args = parser.parse_args(["import-db", str(src_db), "--no-env"])
    rc = args.func(args)

    assert rc == 0
    assert _read_items(target_db) == ["new-data"]
    backups = list(data_dir.glob("jobs.db.bak-*"))
    assert len(backups) == 1
    assert _read_items(backups[0]) == ["old-data"]


def test_import_db_rejects_invalid_sqlite_file(tmp_path: Path, monkeypatch):
    bad_file = tmp_path / "jobs.db"
    bad_file.write_text("not a sqlite file", encoding="utf-8")

    target_db = tmp_path / "dst" / "jobs.db"
    monkeypatch.setattr(config, "DATA_DIR", target_db.parent)
    monkeypatch.setattr(config, "DB_PATH", target_db)

    parser = cli.build_parser()
    args = parser.parse_args(["import-db", str(bad_file)])
    rc = args.func(args)

    assert rc == 1
    assert not target_db.exists()


def test_auto_update_skipped_in_source_checkout(monkeypatch):
    monkeypatch.setattr(config, "IS_SOURCE_CHECKOUT", True)
    called = False

    def fake_fetch(*_args, **_kwargs):
        nonlocal called
        called = True
        return {}

    monkeypatch.setattr(cli, "_fetch_latest_release", fake_fetch)
    args = cli.build_parser().parse_args([])
    cli._maybe_auto_update(args)
    assert called is False


def test_auto_update_fails_open_when_offline(monkeypatch):
    monkeypatch.setattr(config, "IS_SOURCE_CHECKOUT", False)
    monkeypatch.setattr(cli, "_find_uv", lambda: "/usr/local/bin/uv")

    def boom(*_args, **_kwargs):
        raise RuntimeError("offline")

    monkeypatch.setattr(cli, "_fetch_latest_release", boom)
    args = cli.build_parser().parse_args([])
    # Should not raise
    cli._maybe_auto_update(args)


def test_auto_update_installs_and_reexecs_when_newer(monkeypatch):
    monkeypatch.setattr(config, "IS_SOURCE_CHECKOUT", False)
    monkeypatch.setattr(config, "APP_VERSION", "2.1.3")
    monkeypatch.setattr(cli, "_find_uv", lambda: "/usr/local/bin/uv")
    monkeypatch.delenv("JOB_FILTER_SKIP_AUTO_UPDATE", raising=False)
    monkeypatch.delenv("JOB_FILTER_NO_AUTO_UPDATE", raising=False)
    monkeypatch.setattr(
        cli,
        "_fetch_latest_release",
        lambda *_a, **_kw: {
            "tag_name": "v2.2.0",
            "assets": [
                {
                    "name": "job_filter-2.2.0-py3-none-any.whl",
                    "browser_download_url": "https://example.com/job_filter-2.2.0-py3-none-any.whl",
                }
            ],
        },
    )

    installed_cmds = []

    class FakeProc:
        returncode = 0

    def fake_run(cmd, **_kw):
        installed_cmds.append(cmd)
        return FakeProc()

    reexec_calls = []

    def fake_execve(exe, argv, env):
        reexec_calls.append((exe, argv, env.get("JOB_FILTER_SKIP_AUTO_UPDATE")))

    monkeypatch.setattr(cli.subprocess, "run", fake_run)
    monkeypatch.setattr(cli.shutil, "which", lambda _name: "/Users/test/.local/bin/job-filter")
    monkeypatch.setattr(cli.sys, "platform", "darwin")
    monkeypatch.setattr(cli.os, "execve", fake_execve)

    args = cli.build_parser().parse_args([])
    cli._maybe_auto_update(args)

    assert installed_cmds == [
        ["/usr/local/bin/uv", "tool", "install", "--force", "https://example.com/job_filter-2.2.0-py3-none-any.whl"]
    ]
    assert len(reexec_calls) == 1
    assert reexec_calls[0][0] == "/Users/test/.local/bin/job-filter"
    assert reexec_calls[0][2] == "1"


def test_install_shortcut_macos(tmp_path: Path, monkeypatch):
    monkeypatch.setattr(cli.sys, "platform", "darwin")
    monkeypatch.setattr(cli.Path, "home", classmethod(lambda cls: tmp_path))
    monkeypatch.setattr(cli.shutil, "which", lambda _name: "/Users/test/.local/bin/job-filter")

    args = cli.build_parser().parse_args(["install-shortcut", "--dir", str(tmp_path)])
    rc = args.func(args)

    assert rc == 0
    shortcut = tmp_path / "Job Filter.command"
    assert shortcut.is_file()
    content = shortcut.read_text(encoding="utf-8")
    assert '"/Users/test/.local/bin/job-filter"' in content
    assert (shortcut.stat().st_mode & 0o111) != 0


def test_install_shortcut_windows_fallback_bat(tmp_path: Path, monkeypatch):
    monkeypatch.setattr(cli.sys, "platform", "win32")
    monkeypatch.setattr(cli.Path, "home", classmethod(lambda cls: tmp_path))
    monkeypatch.setattr(cli.shutil, "which", lambda _name: r"C:\Users\test\.local\bin\job-filter.exe")

    class FakeProc:
        returncode = 1

    monkeypatch.setattr(cli.subprocess, "run", lambda *_a, **_kw: FakeProc())

    args = cli.build_parser().parse_args(["install-shortcut", "--dir", str(tmp_path)])
    rc = args.func(args)

    assert rc == 0
    shortcut = tmp_path / "Job Filter.bat"
    assert shortcut.is_file()
    content = shortcut.read_text(encoding="utf-8")
    assert r'"C:\Users\test\.local\bin\job-filter.exe"' in content


def test_resolve_current_executable_prefers_uv_bin_over_stale_path(tmp_path: Path, monkeypatch):
    monkeypatch.setattr(cli.sys, "platform", "win32")
    monkeypatch.setattr(cli.sys, "argv", ["pytest"])
    monkeypatch.setattr(cli.Path, "home", classmethod(lambda cls: tmp_path))
    uv_bin = tmp_path / ".local" / "bin" / "job-filter.exe"
    uv_bin.parent.mkdir(parents=True)
    uv_bin.write_text("stub", encoding="utf-8")
    monkeypatch.setattr(cli.shutil, "which", lambda _name: r"C:\OldPython\Scripts\job-filter.exe")

    assert cli._resolve_current_executable() == str(uv_bin)
