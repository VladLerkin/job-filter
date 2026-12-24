def test_jobs_analytics_endpoint(client):
    from datetime import datetime, timedelta, timezone
    from job_filter.db.connection import connect
    from job_filter.repositories import jobs_repo

    now = datetime.now(timezone.utc)
    today_iso = now.isoformat()
    old_iso = (now - timedelta(days=45)).isoformat()

    conn = connect()
    try:
        jobs_repo.replace_job(conn, {
            "job_id": "an-1",
            "site": "linkedin",
            "title": "Senior AI Engineer",
            "company": "Alpha",
            "matched": 1,
            "score": 82,
            "user_status": "applied",
            "application_stage": "confirmed",
            "processed_at": today_iso,
            "applied_at": today_iso,
            "application_updated_at": today_iso,
        })
        jobs_repo.replace_job(conn, {
            "job_id": "an-2",
            "site": "hirify",
            "title": "Staff Backend",
            "company": "Beta",
            "matched": 1,
            "score": 78,
            "user_status": "applied",
            "application_stage": "rejected_by_company",
            "processed_at": today_iso,
            "applied_at": today_iso,
            "application_updated_at": today_iso,
        })
        jobs_repo.replace_job(conn, {
            "job_id": "an-3",
            "site": "freehire",
            "title": "AI Agent Lead",
            "company": "Gamma",
            "matched": 1,
            "score": 88,
            "user_status": "applied",
            "application_stage": "ai_interview",
            "processed_at": today_iso,
            "applied_at": today_iso,
            "application_updated_at": today_iso,
        })
        jobs_repo.replace_job(conn, {
            "job_id": "an-4",
            "site": "linkedin",
            "title": "US Only Dev",
            "company": "Delta",
            "matched": 0,
            "score": 40,
            "reject_reason": "us_only_lock",
            "user_status": "new",
            "processed_at": old_iso,
        })
        jobs_repo.replace_job(conn, {
            "job_id": "an-5",
            "site": "linkedin",
            "title": "Waiting Role",
            "company": "Epsilon",
            "matched": 1,
            "score": 75,
            "user_status": "applied",
            "application_stage": "applied",
            "processed_at": old_iso,
            "applied_at": old_iso,
        })
        conn.commit()
    finally:
        conn.close()

    # All time (days=0)
    res_all = client.get("/api/jobs/analytics?days=0")
    assert res_all.status_code == 200
    data = res_all.json()
    s = data["summary"]
    assert s["total_processed"] == 5
    assert s["applied_total"] == 4
    assert s["applied_confirmed"] == 1
    assert s["applied_interview"] == 1
    assert s["applied_rejected"] == 1
    assert s["applied_waiting"] == 1
    assert s["applied_with_response"] == 3
    assert s["rejected_auto"] == 1
    assert data["rates"]["response_rate"] == 75.0
    assert data["application_stages"]["ai_interview"] == 1
    assert any(r["category"] == "location" and r["count"] == 1 for r in data["auto_reject_reasons"])
    assert len(data["by_source"]) == 3

    # Last 7 days (excludes old_iso jobs)
    res_7d = client.get("/api/jobs/analytics?days=7")
    assert res_7d.status_code == 200
    d7 = res_7d.json()
    assert d7["summary"]["total_processed"] == 3
    assert d7["summary"]["applied_total"] == 3
    assert d7["summary"]["applied_waiting"] == 0
    assert len(d7["timeline"]) == 7



def test_analytics_skills_breakdown(client):
    import json
    from datetime import datetime, timedelta, timezone
    from job_filter.db.connection import connect
    from job_filter.repositories import jobs_repo

    now = datetime.now(timezone.utc)
    recent_iso = now.isoformat()
    old_iso = (now - timedelta(days=40)).isoformat()

    conn = connect()
    try:
        jobs_repo.replace_job(conn, {
            "job_id": "sk_1",
            "title": "Senior AI Engineer",
            "company": "Alpha",
            "matched": 1,
            "score": 82,
            "processed_at": recent_iso,
            "enrichment_json": json.dumps({
                "resume_fit": {
                    "score": 80,
                    "matched_required": ["Python", "LangGraph", "python"],
                    "missing_required": ["React", "Azure"],
                }
            }),
            "score_details_json": json.dumps({
                "matched_skills": ["python", "langgraph"],
                "missing_skills": ["react", "azure", "ci/cd"],
            }),
        })
        jobs_repo.replace_job(conn, {
            "job_id": "sk_2",
            "title": "Backend Engineer",
            "company": "Beta",
            "matched": 1,
            "score": 74,
            "processed_at": recent_iso,
            "enrichment_json": json.dumps({
                "resume_fit": {
                    "score": 70,
                    "matched_required": ["Python", "Java"],
                    "missing_required": ["React", "Go"],
                }
            }),
            "score_details_json": json.dumps({
                "matched_skills": ["python", "java"],
                "missing_skills": ["react", "go"],
            }),
        })
        jobs_repo.replace_job(conn, {
            "job_id": "sk_old",
            "title": "Old Role",
            "company": "Gamma",
            "matched": 1,
            "score": 65,
            "processed_at": old_iso,
            "enrichment_json": json.dumps({
                "resume_fit": {
                    "score": 65,
                    "matched_required": ["Java"],
                    "missing_required": ["Terraform"],
                }
            }),
            "score_details_json": json.dumps({
                "matched_skills": ["java"],
                "missing_skills": ["terraform"],
            }),
        })
        conn.commit()
    finally:
        conn.close()

    res_all = client.get("/api/jobs/analytics?days=0")
    assert res_all.status_code == 200
    sa = res_all.json()["skills_analytics"]
    assert sa["enriched_jobs"] == 3
    assert sa["llm"]["jobs_count"] == 3
    assert sa["llm"]["missing"][0] == {"skill": "React", "count": 2, "pct": 66.7}
    assert sa["llm"]["matched"][0] == {"skill": "Python", "count": 2, "pct": 66.7}
    assert sa["scorer"]["jobs_count"] == 3
    assert any(x["skill"] == "ci/cd" and x["count"] == 1 for x in sa["scorer"]["missing"])

    res_7d = client.get("/api/jobs/analytics?days=7")
    assert res_7d.status_code == 200
    sa7 = res_7d.json()["skills_analytics"]
    assert sa7["enriched_jobs"] == 2
    assert all(x["skill"] != "Terraform" for x in sa7["llm"]["missing"])



def test_analytics_rejection_reasons_grouping(client):
    from datetime import datetime, timezone
    from job_filter.db.connection import connect
    from job_filter.repositories import jobs_repo
    from job_filter.services.jobs_service import (
        categorize_company_reject_reason,
        categorize_user_reject_reason,
    )

    assert categorize_company_reject_reason("Отказ 16.09: географическое ограничение, только Украина") == "location_geo"
    assert categorize_company_reject_reason("Вакансия уже закрыта работодателем") == "role_closed"
    assert categorize_company_reject_reason("Не прошел из-за английского — надо Fluent") == "language"
    assert categorize_company_reject_reason("Нет опыта с ClickHouse и MongoDB") == "skills_mismatch"
    assert categorize_company_reject_reason("Высокая конкуренция, выбраны другие кандидаты") == "competition"
    assert categorize_company_reject_reason("Не указана (стандартный шаблон)") == "generic_template"
    assert categorize_company_reject_reason("A, B, C, D, E, F, G") == "generic_template"
    assert categorize_company_reject_reason(None) == "generic_template"
    assert categorize_user_reject_reason("Не подходит локация / гражданство") == "location"
    assert categorize_user_reject_reason("Не подходит технологический стек или опыт") == "stack"
    assert categorize_user_reject_reason("Форма с ошибками, невозможно заполнить форму") == "broken_form"

    now_iso = datetime.now(timezone.utc).isoformat()
    conn = connect()
    try:
        jobs_repo.replace_job(conn, {
            "job_id": "rj-1",
            "title": "AI Dev",
            "company": "GeoCorp",
            "matched": 1,
            "score": 80,
            "user_status": "applied",
            "application_stage": "rejected_by_company",
            "company_reject_reason": "Географическое ограничение: только EU",
            "processed_at": now_iso,
            "applied_at": now_iso,
        })
        jobs_repo.replace_job(conn, {
            "job_id": "rj-2",
            "title": "Backend Dev",
            "company": "TemplateCo",
            "matched": 1,
            "score": 76,
            "user_status": "applied",
            "application_stage": "rejected_by_company",
            "company_reject_reason": "Не указана (стандартный шаблон)",
            "processed_at": now_iso,
            "applied_at": now_iso,
        })
        jobs_repo.replace_job(conn, {
            "job_id": "rj-3",
            "title": "Frontend Dev",
            "company": "SkipCo",
            "matched": 1,
            "score": 72,
            "user_status": "rejected",
            "user_reject_reason": "Не подходит технологический стек или опыт",
            "processed_at": now_iso,
        })
        conn.commit()
    finally:
        conn.close()

    res = client.get("/api/jobs/analytics?days=0")
    assert res.status_code == 200
    data = res.json()
    assert data["company_reject_summary"]["total"] == 2
    assert data["company_reject_summary"]["specific_count"] == 1
    assert data["company_reject_summary"]["generic_count"] == 1
    cats = {g["category"]: g for g in data["company_reject_reasons"]}
    assert cats["location_geo"]["count"] == 1
    assert cats["location_geo"]["examples"][0]["company"] == "GeoCorp"
    assert cats["generic_template"]["count"] == 1
    assert any(u["category"] == "stack" and u["count"] == 1 for u in data["user_reject_reasons"])

