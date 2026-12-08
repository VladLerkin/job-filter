from job_filter.llm.application_tracker import (
    _extract_canonical_email_key,
    build_gemini_tracker_prompt,
    match_updates_to_applied_jobs,
    parse_tracker_report_heuristic,
)
from job_filter.services.gmail_imap import filter_relevant_messages


def test_extract_canonical_email_key_unifies_hex_and_decimal_gmail_ids():
    hex_url = "https://mail.google.com/mail/u/0/#all/1a2380066abdfee0"
    dec_url = (
        "https://mail.google.com/mail/?authuser=vladlerkin@gmail.com"
        "#all/thread-f:1883489834219994848|msg-f:1883489834219994848"
    )
    assert _extract_canonical_email_key(hex_url) == "gmail:1a2380066abdfee0"
    assert _extract_canonical_email_key(dec_url) == "gmail:1a2380066abdfee0"


def test_match_updates_never_fans_out_by_placeholder_company_name():
    applied_jobs = [
        {"job_id": "hf-1", "company": "Hirify Employer", "title": "Senior Python Developer"},
        {"job_id": "hf-2", "company": "Hirify Employer", "title": "Senior Java Developer"},
    ]
    raw_updates = [
        {
            "company": "Hirify Employer",
            "stage": "hr_interview",
            "reason": "Приглашение на скрининг",
            "thread_id": "1a2380066abdfee0",
        }
    ]
    assert match_updates_to_applied_jobs(raw_updates, applied_jobs) == []


def test_match_updates_blocks_email_already_linked_to_real_company():
    applied_jobs = [
        {
            "job_id": "hf-1509489",
            "company": "Welldin",
            "title": "Middle/Senior Java Backend Engineer (Fintech)",
            "application_email_url": (
                "https://mail.google.com/mail/?authuser=vladlerkin@gmail.com"
                "#all/thread-f:1883489834219994848|msg-f:1883489834219994848"
            ),
        },
        {
            "job_id": "hf-1383903",
            "company": "Hirify Employer",
            "title": "Старший backend-разработчик (Python)",
        },
    ]
    raw_updates = [
        {
            "job_id": "hf-1383903",
            "company": "Hirify Employer",
            "stage": "hr_interview",
            "reason": "Рекрутёр Aleksandr попросил заполнить анкету на Welldin",
            "email_url": "https://mail.google.com/mail/u/0/#all/1a2380066abdfee0",
        }
    ]
    assert match_updates_to_applied_jobs(raw_updates, applied_jobs) == []


def test_match_updates_blocks_same_email_fanout_across_multiple_placeholder_jobs():
    applied_jobs = [
        {"job_id": "hf-1", "company": "Hirify Employer", "title": "Senior Java Developer"},
        {"job_id": "hf-2", "company": "Hirify Employer", "title": "Senior Python Developer"},
    ]
    raw_updates = [
        {
            "job_id": "hf-1",
            "company": "Hirify Employer",
            "stage": "hr_interview",
            "reason": "Screening form",
            "email_url": "https://mail.google.com/mail/u/0/#all/1a2380066abdfee0",
        },
        {
            "job_id": "hf-2",
            "company": "Hirify Employer",
            "stage": "hr_interview",
            "reason": "Screening form",
            "email_url": "https://mail.google.com/mail/u/0/#all/1a2380066abdfee0",
        },
    ]
    assert match_updates_to_applied_jobs(raw_updates, applied_jobs) == []


def test_match_updates_allows_unique_job_id_update_for_single_placeholder_job():
    applied_jobs = [
        {"job_id": "hf-1", "company": "Hirify Employer", "title": "Senior Java Developer"},
        {"job_id": "hf-2", "company": "Hirify Employer", "title": "Senior Python Developer"},
    ]
    raw_updates = [
        {
            "job_id": "hf-1",
            "company": "Hirify Employer",
            "stage": "hr_interview",
            "reason": "Unique interview invite for Senior Java Developer",
            "email_url": "https://mail.google.com/mail/u/0/#all/abcdef1234567890",
        }
    ]
    matched = match_updates_to_applied_jobs(raw_updates, applied_jobs)
    assert len(matched) == 1
    assert matched[0]["job_id"] == "hf-1"
    assert matched[0]["stage"] == "hr_interview"


def test_heuristic_and_prompt_and_imap_ignore_placeholder_company_tokens():
    applied_jobs = [
        {"job_id": "hf-1", "company": "Hirify Employer", "title": "Senior Java Developer"},
        {"job_id": "li-1", "company": "Welldin", "title": "Java Backend Engineer"},
    ]
    prompt = build_gemini_tracker_prompt(applied_jobs)
    assert "Hirify Employer" not in prompt
    assert "Welldin" in prompt

    heur = parse_tracker_report_heuristic(
        "- Hirify Employer — Приглашение на HR интервью https://mail.google.com/mail/u/0/#all/1a2380066abdfee0",
        applied_jobs,
    )
    assert heur["updates"] == []

    messages = [
        {"from": "noreply@hirify.me", "subject": "Weekly digest", "snippet": "News from Hirify"},
        {"from": "hr@welldin.app", "subject": "Hello", "snippet": "Message from Welldin"},
    ]
    filtered = filter_relevant_messages(messages, applied_jobs)
    assert len(filtered) == 1
    assert filtered[0]["from"] == "hr@welldin.app"
