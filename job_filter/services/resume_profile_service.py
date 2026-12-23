"""Сервис структурированного профиля резюме: расчёт стажа по навыкам, ATS-проверка и генерация Markdown."""
from __future__ import annotations

import re
import sqlite3
from datetime import date
from typing import Any

from job_filter.models.cv import ParsedSkillItem
from job_filter.models.resume_profile import PdfExportOptions, ResumeProfile
from job_filter.repositories import skills_repo
from job_filter.services import cv_service

_MONTH_NAMES = (
    "",
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
)

_MONTH_LOOKUP = {
    "jan": 1, "january": 1, "янв": 1, "январь": 1,
    "feb": 2, "february": 2, "фев": 2, "февраль": 2,
    "mar": 3, "march": 3, "мар": 3, "март": 3,
    "apr": 4, "april": 4, "апр": 4, "апрель": 4,
    "may": 5, "май": 5,
    "jun": 6, "june": 6, "июн": 6, "июнь": 6,
    "jul": 7, "july": 7, "июл": 7, "июль": 7,
    "aug": 8, "august": 8, "авг": 8, "август": 8,
    "sep": 9, "sept": 9, "september": 9, "сен": 9, "сентябрь": 9,
    "oct": 10, "october": 10, "окт": 10, "октябрь": 10,
    "nov": 11, "november": 11, "ноя": 11, "ноябрь": 11,
    "dec": 12, "december": 12, "дек": 12, "декабрь": 12,
}


def parse_year_month(value: str | None) -> int | None:
    """Преобразует дату ('YYYY-MM', 'YYYY', 'Jan 2023') в абсолютный номер месяца (year * 12 + (month - 1))."""
    if not value:
        return None
    s = value.strip()
    if not s or s.lower() in ("present", "now", "current", "настоящее время", "по настоящее время"):
        return None

    m = re.match(r"^(\d{4})-(\d{1,2})(?:-\d{1,2})?$", s)
    if m:
        year = int(m.group(1))
        month = max(1, min(12, int(m.group(2))))
        return year * 12 + (month - 1)

    m = re.match(r"^(\d{4})$", s)
    if m:
        return int(m.group(1)) * 12

    m = re.match(r"^([A-Za-zА-Яа-я]+)\.?\s+(\d{4})$", s)
    if m:
        mon = _MONTH_LOOKUP.get(m.group(1).lower())
        if mon:
            return int(m.group(2)) * 12 + (mon - 1)

    return None


def format_date_label(value: str | None, is_current: bool = False) -> str:
    """Форматирует 'YYYY-MM' в читаемый ATS-формат 'Jan 2023' или 'Present'."""
    if is_current:
        return "Present"
    if not value:
        return ""
    s = value.strip()
    if not s:
        return ""
    m = re.match(r"^(\d{4})-(\d{1,2})(?:-\d{1,2})?$", s)
    if m:
        year = int(m.group(1))
        month = max(1, min(12, int(m.group(2))))
        return f"{_MONTH_NAMES[month]} {year}"
    return s


def merge_month_intervals(intervals: list[tuple[int, int]]) -> list[tuple[int, int]]:
    """Сливает пересекающиеся и смежные интервалы месяцев [(start, end_inclusive), ...]."""
    if not intervals:
        return []
    cleaned = sorted((min(a, b), max(a, b)) for a, b in intervals)
    merged: list[tuple[int, int]] = [cleaned[0]]
    for start, end in cleaned[1:]:
        prev_start, prev_end = merged[-1]
        if start <= prev_end + 1:
            merged[-1] = (prev_start, max(prev_end, end))
        else:
            merged.append((start, end))
    return merged


def _slugify_skill(name: str) -> str:
    slug = re.sub(r"[^a-z0-9+#.\- ]+", "", name.strip().lower())
    slug = re.sub(r"[\s\-]+", "_", slug).strip("_")
    return slug or name.strip().lower()


def _build_existing_skill_lookup(existing_skills: list[dict] | None) -> dict[str, dict]:
    """Строит словарь lowercase alias/name/skill_id -> запись из candidate_skills."""
    lookup: dict[str, dict] = {}
    if not existing_skills:
        return lookup
    for s in existing_skills:
        sid = str(s.get("skill_id", "")).strip().lower()
        name = str(s.get("name", "")).strip().lower()
        if sid:
            lookup[sid] = s
        if name:
            lookup[name] = s
        for alias in s.get("aliases") or []:
            a = str(alias).strip().lower()
            if a and a not in lookup:
                lookup[a] = s
    return lookup


def calculate_skill_experience(
    profile: ResumeProfile,
    existing_skills: list[dict] | None = None,
    as_of: date | None = None,
) -> tuple[list[ParsedSkillItem], dict[str, list[str]]]:
    """
    Детерминированно рассчитывает годы опыта по каждому навыку из tech_stack
    всех мест работы (сливая пересекающиеся периоды).
    Возвращает (parsed_skills, skill_sources_map).
    """
    today = as_of or date.today()
    today_ym = today.year * 12 + (today.month - 1)
    lookup = _build_existing_skill_lookup(existing_skills)

    # skill_id -> {name, category_id, is_primary, aliases, intervals, sources}
    agg: dict[str, dict[str, Any]] = {}

    def _resolve(raw_skill: str) -> tuple[str, str, str, bool, list[str]]:
        clean = raw_skill.strip()
        key = clean.lower()
        matched = lookup.get(key) or lookup.get(_slugify_skill(clean))
        if matched:
            return (
                str(matched["skill_id"]).strip().lower(),
                str(matched.get("name") or clean),
                str(matched.get("category_id") or "core_backend"),
                bool(matched.get("is_primary", False)),
                list(matched.get("aliases") or [key]),
            )
        sid = _slugify_skill(clean)
        return sid, clean, "core_backend", False, [key]

    for exp in profile.experience:
        start_ym = parse_year_month(exp.start_date)
        end_ym = today_ym if exp.is_current else parse_year_month(exp.end_date)
        if start_ym is not None and end_ym is None:
            end_ym = today_ym
        if start_ym is not None and end_ym is not None and end_ym < start_ym:
            start_ym, end_ym = end_ym, start_ym

        source_label = f"{exp.role} @ {exp.company}".strip(" @")
        seen_in_role: set[str] = set()
        for raw_skill in exp.tech_stack:
            if not raw_skill or not raw_skill.strip():
                continue
            sid, name, cat_id, is_primary, aliases = _resolve(raw_skill)
            if sid in seen_in_role:
                continue
            seen_in_role.add(sid)
            entry = agg.setdefault(
                sid,
                {
                    "skill_id": sid,
                    "name": name,
                    "category_id": cat_id,
                    "is_primary": is_primary,
                    "aliases": list(aliases),
                    "intervals": [],
                    "sources": [],
                },
            )
            if start_ym is not None and end_ym is not None:
                entry["intervals"].append((start_ym, end_ym))
            if source_label and source_label not in entry["sources"]:
                entry["sources"].append(source_label)

    # Also include skills listed in general profile.skills that aren't in any experience tech_stack
    for raw_skill in profile.skills:
        if not raw_skill or not raw_skill.strip():
            continue
        sid, name, cat_id, is_primary, aliases = _resolve(raw_skill)
        if sid not in agg:
            existing = lookup.get(sid) or lookup.get(raw_skill.strip().lower())
            fallback_years = float(existing.get("years_experience", 0.5)) if existing else 0.5
            fallback_last_used_year = existing.get("last_used_year") if existing else None
            agg[sid] = {
                "skill_id": sid,
                "name": name,
                "category_id": cat_id,
                "is_primary": is_primary,
                "aliases": list(aliases),
                "intervals": [],
                "sources": [],
                "fallback_years": fallback_years,
                "fallback_last_used_year": fallback_last_used_year,
            }

    parsed_items: list[ParsedSkillItem] = []
    sources_map: dict[str, list[str]] = {}
    for sid, info in agg.items():
        intervals = info["intervals"]
        if intervals:
            merged = merge_month_intervals(intervals)
            total_months = sum((end - start + 1) for start, end in merged)
            years = round(max(total_months / 12.0, 0.25), 1)
            max_end_ym = max(end for _, end in merged)
            last_used_year: int | None = max_end_ym // 12
        else:
            years = round(float(info.get("fallback_years", 0.5)), 1)
            raw_fb_year = info.get("fallback_last_used_year")
            last_used_year = int(raw_fb_year) if raw_fb_year is not None else None

        parsed_items.append(
            ParsedSkillItem(
                skill_id=sid,
                name=info["name"],
                category_id=info["category_id"],
                years_experience=years,
                is_primary=info["is_primary"],
                aliases=info["aliases"],
                last_used_year=last_used_year,
            )
        )
        sources_map[sid] = info["sources"]

    return parsed_items, sources_map


def build_skills_diff_from_profile(
    conn: sqlite3.Connection,
    profile: ResumeProfile,
) -> dict[str, Any]:
    """Вычисляет diff навыков из структурированного профиля относительно candidate_skills."""
    matrix = skills_repo.get_matrix(conn)
    categories = matrix.get("categories", [])
    existing_skills = matrix.get("skills", [])
    effective_categories = cv_service.get_effective_categories(categories)

    parsed_skills, sources_map = calculate_skill_experience(profile, existing_skills=existing_skills)
    diff = cv_service.compute_skills_diff(
        parsed_skills,
        existing_skills,
        effective_categories,
        recency_config=matrix.get("recency_config"),
    )
    for item in diff:
        item["sources"] = sources_map.get(item["skill_id"], [])

    return {
        "skills_diff": diff,
        "available_categories": effective_categories,
        "total_extracted": len(parsed_skills),
    }


def run_ats_preflight_check(profile: ResumeProfile) -> dict[str, Any]:
    """
    Проверяет профиль на типовые проблемы ATS до экспорта PDF:
    - навыки из общего списка, которые не упомянуты ни в одном месте работы / проекте;
    - пустые контактные данные или summary;
    - места работы без буллитов, дат или tech_stack.
    """
    warnings: list[dict[str, Any]] = []
    score = 100

    # 1. Contact & header checks
    if not profile.personal.full_name.strip():
        warnings.append({"code": "missing_name", "severity": "error", "message": "Full name is empty."})
        score -= 15
    if not profile.personal.email.strip():
        warnings.append({"code": "missing_email", "severity": "error", "message": "Email address is missing."})
        score -= 10
    if not profile.personal.position.strip():
        warnings.append({"code": "missing_position", "severity": "warning", "message": "Target position / title is empty."})
        score -= 5
    if not profile.summary.text.strip():
        warnings.append({"code": "missing_summary", "severity": "warning", "message": "Professional summary is empty."})
        score -= 5

    # 2. Experience corpus for skill cross-check
    experience_corpus_parts: list[str] = []
    experience_tech_lower: set[str] = set()
    for exp in profile.experience:
        experience_corpus_parts.append(exp.intro or "")
        experience_corpus_parts.extend(exp.bullets or [])
        for tech in exp.tech_stack or []:
            t = tech.strip().lower()
            if t:
                experience_tech_lower.add(t)
                experience_corpus_parts.append(t)

        role_label = f"{exp.role or 'Untitled'} @ {exp.company or 'Company'}"
        if not (exp.bullets or []):
            warnings.append({
                "code": "experience_no_bullets",
                "severity": "warning",
                "message": f"No achievement bullets in '{role_label}'.",
            })
            score -= 5
        if not (exp.tech_stack or []):
            warnings.append({
                "code": "experience_no_tech_stack",
                "severity": "info",
                "message": f"No Tech Stack tags in '{role_label}' (needed for automatic skill-year calculation).",
            })
            score -= 3
        if not exp.start_date.strip():
            warnings.append({
                "code": "experience_no_dates",
                "severity": "warning",
                "message": f"Start date is missing in '{role_label}'.",
            })
            score -= 4

    for proj in profile.projects:
        experience_corpus_parts.append(proj.description or "")
        for tech in proj.tech_stack or []:
            t = tech.strip().lower()
            if t:
                experience_tech_lower.add(t)
                experience_corpus_parts.append(t)

    corpus_text = "\n".join(experience_corpus_parts).lower()

    # 3. Unbacked skills check
    unbacked_skills: list[str] = []
    for raw_skill in profile.skills:
        s = raw_skill.strip()
        if not s:
            continue
        sl = s.lower()
        if sl in experience_tech_lower:
            continue
        if re.search(rf"(?<![a-z0-9]){re.escape(sl)}(?![a-z0-9])", corpus_text):
            continue
        unbacked_skills.append(s)

    if unbacked_skills:
        ratio = len(unbacked_skills) / max(1, len(profile.skills))
        penalty = min(25, int(round(ratio * 30)))
        score -= penalty
        warnings.append({
            "code": "unbacked_skills",
            "severity": "warning",
            "message": f"{len(unbacked_skills)} skill(s) in the general Skills list never appear in Experience or Projects.",
            "items": unbacked_skills,
        })

    if not profile.export_options.include_experience_tech_stack:
        warnings.append({
            "code": "tech_stack_hidden_in_pdf",
            "severity": "info",
            "message": "Per-role Tech Stack is disabled in PDF export options; enabling it improves ATS skill-to-experience matching.",
        })

    score = max(0, min(100, score))
    return {
        "score": score,
        "warnings": warnings,
        "unbacked_skills": unbacked_skills,
        "total_skills": len([s for s in profile.skills if s.strip()]),
        "experience_count": len(profile.experience),
    }


def render_profile_markdown(
    profile: ResumeProfile,
    options: PdfExportOptions | None = None,
) -> str:
    """Генерирует чистый структурированный Markdown для candidate_settings.cv_text (LLM скоринг)."""
    opts = options or profile.export_options
    lines: list[str] = []

    p = profile.personal
    header = " — ".join(x for x in [p.full_name.strip(), p.position.strip()] if x)
    if header:
        lines.append(f"# {header}")
        lines.append("")

    contact_parts = [
        x for x in [
            p.location.strip(),
            p.relocation_note.strip(),
            p.email.strip(),
            p.phone.strip(),
            p.telegram.strip(),
            p.linkedin.strip(),
            p.github.strip(),
            p.portfolio.strip(),
        ] if x
    ]
    if contact_parts:
        lines.append(" | ".join(contact_parts))
        lines.append("")

    if opts.include_summary and (profile.summary.headline.strip() or profile.summary.text.strip()):
        lines.append("## Summary")
        if profile.summary.headline.strip():
            lines.append(f"**{profile.summary.headline.strip()}**")
            lines.append("")
        if profile.summary.text.strip():
            lines.append(profile.summary.text.strip())
            lines.append("")

    if profile.experience:
        lines.append("## Experience")
        for exp in profile.experience:
            start_lbl = format_date_label(exp.start_date)
            end_lbl = format_date_label(exp.end_date, is_current=exp.is_current)
            dates = " - ".join(x for x in [start_lbl, end_lbl] if x)
            title_line = f"### {exp.role.strip()} — {exp.company.strip()}".strip(" —")
            if dates:
                title_line += f" ({dates})"
            lines.append(title_line)
            meta = " | ".join(x for x in [exp.employment_type.strip(), exp.location.strip()] if x)
            if meta:
                lines.append(f"*{meta}*")
            if opts.include_company_description and exp.company_description.strip():
                lines.append(exp.company_description.strip())
            if exp.intro.strip():
                lines.append(exp.intro.strip())
            for b in exp.bullets:
                b_clean = b.strip()
                if b_clean:
                    lines.append(f"- {b_clean}")
            if opts.include_experience_tech_stack and exp.tech_stack:
                techs = ", ".join(t.strip() for t in exp.tech_stack if t.strip())
                if techs:
                    lines.append(f"**Tech Stack:** {techs}")
            lines.append("")

    if opts.include_projects and profile.projects:
        lines.append("## Projects")
        for proj in profile.projects:
            name_line = f"### {proj.name.strip()}"
            if proj.url.strip():
                name_line += f" ({proj.url.strip()})"
            lines.append(name_line)
            if proj.description.strip():
                lines.append(proj.description.strip())
            if proj.tech_stack:
                lines.append(f"**Tech Stack:** {', '.join(t.strip() for t in proj.tech_stack if t.strip())}")
            lines.append("")

    if opts.include_skills and profile.skills:
        lines.append("## Skills")
        lines.append(", ".join(s.strip() for s in profile.skills if s.strip()))
        lines.append("")

    if opts.include_languages and profile.languages:
        lines.append("## Languages")
        for lang in profile.languages:
            if lang.language.strip():
                lvl = f" - {lang.level.strip()}" if lang.level.strip() else ""
                lines.append(f"- {lang.language.strip()}{lvl}")
        lines.append("")

    if opts.include_education and profile.education:
        lines.append("## Education")
        for edu in profile.education:
            years = " - ".join(x for x in [edu.start_year.strip(), edu.end_year.strip()] if x)
            edu_line = f"- **{edu.degree.strip()}**, {edu.institution.strip()}".strip(", ")
            if years:
                edu_line += f" ({years})"
            lines.append(edu_line)
        lines.append("")

    if opts.include_certifications and profile.certifications:
        lines.append("## Courses & Certifications")
        for cert in profile.certifications:
            if not cert.name.strip():
                continue
            c_line = f"- **{cert.name.strip()}**"
            if cert.date_range.strip():
                c_line += f" ({cert.date_range.strip()})"
            if cert.url.strip():
                c_line += f" — {cert.url.strip()}"
            lines.append(c_line)
        lines.append("")

    return "\n".join(lines).strip()
