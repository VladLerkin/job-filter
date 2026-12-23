"""Сервис обработки резюме: извлечение текста из PDF, вычисление diff навыков и применение изменений."""
import io
import json
import logging
import re
import sqlite3
from pypdf import PdfReader

from job_filter.db.seed_data import DEFAULT_SKILL_CATEGORIES
from job_filter.models.cv import ParsedCVResult, ParsedSkillItem
from job_filter.repositories import candidate_repo, skills_repo
from job_filter.scoring.matrix import calculate_skill_points, invalidate_matrix_cache

logger = logging.getLogger(__name__)


def get_effective_categories(categories: list[dict] | None = None) -> list[dict]:
    """
    Возвращает объединённый список категорий: существующие категории дополняются
    стандартными из DEFAULT_SKILL_CATEGORIES, сохраняя пользовательские настройки.
    """
    merged: dict[str, dict] = {c["category_id"]: dict(c) for c in DEFAULT_SKILL_CATEGORIES}
    if categories:
        for c in categories:
            merged[c["category_id"]] = dict(c)
    return sorted(merged.values(), key=lambda c: (c.get("sort_order", 99), c.get("category_id", "")))


def extract_text_from_pdf_bytes(pdf_bytes: bytes) -> str:
    """Извлекает и нормализует текстовый слой из переданного PDF файла."""
    try:
        reader = PdfReader(io.BytesIO(pdf_bytes))
    except Exception as e:
        raise ValueError(f"Не удалось открыть PDF файл: {e}")

    pages_text = []
    for idx, page in enumerate(reader.pages):
        try:
            text = page.extract_text() or ""
            if text.strip():
                pages_text.append(text.strip())
        except Exception:
            continue

    combined = "\n\n".join(pages_text)
    combined = re.sub(r"(\w+)-\n(\w+)", r"\1\2", combined)
    combined = re.sub(r"[ \t]+", " ", combined)

    if len(combined.strip()) < 50:
        raise ValueError(
            "В PDF-файле не обнаружен текстовый слой (возможно, это отсканированный документ или изображение). "
            "Пожалуйста, загрузите PDF с текстовым слоем или скопируйте текст вручную."
        )
    return combined.strip()


def compute_skills_diff(
    extracted_skills: list[ParsedSkillItem],
    existing_skills: list[dict],
    categories: list[dict],
    recency_config: dict | None = None,
) -> list[dict]:
    """
    Сравнивает извлеченные ИИ навыки с существующими в базе данными candidate_skills.
    Возвращает структурированный diff для модального окна подтверждения в UI.
    """
    effective_cats = get_effective_categories(categories)
    cat_map = {c["category_id"]: c for c in effective_cats}
    default_cat_id = "core_backend" if "core_backend" in cat_map else (categories[0]["category_id"] if categories else "core_backend")

    exist_map = {s["skill_id"]: s for s in existing_skills}
    seen_skill_ids = set()

    diff_list = []

    for es in extracted_skills:
        sid = es.skill_id.strip().lower()
        if not sid:
            continue
        seen_skill_ids.add(sid)

        cid = es.category_id.strip().lower()
        if cid not in cat_map:
            cid = default_cat_id
        cat = cat_map.get(cid, {})
        mult = float(cat.get("multiplier", 2.0))
        max_p = int(cat.get("max_points", 20))

        # Вычисляем предварительные баллы скоринга (с учётом актуальности навыка)
        new_points = calculate_skill_points(
            es.years_experience,
            mult,
            max_p,
            last_used_year=es.last_used_year,
            recency_config=recency_config,
        )

        if sid in exist_map:
            existing = exist_map[sid]
            old_years = float(existing.get("years_experience", 0.0))
            old_points = int(existing.get("weight_points", 0))
            old_cat_id = existing.get("category_id", cid)
            old_last_used_year = existing.get("last_used_year")
            is_changed = (
                (abs(old_years - es.years_experience) >= 0.25)
                or (old_points != new_points)
                or (old_cat_id != cid)
                or (es.last_used_year is not None and old_last_used_year != es.last_used_year)
            )

            diff_list.append({
                "skill_id": sid,
                "name": es.name,
                "category_id": cid,
                "category_title": cat.get("title", cid),
                "status": "updated" if is_changed else "unchanged",
                "selected": is_changed,
                "old_years": old_years,
                "new_years": es.years_experience,
                "old_points": old_points,
                "new_points": new_points,
                "old_last_used_year": old_last_used_year,
                "new_last_used_year": es.last_used_year,
                "is_primary": es.is_primary,
                "aliases": es.aliases or [sid],
            })
        else:
            diff_list.append({
                "skill_id": sid,
                "name": es.name,
                "category_id": cid,
                "category_title": cat.get("title", cid),
                "status": "new",
                "selected": True,
                "old_years": 0.0,
                "new_years": es.years_experience,
                "old_points": 0,
                "new_points": new_points,
                "old_last_used_year": None,
                "new_last_used_year": es.last_used_year,
                "is_primary": es.is_primary,
                "aliases": es.aliases or [sid],
            })

    status_order = {"new": 0, "updated": 1, "unchanged": 2}
    diff_list.sort(key=lambda x: (status_order.get(x["status"], 9), -x["new_points"], x["name"]))

    return diff_list


def apply_cv_analysis(
    conn: sqlite3.Connection,
    update_cv_text: bool,
    structured_cv: str,
    update_profile_text: bool,
    candidate_summary: str,
    apply_skills: bool,
    skills_to_apply: list[dict],
) -> tuple[int, bool]:
    """
    Применяет подтверждённые изменения из CV в базу candidate_settings и candidate_skills.
    Возвращает (skills_applied_count, cv_updated).
    """
    cv_updated = False
    if update_cv_text and structured_cv:
        current = candidate_repo.get_settings(conn)
        profile_text = current.get("profile_text", "")
        if update_profile_text and candidate_summary:
            if profile_text:
                profile_text = f"{candidate_summary}\n\n{profile_text}"
            else:
                profile_text = candidate_summary
        candidate_repo.save_settings(conn, profile_text=profile_text, cv_text=structured_cv)
        cv_updated = True

    skills_applied = 0
    if apply_skills and skills_to_apply:
        default_cats_by_id = {c["category_id"]: c for c in DEFAULT_SKILL_CATEGORIES}
        recency_cfg = skills_repo.get_recency_config(conn)

        for s in skills_to_apply:
            sid = s.get("skill_id", "").strip().lower()
            cid = s.get("category_id", "").strip().lower()
            name = s.get("name", "").strip()
            raw_years = s.get("years_experience")
            if raw_years is None:
                raw_years = s.get("new_years", 0.0)
            years = float(raw_years or 0.0)
            raw_pts = s.get("weight_points")
            if raw_pts is None:
                raw_pts = s.get("new_points")
            pts = int(raw_pts) if raw_pts is not None else None
            raw_last_year = s.get("last_used_year")
            if raw_last_year is None:
                raw_last_year = s.get("new_last_used_year")
            last_used_year = int(raw_last_year) if raw_last_year is not None and str(raw_last_year).strip() != "" else None
            is_prim = bool(s.get("is_primary", False))
            aliases = s.get("aliases", [])
            if sid and name and cid:
                if not skills_repo.get_category(conn, cid):
                    def_cat = default_cats_by_id.get(cid)
                    if def_cat:
                        skills_repo.upsert_category(
                            conn,
                            category_id=cid,
                            title=def_cat["title"],
                            multiplier=float(def_cat["multiplier"]),
                            max_points=int(def_cat["max_points"]),
                            sort_order=int(def_cat.get("sort_order", 99)),
                        )
                    else:
                        skills_repo.upsert_category(
                            conn,
                            category_id=cid,
                            title=cid.replace("_", " ").title(),
                            multiplier=2.0,
                            max_points=20,
                            sort_order=99,
                        )

                cat = skills_repo.get_category(conn, cid)
                if cat:
                    m = float(cat["multiplier"])
                    max_p = int(cat["max_points"])
                    calc_pts = calculate_skill_points(
                        years, m, max_p, last_used_year=last_used_year, recency_config=recency_cfg
                    )
                    pts = calc_pts if (pts is None or m < 0) else min(pts, max_p)
                elif pts is None:
                    pts = int(years * 2)

                aliases_list = [a.strip().lower() for a in aliases if a and a.strip()]
                if name.lower() not in aliases_list:
                    aliases_list.append(name.lower())

                skills_repo.upsert_skill(
                    conn,
                    skill_id=sid,
                    category_id=cid,
                    name=name,
                    years_experience=years,
                    weight_points=pts,
                    is_primary=is_prim,
                    aliases=aliases_list,
                    last_used_year=last_used_year,
                )
                skills_applied += 1
        invalidate_matrix_cache()

    conn.commit()
    return skills_applied, cv_updated

