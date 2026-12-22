"""Интеграционные тесты API через FastAPI TestClient на изолированной тестовой БД."""
import pytest
from fastapi.testclient import TestClient

from app import app
from job_filter import config
from job_filter.db.connection import init_db
from job_filter.scoring.matrix import invalidate_matrix_cache


@pytest.fixture(autouse=True)
def isolated_test_db(tmp_path, monkeypatch):
    test_db = tmp_path / "test_api_jobs.db"
    monkeypatch.setattr(config, "DB_PATH", test_db)
    invalidate_matrix_cache()
    init_db(test_db)
    yield test_db
    invalidate_matrix_cache()


@pytest.fixture
def client():
    return TestClient(app)


def test_index_page(client):
    res = client.get("/")
    assert res.status_code == 200
    assert "Job Filter" in res.text


def test_v2_ui_route(client):
    res = client.get("/v2")
    assert res.status_code == 200
    assert "Job Filter" in res.text

    assets_dir = config.FRONTEND_DIST_DIR / "assets"
    if assets_dir.is_dir():
        asset = next(assets_dir.iterdir(), None)
        if asset is not None and asset.is_file():
            res_asset = client.get(f"/v2/assets/{asset.name}")
            assert res_asset.status_code == 200


def test_candidate_endpoints(client):
    res = client.get("/api/candidate")
    assert res.status_code == 200
    data = res.json()
    assert "profile_text" in data
    assert "geo_preferences" in data
    assert "current_location" in data["geo_preferences"]

    put_res = client.put(
        "/api/candidate",
        json={
            "profile_text": "Updated profile text",
            "cv_text": "Updated CV markdown",
            "geo_preferences": {
                **data["geo_preferences"],
                "relocation_policy": "no_relocation",
            },
        },
    )
    assert put_res.status_code == 200
    assert put_res.json()["geo_preferences"]["relocation_policy"] == "no_relocation"

    # Проверяем, что изменения реально закоммитились в SQLite после закрытия соединения
    get_after = client.get("/api/candidate")
    assert get_after.status_code == 200
    after_data = get_after.json()
    assert after_data["profile_text"] == "Updated profile text"
    assert after_data["cv_text"] == "Updated CV markdown"
    assert after_data["geo_preferences"]["relocation_policy"] == "no_relocation"


def test_skills_matrix_endpoint(client):
    res = client.get("/api/skills/matrix")
    assert res.status_code == 200
    data = res.json()
    assert "categories" in data
    assert "skills" in data
    assert len(data["skills"]) > 0
    assert all(isinstance(s["is_primary"], bool) for s in data["skills"])


def test_skills_recalculate_points_endpoint(client):
    # Создаём навык со сбитым weight_points=0 при опыте 4 года в core_backend (multiplier=2, cap=20 -> 8)
    save_res = client.post(
        "/api/skills/item",
        json={
            "skill_id": "recalc_test_skill",
            "category_id": "core_backend",
            "name": "RecalcTest",
            "years_experience": 4.0,
            "weight_points": 0,
            "is_primary": False,
            "aliases": ["recalctest"],
        },
    )
    assert save_res.status_code == 200
    assert save_res.json()["weight_points"] == 0

    recalc_res = client.post("/api/skills/recalculate-points")
    assert recalc_res.status_code == 200
    assert recalc_res.json()["updated_count"] >= 1

    matrix = client.get("/api/skills/matrix").json()
    sk = next(s for s in matrix["skills"] if s["skill_id"] == "recalc_test_skill")
    assert sk["weight_points"] == 8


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


def test_blacklist_endpoints(client):
    res = client.get("/api/blacklist")
    assert res.status_code == 200
    assert "boards" in res.json()

    res_check = client.get("/api/blacklist/check?url=https://careers.icims.com/job&auto_link=false")
    assert res_check.status_code == 200
    assert res_check.json()["is_blacklisted"] is True

    # Aggregators cannot be blacklisted
    bad_res = client.post(
        "/api/blacklist",
        json={"domain_or_url": "https://www.linkedin.com/jobs/view/123", "reason": "test"},
    )
    assert bad_res.status_code == 400
    assert "агрегатор" in bad_res.json()["detail"]


def test_pipeline_status(client):
    res = client.get("/api/pipeline/status")
    assert res.status_code == 200
    assert "running" in res.json()


def test_hirify_feeds_endpoint(client):
    res = client.get("/api/hirify/feeds")
    assert res.status_code == 200
    data = res.json()
    assert "configured" in data
    assert "feeds" in data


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


def test_macro_settings_and_provider_checks_and_cross_board_dedup(client, monkeypatch):
    from job_filter.db.connection import connect
    from job_filter.repositories import jobs_repo
    from job_filter.services import pipeline

    # 1. Check initial macro settings & provider check statuses
    res_get = client.get("/api/pipeline/macro-settings")
    assert res_get.status_code == 200
    data_get = res_get.json()
    assert "macro_settings" in data_get
    assert "provider_checks" in data_get
    assert data_get["macro_settings"]["execution_mode"] == "per_provider"
    assert data_get["macro_settings"]["hours_mode"] == "auto_from_last_run"
    assert set(data_get["provider_checks"].keys()) == {"linkedin", "hirify", "upwork", "freehire"}

    # 2. Save updated macro settings
    new_settings = {
        "execution_mode": "batch_all_then_llm",
        "hours_mode": "fixed",
        "default_hours_old": 12,
        "max_auto_hours_old": 48,
        "results_wanted": 30,
        "llm_limit": 25,
        "steps": [
            {
                "site": "hirify",
                "enabled": True,
                "hirify_mode": "feeds",
                "hirify_feed_id": "all_active",
                "locations": ["Worldwide"],
                "countries": [],
            },
            {
                "site": "upwork",
                "enabled": True,
                "locations": ["Worldwide"],
                "countries": [],
                "easy_apply": False,
            },
            {
                "site": "linkedin",
                "enabled": True,
                "locations": ["EMEA"],
                "countries": [],
                "easy_apply": False,
            },
        ],
    }
    res_put = client.put("/api/pipeline/macro-settings", json=new_settings)
    assert res_put.status_code == 200
    saved = res_put.json()["macro_settings"]
    assert saved["execution_mode"] == "batch_all_then_llm"
    assert saved["hours_mode"] == "fixed"
    assert saved["default_hours_old"] == 12
    assert len(saved["steps"]) == 4
    assert len([s for s in saved["steps"] if s["enabled"]]) == 3

    # 3. Record provider check and verify status endpoint reflects it
    conn = connect()
    try:
        pipeline.record_provider_check(
            conn,
            "linkedin",
            hours_old_used=6,
            fetched_count=42,
            matched_count=7,
            location="EMEA",
        )
        jobs_repo.replace_job(conn, {
            "job_id": "existing-li-1",
            "title": "Senior Agentic AI Engineer",
            "company": "Acme Robotics",
            "site": "linkedin",
            "url": "https://linkedin.com/jobs/view/1",
            "matched": 1,
            "score": 85,
        })
        conn.commit()
        keys = jobs_repo.get_processed_title_company_keys(conn)
        assert "senior agentic ai engineer::acme robotics" in keys
    finally:
        conn.close()

    res_status = client.get("/api/pipeline/providers-status")
    assert res_status.status_code == 200
    li_check = res_status.json()["provider_checks"]["linkedin"]
    assert li_check["last_checked_at"] is not None
    assert li_check["fetched_count"] == 42
    assert li_check["matched_count"] == 7
    assert li_check["recommended_hours_old"] >= 2

    # 4. Verify run_macro_pipeline executes steps in both modes
    calls = []

    def fake_fetch_and_filter_jobs(**kwargs):
        calls.append(("fetch", kwargs["site_names"][0], kwargs.get("location"), kwargs.get("run_llm_enrichment")))
        return []

    def fake_enrich(conn, **kwargs):
        calls.append(("enrich", kwargs.get("limit")))
        return 3

    monkeypatch.setattr(pipeline, "fetch_and_filter_jobs", fake_fetch_and_filter_jobs)
    monkeypatch.setattr(pipeline, "enrich_and_score_pending_jobs", fake_enrich)

    summary_batch = pipeline.run_macro_pipeline()
    assert summary_batch["execution_mode"] == "batch_all_then_llm"
    assert summary_batch["steps_executed"] == 3
    assert ("fetch", "hirify", "Worldwide", False) in calls
    assert ("fetch", "upwork", "Worldwide", False) in calls
    assert ("fetch", "linkedin", "EMEA", False) in calls
    assert ("enrich", 25) in calls


def test_search_ui_settings_persistence(client):
    res_get = client.get("/api/pipeline/search-settings")
    assert res_get.status_code == 200
    initial = res_get.json()["search_settings"]
    assert initial["provider"] == "linkedin"
    assert "linkedin" in initial["locations_by_provider"]

    payload = {
        "provider": "linkedin",
        "search_terms": '("Agentic" OR "AI Agent") Engineer Remote, Software Engineer Remote',
        "locations_by_provider": {"linkedin": "Worldwide", "upwork": "Europe"},
        "llm_limit": 35,
        "easy_apply": True,
        "freehire_facets": {"ai_archetype": ["agent_builder"], "work_mode": ["remote"]},
    }
    res_put = client.put("/api/pipeline/search-settings", json=payload)
    assert res_put.status_code == 200
    saved = res_put.json()["search_settings"]
    assert saved["locations_by_provider"]["linkedin"] == "Worldwide"
    assert saved["locations_by_provider"]["upwork"] == "Europe"
    assert saved["llm_limit"] == 35
    assert saved["easy_apply"] is True
    assert saved["freehire_facets"]["ai_archetype"] == ["agent_builder"]

    # Partial update preserves other fields (e.g. freehire_facets)
    res_put2 = client.put("/api/pipeline/search-settings", json={"provider": "freehire"})
    assert res_put2.status_code == 200
    reloaded = client.get("/api/pipeline/search-settings").json()["search_settings"]
    assert reloaded["provider"] == "freehire"
    assert reloaded["locations_by_provider"]["linkedin"] == "Worldwide"
    assert reloaded["freehire_facets"]["ai_archetype"] == ["agent_builder"]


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


def test_llm_status_endpoint(client, monkeypatch):
    from job_filter.llm import agy_client

    monkeypatch.setattr(agy_client, "resolve_agy_bin", lambda: None)
    res = client.get("/api/pipeline/llm-status")
    assert res.status_code == 200
    body = res.json()
    assert body["installed"] is False
    assert body["path"] is None
    assert "antigravity.google" in body["docs_url"]

    monkeypatch.setattr(agy_client, "resolve_agy_bin", lambda: "/usr/local/bin/agy")
    res2 = client.get("/api/pipeline/llm-status")
    assert res2.status_code == 200
    assert res2.json()["installed"] is True
    assert res2.json()["path"] == "/usr/local/bin/agy"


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











