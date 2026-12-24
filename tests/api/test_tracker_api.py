def test_applied_tracker_sync_and_stages(client, monkeypatch):
    import json
    from job_filter.db.connection import connect
    from job_filter.llm import application_tracker
    from job_filter.repositories import jobs_repo

    conn = connect()
    try:
        for jid, comp, title in [
            ("app-1", "Teradata", "Staff AI Engineer"),
            ("app-2", "ITHAKA", "Principal Software Engineer (Backend)"),
            ("app-3", "Glia", "Senior Software Engineer - Conversational AI"),
            ("app-4", "SilentCorp", "Backend Kotlin Developer"),
        ]:
            jobs_repo.replace_job(conn, {
                "job_id": jid,
                "title": title,
                "company": comp,
                "url": f"http://example.com/{jid}",
                "matched": 1,
                "score": 80,
                "user_status": "applied",
            })
        conn.commit()
    finally:
        conn.close()

    # 1. Check prompt generation for @job-application-tracker
    prompt_res = client.get("/api/jobs/applied-tracker/prompt")
    assert prompt_res.status_code == 200
    prompt_data = prompt_res.json()
    assert prompt_data["applied_count"] == 4
    assert "@job-application-tracker" in prompt_data["prompt"]
    assert "Teradata" in prompt_data["prompt"]
    assert "ITHAKA" in prompt_data["prompt"]
    assert "Glia" in prompt_data["prompt"]

    # 2. Test sync with mocked LLM response
    fake_llm_json = json.dumps({
        "summary": "1 подтверждение, 1 отказ, 1 приглашение на интервью",
        "updates": [
            {"company": "Teradata", "stage": "confirmed", "reason": "Подтверждение получено"},
            {"company": "ITHAKA", "stage": "rejected_by_company", "reason": "Выбрали кандидатов с опытом в США"},
            {"company": "Glia", "stage": "interview", "reason": "Приглашение на HR-скрининг 30 мин"},
        ],
    })
    monkeypatch.setattr(application_tracker, "run_agy", lambda *a, **kw: fake_llm_json)

    sync_res = client.post(
        "/api/jobs/applied-tracker/sync",
        json={"report_text": "Teradata confirmed, ITHAKA rejected, Glia invited to HR screening"},
    )
    assert sync_res.status_code == 200
    sync_data = sync_res.json()
    assert sync_data["updated_count"] == 3
    assert sync_data["stage_counts"]["confirmed"] == 1
    assert sync_data["stage_counts"]["rejected_by_company"] == 1
    assert sync_data["stage_counts"]["interview"] == 1

    # 3. Check tab=applied stats and ordering (interview first!)
    app_res = client.get("/api/jobs?tab=applied")
    assert app_res.status_code == 200
    app_data = app_res.json()
    stats = app_data["stats"]
    assert stats["applied"] == 4
    assert stats["applied_waiting"] == 1
    assert stats["applied_confirmed"] == 1
    assert stats["applied_interview"] == 1
    assert stats["applied_rejected"] == 1

    jobs = app_data["jobs"]
    assert jobs[0]["job_id"] == "app-3"
    assert jobs[0]["application_stage"] == "interview"
    assert jobs[0]["application_email_url"] is not None
    assert "mail.google.com/mail/u/0/#search/" in jobs[0]["application_email_url"]
    ithaka = next(j for j in jobs if j["job_id"] == "app-2")
    assert ithaka["application_stage"] == "rejected_by_company"
    assert ithaka["company_reject_reason"] == "Выбрали кандидатов с опытом в США"

    # 4. Verify next prompt excludes already-rejected company (ITHAKA) from active check list
    prompt_res2 = client.get("/api/jobs/applied-tracker/prompt")
    assert prompt_res2.status_code == 200
    next_prompt = prompt_res2.json()["prompt"]
    assert "Principal Software Engineer (Backend)" not in next_prompt
    assert "Не включай в отчёт компании, по которым отказ уже занесён в базу: ITHAKA" in next_prompt

    # 5. Test manual PATCH /api/jobs/{job_id}/application-stage
    stage_res = client.patch(
        "/api/jobs/app-4/application-stage",
        json={
            "application_stage": "confirmed",
            "company_reject_reason": "Auto-acknowledgement email",
        },
    )
    assert stage_res.status_code == 200
    assert stage_res.json()["application_stage"] == "confirmed"



def test_tracker_normalize_and_heuristic_extended_stages():
    from job_filter.llm.application_tracker import normalize_stage, parse_tracker_report_heuristic

    assert normalize_stage("AI Interview") == "ai_interview"
    assert normalize_stage("Приглашение на AI-интервью") == "ai_interview"
    assert normalize_stage("HR Screening") == "hr_interview"
    assert normalize_stage("Test Task") == "test_task"
    assert normalize_stage("Technical Interview") == "tech_interview"
    assert normalize_stage("Final Interview") == "final_interview"
    assert normalize_stage("Job Offer") == "offer"
    assert normalize_stage("No Response") == "no_response"

    applied_jobs = [
        {"job_id": "j1", "company": "AcmeAI", "title": "AI Engineer"},
        {"job_id": "j2", "company": "BetaSystems", "title": "Backend Engineer"},
        {"job_id": "j3", "company": "GammaTech", "title": "Staff Engineer"},
    ]
    report = (
        "- AcmeAI — Приглашение пройти AI-интервью на HireVue https://hirevue.example/123\n"
        "- BetaSystems — Назначено техническое интервью с тимлидом\n"
        "- GammaTech — Получен оффер!\n"
    )
    parsed = parse_tracker_report_heuristic(report, applied_jobs)
    by_id = {u["job_id"]: u for u in parsed["updates"]}
    assert by_id["j1"]["stage"] == "ai_interview"
    assert by_id["j1"]["email_url"] == "https://hirevue.example/123"
    assert by_id["j2"]["stage"] == "tech_interview"
    assert by_id["j3"]["stage"] == "offer"



def test_sync_applied_tracker_prevents_stage_downgrade(client, monkeypatch):
    from job_filter.db.connection import connect
    from job_filter.repositories import jobs_repo
    from job_filter.llm import application_tracker

    conn = connect()
    try:
        jobs_repo.replace_job(conn, {
            "job_id": "sync-tech",
            "title": "Senior Backend",
            "company": "TechCo",
            "user_status": "applied",
            "application_stage": "tech_interview",
            "company_reject_reason": "Мои ручные заметки по тех-интервью",
            "matched": 1,
            "score": 85,
        })
        jobs_repo.replace_job(conn, {
            "job_id": "sync-reject-target",
            "title": "Staff AI",
            "company": "RejectTargetCo",
            "user_status": "applied",
            "application_stage": "tech_interview",
            "matched": 1,
            "score": 82,
        })
        jobs_repo.replace_job(conn, {
            "job_id": "sync-already-rejected",
            "title": "Lead Dev",
            "company": "AlreadyRejectedCo",
            "user_status": "applied",
            "application_stage": "rejected_by_company",
            "company_reject_reason": "Уже получен отказ",
            "matched": 1,
            "score": 78,
        })
        jobs_repo.replace_job(conn, {
            "job_id": "sync-offer",
            "title": "Principal Eng",
            "company": "OfferCo",
            "user_status": "applied",
            "application_stage": "offer",
            "matched": 1,
            "score": 90,
        })
        conn.commit()
    finally:
        conn.close()

    # Мокаем sync_tracker_with_llm, имитируя старые письма (confirmed/hr_interview) и новый отказ
    monkeypatch.setattr(
        application_tracker,
        "sync_tracker_with_llm",
        lambda applied_jobs, report_text=None, skill_name="@job-application-tracker": {
            "summary": "Mock sync",
            "used_llm": False,
            "updates": [
                {"job_id": "sync-tech", "company": "TechCo", "stage": "hr_interview", "reason": "Старое письмо HR"},
                {"job_id": "sync-reject-target", "company": "RejectTargetCo", "stage": "rejected_by_company", "reason": "Отказ после теха"},
                {"job_id": "sync-already-rejected", "company": "AlreadyRejectedCo", "stage": "confirmed", "reason": "Старое подтверждение"},
                {"job_id": "sync-offer", "company": "OfferCo", "stage": "final_interview", "reason": "Старое приглашение на финал"},
            ],
        },
    )

    res = client.post(
        "/api/jobs/applied-tracker/sync",
        json={"report_text": "dummy", "apply_updates": True},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["skipped_downgrade_count"] == 3
    assert body["updated_count"] == 1

    conn = connect()
    try:
        j_tech = jobs_repo.get_job(conn, "sync-tech")
        assert j_tech["application_stage"] == "tech_interview"
        assert j_tech["company_reject_reason"] == "Мои ручные заметки по тех-интервью"

        j_rej = jobs_repo.get_job(conn, "sync-reject-target")
        assert j_rej["application_stage"] == "rejected_by_company"
        assert j_rej["rejected_after_stage"] == "tech_interview"
        assert j_rej["company_reject_reason"] == "Отказ после теха"

        j_alr = jobs_repo.get_job(conn, "sync-already-rejected")
        assert j_alr["application_stage"] == "rejected_by_company"
        assert j_alr["company_reject_reason"] == "Уже получен отказ"

        j_off = jobs_repo.get_job(conn, "sync-offer")
        assert j_off["application_stage"] == "offer"
    finally:
        conn.close()



def test_sync_applied_tracker_upgrades_search_email_url_to_exact(client, monkeypatch):
    from job_filter.db.connection import connect
    from job_filter.llm import application_tracker
    from job_filter.repositories import jobs_repo

    monkeypatch.setattr(application_tracker, "run_agy", lambda *a, **kw: (_ for _ in ()).throw(RuntimeError("no llm")))

    conn = connect()
    try:
        jobs_repo.replace_job(conn, {
            "job_id": "email-upg-same",
            "title": "AI Engineer",
            "company": "Glia",
            "user_status": "applied",
            "application_stage": "ai_interview",
            "application_email_url": "https://mail.google.com/mail/u/0/#search/Glia",
            "matched": 1,
            "score": 85,
        })
        jobs_repo.replace_job(conn, {
            "job_id": "email-upg-skip",
            "title": "Staff Backend",
            "company": "Acme",
            "user_status": "applied",
            "application_stage": "tech_interview",
            "application_email_url": "https://mail.google.com/mail/u/0/#search/Acme",
            "matched": 1,
            "score": 82,
        })
        jobs_repo.replace_job(conn, {
            "job_id": "email-keep-exact",
            "title": "Lead Engineer",
            "company": "BetaCorp",
            "user_status": "applied",
            "application_stage": "hr_interview",
            "application_email_url": "https://calendly.com/betacorp/interview",
            "matched": 1,
            "score": 80,
        })
        conn.commit()
    finally:
        conn.close()

    report_json = """{
      "summary": "Обновлены точные ссылки",
      "updates": [
        {
          "job_id": "email-upg-same",
          "company": "Glia",
          "stage": "ai_interview",
          "thread_id": "195a3b2c1d4e5f6a"
        },
        {
          "job_id": "email-upg-skip",
          "company": "Acme",
          "stage": "confirmed",
          "email_url": "https://mail.google.com/mail/u/0/#all/19abcdef12345678"
        },
        {
          "job_id": "email-keep-exact",
          "company": "BetaCorp",
          "stage": "tech_interview",
          "email_url": "https://mail.google.com/mail/u/0/#search/BetaCorp"
        }
      ]
    }"""

    res = client.post(
        "/api/jobs/applied-tracker/sync",
        json={"report_text": report_json, "apply_updates": True},
    )
    assert res.status_code == 200

    conn = connect()
    try:
        j_same = jobs_repo.get_job(conn, "email-upg-same")
        assert j_same["application_email_url"] == "https://mail.google.com/mail/u/0/#all/195a3b2c1d4e5f6a"

        j_skip = jobs_repo.get_job(conn, "email-upg-skip")
        assert j_skip["application_stage"] == "tech_interview"  # stage NOT downgraded
        assert j_skip["application_email_url"] == "https://mail.google.com/mail/u/0/#all/19abcdef12345678"

        j_keep = jobs_repo.get_job(conn, "email-keep-exact")
        assert j_keep["application_stage"] == "tech_interview"
        assert j_keep["application_email_url"] == "https://calendly.com/betacorp/interview"  # exact link NOT overwritten by #search/
    finally:
        conn.close()

