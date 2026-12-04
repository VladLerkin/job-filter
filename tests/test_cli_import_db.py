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
