"""Юнит-тесты для модуля чтения Gmail IMAP и API синхронизации статусов откликов."""
from unittest.mock import patch

from fastapi.testclient import TestClient

from job_filter.api.app import create_app
from job_filter.services.gmail_imap import (
    GmailImapError,
    _parse_imap_fetch_data,
    clean_body_snippet,
    decode_mime_header,
    filter_relevant_messages,
    format_gmail_thread_hex,
    format_messages_as_report,
    mask_email,
)


def test_mask_email():
    assert mask_email("vlad.lerkin@gmail.com") == "vl***@gmail.com"
    assert mask_email("a@b.co") == "a***@b.co"
    assert mask_email("") is None
    assert mask_email("invalid") is None


def test_format_gmail_thread_hex():
    dec_val = int("195a3b2c1d4e5f6a", 16)
    assert format_gmail_thread_hex(dec_val) == "195a3b2c1d4e5f6a"
    assert format_gmail_thread_hex(str(dec_val)) == "195a3b2c1d4e5f6a"
    assert format_gmail_thread_hex("not-a-number") is None
    assert format_gmail_thread_hex(None) is None


def test_decode_mime_header():
    encoded = "=?UTF-8?B?0J/RgNC40LPQu9Cw0YjQtdC90LjQtSDQvdCwINC40L3RgtC10YDQstGM0Y4=?="
    assert decode_mime_header(encoded) == "Приглашение на интервью"
    assert decode_mime_header("Thank you for applying to Acme") == "Thank you for applying to Acme"


def test_clean_body_snippet_strips_html_and_mime():
    raw = (
        b"--000000000000abcdef\r\n"
        b"Content-Type: text/html; charset=UTF-8\r\n\r\n"
        b"<html><head><style>body { color: red; }</style></head>"
        b"<body><p>Hi Vlad,</p><p>Thank you for applying to <b>Neptune Digital</b>!</p></body></html>"
    )
    snippet = clean_body_snippet(raw)
    assert "color: red" not in snippet
    assert "Content-Type" not in snippet
    assert "Hi Vlad, Thank you for applying to Neptune Digital" in snippet


def test_filter_relevant_messages_prioritizes_applied_companies():
    applied_jobs = [
        {"job_id": "1", "company": "Neptune Digital", "title": "Senior Engineer", "application_stage": "applied"},
        {"job_id": "2", "company": "OldCorp", "title": "Staff", "application_stage": "rejected_by_company"},
    ]
    messages = [
        {"from": "uber@uber.com", "subject": "Your Friday trip receipt", "snippet": "Total $14.50"},
        {"from": "hr@neptune.digital", "subject": "Next steps", "snippet": "We reviewed your profile at Neptune"},
        {"from": "no-reply@ashbyhq.com", "subject": "Thank you for applying to StartupX", "snippet": "Application received"},
    ]

    relevant = filter_relevant_messages(messages, applied_jobs)
    assert len(relevant) == 2
    assert relevant[0]["from"] == "hr@neptune.digital"
    assert relevant[1]["from"] == "no-reply@ashbyhq.com"


def test_format_messages_as_report_includes_thread_id_and_url():
    report = format_messages_as_report([
        {
            "date": "2026-12-06",
            "from": "Recruiting <hr@acme.io>",
            "subject": "Interview invitation",
            "thread_id": "195a3b2c1d4e5f6a",
            "email_url": "https://mail.google.com/mail/u/0/#all/195a3b2c1d4e5f6a",
            "snippet": "Let's schedule an HR screen.",
        }
    ])
    assert "195a3b2c1d4e5f6a" in report
    assert "https://mail.google.com/mail/u/0/#all/195a3b2c1d4e5f6a" in report
    assert "Interview invitation" in report


def test_parse_imap_fetch_data_groups_body_before_headers():
    """Реальный формат Gmail IMAP: BODY[TEXT] приходит раньше HEADER.FIELDS внутри одного seqnum."""
    fetch_data = [
        (b"15422 (X-GM-THRID 1883912439646226539 BODY[TEXT]<0> {20}", b"First body snippet"),
        (b" BODY[HEADER.FIELDS (FROM SUBJECT DATE)] {60}", b"From: hr@first.io\r\nSubject: First Role\r\nDate: Sun, 07 Dec 2026 10:00:00 +0000\r\n\r\n"),
        b")",
        (b"15423 (X-GM-THRID 1883911593224391048 BODY[TEXT]<0> {21}", b"Second body snippet"),
        (b" BODY[HEADER.FIELDS (FROM SUBJECT DATE)] {61}", b"From: hr@second.io\r\nSubject: Second Role\r\nDate: Sun, 07 Dec 2026 11:00:00 +0000\r\n\r\n"),
        b")",
    ]
    msgs = _parse_imap_fetch_data(fetch_data)
    assert len(msgs) == 2
    # Новые сверху (15423 первый)
    assert msgs[0]["from"] == "hr@second.io"
    assert msgs[0]["subject"] == "Second Role"
    assert msgs[0]["snippet"] == "Second body snippet"
    assert msgs[0]["thread_id"] == format(1883911593224391048, "x")

    assert msgs[1]["from"] == "hr@first.io"
    assert msgs[1]["subject"] == "First Role"
    assert msgs[1]["snippet"] == "First body snippet"
    assert msgs[1]["thread_id"] == format(1883912439646226539, "x")


def test_gmail_status_and_sync_endpoints(tmp_path, monkeypatch):
    db_path = tmp_path / "test_jobs.db"
    monkeypatch.setattr("job_filter.config.DB_PATH", db_path)
    app = create_app()
    client = TestClient(app)

    with patch("job_filter.config.get_gmail_imap_credentials", return_value=("", "")):
        r = client.get("/api/jobs/applied-tracker/gmail-status")
        assert r.status_code == 200
        assert r.json()["configured"] is False

    with patch("job_filter.config.get_gmail_imap_credentials", return_value=("vlad@gmail.com", "abcd1234efgh5678")):
        r = client.get("/api/jobs/applied-tracker/gmail-status")
        assert r.status_code == 200
        data = r.json()
        assert data["configured"] is True
        assert data["email_masked"] == "vl***@gmail.com"

    with patch(
        "job_filter.services.tracker_service.sync_applied_tracker_from_gmail",
        side_effect=GmailImapError("Gmail IMAP не настроен"),
    ):
        r = client.post("/api/jobs/applied-tracker/sync-gmail", json={"days": 14})
        assert r.status_code == 400
        assert "Gmail IMAP" in r.json()["detail"]


def test_filter_relevant_messages_drops_job_alert_digests_and_works_with_empty_applied():
    messages = [
        {"from": "jobalerts@linkedin.com", "subject": "New jobs for you: Staff Engineer", "snippet": "Apply now"},
        {"from": "no-reply@ashbyhq.com", "subject": "Thank you for applying to Acme AI", "snippet": "We received your application"},
    ]
    relevant = filter_relevant_messages(messages, [])
    assert len(relevant) == 1
    assert relevant[0]["from"] == "no-reply@ashbyhq.com"


def test_approve_discovered_applications_respects_stage_priority(tmp_path, monkeypatch):
    from job_filter.db.connection import db_session, init_db
    from job_filter.repositories import jobs_repo

    db_path = tmp_path / "test_approve.db"
    monkeypatch.setattr("job_filter.config.DB_PATH", db_path)
    init_db(db_path)
    app = create_app()
    client = TestClient(app)

    with db_session(db_path) as conn:
        # 1. Existing job in 'saved' status -> should be promoted to applied
        jobs_repo.replace_job(conn, {
            "job_id": "li-saved-1",
            "site": "linkedin",
            "title": "Staff Backend Engineer",
            "company": "Stripe",
            "user_status": "saved",
            "matched": 1,
        })
        # 2. Existing Applied job at tech_interview -> must NOT be downgraded to confirmed
        jobs_repo.create_manual_application(conn, {
            "job_id": "li-app-1",
            "site": "linkedin",
            "title": "Senior AI Engineer",
            "company": "Anthropic",
            "application_stage": "tech_interview",
        })
        # 3. Existing Applied job at hr_interview -> rejection MUST override and record rejected_after_stage
        jobs_repo.create_manual_application(conn, {
            "job_id": "li-app-2",
            "site": "linkedin",
            "title": "Principal Engineer",
            "company": "Databricks",
            "application_stage": "hr_interview",
        })
        conn.commit()

    payload = {
        "items": [
            # Brand new external application
            {
                "company": "Linear",
                "title": "Staff Engineer",
                "stage": "hr_interview",
                "reason": "HR screen invite",
                "email_url": "https://mail.google.com/mail/u/0/#all/1234567890abcdef",
                "applied_at": "2026-12-12",
            },
            # Promote saved DB job
            {
                "company": "Stripe",
                "title": "Staff Backend Engineer",
                "stage": "confirmed",
                "reason": "Application received",
                "email_url": "https://mail.google.com/mail/u/0/#all/abcdef1234567890",
                "existing_job_id": "li-saved-1",
            },
            # Attempt downgrade on existing Applied job -> must keep tech_interview
            {
                "company": "Anthropic",
                "title": "Senior AI Engineer",
                "stage": "confirmed",
                "reason": "Late confirmation",
            },
            # Rejection on existing Applied job -> must override hr_interview
            {
                "company": "Databricks",
                "title": "Principal Engineer",
                "stage": "rejected_by_company",
                "reason": "Выбрали другого кандидата",
            },
        ]
    }

    r = client.post("/api/jobs/applied-tracker/approve-discovered", json=payload)
    assert r.status_code == 200
    body = r.json()
    assert body["created_count"] == 1
    assert body["promoted_count"] == 1
    assert body["updated_count"] == 1
    assert body["skipped_count"] == 1

    with db_session(db_path) as conn:
        applied = jobs_repo.list_applied_jobs(conn)
        by_comp = {j["company"]: j for j in applied}

        assert by_comp["Linear"]["site"] == "gmail"
        assert by_comp["Linear"]["job_id"].startswith("gmail-")
        assert by_comp["Linear"]["application_stage"] == "hr_interview"

        assert by_comp["Stripe"]["job_id"] == "li-saved-1"
        assert by_comp["Stripe"]["user_status"] == "applied"
        assert by_comp["Stripe"]["application_stage"] == "confirmed"

        # Priority preserved: NOT downgraded!
        assert by_comp["Anthropic"]["application_stage"] == "tech_interview"

        # Rejection overrides active stage and records rejected_after_stage
        assert by_comp["Databricks"]["application_stage"] == "rejected_by_company"
        assert by_comp["Databricks"]["rejected_after_stage"] == "hr_interview"
        assert by_comp["Databricks"]["company_reject_reason"] == "Выбрали другого кандидата"
