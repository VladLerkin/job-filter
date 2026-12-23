"""Загрузка, кэширование и матчинг навыков по матрице скоринга."""
from datetime import date
import re
import sqlite3

from job_filter.db.connection import connect
from job_filter.db.seed_data import default_skill_matrix
from job_filter.repositories import skills_repo

_MATRIX_CACHE: dict | None = None


def invalidate_matrix_cache() -> None:
    global _MATRIX_CACHE
    _MATRIX_CACHE = None


DEFAULT_RECENCY_CONFIG: dict = {
    "enabled": True,
    "tiers": [
        {"max_years_ago": 2, "multiplier": 1.0},
        {"max_years_ago": 5, "multiplier": 0.7},
        {"max_years_ago": 8, "multiplier": 0.45},
    ],
    "older_multiplier": 0.25,
}


def normalize_recency_config(raw: dict | None) -> dict:
    """Нормализует пользовательскую конфигурацию затухания навыков по давности."""
    if not isinstance(raw, dict):
        return {
            "enabled": DEFAULT_RECENCY_CONFIG["enabled"],
            "tiers": [dict(t) for t in DEFAULT_RECENCY_CONFIG["tiers"]],
            "older_multiplier": DEFAULT_RECENCY_CONFIG["older_multiplier"],
        }
    enabled = bool(raw.get("enabled", True))
    raw_tiers = raw.get("tiers")
    tiers: list[dict] = []
    if isinstance(raw_tiers, list):
        for item in raw_tiers:
            if not isinstance(item, dict):
                continue
            try:
                max_y = max(0, int(item.get("max_years_ago", 0)))
                mult = max(0.0, min(2.0, float(item.get("multiplier", 1.0))))
                tiers.append({"max_years_ago": max_y, "multiplier": round(mult, 2)})
            except (TypeError, ValueError):
                continue
    if not tiers:
        tiers = [dict(t) for t in DEFAULT_RECENCY_CONFIG["tiers"]]
    else:
        tiers.sort(key=lambda t: t["max_years_ago"])
    try:
        older_mult = max(0.0, min(2.0, float(raw.get("older_multiplier", DEFAULT_RECENCY_CONFIG["older_multiplier"]))))
    except (TypeError, ValueError):
        older_mult = DEFAULT_RECENCY_CONFIG["older_multiplier"]
    return {
        "enabled": enabled,
        "tiers": tiers,
        "older_multiplier": round(older_mult, 2),
    }


def calculate_recency_multiplier(
    last_used_year: int | None,
    current_year: int | None = None,
    recency_config: dict | None = None,
) -> float:
    """Коэффициент актуальности навыка по году последнего использования и конфигурации порогов."""
    if last_used_year is None:
        return 1.0
    cfg = normalize_recency_config(recency_config)
    if not cfg.get("enabled", True):
        return 1.0
    ref_year = current_year if current_year is not None else date.today().year
    gap = max(0, ref_year - int(last_used_year))
    for tier in cfg["tiers"]:
        if gap <= int(tier["max_years_ago"]):
            return float(tier["multiplier"])
    return float(cfg["older_multiplier"])


def calculate_skill_points(
    years: float,
    multiplier: float,
    max_points: int,
    last_used_year: int | None = None,
    current_year: int | None = None,
    recency_config: dict | None = None,
) -> int:
    """Единая формула расчёта весовых баллов навыка по стажу, множителю, актуальности и потолку категории."""
    if multiplier < 0 or max_points < 0:
        return int(max_points)
    recency = calculate_recency_multiplier(
        last_used_year, current_year=current_year, recency_config=recency_config
    )
    return int(min(round(float(years) * float(multiplier) * recency), int(max_points)))


def get_skill_matrix(conn: sqlite3.Connection | None = None) -> dict:
    global _MATRIX_CACHE
    if _MATRIX_CACHE is not None and conn is None:
        return _MATRIX_CACHE

    should_close = False
    db_conn = conn
    if db_conn is None:
        try:
            db_conn = connect()
            should_close = True
        except Exception:
            return default_skill_matrix()

    try:
        data = skills_repo.get_matrix(db_conn)
        if data and data.get("categories"):
            _MATRIX_CACHE = data
            return data
    except Exception:
        pass
    finally:
        if should_close and db_conn:
            db_conn.close()

    return default_skill_matrix()


def extract_candidate_aliases(matrix: dict) -> set[str]:
    """Извлекает множество всех нормализованных алиасов кандидата из категорий с неотрицательным множителем."""
    categories = matrix.get("categories", [])
    skills = matrix.get("skills", [])
    skills_by_cat: dict[str, list[dict]] = {}
    for s in skills:
        skills_by_cat.setdefault(s["category_id"], []).append(s)

    candidate_aliases: set[str] = set()
    for cat in categories:
        if float(cat.get("multiplier", 1.0)) >= 0:
            for s in skills_by_cat.get(cat["category_id"], []):
                candidate_aliases.add(s["name"].strip().lower())
                for a in s.get("aliases", []):
                    if a and a.strip():
                        candidate_aliases.add(a.strip().lower())

    if not candidate_aliases:
        fallback = default_skill_matrix()
        for s in fallback["skills"]:
            candidate_aliases.add(s["name"].strip().lower())
            for a in s.get("aliases", []):
                if a and a.strip():
                    candidate_aliases.add(a.strip().lower())

    return candidate_aliases


def skill_matches_candidate(skill: str, candidate_aliases: set[str]) -> bool:
    s = skill.strip().lower()
    if not s:
        return True
    if s in candidate_aliases:
        return True
    # Проверка вхождения границ слов (например "Spring Boot 3" -> "spring boot", "AWS Lambda" -> "aws")
    for cand in candidate_aliases:
        if len(cand) >= 3 and re.search(r"\b" + re.escape(cand) + r"\b", s):
            return True
    return False

