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


def test_normalize_gmail_email_url_fixes_thread_f_and_thread_a():
    from job_filter.llm.application_tracker import (
        build_gmail_direct_url,
        normalize_gmail_email_url,
    )

    # thread-f:<decimal>|msg-f:<decimal> -> hex with authuser preserved
    fixed_f = normalize_gmail_email_url(
        "https://mail.google.com/mail/?authuser=vladlerkin@gmail.com#all/thread-f:1883489834219994848|msg-f:1883489834219994848",
        company="Welldin",
    )
    assert fixed_f == "https://mail.google.com/mail/?authuser=vladlerkin@gmail.com#all/1a2380066abdfee0"

    # thread-a:r... -> fallback to Gmail search preserving authuser
    fixed_a = normalize_gmail_email_url(
        "https://mail.google.com/mail/?authuser=vladlerkin@gmail.com#all/thread-a:r4626058763193313858",
        company="Agentplace",
    )
    assert fixed_a == "https://mail.google.com/mail/?authuser=vladlerkin@gmail.com#search/%22Agentplace%22"

    # rfc822msgid URL is treated as exact email link, NOT generic search fallback
    from job_filter.llm.application_tracker import is_generic_gmail_search_url
    from job_filter.services.gmail_imap import build_gmail_rfc822_url

    rfc_url = build_gmail_rfc822_url("<CAKEUHa+Q=hw@mail.gmail.com>", authuser="vladlerkin@gmail.com")
    assert rfc_url == "https://mail.google.com/mail/?authuser=vladlerkin@gmail.com#search/rfc822msgid%3ACAKEUHa%2BQ%3Dhw%40mail.gmail.com"
    assert not is_generic_gmail_search_url(rfc_url)
    assert is_generic_gmail_search_url(fixed_a)

    # Valid hex Gmail URL and non-Gmail URL stay untouched
    assert (
        normalize_gmail_email_url("https://mail.google.com/mail/u/0/#all/1a2380066abdfee0")
        == "https://mail.google.com/mail/u/0/#all/1a2380066abdfee0"
    )
    assert normalize_gmail_email_url("https://calendly.com/hr/30min") == "https://calendly.com/hr/30min"

    # build_gmail_direct_url converts decimal and thread-f: to hex and rejects thread-a:
    assert build_gmail_direct_url("thread-f:1883489834219994848") == "https://mail.google.com/mail/u/0/#all/1a2380066abdfee0"
    assert build_gmail_direct_url("1883489834219994848") == "https://mail.google.com/mail/u/0/#all/1a2380066abdfee0"
    assert build_gmail_direct_url("thread-a:r4626058763193313858") is None


def test_match_updates_disambiguates_same_company_vacancies_by_email_subject():
    applied_jobs = [
        {"job_id": "hf-1502213", "company": "Agentplace.io", "title": "Forward Deployed Engineer (AI Agents)"},
        {"job_id": "hf-1502233", "company": "Agentplace", "title": "Backend Engineer (AI)"},
    ]
    raw_updates = [
        {
            "company": "Agentplace",
            "stage": "test_task",
            "email_subject": "Re: Forward Deployed Engineer",
            "thread_id": "1a226c2c22ccbd58",
            "reason": "Тестовое на FDE",
        },
        {
            "company": "Agentplace",
            "stage": "test_task",
            "email_subject": "Re: Application Backend Engineer",
            "thread_id": "1a226f6594cc7334",
            "reason": "Тестовое на Backend",
        },
    ]
    matched = match_updates_to_applied_jobs(raw_updates, applied_jobs)
    by_id = {m["job_id"]: m for m in matched}
    assert set(by_id.keys()) == {"hf-1502213", "hf-1502233"}
    assert by_id["hf-1502213"]["email_url"] == "https://mail.google.com/mail/u/0/#all/1a226c2c22ccbd58"
    assert by_id["hf-1502233"]["email_url"] == "https://mail.google.com/mail/u/0/#all/1a226f6594cc7334"


def test_normalize_discovered_applications_reclassifies_applied_and_links_db_jobs():
    from job_filter.llm.application_tracker import normalize_discovered_applications

    applied_jobs = [
        {
            "job_id": "li-1",
            "company": "Teradata",
            "title": "Staff AI Engineer",
            "application_stage": "tech_interview",
            "application_email_url": "https://mail.google.com/mail/u/0/#all/1111222233334444",
        }
    ]
    non_applied_jobs = [
        {
            "job_id": "li-2",
            "company": "Stripe",
            "title": "Staff Backend Engineer",
            "user_status": "saved",
        }
    ]
    raw_new = [
        # Already in Applied -> must be reclassified to updates (not duplicated)
        {
            "company": "Teradata",
            "title": "Staff AI Engineer",
            "stage": "confirmed",
            "reason": "Auto-confirmation",
            "thread_id": "1111222233334444",
        },
        # Exists in DB as 'saved' -> must attach existing_job_id
        {
            "company": "Stripe",
            "title": "Staff Backend Engineer",
            "stage": "hr_interview",
            "reason": "HR screen invite",
            "thread_id": "aaaabbbbccccdddd",
            "date": "2026-12-10",
        },
        # Brand new external application with two emails (confirmed + rejected -> rejected wins)
        {
            "company": "Datadog",
            "title": "Principal Engineer",
            "stage": "confirmed",
            "reason": "Received",
            "thread_id": "2222333344445555",
            "date": "2026-12-08",
        },
        {
            "company": "Datadog",
            "title": "Principal Engineer",
            "stage": "rejected_by_company",
            "reason": "Не подошёл опыт",
            "thread_id": "2222333344445556",
            "date": "2026-12-11",
        },
        # Placeholder company -> ignored
        {
            "company": "Confidential",
            "title": "Engineer",
            "stage": "confirmed",
        },
    ]

    discovered, reclassified = normalize_discovered_applications(raw_new, applied_jobs, all_jobs=non_applied_jobs)
    assert len(reclassified) == 1
    assert reclassified[0]["company"] == "Teradata"

    assert len(discovered) == 2
    by_comp = {d["company"]: d for d in discovered}
    assert by_comp["Stripe"]["existing_job_id"] == "li-2"
    assert by_comp["Stripe"]["existing_user_status"] == "saved"
    assert by_comp["Stripe"]["stage"] == "hr_interview"
    assert by_comp["Stripe"]["applied_at"] == "2026-12-10"

    assert by_comp["Datadog"]["existing_job_id"] is None
    assert by_comp["Datadog"]["stage"] == "rejected_by_company"
    assert by_comp["Datadog"]["reason"] == "Не подошёл опыт"
    assert by_comp["Datadog"]["applied_at"] == "2026-12-08"
