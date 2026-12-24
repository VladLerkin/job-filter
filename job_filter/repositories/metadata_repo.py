"""Репозиторий для таблицы app_metadata (JSON-настройки и служебные маркеры)."""
import json
import sqlite3


def get_app_metadata_json(conn: sqlite3.Connection, key: str) -> dict | None:
    row = conn.execute("SELECT value FROM app_metadata WHERE key = ?", (key,)).fetchone()
    if not row or not row[0]:
        return None
    try:
        data = json.loads(row[0])
        return data if isinstance(data, dict) else None
    except Exception:
        return None


def set_app_metadata_json(conn: sqlite3.Connection, key: str, data: dict) -> None:
    conn.execute(
        "INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?)",
        (key, json.dumps(data, ensure_ascii=False)),
    )
    conn.commit()
