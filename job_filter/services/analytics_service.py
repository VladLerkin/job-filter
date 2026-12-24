"""Сервис аналитики воронки, откликов и категоризации причин отказов."""
from collections import Counter
from datetime import datetime, timedelta, timezone
import json
import sqlite3
from typing import Any

from job_filter import config
from job_filter.repositories import jobs_repo
from job_filter.services.jobs_service import parse_auto_reject
from job_filter.tracker.matching import ACTIVE_INTERVIEW_STAGES

def _extract_date_str(ts: str | None) -> str | None:
    """Извлекает дату YYYY-MM-DD из ISO/SQLite строки времени."""
    if not ts or not isinstance(ts, str):
        return None
    s = ts.strip()
    if len(s) >= 10 and s[4] == "-" and s[7] == "-":
        candidate = s[:10]
        if candidate[:4].isdigit() and candidate[5:7].isdigit() and candidate[8:10].isdigit():
            return candidate
    return None


def _pct(part: int, total: int) -> float:
    if total <= 0:
        return 0.0
    return round((part / total) * 100.0, 1)


def categorize_company_reject_reason(reason: str | None) -> str:
    """Группирует произвольный текст причины отказа компании в смысловую категорию."""
    raw = (reason or "").strip()
    if not raw:
        return "generic_template"
    s = raw.lower()

    # Явные конкретные причины проверяем первыми (приоритет выше шаблонных слов)
    if any(k in s for k in (
        "отказался сам", "отказался от дальнейш", "сам отказался", "withdrew", "declined by me",
    )):
        return "self_withdrew"

    if any(k in s for k in (
        "вакансия закрыта", "вакансия уже закрыта", "вакансия уже была закрыта",
        "позиция была закрыта", "позиция закрыта", "найм по позиции прекращ",
        "приостановлен", "заморожен", "position closed", "role closed", "on hold",
        "cancelled", "canceled", "filled",
    )):
        return "role_closed"

    if any(k in s for k in (
        "английск", "fluent", "english", "немецк", "german", "french", "spanish", "язык", "language",
    )):
        return "language"

    if any(k in s for k in (
        "географ", "релокац", "территории", "локац", "украин", "грузи", "армени",
        "белград", "болгари", "кипр", "us only", "uk only", "eu only", "work authorization",
        "visa", "sponsorship", "relocation", "timezone", "on-site", "onsite",
    )):
        return "location_geo"

    if any(k in s for k in (
        "так и не ответил", "не перезвонил", "пропали", "ghost", "два раза напоминал",
    )):
        return "ghosted_after_stage"

    if any(k in s for k in (
        "зарплат", "компенсац", "бюджет", "вилка", "salary", "budget", "compensation", "rate",
    )):
        return "salary_terms"

    if any(k in s for k in (
        "стек", "навык", "опыт", "clickhouse", "mongodb", "spring", "java", "python",
        "дата-инженер", "квалификац", "техническ", "специфич", "профиль",
        "skills", "experience", "stack", "qualifications", "background", "technical",
    )):
        return "skills_mismatch"

    if any(k in s for k in (
        "конкуренц", "большой поток", "большой объем", "большое кол-во", "много кандидатов",
        "сильный пул", "пула заявок", "выбраны другие", "выбран другой", "выбор другого",
        "выбор кандидатов", "продвинуты другие", "отобрал других", "других кандидатов",
        "другие кандидаты", "more closely", "other candidates", "high volume", "competitive",
    )):
        return "competition"

    # Списки из 5+ компаний через запятую (массовый импорт шаблонных отказов)
    if raw.count(",") >= 5:
        return "generic_template"

    if any(k in s for k in (
        "стандартный шаблон", "без указания причины", "не указана", "автоматический отказ",
        "refused", "archived", "не было с hr", "не было интервью", "к расмотру не берут",
        "к рассмотрению не берут", "standard template", "generic", "no reason", "стандартный отказ",
    )):
        return "generic_template"

    return "other"


def categorize_user_reject_reason(reason: str | None) -> str:
    """Группирует пользовательские причины отклонения вакансий (Not a fit)."""
    raw = (reason or "").strip()
    if not raw:
        return "no_reason"
    s = raw.lower()
    if any(k in s for k in ("локац", "гражданств", "стран", "сша", "командировк", "гео", "location", "visa")):
        return "location"
    if any(k in s for k in ("грейд", "менеджмент", "senior", "junior", "staff", "lead", "level")):
        return "seniority"
    if any(k in s for k in ("стек", "опыт", "навык", "stack", "skills")):
        return "stack"
    if any(k in s for k in ("английск", "язык", "english", "language")):
        return "language"
    if any(k in s for k in ("компенсац", "зарплат", "условия", "гибрид", "офис", "salary", "hybrid")):
        return "compensation_terms"
    if any(k in s for k in ("сфера", "компан", "отрасл", "industry", "domain")):
        return "domain_company"
    if any(k in s for k in ("не доступна", "закрыта", "expired", "closed")):
        return "unavailable"
    if any(k in s for k in ("форма", "ошибк", "заполн", "broken form", "form error")):
        return "broken_form"
    if "no details" in s or "без указания" in s:
        return "no_reason"
    return "other"


def get_analytics(conn: sqlite3.Connection, days: int = 0) -> dict:
    """Агрегирует статистику, воронку откликов, динамику по дням и разбивку по источникам."""
    rows = jobs_repo.list_all(conn, include_description=False)

    top_thr = config.TOP_SCORE_THRESHOLD
    good_thr = config.GOOD_SCORE_THRESHOLD
    fair_thr = config.FAIR_SCORE_THRESHOLD

    today_dt = datetime.now(timezone.utc).date()
    cutoff_date: str | None = None
    if days and days > 0:
        cutoff_date = (today_dt - timedelta(days=days - 1)).isoformat()

    summary = {
        "total_processed": 0,
        "matched_actionable": 0,
        "top_match": 0,
        "good_match": 0,
        "fair_match": 0,
        "pending_llm": 0,
        "rejected_auto": 0,
        "rejected_user": 0,
        "applied_total": 0,
        "applied_waiting": 0,
        "applied_confirmed": 0,
        "applied_interview": 0,
        "applied_offer": 0,
        "applied_no_response": 0,
        "applied_rejected": 0,
        "applied_with_response": 0,
    }

    stage_keys = (
        "applied",
        "confirmed",
        "ai_interview",
        "hr_interview",
        "interview",
        "test_task",
        "tech_interview",
        "final_interview",
        "offer",
        "no_response",
        "rejected_by_company",
    )
    application_stages = {k: 0 for k in stage_keys}

    # Таймлайн: date -> {processed, matched, applied, confirmed, interview, offer, rejected_by_company}
    timeline_map: dict[str, dict[str, int]] = {}
    if cutoff_date and days <= 90:
        for offset in range(days):
            d_str = (today_dt - timedelta(days=days - 1 - offset)).isoformat()
            timeline_map[d_str] = {
                "processed": 0,
                "matched": 0,
                "applied": 0,
                "confirmed": 0,
                "interview": 0,
                "offer": 0,
                "rejected_by_company": 0,
            }

    def ensure_day(d_str: str) -> dict[str, int]:
        if d_str not in timeline_map:
            timeline_map[d_str] = {
                "processed": 0,
                "matched": 0,
                "applied": 0,
                "confirmed": 0,
                "interview": 0,
                "offer": 0,
                "rejected_by_company": 0,
            }
        return timeline_map[d_str]

    by_source_map: dict[str, dict[str, int]] = {}

    def ensure_source(site_name: str) -> dict[str, int]:
        if site_name not in by_source_map:
            by_source_map[site_name] = {
                "processed": 0,
                "matched": 0,
                "applied": 0,
                "waiting": 0,
                "confirmed": 0,
                "interview": 0,
                "offer": 0,
                "no_response": 0,
                "rejected_by_company": 0,
            }
        return by_source_map[site_name]

    auto_reject_counter: Counter[str] = Counter()
    user_reject_counter: Counter[str] = Counter()
    company_reject_counter: Counter[str] = Counter()
    company_reject_examples: dict[str, list[dict[str, str]]] = {}
    rejected_after_stage_counter: Counter[str] = Counter()

    # Аналитика навыков (LLM resume_fit + детерминированный скорер)
    enriched_jobs_count = 0
    llm_skills_jobs = 0
    scorer_skills_jobs = 0
    llm_missing_counter: Counter[str] = Counter()
    llm_matched_counter: Counter[str] = Counter()
    scorer_missing_counter: Counter[str] = Counter()
    scorer_matched_counter: Counter[str] = Counter()
    skill_label_variants: dict[str, Counter[str]] = {}

    def _record_skill_list(
        items: Any,
        counter: Counter[str],
    ) -> bool:
        if not isinstance(items, list):
            return False
        seen: set[str] = set()
        for raw_item in items:
            if not isinstance(raw_item, str):
                continue
            cleaned = raw_item.strip()
            if not cleaned:
                continue
            key = cleaned.lower()
            if key in seen:
                continue
            seen.add(key)
            counter[key] += 1
            skill_label_variants.setdefault(key, Counter())[cleaned] += 1
        return bool(seen)

    def _format_skill_items(counter: Counter[str], total_jobs: int, limit: int = 20) -> list[dict[str, Any]]:
        result: list[dict[str, Any]] = []
        for key, cnt in counter.most_common(limit):
            variants = skill_label_variants.get(key)
            label = variants.most_common(1)[0][0] if variants else key
            result.append({
                "skill": label,
                "count": cnt,
                "pct": _pct(cnt, total_jobs),
            })
        return result

    for r in rows:
        u_status = r.get("user_status") or "new"
        score = r.get("score")
        matched_flag = r.get("matched")
        has_desc = bool(r.get("has_description"))
        reject_reason = r.get("reject_reason")
        site = (r.get("site") or "linkedin").strip().lower() or "linkedin"

        proc_date = _extract_date_str(r.get("processed_at"))
        app_date = (
            _extract_date_str(r.get("applied_at"))
            or _extract_date_str(r.get("application_updated_at"))
            or proc_date
        )
        upd_date = _extract_date_str(r.get("application_updated_at")) or app_date

        in_proc_window = cutoff_date is None or (proc_date is not None and proc_date >= cutoff_date)
        in_app_window = cutoff_date is None or (app_date is not None and app_date >= cutoff_date)

        is_user_rejected = u_status in ("hidden", "rejected")
        is_matched_quality = (
            u_status in ("applied", "saved")
            or (matched_flag == 1 and score is not None and score >= fair_thr)
        )

        if in_proc_window:
            summary["total_processed"] += 1
            src = ensure_source(site)
            src["processed"] += 1
            if is_matched_quality:
                summary["matched_actionable"] += 1
                src["matched"] += 1

            if proc_date:
                day_bucket = ensure_day(proc_date)
                day_bucket["processed"] += 1
                if is_matched_quality:
                    day_bucket["matched"] += 1

            enrichment_raw = r.get("enrichment_json")
            if enrichment_raw:
                try:
                    enrichment_obj = json.loads(enrichment_raw) if isinstance(enrichment_raw, str) else enrichment_raw
                except Exception:
                    enrichment_obj = None
                if isinstance(enrichment_obj, dict):
                    enriched_jobs_count += 1
                    rf = enrichment_obj.get("resume_fit")
                    if isinstance(rf, dict):
                        has_llm_m = _record_skill_list(rf.get("matched_required"), llm_matched_counter)
                        has_llm_miss = _record_skill_list(rf.get("missing_required"), llm_missing_counter)
                        if has_llm_m or has_llm_miss or rf.get("score") is not None:
                            llm_skills_jobs += 1

            score_details_raw = r.get("score_details_json")
            if score_details_raw:
                try:
                    sd_obj = json.loads(score_details_raw) if isinstance(score_details_raw, str) else score_details_raw
                except Exception:
                    sd_obj = None
                if isinstance(sd_obj, dict):
                    has_sc_m = _record_skill_list(sd_obj.get("matched_skills"), scorer_matched_counter)
                    has_sc_miss = _record_skill_list(sd_obj.get("missing_skills"), scorer_missing_counter)
                    if has_sc_m or has_sc_miss:
                        scorer_skills_jobs += 1

            if u_status == "applied":
                pass
            elif u_status == "saved":
                if score is not None and score >= top_thr:
                    summary["top_match"] += 1
                elif score is not None and score >= good_thr:
                    summary["good_match"] += 1
                else:
                    summary["fair_match"] += 1
            elif is_user_rejected:
                summary["rejected_user"] += 1
                u_cat = categorize_user_reject_reason(r.get("user_reject_reason"))
                user_reject_counter[u_cat] += 1
            elif score is not None:
                if matched_flag == 1 and score >= top_thr:
                    summary["top_match"] += 1
                elif matched_flag == 1 and good_thr <= score < top_thr:
                    summary["good_match"] += 1
                elif matched_flag == 1 and fair_thr <= score < good_thr:
                    summary["fair_match"] += 1
                else:
                    summary["rejected_auto"] += 1
                    cat, _ = parse_auto_reject(reject_reason, score)
                    auto_reject_counter[cat] += 1
            elif has_desc and not reject_reason:
                summary["pending_llm"] += 1
            else:
                summary["rejected_auto"] += 1
                cat, _ = parse_auto_reject(reject_reason, score)
                auto_reject_counter[cat] += 1

        if u_status == "applied" and in_app_window:
            stage = (r.get("application_stage") or "applied").strip()
            if stage not in application_stages:
                stage = "applied"
            application_stages[stage] += 1
            summary["applied_total"] += 1

            src = ensure_source(site)
            src["applied"] += 1

            if app_date:
                ensure_day(app_date)["applied"] += 1

            outcome_date = upd_date or app_date
            if stage == "confirmed":
                summary["applied_confirmed"] += 1
                summary["applied_with_response"] += 1
                src["confirmed"] += 1
                if outcome_date and (cutoff_date is None or outcome_date >= cutoff_date):
                    ensure_day(outcome_date)["confirmed"] += 1
            elif stage in ACTIVE_INTERVIEW_STAGES:
                summary["applied_interview"] += 1
                summary["applied_with_response"] += 1
                src["interview"] += 1
                if outcome_date and (cutoff_date is None or outcome_date >= cutoff_date):
                    ensure_day(outcome_date)["interview"] += 1
            elif stage == "offer":
                summary["applied_offer"] += 1
                summary["applied_with_response"] += 1
                src["offer"] += 1
                if outcome_date and (cutoff_date is None or outcome_date >= cutoff_date):
                    ensure_day(outcome_date)["offer"] += 1
            elif stage == "no_response":
                summary["applied_no_response"] += 1
                src["no_response"] += 1
            elif stage == "rejected_by_company":
                summary["applied_rejected"] += 1
                summary["applied_with_response"] += 1
                src["rejected_by_company"] += 1
                c_reason = (r.get("company_reject_reason") or "").strip()
                c_cat = categorize_company_reject_reason(c_reason)
                company_reject_counter[c_cat] += 1
                ras = (r.get("rejected_after_stage") or "").strip()
                if not ras:
                    ras = jobs_repo._infer_rejected_after_stage(
                        None,
                        r.get("application_stage_history_json"),
                        r.get("interview_plan_json"),
                    )
                if ras == "interview":
                    ras = "hr_interview"
                rejected_after_stage_counter[ras] += 1
                ex_list = company_reject_examples.setdefault(c_cat, [])
                if len(ex_list) < 12:
                    # Для массовых списков компаний не дублируем длинную строку всех компаний
                    short_reason = c_reason
                    if c_cat == "generic_template" and c_reason.count(",") >= 5:
                        short_reason = ""
                    elif len(short_reason) > 180:
                        short_reason = short_reason[:177] + "..."
                    ex_list.append({
                        "company": (r.get("company") or "Unknown").strip(),
                        "title": (r.get("title") or "").strip(),
                        "reason": short_reason,
                    })
                if outcome_date and (cutoff_date is None or outcome_date >= cutoff_date):
                    ensure_day(outcome_date)["rejected_by_company"] += 1
            else:
                summary["applied_waiting"] += 1
                src["waiting"] += 1

    applied_total = summary["applied_total"]
    total_proc = summary["total_processed"]

    rates = {
        "match_rate": _pct(summary["matched_actionable"], total_proc),
        "apply_rate": _pct(applied_total, total_proc),
        "response_rate": _pct(summary["applied_with_response"], applied_total),
        "confirmed_rate": _pct(summary["applied_confirmed"], applied_total),
        "interview_rate": _pct(summary["applied_interview"] + summary["applied_offer"], applied_total),
        "offer_rate": _pct(summary["applied_offer"], applied_total),
        "rejection_rate": _pct(summary["applied_rejected"], applied_total),
    }

    funnel = [
        {"key": "processed", "count": total_proc, "pct_of_processed": 100.0 if total_proc > 0 else 0.0},
        {"key": "matched", "count": summary["matched_actionable"], "pct_of_processed": _pct(summary["matched_actionable"], total_proc)},
        {"key": "applied", "count": applied_total, "pct_of_processed": _pct(applied_total, total_proc)},
        {
            "key": "any_response",
            "count": summary["applied_with_response"],
            "pct_of_applied": _pct(summary["applied_with_response"], applied_total),
        },
        {
            "key": "confirmed_plus",
            "count": summary["applied_confirmed"] + summary["applied_interview"] + summary["applied_offer"],
            "pct_of_applied": _pct(
                summary["applied_confirmed"] + summary["applied_interview"] + summary["applied_offer"],
                applied_total,
            ),
        },
        {
            "key": "interview_plus",
            "count": summary["applied_interview"] + summary["applied_offer"],
            "pct_of_applied": _pct(summary["applied_interview"] + summary["applied_offer"], applied_total),
        },
        {
            "key": "offer",
            "count": summary["applied_offer"],
            "pct_of_applied": _pct(summary["applied_offer"], applied_total),
        },
    ]

    timeline = [
        {"date": d, **timeline_map[d]}
        for d in sorted(timeline_map.keys())
    ]

    by_source = []
    for site_name, vals in sorted(
        by_source_map.items(),
        key=lambda kv: (kv[1]["applied"], kv[1]["processed"]),
        reverse=True,
    ):
        resp_cnt = vals["confirmed"] + vals["interview"] + vals["offer"] + vals["rejected_by_company"]
        by_source.append({
            "site": site_name,
            **vals,
            "response_rate": _pct(resp_cnt, vals["applied"]),
        })

    auto_reject_reasons = [
        {"category": cat, "count": cnt, "pct": _pct(cnt, summary["rejected_auto"])}
        for cat, cnt in auto_reject_counter.most_common(8)
    ]

    user_reject_reasons = [
        {"category": cat, "count": cnt, "pct": _pct(cnt, summary["rejected_user"])}
        for cat, cnt in user_reject_counter.most_common(8)
    ]

    company_reject_reasons = [
        {
            "category": cat,
            "count": cnt,
            "pct": _pct(cnt, summary["applied_rejected"]),
            "examples": company_reject_examples.get(cat, []),
        }
        for cat, cnt in company_reject_counter.most_common()
    ]

    generic_cnt = company_reject_counter.get("generic_template", 0)
    specific_cnt = max(0, summary["applied_rejected"] - generic_cnt)
    company_reject_summary = {
        "total": summary["applied_rejected"],
        "specific_count": specific_cnt,
        "specific_pct": _pct(specific_cnt, summary["applied_rejected"]),
        "generic_count": generic_cnt,
        "generic_pct": _pct(generic_cnt, summary["applied_rejected"]),
    }

    rejected_after_stages = [
        {"stage": st, "count": cnt, "pct": _pct(cnt, summary["applied_rejected"])}
        for st, cnt in rejected_after_stage_counter.most_common()
    ]

    skills_analytics = {
        "enriched_jobs": enriched_jobs_count,
        "llm": {
            "jobs_count": llm_skills_jobs,
            "missing": _format_skill_items(llm_missing_counter, llm_skills_jobs),
            "matched": _format_skill_items(llm_matched_counter, llm_skills_jobs),
        },
        "scorer": {
            "jobs_count": scorer_skills_jobs,
            "missing": _format_skill_items(scorer_missing_counter, scorer_skills_jobs),
            "matched": _format_skill_items(scorer_matched_counter, scorer_skills_jobs),
        },
    }

    return {
        "days": days,
        "cutoff_date": cutoff_date,
        "summary": summary,
        "rates": rates,
        "application_stages": application_stages,
        "funnel": funnel,
        "timeline": timeline,
        "by_source": by_source,
        "auto_reject_reasons": auto_reject_reasons,
        "user_reject_reasons": user_reject_reasons,
        "company_reject_reasons": company_reject_reasons,
        "company_reject_summary": company_reject_summary,
        "rejected_after_stages": rejected_after_stages,
        "skills_analytics": skills_analytics,
    }
