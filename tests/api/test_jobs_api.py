def test_jobs_list_granular_tabs(client):
    from job_filter.db.connection import connect
    from job_filter.repositories import jobs_repo

    conn = connect()
    try:
        jobs_repo.replace_job(conn, {
            "job_id": "test-top-job",
            "title": "Top Match Role",
            "company": "TopCo",
            "url": "http://example.com/top",
            "matched": 1,
            "score": 75,
        })
        jobs_repo.replace_job(conn, {
            "job_id": "test-good-job",
            "title": "Good Match Role",
            "company": "GoodCo",
            "url": "http://example.com/good",
            "matched": 1,
            "score": 65,
        })
        jobs_repo.replace_job(conn, {
            "job_id": "test-fair-job",
            "title": "Fair Match Role",
            "company": "FairCo",
            "url": "http://example.com/fair",
            "matched": 1,
            "score": 55,
        })
        conn.commit()

        res_top = client.get("/api/jobs?tab=top")
        assert res_top.status_code == 200
        top_ids = [j["job_id"] for j in res_top.json()["jobs"]]
        assert "test-top-job" in top_ids
        assert "test-good-job" not in top_ids
        assert "test-fair-job" not in top_ids

        res_good = client.get("/api/jobs?tab=good")
        assert res_good.status_code == 200
        good_ids = [j["job_id"] for j in res_good.json()["jobs"]]
        assert "test-good-job" in good_ids
        assert "test-top-job" not in good_ids
        assert "test-fair-job" not in good_ids

        res_fair = client.get("/api/jobs?tab=fair")
        assert res_fair.status_code == 200
        fair_ids = [j["job_id"] for j in res_fair.json()["jobs"]]
        assert "test-fair-job" in fair_ids
        assert "test-top-job" not in fair_ids
        assert "test-good-job" not in fair_ids

        stats = res_top.json()["stats"]
        assert "fair_match" in stats
        assert "good_match" in stats
        assert "top_match" in stats
    finally:
        conn.execute("DELETE FROM processed_jobs WHERE job_id IN (?, ?, ?)", ("test-top-job", "test-good-job", "test-fair-job"))
        conn.commit()
        conn.close()



def test_jobs_list_endpoint(client):
    res = client.get("/api/jobs?tab=actionable")
    assert res.status_code == 200
    data = res.json()
    assert "stats" in data
    assert "jobs" in data



def test_job_rejection_status_and_learning_data(client):
    from job_filter.db.connection import connect
    from job_filter.repositories import jobs_repo

    test_id = "test-reject-endpoint-1"
    conn = connect()
    try:
        jobs_repo.replace_job(conn, {
            "job_id": test_id,
            "title": "Backend Dev",
            "company": "RejectTest Corp",
            "url": "http://example.com/reject",
            "date_posted": "2026-11-05",
            "matched": 1,
            "score": 80,
        })
        conn.commit()
    finally:
        conn.close()

    # Mark as rejected with reason
    patch_res = client.patch(
        f"/api/jobs/{test_id}/status",
        json={
            "user_status": "rejected",
            "user_reject_reason": "Not enough remote flexibility (requires on-site visits)",
        },
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["user_status"] == "rejected"
    assert "remote flexibility" in patch_res.json()["user_reject_reason"]

    # Verify tab=actionable excludes it
    act_res = client.get("/api/jobs?tab=actionable")
    assert act_res.status_code == 200
    act_ids = [j["job_id"] for j in act_res.json()["jobs"]]
    assert test_id not in act_ids

    # Verify tab=rejected includes it
    rej_res = client.get("/api/jobs?tab=rejected")
    assert rej_res.status_code == 200
    rej_job = next((j for j in rej_res.json()["jobs"] if j["job_id"] == test_id), None)
    assert rej_job is not None
    assert rej_job["user_reject_reason"] == "Not enough remote flexibility (requires on-site visits)"

    # Verify training data endpoint
    learn_res = client.get("/api/jobs/user-rejections")
    assert learn_res.status_code == 200
    rejections = learn_res.json()
    found = next((r for r in rejections if r["job_id"] == test_id), None)
    assert found is not None
    assert found["user_reject_reason"] == "Not enough remote flexibility (requires on-site visits)"

    # Return to new
    reset_res = client.patch(
        f"/api/jobs/{test_id}/status",
        json={"user_status": "new"},
    )
    assert reset_res.status_code == 200
    assert reset_res.json()["user_status"] == "new"

    # Cleanup test record
    conn = connect()
    try:
        conn.execute("DELETE FROM processed_jobs WHERE job_id = ?", (test_id,))
        conn.commit()
    finally:
        conn.close()



def test_rejected_tab_subcategories_and_restoring(client):
    from job_filter.db.connection import connect
    from job_filter.repositories import jobs_repo

    user_job_id = "test-user-rej-1"
    auto_job_id = "test-auto-rej-1"
    conn = connect()
    try:
        # 1. Job rejected by user
        jobs_repo.replace_job(conn, {
            "job_id": user_job_id,
            "title": "Agentic Engineer",
            "company": "UserRej Corp",
            "url": "http://example.com/user-rej",
            "date_posted": "2026-11-06",
            "matched": 1,
            "score": 75,
            "user_status": "rejected",
            "user_reject_reason": "Командировки",
        })
        # 2. Job rejected automatically
        jobs_repo.replace_job(conn, {
            "job_id": auto_job_id,
            "title": "Junior Python Dev",
            "company": "AutoRej Corp",
            "url": "http://example.com/auto-rej",
            "date_posted": "2026-11-06",
            "matched": 0,
            "score": 30,
            "reject_reason": "single_country_lock:UK-only",
            "user_status": "new",
        })
        conn.commit()
    finally:
        conn.close()

    try:
        # Check tab=rejected
        rej_res = client.get("/api/jobs?tab=rejected")
        assert rej_res.status_code == 200
        data = rej_res.json()
        assert "rejected_user" in data["stats"]
        assert "rejected_auto" in data["stats"]

        u_job = next((j for j in data["jobs"] if j["job_id"] == user_job_id), None)
        assert u_job is not None
        assert u_job["rejection_source"] == "user"
        assert u_job["rejection_category"] == "user_manual"
        assert u_job["rejection_reason_display"] == "Командировки"

        a_job = next((j for j in data["jobs"] if j["job_id"] == auto_job_id), None)
        assert a_job is not None
        assert a_job["rejection_source"] == "auto"
        assert a_job["rejection_category"] == "location"
        assert "UK-only" in a_job["rejection_reason_display"]

        # Restore auto job to feed via saved status
        patch_res = client.patch(
            f"/api/jobs/{auto_job_id}/status",
            json={"user_status": "saved"},
        )
        assert patch_res.status_code == 200

        # Check that saved job now appears in actionable
        act_res = client.get("/api/jobs?tab=actionable")
        assert act_res.status_code == 200
        saved_job = next((j for j in act_res.json()["jobs"] if j["job_id"] == auto_job_id), None)
        assert saved_job is not None
        assert saved_job["user_status"] == "saved"

        # And is excluded from tab=rejected
        rej_res2 = client.get("/api/jobs?tab=rejected")
        assert rej_res2.status_code == 200
        assert not any(j["job_id"] == auto_job_id for j in rej_res2.json()["jobs"])
    finally:
        conn = connect()
        try:
            conn.execute("DELETE FROM processed_jobs WHERE job_id IN (?, ?)", (user_job_id, auto_job_id))
            conn.commit()
        finally:
            conn.close()



def test_job_description_and_rescore_diff_endpoints(client):
    from job_filter.db.connection import connect
    from job_filter.repositories import jobs_repo

    conn = connect()
    try:
        jobs_repo.replace_job(conn, {
            "job_id": "test-desc-1",
            "title": "Senior AI Engineer",
            "company": "AgentCo",
            "url": "http://example.com/desc",
            "description": "Full vacancy markdown description here",
            "matched": 0,
            "score": 40,
            "reject_reason": "country_pool_lock:Czechia, Slovakia",
        })
        conn.commit()
    finally:
        conn.close()

    desc_res = client.get("/api/jobs/test-desc-1/description")
    assert desc_res.status_code == 200
    assert desc_res.json()["description"] == "Full vacancy markdown description here"

    rej_res = client.get("/api/jobs?tab=rejected")
    assert rej_res.status_code == 200
    job = next((j for j in rej_res.json()["jobs"] if j["job_id"] == "test-desc-1"), None)
    assert job is not None
    assert job["has_description"] is True
    assert job["rejection_category"] == "location"
    assert "Czechia, Slovakia" in job["rejection_reason_display"]

    diff_res = client.get("/api/jobs/rescore-diff")
    assert diff_res.status_code == 200
    assert "promoted_to_matched" in diff_res.json()



def test_manual_application_extended_stages_notes_and_timeline(client):
    # 1. Create a manual application with notes, salary, recruiter, ATS URL, work type
    create_res = client.post(
        "/api/jobs/manual-application",
        json={
            "title": "Backend Engineer",
            "company": "MultiBank",
            "applied_at": "2026-03-25",
            "application_stage": "confirmed",
            "url": "https://www.linkedin.com/jobs/view/4389731952/",
            "apply_url": "https://jobs.ashbyhq.com/mexdigital/f1e71e25",
            "site": "linkedin",
            "work_type": "remote",
            "expected_salary": "$5500 (20k AED)",
            "company_reject_reason": "Апплаился напрямую через Ashby",
            "personal_notes": "Поставил эквивалент $5500 в местной валюте AED",
            "recruiter_contact": "Anna HR, anna@multibank.example",
        },
    )
    assert create_res.status_code == 200
    created = create_res.json()
    job_id = created["job_id"]
    assert job_id.startswith("manual-")
    assert created["user_status"] == "applied"
    assert created["application_stage"] == "confirmed"
    assert created["expected_salary"] == "$5500 (20k AED)"
    assert created["personal_notes"] == "Поставил эквивалент $5500 в местной валюте AED"
    assert created["recruiter_contact"] == "Anna HR, anna@multibank.example"
    assert created["apply_url"] == "https://jobs.ashbyhq.com/mexdigital/f1e71e25"
    assert len(created["application_stage_history"]) == 1
    assert created["application_stage_history"][0]["stage"] == "confirmed"

    # 2. Quick-move stage to ai_interview WITHOUT sending notes/salary -> must preserve them!
    ai_res = client.patch(
        f"/api/jobs/{job_id}/application-stage",
        json={"application_stage": "ai_interview"},
    )
    assert ai_res.status_code == 200
    ai_data = ai_res.json()
    assert ai_data["application_stage"] == "ai_interview"
    assert ai_data["expected_salary"] == "$5500 (20k AED)"
    assert ai_data["personal_notes"] == "Поставил эквивалент $5500 в местной валюте AED"
    assert ai_data["recruiter_contact"] == "Anna HR, anna@multibank.example"
    assert ai_data["apply_url"] == "https://jobs.ashbyhq.com/mexdigital/f1e71e25"
    assert [h["stage"] for h in ai_data["application_stage_history"]] == ["confirmed", "ai_interview"]

    # 3. Move to tech_interview with updated feedback & notes, then to offer
    tech_res = client.patch(
        f"/api/jobs/{job_id}/application-stage",
        json={
            "application_stage": "tech_interview",
            "company_reject_reason": "Пройдено AI-интервью, назначен техсобес на четверг",
            "personal_notes": "Повторить системный дизайн и Python asyncio",
        },
    )
    assert tech_res.status_code == 200
    tech_data = tech_res.json()
    assert tech_data["application_stage"] == "tech_interview"
    assert tech_data["personal_notes"] == "Повторить системный дизайн и Python asyncio"
    assert [h["stage"] for h in tech_data["application_stage_history"]] == [
        "confirmed",
        "ai_interview",
        "tech_interview",
    ]

    # 4. Verify tab=applied returns the job with deserialized history and accurate stats
    list_res = client.get("/api/jobs?tab=applied")
    assert list_res.status_code == 200
    list_data = list_res.json()
    assert list_data["stats"]["applied_interview"] >= 1
    found = next(j for j in list_data["jobs"] if j["job_id"] == job_id)
    assert found["application_stage"] == "tech_interview"
    assert len(found["application_stage_history"]) == 3



def test_interview_plan_followup_and_rejected_after_stage(client):
    # 1. Create manual application at hr_interview stage
    create_res = client.post(
        "/api/jobs/manual-application",
        json={
            "title": "Staff AI Engineer",
            "company": "RoadmapCo",
            "application_stage": "hr_interview",
            "follow_up_date": "2026-12-10",
            "follow_up_contact": "Anna HR @anna_hr",
            "interview_plan": [
                {
                    "stage": "hr_interview",
                    "title": "HR-скрининг",
                    "status": "passed",
                    "date": "2026-12-04",
                    "follow_up_date": "2026-12-08",
                    "contact": "Anna HR",
                    "notes": "Хороший созвон, следующий этап — тех",
                },
                {
                    "stage": "tech_interview",
                    "title": "Техническое интервью",
                    "status": "planned",
                    "notes": "Live coding + System Design 60 мин",
                },
                {
                    "stage": "final_interview",
                    "title": "Финал с CTO",
                    "status": "planned",
                },
            ],
        },
    )
    assert create_res.status_code == 200
    created = create_res.json()
    job_id = created["job_id"]
    assert created["follow_up_date"] == "2026-12-10"
    assert created["follow_up_contact"] == "Anna HR @anna_hr"
    assert len(created["interview_plan"]) == 3
    assert created["interview_plan"][0]["status"] == "passed"

    # 2. Move to tech_interview, then reject without explicit rejected_after_stage -> auto-inferred as tech_interview
    p1 = client.patch(
        f"/api/jobs/{job_id}/application-stage",
        json={"application_stage": "tech_interview"},
    )
    assert p1.status_code == 200

    p2 = client.patch(
        f"/api/jobs/{job_id}/application-stage",
        json={
            "application_stage": "rejected_by_company",
            "company_reject_reason": "Не хватило опыта с Kubernetes",
        },
    )
    assert p2.status_code == 200
    assert p2.json()["rejected_after_stage"] == "tech_interview"

    # 3. Verify GET /api/jobs?tab=applied returns follow_up, interview_plan, rejected_after_stage
    list_res = client.get("/api/jobs?tab=applied")
    assert list_res.status_code == 200
    found = next(j for j in list_res.json()["jobs"] if j["job_id"] == job_id)
    assert found["follow_up_date"] == "2026-12-10"
    assert found["follow_up_contact"] == "Anna HR @anna_hr"
    assert found["rejected_after_stage"] == "tech_interview"
    assert len(found["interview_plan"]) == 3

    # 4. Verify analytics reports rejected_after_stages
    an_res = client.get("/api/jobs/analytics?days=0")
    assert an_res.status_code == 200
    ras = an_res.json()["rejected_after_stages"]
    assert any(item["stage"] == "tech_interview" and item["count"] == 1 for item in ras)



def test_interview_plan_awaiting_feedback_status(client):
    create_res = client.post(
        "/api/jobs/manual-application",
        json={
            "title": "AI Engineer",
            "company": "FormCo",
            "application_stage": "ai_interview",
            "interview_plan": [
                {
                    "stage": "ai_interview",
                    "title": "AI-интервью",
                    "status": "awaiting_feedback",
                    "date": "2026-12-22",
                    "notes": "Заполнил форму, жду ответа",
                },
                {
                    "stage": "hr_interview",
                    "title": "HR-скрининг",
                    "status": "planned",
                },
            ],
        },
    )
    assert create_res.status_code == 200
    created = create_res.json()
    job_id = created["job_id"]
    assert created["interview_plan"][0]["status"] == "awaiting_feedback"

    # Rejecting while awaiting_feedback infers rejected_after_stage from the awaiting step
    rej_res = client.patch(
        f"/api/jobs/{job_id}/application-stage",
        json={
            "application_stage": "rejected_by_company",
            "interview_plan": created["interview_plan"],
        },
    )
    assert rej_res.status_code == 200
    assert rej_res.json()["rejected_after_stage"] == "ai_interview"

