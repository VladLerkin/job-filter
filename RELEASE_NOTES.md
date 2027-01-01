# Release Notes

## v2.10.3
**Release Date:** January 1, 2027

### Bug Fixes & Maintenance
- **Backend Dependency Updates (`requirements.txt`):** Upgraded `python-jobspy` (`1.5.0` → `1.5.1`), `fastapi` (`0.168.4` → `0.170.9`), and `fpdf2` (`2.9.0` → `2.9.1`).
- **Frontend Dependency Updates (`frontend/package-lock.json`):** Updated semver-compatible npm packages including `@tanstack/react-query` (`5.108.9` → `5.109.0`), `lucide-react` (`1.95.0` → `1.98.0`), and `vite` (`8.4.5` → `8.4.6`). Verified production Vite build and all 144 pytest tests pass.

## v2.10.2
**Release Date:** December 28, 2026

### UI & Usability
- **Sidebar Support Button Styling (`frontend/src/layout/Sidebar.tsx`):** Restyled the **Support the Project** button in the sidebar footer to match the neutral styling of standard sidebar action buttons (`bg-zinc-900`, `border-zinc-800`, `text-zinc-400`), with a filled red heart icon (`text-red-500 fill-red-500`).

## v2.10.1
**Release Date:** December 25, 2026

### Features & Architecture
- **Shared Browser Window Startup (`start_app.command`):** Updated `start_app.command` to open Job Filter (`http://localhost:8000`) directly inside the dedicated Chrome profile used by `job-auto-applier` (`~/.ai-job-profile`, CDP port `9222`), reusing an already-running instance via `/json/new` so Job Filter and auto-apply tabs stay side by side in the same browser window.
- **Backend Modularization (`job_filter/api/routers/`, `job_filter/services/`, `job_filter/repositories/`, `job_filter/tracker/`):** Split monolithic API routers, services, and tracker modules into focused domain modules (`auto_apply.py`, `resume.py`, `tracker.py`, `analytics_service.py`, `macro_pipeline_service.py`, `pipeline_settings_service.py`, `tracker_service.py`, `metadata_repo.py`, `job_filter/tracker/*`), and reorganized API tests under `tests/api/`.

### UI & Usability
- **Frontend Feature-Sliced Architecture (`frontend/src/features/`, `frontend/src/layout/`, `frontend/src/shared/`, `frontend/src/api/`):** Reorganized React components by domain (`inbox`, `pipeline`, `resume`, `applications`, `analytics`, `skills`, `blacklist`, `profile`), split `ResumeCabinetView` and `SearchPipelineView` into focused sub-components, and modularized the API client (`http.ts`, `jobs.ts`, `candidate.ts`, `pipeline.ts`, `skills.ts`, `blacklist.ts`).

## v2.10.0
**Release Date:** December 24, 2026

### Features & Architecture
- **One-Click `job-auto-applier` Integration (`job_filter/services/auto_apply_service.py`, `job_filter/api/routers/jobs.py`, `job_filter/api/schemas.py`, `job_filter/config.py`):**
  - Added `GET /api/jobs/auto-apply/status`, `POST /api/jobs/auto-apply/start`, `POST /api/jobs/auto-apply/stop`, and `POST /api/jobs/{job_id}/auto-apply` to trigger automated form filling via `job-auto-applier` (`agy` provider by default) using `job-filter` as the single source of truth for CV text, profile, and resume PDF.
  - Added automatic background startup (`ensure_applier_running`) of sibling `job-auto-applier` when offline, plus an `atexit` shutdown hook (`shutdown_spawned_applier`) so any auto-started applier process terminates cleanly when `job-filter` exits.
  - Automatically updates vacancy status in `jobs.db` based on applier outcome: marks `submitted` jobs as `applied`, and automatically rejects `closed` / `location_restricted` vacancies with matching preset reasons (`Вакансия уже закрыта / недоступна` / `Не подходит локация / гражданство / только определенные страны`).
- **Cached Auto-Apply PDF Storage (`job_filter/api/routers/candidate.py`, `job_filter/services/auto_apply_service.py`):**
  - Added `GET/POST/DELETE /api/candidate/apply-pdf` to store a reusable PDF on disk (`apply_resume.pdf`), automatically synced on Resume Cabinet PDF uploads (`POST /api/candidate/upload-cv-pdf`) and auto-generated once from the structured Resume Cabinet profile if no cached file exists yet.

### UI & Usability
- **Inbox Auto-Apply Controls & Persistent Status Banner (`frontend/src/components/JobsInbox.tsx`, `frontend/src/App.tsx`, `frontend/src/api/client.ts`, `frontend/src/api/types.ts`):**
  - Added an **Auto-Apply** button (with online/auto-start indicator and live Stop control), an **Auto-Submit** toggle, and a persistent dismissible status banner at the top of Inbox showing the exact outcome and reason after each run.
- **Resume Cabinet Auto-Apply PDF Control (`frontend/src/components/ResumeCabinetView.tsx`):**
  - Added an **Auto-Apply PDF** button in the Resume Cabinet header displaying the active cached PDF filename and allowing quick replacement without re-running AI CV analysis.

### Tests & Maintenance
- Added unit tests in `tests/test_auto_apply_service.py` covering PDF storage lifecycle and applier auto-start discovery, and added `apply_resume.pdf` / `apply_resume.meta.json` to `.gitignore`.

## v2.9.1
**Release Date:** December 24, 2026

### UI & Usability
- **Clean CV Export Filename (`job_filter/api/routers/candidate.py`, `frontend/src/api/client.ts`, `tests/test_resume_profile.py`):**
  - Changed the exported Resume Cabinet PDF filename from `{Name}_ATS_Resume.pdf` to `{Name}_CV.pdf` (and the frontend fallback filename from `ATS_Resume.pdf` to `CV.pdf`), normalizing non-alphanumeric characters to underscores.
  - Added an API test verifying the `Content-Disposition` filename header on PDF export.

## v2.9.0
**Release Date:** December 23, 2026

### Features & Architecture
- **Skill Recency Tracking & Configurable Decay Multipliers (`job_filter/db/schema.py`, `job_filter/repositories/skills_repo.py`, `job_filter/scoring/matrix.py`, `job_filter/services/skills_service.py`, `job_filter/api/routers/skills.py`, `job_filter/api/schemas.py`):**
  - Added `last_used_year` column (with soft migration) to `candidate_skills` to track when each skill was last used.
  - Updated `calculate_skill_points` to apply a configurable recency multiplier (`0–2y = 1.0×`, `3–5y = 0.7×`, `6–8y = 0.45×`, `9+y = 0.25×` by default) across all positive skill categories.
  - Added `POST /api/skills/recency-config` (`skill_recency_config_v1` in `app_metadata`) to persist custom age brackets, multipliers, and enable/disable state while automatically recalculating skill weights.
- **Automatic Last-Used Extraction from Resume Cabinet (`job_filter/models/cv.py`, `job_filter/services/resume_profile_service.py`, `job_filter/services/cv_service.py`, `tests/test_skills_diff.py`):**
  - Automatically extracts each skill's latest `end_date` year across work experience intervals during Resume Cabinet sync and includes it in the Skills Diff calculation and persistence.

### UI & Usability
- **Saved Vacancy Description in Interviews & Tests (`frontend/src/components/InterviewsView.tsx`, `frontend/src/i18n/en.ts`, `frontend/src/i18n/ru.ts`):**
  - Added a **Stages & Notes / Description** toggle in the **Interviews & Tests** header so you can read the locally saved vacancy description offline (`GET /api/jobs/{job_id}/description`) while keeping the Gmail and job links intact.
- **Skills Matrix Recency Badges & Years Multiplier Dialog (`frontend/src/components/SkillsView.tsx`, `frontend/src/components/ResumeCabinetView.tsx`, `frontend/src/api/client.ts`, `frontend/src/api/types.ts`, `frontend/src/i18n/en.ts`, `frontend/src/i18n/ru.ts`):**
  - Added a **Last Used** (`Актуальность`) column with color-coded recency badges (`Active` / `{n}y ago` and inline `×mult`) plus an editable **Last used year** input in the skill modal.
  - Added a **Years Multiplier** (`Множители лет`) button in the Skills Matrix toolbar opening a dedicated configuration modal to customize recency thresholds, toggle decay on/off, reset defaults, and save/recalculate points.

## v2.8.0
**Release Date:** December 23, 2026

### Features & Architecture
- **Structured Resume Cabinet & Deterministic Skill-Year Calculation (`job_filter/models/resume_profile.py`, `job_filter/services/resume_profile_service.py`, `job_filter/db/schema.py`, `job_filter/repositories/candidate_repo.py`):**
  - Added `resume_profile_json` to `candidate_settings` to store structured personal cabinet sections (Contacts, Summary, Work Experience with dates/bullets/per-role `Tech Stack`, Skills, Projects, Education, Certifications, and Languages).
  - Implemented deterministic skill-experience calculation that merges overlapping role date intervals per skill across all work experience entries and syncs into `candidate_skills` via the Diff Modal.
  - Added built-in ATS Pre-Flight checks flagging unbacked skills (skills listed in the general section that never appear in Experience or Projects) and missing profile sections.
- **ATS-Safe Single-Column PDF Export (`job_filter/services/ats_pdf_service.py`, `job_filter/api/routers/candidate.py`, `requirements.txt`, `pyproject.toml`):**
  - Added pure-Python `fpdf2` PDF generation (`POST /api/candidate/resume-profile/export-pdf`) with selectable Unicode text, standard `•` bullets, clickable links, toggleable per-role `Tech Stack` lines, optional Skills grouping by category, and raw ATS text preview via `pypdf` (`POST /api/candidate/resume-profile/preview-ats-text`).
- **Resume Cabinet Versioning, Auto-Backups & PDF Parsing (`job_filter/db/schema.py`, `job_filter/llm/cv_analyzer.py`, `job_filter/api/routers/candidate.py`, `tests/test_resume_profile.py`):**
  - Added `resume_profile_backups` table and `/api/candidate/resume-profile/backups` endpoints for manual snapshots, automatic pre-apply/pre-restore backups, version comparison, and one-click restore.
  - Extended `cv_analyzer` to extract structured `resume_profile` sections when uploading PDF resumes.

### UI & Usability
- **New Resume Cabinet View (`frontend/src/components/ResumeCabinetView.tsx`, `frontend/src/components/Sidebar.tsx`, `frontend/src/App.tsx`, `frontend/src/components/ProfileView.tsx`):**
  - Added a dedicated **Resume Cabinet** (`Кабинет резюме`) navigation tab with collapsible section editors, ATS PDF export checkboxes (including **Tech Stack under each Experience** and **Group Summary Skills by Categories**), ATS Readiness panel, **Versions** compare/restore modal, and an explicit **Update Profile CV Markdown (for LLM)** button for sequential workflows.
  - Moved **Upload PDF Resume** from Profile & CV into Resume Cabinet, streamlined the PDF Analysis Results modal (removing extra checkboxes, adding a **Resume Cabinet Preview** tab, and enabling **Update Resume Cabinet (auto-saves backup first)** by default), and displayed `old → new` struck-through comparisons for updated skill years and points.

### Bug Fixes & Maintenance
- **Skills Sync Experience Persistence (`job_filter/services/cv_service.py`, `frontend/src/components/ResumeCabinetView.tsx`):**
  - Fixed `apply_cv_analysis` to read `new_years` and `new_points` fallback keys from `compute_skills_diff` so synced skills save their calculated years of experience and points instead of `0`.

## v2.7.2
**Release Date:** December 23, 2026

### UI & Usability
- **Skills Matrix Point Recalculation & Primary Tooltip (`frontend/src/components/SkillsView.tsx`, `frontend/src/api/client.ts`, `frontend/src/i18n/ru.ts`, `frontend/src/i18n/en.ts`):**
  - Added a **Recalc Points** ("Пересчитать баллы") button to recalculate `weight_points` for all skills using each category's formula (`years × multiplier`, capped at `max_points`).
  - Automatically recalculated `weight_points` in the Skill modal whenever the selected category or years of experience changes (as well as when creating a new skill).
  - Normalized `is_primary` rendering with `Boolean(...)` and added a tooltip explaining Primary skills (protection from the Alien Stack penalty).

### Features & Architecture
- **Bulk Skill Points Recalculation Endpoint (`job_filter/api/routers/skills.py`, `job_filter/services/skills_service.py`, `job_filter/repositories/skills_repo.py`, `job_filter/db/seed_data.py`, `tests/test_api_endpoints.py`):**
  - Added `POST /api/skills/recalculate-points` (`recalculate_all_points`) to recalculate stored skill weights across all categories and invalidate the matrix cache.
  - Normalized `is_primary` to a strict `bool` in `_row_to_skill` and `default_skill_matrix`, with API tests covering both `is_primary` typing and point recalculation.

### Bug Fixes & Maintenance
- **Python Dependencies (`requirements.txt`):**
  - Updated `fastapi` (`0.168.3` -> `0.168.4`).
- **Frontend Dependencies (`frontend/package-lock.json`):**
  - Updated `@vitejs/plugin-react` (`6.3.1` -> `6.4.0`), `lucide-react` (`1.94.0` -> `1.95.0`), and `vite` (`8.4.4` -> `8.4.5`).

## v2.7.1
**Release Date:** December 22, 2026

### UI & Usability
- **Interview Plan "Done (awaiting reply)" Status (`frontend/src/components/InterviewsView.tsx`, `frontend/src/components/ApplicationDrawer.tsx`, `frontend/src/api/types.ts`, `frontend/src/i18n/ru.ts`, `frontend/src/i18n/en.ts`):**
  - Added an intermediate `awaiting_feedback` status ("Выполнено (жду ответ)" / "Done (awaiting reply)") for interview plan steps so submitted forms, AI interviews, test tasks, and completed calls can be tracked while waiting for a company response without prematurely marking the step as passed or auto-scheduling the next step.
  - Added an amber highlight on the status selector and a compact `жду ответ` / `awaiting reply` badge on interview cards in the Interviews list.

### Features & Architecture
- **Backend Schema & Rejection Stage Inference (`job_filter/api/schemas.py`, `job_filter/repositories/jobs_repo.py`, `tests/test_api_endpoints.py`):**
  - Added `awaiting_feedback` to `InterviewPlanStep.status` and updated `_infer_rejected_after_stage` to attribute company rejections to the step currently awaiting feedback.

## v2.7.0
**Release Date:** December 21, 2026

### Features & Architecture
- **Skills Gap & Match Analytics (`job_filter/services/jobs_service.py`, `tests/test_api_endpoints.py`):**
  - Extended `GET /api/jobs/analytics` with `skills_analytics`, aggregating top-20 missing and matched skills across the selected period from both LLM resume-fit (`enrichment_json.resume_fit`) and deterministic skill-matrix scoring (`score_details_json`).
- **Default LLM Model & Search Queries (`job_filter/config.py`, `.env.example`, `README.md`, `docs/design.md`):**
  - Switched the default `agy` CLI model from `gemini-4-hydrogen-low` to `gemini-helium-low` (`Gemini Helium (Low)`).
  - Streamlined default search queries (`DEFAULT_SEARCH_TERMS`) by removing long `NOT` chains and seniority filters for faster, more reliable LinkedIn search execution: `("AI Engineer" OR "Agentic" OR "AI Agent")` and `(Java OR Kotlin OR Python OR Go OR Rust) ("Backend Engineer" OR "Software Engineer")`.

### UI & Usability
- **Skills Analytics Panel (`frontend/src/components/AnalyticsView.tsx`, `frontend/src/api/types.ts`, `frontend/src/i18n/ru.ts`, `frontend/src/i18n/en.ts`):**
  - Added a dedicated two-column **Skills: Matched & Missing** panel to the Analytics tab with an **LLM (Resume Fit)** / **Scorer (Skill Matrix)** toggle, frequency progress bars, percentages, and Show all / Show less controls (localized in RU and EN).
- **Landing Site & Branding (`docs/`, `frontend/`):**
  - Added the GitHub Pages landing site with updated Indigo Vibrant Signal/Score icon across the landing page and web UI, kept the Copy button always visible beside scrollable install commands, and updated Terminal/PowerShell install instructions.

### Bug Fixes & Maintenance
- Fixed Windows PowerShell 5.1 installer error and Desktop shortcut creation (preferring the installed `~/.local/bin/job-filter` binary).
- Fixed sidebar icon loading and static file serving from the `/v2/` dist root.
- Added GNU AGPL v3.0 license (`LICENSE`).

## v2.6.2
**Release Date:** December 19, 2026

### Bug Fixes & Maintenance
- **Python Dependencies (`requirements.txt`):**
  - Updated `fastapi` (`0.168.1` -> `0.168.3`), `pypdf` (`7.4.1` -> `7.4.2`), and `python-multipart` (`0.0.36` -> `0.0.37`).
- **Frontend Dependencies (`frontend/package-lock.json`):**
  - Updated `@tanstack/react-query` (`5.108.7` -> `5.108.9`) and `typescript` (`7.0.2` -> `7.1.2`).

## v2.6.1
**Release Date:** December 17, 2026

### Bug Fixes & Maintenance
- **Python Dependencies (`requirements.txt`, `pyproject.toml`):**
  - Updated `fastapi` (`0.165.1` -> `0.168.1`), `uvicorn` (`0.55.0` -> `0.58.0`), `pypdf` (`7.2.0` -> `7.4.1`), and `python-multipart` (`0.0.34` -> `0.0.36`).
  - Removed the temporary `opentelemetry-api<1.46.0` workaround pin now that `fastapi>=0.168.0` is compatible with `opentelemetry-api` (`1.45.3` -> `1.46.2`).
- **Frontend Dependencies (`frontend/package-lock.json`):**
  - Updated `@tanstack/react-query` (`5.108.4` -> `5.108.7`), `@types/node` (`22.20.7` -> `22.20.8`), `@types/react` (`19.3.3` -> `19.3.4`), `lucide-react` (`1.87.0` -> `1.94.0`), and `vite` (`8.4.1` -> `8.4.4`).

## v2.6.0
**Release Date:** December 16, 2026

### Features & Architecture
- **Email Discovery for External Applications (`job_filter/llm/application_tracker.py`, `job_filter/services/jobs_service.py`, `job_filter/repositories/jobs_repo.py`, `job_filter/api/routers/jobs.py`, `job_filter/api/schemas.py`):**
  - Extended the Gmail/tracker LLM sync prompt and parser (`normalize_discovered_applications`) to detect genuine application responses (`confirmed`, interviews, `test_task`, `offer`, `rejected_by_company`) for companies not yet in the `Applied` tab while filtering out job-alert digests and newsletters.
  - Added `POST /api/jobs/applied-tracker/approve-discovered` (`approve_discovered_applications`) so newly discovered email applications require explicit user approval before being added to the database (creating `site="gmail"` records for external roles or promoting matching `new`/`saved` jobs in-place without duplicates).
  - Preserves strict stage-priority protection on existing `Applied` jobs: earlier stages never overwrite more advanced progress, while `rejected_by_company` overrides active stages (excluding `offer`) and records `rejected_after_stage`.
  - Enabled Gmail IMAP sync to run even when the `Applied` list is initially empty and added noise filtering for job-alert digest subjects in `filter_relevant_messages` (`job_filter/services/gmail_imap.py`).

### UI & Usability
- **Approval Checklist in Tracker Sync Modal (`frontend/src/components/TrackerSyncModal.tsx`, `frontend/src/api/client.ts`, `frontend/src/api/types.ts`, `frontend/src/i18n/ru.ts`, `frontend/src/i18n/en.ts`):**
  - Added a dedicated "New applications found in email" review section after sync with pre-checked items, Select All / Deselect All controls, origin badges (`new record` vs. `in new/saved`), stage badges, direct Gmail email links, and an "Add selected" action button (localized in RU and EN).

## v2.5.3
**Release Date:** December 15, 2026

### Integrations & Scraping
- **FreeHire Dice Location & Contract Enrichment (`job_filter/scraping/freehire_adapter.py`, `job_filter/scoring/geo.py`, `job_filter/services/pipeline.py`, `tests/test_freehire_adapter.py`):**
  - Automatically fetches Dice JSON-LD (`applicantLocationRequirements`, `jobLocation`, `employmentType`) for `source == "dice"` FreeHire vacancies that lack explicit geo metadata, populating `location` (e.g. `Remote (USA)`) and `job_url_direct` for deduplication.
  - Added `"dice.com": "dice"` mapping to `ATS_DOMAIN_TO_FREEHIRE_SOURCE`.
  - Extended pre-LLM non-target geo filtering (`detect_non_target_card_location`) to cover `freehire` alongside `linkedin`, and added `\busa\b` matching to `_EXPLICIT_US_LOCATION_RE`.

### UI & Usability
- **Restored FreeHire Facets Presets & Per-Provider Regions (`frontend/src/components/SearchPipelineView.tsx`, `frontend/src/api/types.ts`):**
  - Restored ready-made FreeHire facet presets (`AI Archetype`, `Category`, `Seniority`, `Work Mode`, `Remote Regions`) with live API counts, clickable suggested skill chips, and the `Remote Anywhere (Worldwide)` toggle.
  - Restored per-provider location presets (`LinkedIn`, `Hirify`, `Upwork`, `FreeHire`), independent per-provider location state, and synced FreeHire facets with Macro Pipeline settings.
- **Live Sidebar & Analytics Refresh (`frontend/src/App.tsx`):**
  - Increased `jobsQuery` polling cadence to 5 seconds while a pipeline is running so `Total in DB` reflects fast Hirify and FreeHire runs in real time, and invalidated `['analytics']` on pipeline completion.

### Bug Fixes
- **FreeHire `Profile Skills` & Filter Key Fixes (`frontend/src/components/SearchPipelineView.tsx`, `frontend/src/api/client.ts`):**
  - Fixed `Profile Skills` inserting `[object Object]` by extracting `.slug` from `/api/freehire/profile-skills` response items.
  - Fixed FreeHire filter field names to match backend expectations (`work_mode_remote_anywhere`, `work_mode_remote_regions`, `via_recruiter`, `requires_clearance`).

## v2.5.2
**Release Date:** December 14, 2026

### UI & Usability
- **Support the Project:** Added a localized (EN/RU) "Support the Project" button linking to DonationAlerts in the sidebar footer (`frontend/src/components/Sidebar.tsx`, `frontend/src/i18n/en.ts`, `frontend/src/i18n/ru.ts`).

### Documentation & Maintenance
- **README:** Added DonationAlerts badge and dedicated "Support the Project" section to `README.md`.
- **Developer Tooling:** Added `README.md` review step to the `check-updates` skill.

## v2.5.1
**Release Date:** December 13, 2026

### Features & Architecture
- **Bilingual AI Fit Summaries (`job_filter/models/enrichment.py`, `job_filter/llm/job_enricher.py`, `frontend/src/components/JobsInbox.tsx`, `frontend/src/api/types.ts`):**
  - Added `resume_fit.summary_en` alongside `resume_fit.summary` (`PROMPT_VERSION = "role-tech-resume-v5"`) so the LLM generates both Russian and English one-sentence fit summaries in a single call.
  - Updated `JobsInbox` to automatically render `summary_en` in English UI mode and `summary` in Russian UI mode with seamless fallback for older records.

### Bug Fixes & Maintenance
- **English Skill Penalty Categories & Soft Migration (`job_filter/db/seed_data.py`, `job_filter/db/schema.py`, `tests/test_skills_diff.py`):**
  - Translated the default `alien` and `legacy` skill category titles to `🚫 Alien Stack (Penalties)` and `🦖 Legacy Stack (Penalties)` to match the rest of the skills matrix.
  - Added a non-destructive `init_db()` migration that updates legacy Russian default category titles in existing databases without overwriting user-customized titles.
- **English Score Breakdown Labels (`job_filter/scoring/scorer.py`):**
  - Translated the remaining two Russian score breakdown entries (`Missing skills: ...` and `Non-profile title [...]`) to English for consistent scoring details.

## v2.5.0
**Release Date:** December 13, 2026

### Features & Architecture
- **Full English & Russian UI Localization (`frontend/src/i18n/`):**
  - Added a lightweight, type-safe i18n system (`I18nProvider`, `useI18n`, `ru.ts`, `en.ts`) with full Russian and English dictionaries covering every view, modal, drawer, tooltip, toast, chart label, and relative timestamp.
  - Persists the selected language in `localStorage` (`job-filter-lang`) and dynamically updates `<html lang="...">`.
- **Live Bilingual Pipeline Logs (`job_filter/services/log_i18n.py`, `job_filter/services/pipeline_runner.py`, `job_filter/services/pipeline.py`, `job_filter/scraping/linkedin.py`, `job_filter/api/routers/pipeline.py`):**
  - Introduced `LocalizedLog(str)` with RU/EN templates for all auto-crawl, job search, deduplication, filtering, LinkedIn retry, and AI scoring log messages while remaining 100% backward-compatible with CLI and standard `logging`.
  - Updated `GET /api/pipeline/status?since=0&lang=<ru|en>` so switching the UI language immediately re-renders both live and completed pipeline logs in the selected language.

### UI & Usability
- **Sidebar Language Switcher (`frontend/src/components/Sidebar.tsx`):**
  - Added a compact **RU / EN** toggle in the sidebar footer for instant language switching across the entire interface and pipeline console.

## v2.4.7
**Release Date:** December 11, 2026

### Bug Fixes & Tracker Sync Accuracy
- **Reliable Gmail `rfc822msgid` Deep Links & Auto-Conversion (`job_filter/services/gmail_imap.py`, `job_filter/llm/application_tracker.py`, `job_filter/services/jobs_service.py`):**
  - Switched Gmail IMAP sync to fetch `Message-ID` headers and generate durable `#search/rfc822msgid:...` links instead of legacy `#all/<hex_thread_id>` / `thread-f:` / `thread-a:` URLs that fail on cold loads in modern Gmail web.
  - Added automatic IMAP resolution (`resolve_gmail_urls_via_imap`) during tracker sync and manual saves so any incoming `#all/<hex>` or `thread-f:<decimal>` Gmail URL is automatically converted to a working `rfc822msgid` link.
  - Increased default `GMAIL_IMAP_MAX_MESSAGES` from `150` to `400` in `job_filter/config.py` so 30-day sync doesn't miss older replies in active inboxes.
- **Subject-Based Vacancy Disambiguation (`job_filter/llm/application_tracker.py`):**
  - Added `_narrow_candidates_by_role()` using meaningful token overlap across both `title` and `email_subject` (and TLD-stripping in `_company_tokens` so `Agentplace` and `Agentplace.io` match as one company) to bind each reply to the exact `job_id` when multiple vacancies exist at the same company.
  - Updated tracker LLM prompt and fallback search URLs to include the role title when `email_subject` is absent.
  - Added unit tests in `tests/test_application_tracker.py`.

### UI & Usability
- **Single Clear Email Link per Card (`frontend/src/components/InterviewsView.tsx`, `frontend/src/components/ApplicationDrawer.tsx`):**
  - Removed redundant duplicate email/open buttons next to the email URL input, keeping one primary action button in the card header (`Письмо в Gmail`, `Поиск в Gmail`, `Ссылка на интервью`, or `Найти в Gmail`), with `rfc822msgid` links properly labeled as direct emails.
- **Duplicate Company Filter & Cleanup in Applied (`frontend/src/components/AppliedView.tsx`, `frontend/src/components/ApplicationDrawer.tsx`):**
  - Added a **«Дубли компаний»** filter toggle in the Applied toolbar and clickable **`×N`** badges on cards/rows for companies with multiple applications.
  - Added an **«Убрать из откликов»** action in `ApplicationDrawer` to easily remove duplicate applications.

## v2.4.6
**Release Date:** December 8, 2026

### UI & Usability
- **Streamlined Tracker Sync Dialog (`frontend/src/components/TrackerSyncModal.tsx`):**
  - Added a mode switcher (**«Gmail (авто)»** / **«Вручную (Gemini)»**) so the dialog opens cleanly with only Gmail IMAP auto-sync by default, revealing the manual prompt & paste workflow only when switched.
  - Moved the green **«Разобрать и обновить»** button directly under the response textarea and left only the **«Закрыть»** button in the modal footer.
  - Added an explicit confirmation line at the bottom of the sync results indicating that all changes are already saved in the database and the user can simply close the dialog.
- **New Reject Reason Preset (`frontend/src/components/RejectModal.tsx`, `job_filter/services/jobs_service.py`):**
  - Added the **«Форма с ошибками»** preset to the Not Fit modal and mapped it to the `broken_form` analytics category.

### Bug Fixes & Tracker Sync Accuracy
- **Prevent False Email Fan-Out on Placeholder Companies (`job_filter/llm/application_tracker.py`, `job_filter/services/gmail_imap.py`, `tests/test_application_tracker.py`):**
  - Excluded generic placeholder company names (`Hirify Employer`, `Confidential`, `Unknown`, `Upwork Client`, etc.) from heuristic/IMAP company-name matching and Gmail tracker prompts.
  - Added canonical Gmail thread key deduplication (`_extract_canonical_email_key`) to block a single email from attaching to placeholder jobs when it already belongs to a real company or fans out across multiple anonymous postings.
  - Added unit tests in `tests/test_application_tracker.py`.

## v2.4.5
**Release Date:** December 7, 2026

### Bug Fixes & Improvements
- **Upgrade Imprecise `#search/` Email Links During Tracker Sync (`job_filter/services/jobs_service.py`):**
  - Added `_pick_better_email_url()` in `sync_applied_tracker`: re-importing an `@job-application-tracker` report with exact direct links (`#all/<thread_id>`, Calendly, etc.) now automatically replaces empty or `#search/...` fallback URLs even when the application stage is unchanged or already further along, without downgrading the stage or overwriting manual notes.
  - Prevented `#search/...` fallback URLs from overwriting already-saved exact links during stage upgrades.
  - Added unit test `test_sync_applied_tracker_upgrades_search_email_url_to_exact` in `tests/test_api_endpoints.py`.

## v2.4.4
**Release Date:** December 5, 2026

### UI & Bug Fixes
- **Working Gmail & Direct Link Buttons (`frontend/src/components/InterviewsView.tsx`, `frontend/src/components/ApplicationDrawer.tsx`):**
  - Fixed the `Gmail` button next to the email/Calendly field so it actually opens Gmail in a new tab (using the exact email URL if present, or company search without overwriting existing Calendly/interview links).
  - Added a direct `↗` open button next to the URL input and distinguished exact links (`Письмо / Ссылка`) from search fallbacks (`Поиск в Gmail`) in header pills.
- **Direct Gmail Thread Links in Tracker Sync (`job_filter/llm/application_tracker.py`):**
  - Updated `@job-application-tracker` prompts and JSON parsing (`build_gmail_direct_url`) to request and prefer exact direct Gmail URLs (`https://mail.google.com/mail/u/0/#all/<thread_id>`) via `thread_id`/`message_id`, falling back to `#search/...` only when no ID is available.
- **New Reject Reason Preset (`frontend/src/components/RejectModal.tsx`):**
  - Added the **«Вакансия уже закрыта»** preset to the Not Fit modal.

## v2.4.3
**Release Date:** December 5, 2026

### Maintenance & Dependencies
- **Python Dependencies (`requirements.txt`):**
  - Updated `pandas` (`3.1.1` -> `3.1.2`), `fastapi` (`0.165.0` -> `0.165.1`), and `opentelemetry-api` (`1.45.1` -> `1.45.3`, keeping `<1.46.0`).
- **Frontend Toolchain Upgrades (`frontend/package.json`, `frontend/tsconfig.app.json`, `frontend/vite.config.ts`, `frontend/src/vite-env.d.ts`):**
  - Upgraded `vite` (`6.4.6` -> `8.4.1`), `@vitejs/plugin-react` (`4.7.0` -> `6.3.1`), `typescript` (`5.7.3` -> `7.0.2`), and `lucide-react` (`0.475.0` -> `1.87.0`), reducing production frontend build time from `1.6s` to `~0.2s`.
  - Updated `tsconfig.app.json`, `vite.config.ts` (`import.meta.dirname`), and added `src/vite-env.d.ts` for TypeScript 7 & Vite 8 compatibility.
- **Skills (`check-updates`):**
  - Extended `.agents/skills/check-updates/SKILL.md` to check and verify both Python (`PyPI` + `pyproject.toml`) and Frontend (`npm outdated` + `npm run build`) dependencies.

## v2.4.2
**Release Date:** December 5, 2026

### UX & Documentation
- **Clear Browser Launch Hint in Terminal (`job_filter/cli.py`):**
  - Added a visible prompt right after server startup showing the direct URL (`http://127.0.0.1:8000`) in case the browser does not open automatically.
- **Desktop Shortcut Documentation (`README.md`):**
  - Documented the auto-created Desktop shortcut (`Job Filter.command` on macOS, `Job Filter.lnk` on Windows), automatic updates on double-click, and `job-filter install-shortcut`.

## v2.4.1
**Release Date:** December 5, 2026

### Bug Fixes
- **Pin `astral-sh/setup-uv@v10.4.2` (`.github/workflows/release.yml`):**
  - Fixed GitHub Actions resolution error because `astral-sh/setup-uv` publishes full semver tags (`v10.4.2`) without a floating `v10` tag.

## v2.4.0
**Release Date:** December 5, 2026

### Features & UX
- **Desktop Launcher Shortcut (`job_filter/cli.py`, `scripts/install.sh`, `scripts/install.ps1`):**
  - Added `job-filter install-shortcut` to create a double-clickable **Job Filter** launcher on the user's Desktop (`Job Filter.command` on macOS, `Job Filter.lnk` on Windows, `Job Filter.desktop` on Linux).
  - Updated `install.sh` and `install.ps1` to automatically create the Desktop shortcut during installation so users can launch Job Filter with a double-click without opening a terminal.

### Maintenance
- **GitHub Actions Runner Updates (`.github/workflows/release.yml`):**
  - Upgraded `actions/checkout@v7`, `actions/setup-node@v7`, and `astral-sh/setup-uv@v10` to eliminate Node.js 20 deprecation warnings.

## v2.3.0
**Release Date:** December 5, 2026

### Features & UX
- **Antigravity CLI (`agy`) Detection & Guided Setup (`job_filter/llm/agy_client.py`, `job_filter/api/routers/pipeline.py`, `frontend/src/components/AgySetupModal.tsx`, `frontend/src/App.tsx`):**
  - Added dynamic `agy` binary detection (`resolve_agy_bin()` / `GET /api/pipeline/llm-status`) so installing `agy` is picked up immediately without restarting Job Filter.
  - Added a fail-fast check before LLM enrichment in `pipeline.py`: if `agy` is missing, vacancies stay safely queued in «Ожидают ИИ» with a single clear message instead of spamming per-job `[Errno 2]` errors.
  - Added a non-intrusive top warning banner and **«Что делать?»** setup modal in the React UI with Antigravity download/docs links, copyable verification commands (`agy models`, `AGY_BIN`), and a live **«Проверить снова»** button.

## v2.2.0
**Release Date:** December 5, 2026

### Features & Improvements
- **Automatic Self-Update on Startup (`job_filter/cli.py`):**
  - When running `job-filter` in installed mode (`uv tool`), the CLI automatically checks GitHub Releases (with a short `2.5s` timeout, failing open when offline). If a newer `.whl` release is available, it upgrades via `uv tool install --force` and seamlessly restarts into the new version while preserving `jobs.db` and `.env`.
  - Added `--no-update` flag and `JOB_FILTER_NO_AUTO_UPDATE=1` env var to opt out of startup update checks, plus unit tests in `tests/test_cli_import_db.py`.

## v2.1.3
**Release Date:** December 5, 2026

### Bug Fixes
- **Reliable Browser Auto-Open on macOS/Windows/Linux (`job_filter/cli.py`):**
  - Replaced `webbrowser.open()` (which silently fails via `osascript` on macOS without Terminal Automation permissions) with native OS launchers (`open` on macOS, `os.startfile` on Windows, `xdg-open` on Linux, with `webbrowser.open()` as fallback) so `job-filter` automatically opens the UI in the default browser on startup.

## v2.1.2
**Release Date:** December 4, 2026

### Bug Fixes
- **Isolate Database in `test_freehire_router_endpoints` (`tests/test_freehire_adapter.py`):**
  - Initialized an isolated temporary SQLite database via `tmp_path` and `init_db()` so the FreeHire router test passes on clean CI checkouts without a pre-existing `jobs.db`.

## v2.1.1
**Release Date:** December 4, 2026

### Bug Fixes
- **Pin `opentelemetry-api<1.46.0` (`pyproject.toml`, `requirements.txt`):**
  - Fixed a `TypeError` in FastAPI's telemetry ASGI middleware caused by a breaking signature change in `opentelemetry-api==1.46.0` during CI and fresh `uv tool install` runs.

## v2.1.0
**Release Date:** December 4, 2026

### Features & Architecture
- **One-Command Cross-Platform Distribution via `uv` (`pyproject.toml`, `scripts/install.sh`, `scripts/install.ps1`, `.github/workflows/release.yml`):**
  - Packaged Job Filter as a Python wheel (`.whl`) with the prebuilt React UI bundled inside (`job_filter/_web/v2`), removing the need for end users to install Node.js, git, or set up virtual environments manually.
  - Added one-line installers for macOS/Linux (`install.sh`) and Windows PowerShell (`install.ps1`), plus a GitHub Actions workflow that automatically builds, verifies, and attaches the wheel to GitHub Releases on every `v*` tag push.
- **Standalone `job-filter` CLI & Self-Upgrade (`job_filter/cli.py`, `job_filter/config.py`, `job_filter/db/connection.py`):**
  - Added the `job-filter` CLI entrypoint: starts Uvicorn and automatically opens the UI in the default browser (`--port`, `--host`, `--no-browser`), plus `job-filter upgrade` (fetches and installs the latest GitHub Release wheel via `uv`), `job-filter info [--open]`, `job-filter scrape`, and `job-filter rescore`.
  - Automatically stores user data (`jobs.db` and `.env`) in OS-standard directories when installed (`~/Library/Application Support/JobFilter` on macOS, `%APPDATA%\JobFilter` on Windows) so upgrades never overwrite applications, while keeping project-root paths in local development mode.
- **Database Migration Utility (`job-filter import-db`):**
  - Added `job-filter import-db <path>` using SQLite's `backup()` API to safely migrate an existing `jobs.db` (including WAL transactions) and optional `.env` from a previous git checkout, with automatic timestamped backups of any existing target database.

### UI & Cleanup
- **Removed Legacy v1 Vanilla JS Frontend (`static/`, `job_filter/api/routers/ui.py`, `job_filter/api/app.py`, `frontend/src/components/Sidebar.tsx`):**
  - Removed the deprecated `static/` directory, `/v1` route, and sidebar `v1` switch link.
- **Live App Version Badge (`frontend/src/components/Sidebar.tsx`, `job_filter/services/jobs_service.py`):**
  - Replaced the hardcoded `v2` badge in the sidebar with the live semantic version (`v2.1.0`) served from `config.APP_VERSION`.

### Testing & Release Automation
- Added unit tests for `job-filter import-db` (`tests/test_cli_import_db.py`) and updated UI route tests (`tests/test_api_endpoints.py`).
- Updated the `release-app` skill and `release_app.sh` to build React, verify the wheel bundle, and update the local `uv tool` installation automatically.

## v2.0.2
**Release Date:** December 4, 2026

### Documentation
- **Concise README Overview (`README.md`):**
  - Rewrote the opening section and feature summary to be concise, readable, and focused on core user workflows rather than internal implementation details.

## v2.0.1
**Release Date:** December 4, 2026

### Documentation & Tooling
- **README UI v2 Setup & Dev Instructions (`README.md`):**
  - Added Node.js `18+` prerequisite, `frontend/` build instructions (`npm install && npm run build`), UI routes (`/` for v2, `/v1` for classic UI), and Vite hot-reload dev workflow (`npm run dev`).
- **Auto-Build in macOS Launcher (`start_app.command`):**
  - Added automatic `frontend/dist` build check on startup if the bundle is missing (e.g., on a fresh clone).

## v2.0.0
**Release Date:** December 4, 2026

### Features & Architecture
- **New Modern Web UI v2 (`frontend/`, `job_filter/api/app.py`, `job_filter/api/routers/ui.py`, `job_filter/config.py`):**
  - Built a brand-new SPA frontend using **React 19 + TypeScript + Vite + Tailwind CSS v4 + TanStack Query + Recharts + Lucide Icons** served directly by FastAPI at `/` (and `/v2`).
  - Preserved the classic vanilla JS interface at `/v1` with 1-click switching between v2 and v1 in both headers.

### UI & Usability
- **Sidebar Navigation & Workspace Architecture (`frontend/src/components/Sidebar.tsx`):**
  - Replaced the single-row 10-tab layout with a clean left sidebar split into daily workspaces (*Jobs Inbox*, *Interviews & Test Tasks*, *Applied CRM*, *Analytics*) and settings (*Profile & CV*, *Skills Matrix*, *ATS Blacklist*), plus a collapsible bottom pipeline log console.
- **Master–Detail Jobs Inbox with Keyboard Shortcuts (`frontend/src/components/JobsInbox.tsx`):**
  - Split-screen triage view with instant client-side search, provider filters, AI-fit summary, matched/missing skills, lazy-loaded full description, and keyboard shortcuts (`J`/`K` navigation, `O` open, `A` mark applied, `X` dismiss with reason presets).
- **Dedicated Interviews & Test Tasks Workspace (`frontend/src/components/InterviewsView.tsx`):**
  - Stage sub-filters (`AI-интервью`, `HR-скрининг`, `Тестовое`, `Техническое`, `Финал`, `Оффер`), overdue follow-up sorting, inline interview roadmap builder with auto-advancing stages, per-step notes, and 1-click links to the original vacancy, ATS form, and Gmail search.
- **Applied CRM with Kanban & Table Views (`frontend/src/components/AppliedView.tsx`, `ApplicationDrawer.tsx`, `ManualApplicationModal.tsx`, `TrackerSyncModal.tsx`):**
  - Full Kanban and Table views, follow-up filtering, slide-over application editor, manual application creation, and `@job-application-tracker` email sync.
- **Full-Screen Search, FreeHire Facets & Macro Auto-Run (`frontend/src/components/SearchPipelineView.tsx`):**
  - Dedicated full-width search configuration with live FreeHire facet counts, Hirify Feeds selector, full Macro auto-run queue editor (toggle/reorder providers, LinkedIn locations, depth & limits), and an embedded live execution log.
- **Interactive Analytics, Profile/CV PDF Analyzer, Skills Matrix & Blacklist (`AnalyticsView.tsx`, `ProfileView.tsx`, `SkillsView.tsx`, `BlacklistView.tsx`):**
  - Recharts-powered Donut and Daily Activity charts, Geo & Remote preferences editor, PDF resume upload with interactive skills diff modal, full Skills Matrix CRUD, and ATS/company blacklist management.

### Testing
- Verified frontend production build (`tsc -b && vite build`) and full backend test suite (`101 passed`).

## v1.10.1
**Release Date:** December 4, 2026

### Bug Fixes & Reliability
- **Stage Downgrade Protection During Email Sync (`job_filter/services/jobs_service.py`):**
  - Added `_should_apply_tracker_stage()` guard in `sync_applied_tracker()` so older emails (e.g. `confirmed`, `hr_interview`) never downgrade manually advanced stages (e.g. `tech_interview`, `final_interview`, `offer`, or `rejected_by_company`) and never overwrite existing manual feedback notes or email links when the stage is unchanged.
  - Incoming `rejected_by_company` emails still properly transition active interview stages to rejected while automatically preserving `rejected_after_stage`.
  - Added `skipped_downgrade_count` to the sync response payload.

### Testing
- Added `test_sync_applied_tracker_prevents_stage_downgrade` in `tests/test_api_endpoints.py` (101 tests passing).

## v1.10.0
**Release Date:** December 4, 2026

### Features & Architecture
- **Interview Roadmap, Follow-ups & Rejection Stage Tracking (`job_filter/db/schema.py`, `job_filter/repositories/jobs_repo.py`, `job_filter/api/schemas.py`, `job_filter/services/jobs_service.py`):**
  - Added soft SQLite migrations for `follow_up_date`, `follow_up_contact`, `rejected_after_stage`, and `interview_plan_json` in `processed_jobs`.
  - Extended `PATCH /api/jobs/{job_id}/application-stage` and `POST /api/jobs/manual-application` with structured `interview_plan` steps (`stage`, `title`, `status`, `date`, `follow_up_date`, `contact`, `notes`), general follow-up date/contact, and `rejected_after_stage`.
  - Added automatic inference of `rejected_after_stage` when transitioning to `rejected_by_company` (from failed step in plan, previous active stage, passed steps, or stage history).
  - Added `rejected_after_stages` breakdown to `GET /api/jobs/analytics`.

### UI & Usability
- **Interactive Interview Plan Builder with Two-Way Sync (`static/index.html`, `static/js/app.js`):**
  - Added **🗺️ Interview Plan** builder inside the application modal with 1-click presets (`AI`, `HR`, `Test Task`, `Tech`, `Final`, `Offer`, `Custom`), stage status (`Planned` / `Scheduled` / `Passed` / `Failed` / `Skipped`), dates, per-stage follow-ups, contacts, comments, and reordering.
  - Added two-way synchronization between the top funnel stage and the interview plan: marking a step `Passed` auto-promotes the next `Planned` step to `Scheduled` and updates the top stage; marking a step `Failed` switches the application to `Rejected` and pre-fills `rejected_after_stage`; custom stages preserve interview funnel filtering without breaking analytics.
- **Follow-up Badges & Filter:**
  - Added general follow-up block (`+3d` / `+7d` / `+14d` presets + contact), color-coded overdue/due-today/upcoming follow-up badges on `Applied` cards, and a dedicated **⏰ Follow-up** filter sorted by earliest due date.
- **Rejection Stage Visibility:**
  - Added `📍 After: ...` stage badge on rejected `Applied` cards and a **Rejections by stage reached** breakdown inside **📊 Analytics**.

### Testing
- Added `test_interview_plan_followup_and_rejected_after_stage` in `tests/test_api_endpoints.py` (100 tests passing).

## v1.9.1
**Release Date:** December 3, 2026

### Features & Analytics
- **Grouped Company Rejection Reasons Analysis (`job_filter/services/jobs_service.py`):**
  - Added deterministic categorization (`categorize_company_reject_reason`) grouping free-form `company_reject_reason` notes into root causes (`skills_mismatch`, `competition`, `location_geo`, `role_closed`, `salary_terms`, `ghosted_after_stage`, `language`, `self_withdrew`, `generic_template`, `other`) with per-category examples and a specific-vs-generic summary.
  - Added `categorize_user_reject_reason` to group manual `Not a fit` user rejections (`location`, `stack`, `seniority`, `language`, `compensation_terms`, `domain_company`, `unavailable`, `no_reason`).

### UI & Usability
- **Analytics Rejection Breakdown Panel (`static/index.html`, `static/js/app.js`):**
  - Added **❌ Company Rejection Reasons Analysis** block with `All` / `Specific only` mode toggle, specific-vs-generic badges, and expandable category cards displaying matching companies and original rejection notes.
  - Added `Auto` / `My Not-a-fit` switcher to the **🛡️ Filter & Dismiss Reasons** panel (with full `EN / RU` localization).

### Testing
- Added `test_analytics_rejection_reasons_grouping` in `tests/test_api_endpoints.py` (99 tests passing).

## v1.9.0
**Release Date:** December 3, 2026

### Features & Architecture
- **Job Search Analytics & Funnel Dashboard (`job_filter/services/jobs_service.py`, `job_filter/api/routers/jobs.py`):**
  - Added `GET /api/jobs/analytics?days=...` aggregating processed jobs, match/apply/response/interview/rejection rates, conversion funnel, daily timeline, per-source performance, and auto-filter rejection categories.
- **Extended Application CRM & Manual Applications (`job_filter/db/schema.py`, `job_filter/repositories/jobs_repo.py`, `job_filter/api/schemas.py`):**
  - Added granular application stages (`ai_interview`, `hr_interview`, `test_task`, `tech_interview`, `final_interview`, `offer`, `no_response`) and automatic stage transition history (`application_stage_history_json`).
  - Added `POST /api/jobs/manual-application` and extended `PATCH /api/jobs/{job_id}/application-stage` with `applied_at`, `expected_salary`, `personal_notes`, `recruiter_contact`, `apply_url`, and `work_type`.
  - Updated `@job-application-tracker` heuristics (`job_filter/llm/application_tracker.py`) to detect extended interview/offer stages and auto-generate Gmail search links.

### UI & Usability
- **Interactive Analytics Tab & Charts (`static/index.html`, `static/js/app.js`):**
  - Added **📊 Analytics** button in the header and tabs bar with `7d` / `30d` / `90d` / `All time` period selector and full `EN / RU` localization.
  - Added 6 clickable KPI cards, Conversion Funnel, interactive SVG Donut Chart for applied statuses (clicking a slice jumps directly to `Applied` filtered by that stage), Daily Activity bar chart (`Applications & Replies` / `Processed & Matched`), Source breakdown table, and Auto-Filter Rejection Reasons chart.
- **Enhanced Applied Tab:**
  - Added manual application modal, inline editing of application details/notes/salary/recruiter contact, stage history timeline, and granular interview stage filter chips.

### Testing
- Added integration tests in `tests/test_api_endpoints.py` for `/api/jobs/analytics`, manual applications, stage history tracking, and extended tracker stage normalization (98 tests passing).

## v1.8.1
**Release Date:** December 1, 2026

### Bug Fixes & Maintenance
- **Default LLM Model Migration (`job_filter/config.py`, `.env.example`):**
  - Switched `DEFAULT_MODEL` (`JOB_FILTER_MODEL`) from retired `gemini-3.8-flash-low` to `gemini-4-hydrogen-low` following the retirement of Gemini 3.8 Flash in Antigravity (`agy` CLI).
- **Documentation (`README.md`, `docs/design.md`):**
  - Updated `agy` CLI model examples and configuration defaults to reflect current Gemini 4 models (`gemini-4-hydrogen-low`, `gemini-4-neon-low`, `claude-sonnet-5-5-low`).

## v1.8.0
**Release Date:** November 29, 2026

### Features & Scraping Precision
- **Native LinkedIn Guest API Filters (`job_filter/scraping/linkedin.py`):**
  - Enabled native LinkedIn search filters by default: `f_WT=2` (Remote only), `f_E=4,5` (Mid-Senior & Director), and `f_JT=F,C` (Full-time & Contract), with automatic cleanup of redundant `Remote` tokens from `keywords`.
- **Pre-LLM Geo Prefilter for Non-Target Countries (`job_filter/scoring/geo.py`, `job_filter/services/pipeline.py`):**
  - Added `detect_non_target_card_location` and `is_explicit_us_location` to filter out LinkedIn cards explicitly pinned to US or non-target local markets (`India`, `Canada`, `Brazil`, `Mexico`, `Philippines`, `South Korea`, `Japan`, `Malaysia`, `Singapore`, `Australia`, `New Zealand`, `South Africa`, `Egypt`, `Israel`, etc.) **before** downloading full descriptions or invoking LLM (unless the title explicitly states `EMEA`/`Europe`/`Worldwide`/`Global`).
- **Sharper Boolean Default Search Terms (`job_filter/config.py`, `static/index.html`):**
  - Updated default `Search Terms` to include target stack (`Python`/`Java`/`Kotlin`/`LLM`) and Boolean `NOT` exclusions (`Intern`, `Junior`, `.NET`, `C#`, `PHP`, `m/w/d`) directly on LinkedIn's side.

### UI & Usability
- **English Level Preset in "Not a fit" Modal (`static/index.html`):**
  - Added 1-click preset button *«🗣️ Уровень английского»* (`Требуется слишком высокий уровень английского (C1/C2/Native)`) to the rejection modal.

### Maintenance & Dependencies
- **Updated Python Dependencies (`requirements.txt`, `requirements-dev.txt`):**
  - Upgraded `python-jobspy==1.5.0`, `fastapi==0.165.0`, `uvicorn==0.55.0`, `pydantic==2.14.4`, `markdownify==1.2.4`, `pypdf==7.2.0`, `httpx==0.29.0`.
- **Tests (`tests/test_urls.py`):**
  - Added unit tests for native LinkedIn query parameters and `detect_non_target_card_location` / `is_explicit_us_location` (95 tests passing).

## v1.7.1
**Release Date:** November 20, 2026

### Features & Integrations
- **Hirify `original_title` Support for Cross-Board Deduplication:**
  - Added extraction of `original_title` from Hirify API vacancy details (`/vacancies/{id}`) in `job_filter/scraping/hirify_adapter.py`.
  - Added `original_title` column migration to `processed_jobs` (`job_filter/db/schema.py`, `job_filter/repositories/jobs_repo.py`).
  - Updated `DeduplicationIndex` (`job_filter/utils/dedup.py`) and `job_filter/services/pipeline.py` to index and match both `title` and `original_title`, enabling bidirectional duplicate detection between Hirify and LinkedIn/FreeHire even when Hirify renames titles.

### Testing
- Added unit tests for `original_title` extraction and bidirectional cross-board deduplication in `tests/test_hirify_adapter.py` and `tests/test_dedup.py` (94 tests passing).

## v1.7.0
**Release Date:** November 20, 2026

### Features & Architecture
- **4-Level Deterministic Deduplication (`job_filter/utils/dedup.py`):**
  - Added `DeduplicationIndex` (no LLM overhead) integrated into both pre-fetch and post-fetch pipeline stages (`job_filter/services/pipeline.py`, `job_filter/repositories/jobs_repo.py`):
    1. **Normalized `title::company`:** strips punctuation/dashes, `Sr.`→`Senior`, `| REF#...`, `(Remote, ...)`, `| REMOTE`, `(f/m/x)`, and legal suffixes (`Inc.`, `LLC`, `Technologies`, `Sp. z o.o.`, `®`), while ignoring masked/generic companies (`Hirify Employer`, `Confidential`, `Upwork Client`).
    2. **Soft Fuzzy Title Matching:** matches same-company cross-board title variations (token Jaccard ≥ 0.80, ≥ 3 tokens) with a seniority/track guard (`Senior` vs `Staff`, `Backend` vs `Frontend`, `Java` vs `Python`) to prevent false merges.
    3. **Normalized `apply_url`:** strips tracking parameters (`utm_*`, `source`, `gh_src`, `ref`, trailing slashes) while preserving job IDs (`gh_jid`, etc.).
    4. **Description 4-Gram Similarity:** Jaccard ≥ 0.80 post-fetch check to catch multi-location spam and proxy aggregators posting identical descriptions under different company names.
  - Filtered duplicates are stored with `matched=0, reject_reason='duplicate_of:<orig_id>'` so their IDs are skipped on subsequent runs without re-fetching or spending LLM quota.
- **Persistent Search & Facet Settings in SQLite:**
  - Added `GET /api/pipeline/search-settings` and `PUT /api/pipeline/search-settings` (`job_filter/api/routers/pipeline.py`, `job_filter/services/pipeline.py`) storing search panel state (selected provider, per-provider location, `Search Terms`, `AI Limit`, `Easy Apply`, Hirify mode/feed, and `freehire_facets`) in `app_metadata` (`search_ui_settings_v1`).
  - Automatic one-time migration of existing `localStorage` FreeHire facets into `jobs.db`.

### Integrations & Scraping
- **FreeHire Provider Integration (`job_filter/scraping/freehire_adapter.py`, `job_filter/api/routers/freehire.py`):**
  - Added FreeHire Public/Agent API as a first-class job source in `SUPPORTED_SITES` and Macro Pipeline defaults.
  - Supports rich faceted search (`ai_archetype`, `category`, `seniority`, `work_mode`, `work_mode_remote_regions`, `skills`, `reality`, `posting_language`, ATS blacklist filtering) with live facet count previews.
- **Hirify Quota Protection:**
  - Updated multi-feed Hirify collection in `job_filter/services/pipeline.py` to track `known_hf_ids_in_run` across active feeds so the same vacancy does not trigger duplicate `read_vacancy` API calls.
- **Consolidated LinkedIn Default Search Terms:**
  - Merged `Agentic Engineer Remote` and `AI Agent Engineer Remote` into a single LinkedIn Boolean query: `("Agentic" OR "AI Agent") Engineer Remote` in `job_filter/config.py`, `job_filter/api/schemas.py`, and `static/index.html`.

### UI & Usability
- **FreeHire Facets Panel & Persistent Top Search Bar (`static/index.html`, `static/js/app.js`):**
  - Added interactive FreeHire facets panel with chip toggles, live counts, and skill suggestions.
  - Top search panel now automatically restores the selected provider, per-provider location (e.g. `Worldwide` for LinkedIn), `Search Terms`, `AI Limit`, `Easy Apply`, and FreeHire facets from `jobs.db` on reload.

### Testing
- Added `tests/test_dedup.py` (9 unit tests covering all 4 deduplication layers and role/seniority guards), `tests/test_freehire_adapter.py`, and `test_search_ui_settings_persistence` in `tests/test_api_endpoints.py` (93 tests passing).

## v1.6.0
**Release Date:** November 18, 2026

### Features & Architecture
- **Candidate Citizenship & Remote Work for Russian Companies:**
  - Added support for candidate citizenship (`citizenships` in `DEFAULT_GEO_PREFERENCES`) and a dedicated toggle `allow_ru_remote` in candidate settings.
  - Refactored `classify_geo_tier` (`job_filter/scoring/geo.py`): positions requiring Russian citizenship, employment under Russian Labor Code (TK RF), or Russian Individual Entrepreneur (IP) engagement are no longer rejected if the candidate holds Russian citizenship and the company allows remote work from outside Russia (classified as `Tier 2A: Remote Russia (Citizenship / TK / IP)`).
  - Added strict detection of mandatory physical residency inside Russia (`ru_physical_residency_lock`: *«только находясь на территории РФ»*, *«строго на территории РФ»*).
  - Enhanced LLM prompt context in `job_filter/llm/job_enricher.py` with candidate citizenship and Russian company remote work authorization guidelines.

### UI & Usability
- **Candidate Settings Modal Enhancements:**
  - Added `🛂 Гражданство (Citizenship)` input field in the Candidate Profile settings dialog.
  - Added checkbox: *«Разрешать удалённую работу на РФ из Грузии (по ТК РФ или ИП РФ, если разрешена удалёнка вне РФ)»*.
  - Added human-readable rejection reason mapping in `job_filter/services/jobs_service.py` (`Требуется нахождение строго на территории РФ`).

### Testing
- **New Geo-Tier Tests:**
  - Added tests in `tests/test_scorer.py` verifying both allowed remote roles for Russian companies from Georgia and proper rejection for strict physical residency requirements (77 tests passing).

## v1.5.2
**Release Date:** November 18, 2026

### Features & Maintenance
- **Adapted `check-updates` Skill & Automation:**
  - Ported and adapted the dependency check skill from `hirify-analytics` to `job-filter` (`.agents/skills/check-updates/`).
  - Added PyPI API check script `check_updates.py` to inspect installed vs. latest stable versions for direct and development requirements.
- **Pinned Dependencies & Deterministic Builds:**
  - Pinned exact tested versions in `requirements.txt` and `requirements-dev.txt` (`pandas==3.1.1`, `fastapi==0.164.0`, `pydantic==2.14.3`, `pypdf==7.1.1`, `python-multipart==0.0.34`, `pytest==9.2.0`, `httpx==0.28.1`, `uvicorn==0.54.0`, `python-jobspy==1.4.1`, `requests==2.34.2`, `beautifulsoup4==4.15.0`, `markdownify==1.2.3`).
  - Verified full test suite passes (75 tests passing).

## v1.5.1
**Release Date:** November 18, 2026

### Integrations & Scraping
- **Removed Indeed & Glassdoor Providers:**
  - Removed `Indeed` and `Glassdoor` from `SUPPORTED_SITES`, `MacroStepConfig`, and macro pipeline defaults (`job_filter/scraping/providers.py`, `job_filter/services/pipeline.py`, `job_filter/api/schemas.py`), focusing discovery on `LinkedIn`, `Upwork`, and `Hirify`.
  - Updated search aggregator domain checks and validation messages (`job_filter/utils/urls.py`, `job_filter/api/routers/blacklist.py`).

### UI & Maintenance
- **Dashboard & Tests Cleanup:**
  - Removed `Indeed` and `Glassdoor` source toggles, badges, and macro step configuration options from `static/index.html` and `static/js/app.js`, and updated `README.md`.
  - Updated API endpoint and URL tests (`tests/test_api_endpoints.py`, `tests/test_urls.py`).

## v1.5.0
**Release Date:** November 9, 2026

### Features & Integrations
- **Upwork Scraping Integration via Apify Actors API (`upwork_adapter.py`):**
  - Added native support for Upwork freelance and B2B contracts as a first-class job source in `SUPPORTED_SITES`.
  - Implemented `ApifyUpworkClient` calling `/v2/acts/{actorId}/run-sync-get-dataset-items` with configured default actor `blackfalcondata~upwork-scraper` and automated fallback across top pay-per-event/free-tier actors (`hyperbach~upwork-scraper-ai`, `flash_mage~upwork`, `deltaspider~upwork-job-scraper`, `devcake~upwork-jobs-scraper`).
  - Extracted rich contract metadata into card bodies and LLM context: hourly/fixed budget brackets (`hourlyBudgetMin/Max`, `budgetAmount`), client country, verification status, total spend (`$45k+ spent`), required skill tags, contract workload, and proposal counts.
  - Added targeted regional and global filtering (`Worldwide`, `EMEA`, `Europe`, `United States`, `United Kingdom`).
  - Added `upwork.com` to protected search aggregator domains in `job_filter/utils/urls.py` to prevent accidental ATS blacklisting.

### UI & Macro Automation
- **Upwork Dashboard Radio & Last-Check Tracker:**
  - Added Upwork source toggle with live last-check timestamp badge (`🕒`) and remote contract indicators.
  - Included Upwork as a default enabled step (`Worldwide`) in the multi-system Macro Pipeline (`⚡ Авто-обход`).

### Testing & Maintenance
- **Comprehensive Upwork Adapter & Pipeline Tests:**
  - Added unit and mock tests in `tests/test_upwork_adapter.py` covering actor input builders, relative/ISO date parsing, salary formatting, live Apify dispatch, and error handling.
  - Updated API schema validations and aggregator domain checks (75 tests passing).

## v1.4.0
**Release Date:** November 9, 2026

### Features & Architecture
- **Configurable Multi-System Macro Pipeline (`⚡ Авто-обход`):**
  - Added `run_macro_pipeline` (`job_filter/services/pipeline.py`) and endpoints `POST /api/pipeline/start-macro`, `GET /api/pipeline/providers-status`, and `GET / PUT /api/pipeline/macro-settings` to iterate automatically through enabled job sources (`Hirify`, `LinkedIn`, `Indeed`, `Glassdoor`) in a single run.
  - Added two selectable execution strategies in macro settings:
    - `per_provider` *(default)*: `Scrape → LLM Enrich & Score → Next System`, surfacing top matches immediately after each board finishes.
    - `batch_all_then_llm`: Scrapes candidate cards from all enabled systems into `Pending AI` first, then executes a combined LLM enrichment and scoring pass at the end.
  - Added cross-board `title::company` deduplication (`get_processed_title_company_keys` in `job_filter/repositories/jobs_repo.py`) before LLM enrichment so duplicate postings across different job boards do not consume redundant AI calls.
- **Per-Provider Last Check Timestamp & Auto `Hours Old`:**
  - Automatically records `last_checked_at`, location, `hours_old`, fetched count, and matched count per job board in `app_metadata` (`record_provider_check` / `get_provider_check_status`), falling back to `MAX(processed_at)` from `processed_jobs` on first run.
  - Dynamically computes recommended `hours_old` (`ceil(hours_since_last_check) + 1` with configurable cap `max_auto_hours_old`) for both the macro pipeline (`auto_from_last_run` mode) and manual provider selection.

### UI & Usability
- **Macro Settings Modal & Live Provider Badges:**
  - Added `🕒` relative last-check badges (`🕒 2ч назад`, `🕒 только что`) with detailed tooltips on each source radio button (`LinkedIn`, `Indeed`, `Glassdoor`, `Hirify`), plus `⚡ Авто-обход`, `⚙️`, and `⏹️ Стоп` controls in the header bar.
  - Clarified regional server showcase labels for `Indeed` and `Glassdoor` versus global macro-region search (`Worldwide`, `EMEA`, `Feeds`) for `LinkedIn` and `Hirify`.

### Bug Fixes & Maintenance
- **JobSpy Country Normalization (`normalize_indeed_country`):** Fixed an issue where `Indeed` / `Glassdoor` macro steps passed `"Remote"` or unspaced country names (`unitedarabemirates`, `czechrepublic`) to `country_indeed`, normalizing them to valid JobSpy country identifiers (`'united arab emirates'`, `'czech republic'`, `'uk'`, etc.).
- **Expanded Test Suite:** Added automated API and pipeline tests for provider check timestamps, macro settings persistence, cross-board deduplication, and multi-system macro execution (67 tests passing).

## v1.3.0
**Release Date:** November 8, 2026

### Features & Architecture
- **Application Tracker Integration (`@job-application-tracker`) & Applied Funnel:**
  - Added company response tracking columns (`application_stage`, `company_reject_reason`, `application_email_url`, `application_updated_at`) to `processed_jobs` with automatic SQLite migration.
  - Added an interactive **Application Funnel** toolbar inside the `Applied` tab (`All Applied`, `⏳ Waiting Reply`, `📩 Confirmed`, `🎤 HR / Interview`, `❌ Company Rejected`) with clickable chips to filter by specific company rejection reasons.
  - Added `GET /api/jobs/applied-tracker/prompt` and `POST /api/jobs/applied-tracker/sync` (`job_filter/llm/application_tracker.py`) to generate active-company prompts for the `@job-application-tracker` Gemini skill (automatically excluding companies that already sent a rejection) and parse reports via `agy` CLI (with a deterministic heuristic fallback).
  - Added automatic and manual `✉️ Open Email ↗` Gmail / Calendly links for `interview` invitations (`build_gmail_search_url`) and quick per-card stage controls (`PATCH /api/jobs/{job_id}/application-stage`).
- **Parallel LLM Enrichment & Cooperative Pipeline Stop:** Parallelized LLM vacancy enrichment via `ThreadPoolExecutor` (`JOB_FILTER_LLM_WORKERS`) while keeping scoring and SQLite persistence serialized in the main thread, and added `POST /api/pipeline/stop` for graceful cancellation.
- **Scoring & Geo Enhancements:** Added `work_arrangement` (`remote_only`, `remote_or_hybrid_optional`, `hybrid_required`, `onsite_required`) and `regular_travel_required` classification, `is_primary` core stack scaling (`0.70x` when no primary or agentic skill matches), and publication freshness bonuses (`+1..+3 pts`).
- **Dry-Run Rescore Preview:** Added `GET /api/jobs/rescore-diff` and CLI flag `python -m job_filter rescore --diff` to preview score deltas and promotions/demotions without modifying the database.

### Integrations & Scraping
- **Resilient Custom LinkedIn Guest Scraper:** Implemented coherent browser profiles (`Sec-CH-UA`, XHR headers), fast-first human-like intervals with reactive HTTP 429/5xx session rotation and backoff, and early pagination termination when encountering already-processed job IDs.

### UI & Usability
- **Lazy Vacancy Description Loading:** Omitted full `description` blobs from `/api/jobs` list payloads in favor of `has_description` and on-demand fetching via `GET /api/jobs/{job_id}/description`, significantly reducing payload size and speeding up tab switching.
- **Comprehensive Architecture Documentation:** Added `docs/adr.md` (Architecture Decision Records ADR-001..ADR-006) and expanded `docs/design.md`.

### Bug Fixes & Maintenance
- **SQLite Auto-Commit Transactions & Indexes:** Updated `get_db` dependency to automatically commit or roll back per request, added composite indexes on `processed_jobs`, and expanded the automated pytest suite to 66 passing tests.

## v1.2.4
**Release Date:** November 8, 2026

### Features & Geo-Filtering
- **Foreign On-site / Hybrid Filter:** Integrated `is_remote` tracking into `score_vacancy_by_skill` and `classify_geo_tier`. Jobs requiring physical presence or hybrid office attendance in another country (e.g. `is_remote == 0`, `Télétravail à hauteur de 50%`, `locaux à Lyon`, `X days in office`) without relocation assistance are now strictly rejected (`Rejected: On-site / Hybrid in <Location>` or `<Country>-only`).
- **France Country Lock:** Added France (`france`) and major French cities (`Paris`, `Lyon`, `Villeurbanne`, `Marseille`, `Toulouse`, `Bordeaux`, `Lille`, `Nice`, `Nantes`, etc.) to `FOREIGN_COUNTRY_MAP`, resolving an issue where French remote positions were not recognized by country pool locks.
- **Expanded Country Dictionary:** Added `Sri Lanka`, `Tunisia`, `Tanzania`, `Morocco`, `Serbia` (`Belgrade`, `Novi Sad`), `Montenegro`, and `Monaco` to foreign location mappings.
- **Pipeline `is_remote` Integration:** Passed `is_remote` from database rows into AI enrichment scoring and skills service rescoring pipelines.

### Testing & Maintenance
- **Extended Test Suite:** Added unit tests covering France country lock, foreign hybrid/on-site requirements without relocation (rejected), and foreign hybrid roles with relocation (59 tests passing).

## v1.2.3
**Release Date:** November 8, 2026

### Features & Geo-Filtering
- **Country Pool Restrictions (`country_pool_lock`):** Added detection for multi-country closed remote lists (e.g. `Czech Republic, Slovakia, Hungary` or `Poland, Romania`). Vacancies with foreign country pools excluding the candidate's base location (`Georgia`) without visa sponsorship are now strictly rejected (`Rejected: Restricted countries (...)`).
- **Broad EMEA Disambiguation:** Fixed an issue where localized European country lists formatted as `europe (Country1, Country2, ...)` falsely triggered `Tier 2A: Broad EMEA / Compatible Timezone`, bypassing country-level checks.
- **Temporary WFA Perks vs. Global Remote:** Differentiated internal employee travel perks (e.g. *"Work From Anywhere up to 90 days/year"* or *"can work from anywhere across Japan"*) from true global remote hiring. Explicit country restrictions in `location_restrictions` now prevent false assignment of `Tier 1B: True Global Remote`.
- **Regulatory EU/EEA-Only Lock:** Explicitly reject `EU-only` / `EEA-only` restrictions when relocation assistance is absent.

### Language Filtering & AI Schema
- **Mandatory Foreign Languages Filter:** Expanded mandatory language restrictions to include Portuguese, Japanese, Chinese, Swedish, and others. Vacancies requiring fluent/business proficiency in languages not supported by the candidate's profile are immediately rejected (`Rejected: Language (...)`) prior to relocation assignment.
- **Structured LLM Geo-Eligibility (`candidate_geo_eligibility`):** Added a tri-state field (`"yes" | "no" | "unclear"`) to `JobEnrichment` schema and updated system prompt to `role-tech-resume-v4`, enabling direct LLM verdicts on geographic eligibility against candidate preferences.

### Testing & Maintenance
- **Extended Test Suite:** Added unit tests in `test_scorer.py` covering multi-country remote pools, travel WFA perks, localized WFA phrases, and EU-only restrictions (56 tests passing).

## v1.2.2
**Release Date:** November 7, 2026

### Integrations & Scraping
- **Hirify Strict Time Cutoff (`hours_old`):** Fixed an issue where vacancies were not filtered by time because compact cards from Hirify API lacked timestamp fields. The adapter now parses the true publication date (`created_at` / `published_at`) from vacancy details and strictly cuts off vacancies older than the specified `hours_old` threshold (e.g. 4 hours).
- **Accurate Posting Dates:** Vacancies from Hirify now record their actual creation date in `date_posted` rather than defaulting to today's date.
- **API Quota & Performance Optimization (`processed_ids`):** Hirify cards whose IDs already exist in the local database (`processed_jobs`) are now skipped immediately before calling `read_vacancy`, saving daily API opens quota and speeding up feed collection.

### UI & Usability
- **Persistent Pipeline Log Toggle:** Added an always-visible `Show Log` / `Hide Log` toggle button to the main control toolbar, preventing logs from becoming unopenable after being hidden.
- **Real-Time Pipeline Status Dot:** Added a color-coded status indicator next to the log button (pulsing blue/indigo when running, green when finished with logs, grey when idle).
- **Log Management Controls:** Added a dedicated `Clear` (🧹) button inside the log modal and enhanced collapsible container styling.
- **Pipeline Recovery on Page Load:** Automatic detection of running background pipelines on page reload so log streaming and status resume smoothly without needing a restart.

### Testing & Maintenance
- **Extended Test Suite:** Added unit tests verifying Hirify detail-level date filtering, `processed_ids` skipping, and date accuracy (50 tests passing).

## v1.2.1
**Release Date:** November 6, 2026

### Scraping & Rate-Limiting Protections
- **LinkedIn Rate-Limit Protections (Anti-429):**
  - Increased pause between consecutive LinkedIn search terms from 2–4s to `12.0–20.0s` with live countdown logs, allowing LinkedIn's rate-limiting window to cool down between 50-vacancy queries.
  - Increased internal page-to-page delay in `JobSpy` from `(3, 7)` to `(5, 9)` seconds.
  - Increased card detail fetching delay to `(2.0, 3.5)` seconds with an expanded exponential backoff on HTTP 429 (`attempt * 6.0s + (3..6s)`).

### AI Processing Scale
- **Increased AI Batch Limit to 50:** Raised the default AI processing limit (`llm_limit`) from 15 to 50 across the web UI (`AI Limit` input), API schemas (`RunPipelineRequest`), and backend pipeline runner services (`enrich_and_score_pending_jobs` and `run_pipeline`), matching the increased 50-vacancy feed and scraping scale.

### Bug Fixes & Reliability
- **LLM Enrichment SQL Column Fix:** Resolved `IndexError: No item with that key` by adding `location` to the `SELECT` query in `jobs_repo.list_pending_enrichment` and adding safe dictionary access in `pipeline.py`.

## v1.2.0
**Release Date:** November 6, 2026

### Features & Granular Scoring
- **Granular Score Tiers & Tabs:** Replaced the ambiguous combined "Actionable" tab with granular, focused score categories: `Top Match ≥70` (🟢), `Good 60–69` (🟡), and `Fair 50–59` (🟠). Added corresponding `.badge-fair` styling and color-coded score visual indicators. Retained full backward compatibility for `actionable` query requests in backend services and API endpoints.
- **Increased Location Weighting:** Significantly boosted points for candidate-accessible locations in the scoring model:
  - `Tier 1A` (Local Georgia / Tbilisi): boosted from +20 to +35 points.
  - `Tier 1B` (True Global Remote / Worldwide): boosted from +18 to +30 points.
  - `Tier 2A` (Broad EMEA / Timezone): adjusted to +18 points (from +12).
  - `Tier 2B` (Relocation / Sponsorship): maintained at +10 points.
  Ensures jobs legally and practically workable from Georgia rank prominently in top tiers.
- **Dismissed Tab Breakdown & Feed Restoration:** Split the `Dismissed` (`Отсеянные`) tab into interactive sub-filters: `All Dismissed`, `👤 Dismissed by Me` (`rejection_source = 'user'`), and `🤖 Filtered by Auto/AI` (`rejection_source = 'auto'`). Added dynamic breakdown chips for 1-click filtering by user rejection reasons or auto-filter categories, plus a 1-click `↩ Restore to Feed` button for auto-rejected vacancies (`user_status = 'saved'`).

### Integrations & Scraping
- **Hirify Feeds Scale & Limits:** Increased maximum vacancy limit per saved filter / feed from 25 to 50 across the Hirify scraping adapter, pipeline services, and UI trigger.

### Geo Disambiguation & Bug Fixes
- **US vs. Georgia Country Disambiguation:** Fixed US state Georgia vs. country Georgia confusion (US city/state combinations like "San Ramon, CA", "usa", and 401(k) benefits now trigger `us_only_lock` instead of false Tier 1A match).
- **LLM Commentary Isolation:** Excluded LLM work authorization analysis text from positive location matching to prevent negative phrases (e.g., "ineligible for candidate in Georgia") from triggering false positive matches.
- **Single-Country Locks:** Added explicit single-country locks for Mexico, Argentina, India, and Brazil.
- **Rescoring Engine Fixes:** Fixed `AttributeError: 'tuple' object has no attribute 'keys'` in `candidate_repo.get_settings` when reading SQLite row tuples, and updated `jobs_repo.update_enrichment_and_score` to clear stale rejection reasons upon rescore.

### Testing & Maintenance
- **Extended Test Suite:** Added unit and integration tests covering granular tabs, score distribution stats, geo-classification, and feed limits (49 tests passing).

## v1.1.1
**Release Date:** November 6, 2026

### Blacklist & ATS Platform Safety
- **Search Aggregators Protection:** Protected core search aggregators (`linkedin.com`, `hirify.me`, `indeed.com`, `glassdoor.com`) from being blacklisted. API endpoints, background services, and the web UI now strictly reject aggregator blacklisting attempts, ensuring continuous search pipeline functionality.
- **Captcha & Anti-Bot Service Filtering:** Added automatic filtering for bot-protection and utility domains (`hcaptcha.com`, `recaptcha.net`, `challenges.cloudflare.com`, `arkoselabs.com`, `geetest.com`). Service iframes are no longer mistaken for career ATS boards.
- **Database Cleanup:** Purged errant utility and aggregator entries (`hcaptcha.com`, `indeed.com`) from `blacklisted_boards`, repairing associated vacancies (such as HashOptima on Lever) back to actionable status.

### UI & Modal Enhancements
- **Dynamic Domain Extraction in Blacklist Modal:** Replaced the hardcoded `'cims.com'` fallback with dynamic domain parsing from `job.apply_url` and `job.url`. Vacancies without a third-party ATS now open with an empty domain input for company-level blocking.
- **Quick Platform Chips:** Added 1-click chips for `lever.co` and `greenhouse.io` alongside Workday, Taleo, and iCIMS.

### Testing & Maintenance
- **Extended Test Suite:** Added unit and integration tests covering aggregator domain protection and API validation (45 tests passing).

## v1.1.0
**Release Date:** November 5, 2026

### Features & Architecture
- **Graduated Remote Geo-Scoring:** Added configurable candidate geo-preferences (`home_region`, `home_country`, `relocation_policy`, `eligible_regions`, `restricted_regions`) injected dynamically into LLM enrichment prompts. Global remote vacancies and vacancies permitting work from the candidate's home region (e.g., Caucasus / Georgia / EMEA) receive top suitability scores, while roles restricted to specific third countries without relocation support are filtered out or scored low.
- **Structured Vacancy Dismissal ("Не подошла"):** Added a formal rejection workflow allowing users to mark vacancies as not suitable and specify standardized reasons (location/citizenship restrictions, tech stack mismatch, seniority level, compensation/terms, company domain). Both `user_status = 'rejected'` and `user_reject_reason` are persisted in SQLite, instantly moving disqualified jobs out of active tabs into `Отсеянные`.
- **AI Training & Feedback Dataset:** Introduced `GET /api/jobs/user-rejections` endpoint to retrieve user-disqualified vacancies with full context (title, company, description, extracted skills, and explicit rejection reasons) for continuous AI prompt tuning and negative rule calibration.

### UI & Usability
- **Interactive Rejection Modal:** Added a responsive dialog with 1-click quick-select reason chips and free-form note inputs.
- **Dismissal Reason Badges:** Visual indicators and reason tags on cards in the Rejected tab, complete with 1-click options to edit the reason or restore the vacancy back to `new`.
- **Candidate Geo-Preferences Integration:** Enhanced candidate profile settings to support customized regional constraints and relocation policies without hardcoding prompt logic.

### Testing & Maintenance
- **Expanded Test Suite:** Added end-to-end repository and API tests covering rejection workflows, tab isolation, and dataset extraction (43 tests passing).

## v1.0.0
**Release Date:** November 2, 2026

### Features & Architecture
- **Multi-Board Scraping Engine:** Integrated high-reliability scraping across verified job aggregators: LinkedIn, Indeed, Glassdoor, and the Hirify Agent REST API with region and freshness filtering.
- **Hirify Saved Feeds Mode:** Added first-class support for Hirify Saved Searches (Feeds), allowing users to fetch vacancies directly using their pre-configured account filters (`AI Agentic Engineer`, `Remote Global`) without manual keyword entry, complete with real-time pipeline logs and deduplication.
- **Skills Matrix & Multiplier Scoring:** Implemented an intelligent scoring system tailored for senior backend and AI/Agentic engineers. Features category-level multipliers, point caps, penalty deductions, and instant vacancy rescoring upon matrix changes.
- **AI-Powered CV Parsing & Interactive Diff Modal:** Built PDF resume ingestion via Gemini LLM prompts, estimating years of experience per skill, mapping skills to weighted categories, and presenting an interactive diff modal before committing changes to SQLite.
- **Gemini LLM Enrichment via `agy` CLI:** Automated deep vacancy analysis extracting Agentic AI tier classification, geographic eligibility (US-only vs. Global Remote), tech stack breakdown, and compensation details.
- **ATS Blacklist & Domain Tracking:** Automatic URL normalization, detection of applicant tracking systems (Workday, Greenhouse, Lever, Ashby, iCIMS, SmartRecruiters), and domain blacklist rules.
- **Modern Responsive Dashboard:** Single-page dashboard built with Tailwind CSS, status tabs (`Actionable`, `Top Match ≥70`, `Good 50–69`, `Pending AI`, `Applied`, `Dismissed`), and instant EN/RU language switching.

