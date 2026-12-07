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
        "job_filter.services.jobs_service.sync_applied_tracker_from_gmail",
        side_effect=GmailImapError("Gmail IMAP не настроен"),
    ):
        r = client.post("/api/jobs/applied-tracker/sync-gmail", json={"days": 14})
        assert r.status_code == 400
        assert "Gmail IMAP" in r.json()["detail"]
