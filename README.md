# 🎯 Job Filter

> **Personal AI-powered job search workspace and application CRM.**

[![Website](https://img.shields.io/badge/Website-vladlerkin.github.io-4F46E5.svg?logo=githubpages&logoColor=white)](https://vladlerkin.github.io/job-filter/)
[![License: AGPL v3](https://img.shields.io/badge/License-AGPLv3-blue.svg)](LICENSE)
[![Support the Project](https://img.shields.io/badge/Support%20the%20Project-DonationAlerts-F57507.svg)](https://www.donationalerts.com/r/vladlerkin)

**Job Filter** collects vacancies from multiple job boards, cuts through noise and location restrictions, scores each role against your resume, and helps you manage every application and interview stage in one place.

### What It Does

- **Multi-Board Discovery** — aggregates vacancies from LinkedIn, Hirify, FreeHire, and Upwork into a single deduplicated inbox, manually or via one-click auto-run.
- **AI Screening & Scoring** — analyzes full job descriptions against your resume, skills, and location preferences, assigning a clear `0–100` match score and highlighting matched/missing skills.
- **Fast Inbox Triage** — split-screen workspace with keyboard shortcuts to review matches, open postings, mark applications, or blacklist broken ATS forms in one click.
- **Application & Interview CRM** — Kanban and table views for all applications, plus a dedicated workspace for active interviews, test tasks, stage plans, notes, and follow-up reminders.
- **Resume Setup & Analytics** — upload a PDF resume to automatically populate your skills matrix, and track your conversion funnel, response rates, and rejection reasons over time.

---

## ⚡ Quick Install (macOS & Windows)

No `git`, `Node.js`, or manual `venv` required — the prebuilt React UI is bundled inside the package, and [`uv`](https://docs.astral.sh/uv/) automatically manages Python for you.

**macOS / Linux:**
```bash
curl -fsSL https://raw.githubusercontent.com/VladLerkin/job-filter/main/scripts/install.sh | sh
```

**Windows (PowerShell):**
```powershell
irm https://raw.githubusercontent.com/VladLerkin/job-filter/main/scripts/install.ps1 | iex
```

### Launching & Updates

After installation, a **`Job Filter`** shortcut is automatically created on your **Desktop** (`Job Filter.command` on macOS, `Job Filter.lnk` on Windows):
- **Double-click the Desktop shortcut** to launch Job Filter — no terminal commands needed.
- On every launch, it automatically checks for new releases, updates itself if needed, starts the local server, and opens the web UI (`http://127.0.0.1:8000`) in your default browser.
- If the browser does not open automatically, simply open `http://127.0.0.1:8000` in your browser manually.

You can also use the CLI directly from a terminal:

```bash
# Start Job Filter (auto-updates & opens the UI in your browser)
job-filter

# Create or re-create the Desktop shortcut at any time
job-filter install-shortcut

# Start without checking for updates
job-filter --no-update

# Manually upgrade to the latest GitHub Release (your database & settings are preserved)
job-filter upgrade

# Check where your database & config are stored (or open the folder)
job-filter info
job-filter info --open

# Migrate an existing jobs.db (and .env) from a previous git checkout
job-filter import-db /path/to/old/jobs.db
```

User data (`jobs.db` and optional `.env`) is stored outside the installed package so updates never overwrite your applications:
- **macOS:** `~/Library/Application Support/JobFilter/`
- **Windows:** `%APPDATA%\JobFilter\`

---

## 🛠️ Developer Setup (From Source)

### Prerequisites

- **Python**: `3.11` or newer.
- **Node.js**: `18` or newer (`npm`) — required to build the React frontend (`frontend/dist`).
- **Antigravity CLI (`agy`)**: Used for LLM processing (supports `gemini-helium-low`, `gemini-4-hydrogen-low`, `gemini-4-neon-low`, `claude-sonnet-5-5-low`, etc.). Run `agy models` to view available models.
- **SQLite3**: Built into Python standard library.

### Local Installation

1. **Clone the repository**:
   ```bash
   git clone <repository_url>
   cd job-filter
   ```

2. **Create and activate a virtual environment**:
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. **Install Python dependencies**:
   ```bash
   pip install -r requirements.txt
   pip install -r requirements-dev.txt
   ```

4. **Build Frontend UI v2** (React + TypeScript + Vite + Tailwind CSS):
   ```bash
   cd frontend
   npm install
   npm run build
   cd ..
   ```
   *(This outputs static assets to `frontend/dist/`, which FastAPI serves automatically at `/` and `/v2`.)*

5. **Verify installation by running tests**:
   ```bash
   pytest -v
   ```

---

## 🖥️ How to Run

### Option 1: macOS One-Click Launcher (Recommended)
Double-click `start_app.command` in Finder or run:
```bash
./start_app.command
```
This script builds `frontend/dist` automatically if missing, boots the Uvicorn web server, and opens `http://localhost:8000` (UI v2) in your default browser.

### Option 2: Run the Web Server via Uvicorn
```bash
source .venv/bin/activate
uvicorn app:app --reload --port 8000
```
- **Web UI**: [http://localhost:8000](http://localhost:8000) (also available at `/v2`)

### Option 3: Frontend Development Mode (Hot Reload)
When modifying React components inside `frontend/`, run the backend and Vite dev server in two terminals:
```bash
# Terminal 1 — FastAPI backend
source .venv/bin/activate
uvicorn app:app --reload --port 8000

# Terminal 2 — Vite dev server (proxies /api -> http://127.0.0.1:8000)
cd frontend
npm run dev
```
Open [http://localhost:5173/v2/](http://localhost:5173/v2/) for live hot-reload. When finished, run `cd frontend && npm run build` so FastAPI serves the updated bundle on port `8000`.

### Option 4: Run the Pipeline via CLI
To scrape vacancies, enrich them with AI, and score them directly in the terminal:
```bash
source .venv/bin/activate
python -m job_filter
```

---

## 🏁 Getting Started: Recommended Workflow

To get the most accurate, personalized job matching, follow these steps when using Job Filter for the first time:

### Step 1: Upload Your Resume (PDF)
1. Open the dashboard at `http://localhost:8000`.
2. In the top-right header (or under Profile tab), click **«📄 Upload PDF Resume»**.
3. Select your latest resume file (`.pdf`).
4. The AI will:
   - Extract and normalize your resume into clean Markdown.
   - Generate a concise candidate profile summary.
   - Calculate years of experience for every technical skill.
   - Automatically assign skills to appropriate categories (`🤖 AI & Agentic Systems`, `☕ Core Backend`, `🐍 Secondary Languages`, `🏗️ Architecture & DevOps`, `💼 Business Domains`).

### Step 2: Review & Apply Skills in the Diff Modal
1. An interactive **Diff Modal** will appear displaying newly discovered and modified skills.
2. For each skill, you can:
   - Change the assigned category using the **interactive `<select>` dropdown** (scores update dynamically).
   - Adjust the calculated **years of experience**.
   - Review and edit synonyms/aliases.
3. Check **«🔄 Rescore all vacancies immediately»** and click **«✅ Apply Selected Changes»**.

### Step 3: Configure Your Search
1. In the search panel, select your target roles (e.g. `Agentic Engineer Remote`, `AI Agent Engineer Remote`, `Software Engineer Remote`).
2. Choose job platforms (LinkedIn, Upwork, Hirify) and target region (e.g. `Remote`, `EMEA`, `Worldwide`).
3. Set the results limit and hours freshness filter.

### Step 4: Run Discovery & Review Matches
1. Click **«🚀 Search + AI Filter»** (or **«🧠 AI Only»** to re-analyze existing vacancies).
2. Monitor real-time status in the header (`Scraping` $\to$ `Enriching` $\to$ `Idle`).
3. Use quick filters to focus on high-yield opportunities:
   - **🔥 TOP (70+)**: Best match for your stack and experience.
   - **⚡ GOOD (50-69)**: Solid match with minor skill gaps.
4. Click **«🔗 Open Vacancy»** to view the posting.
5. If an ATS portal requires tedious multi-page account creation or is inaccessible, click **«⛔ Blacklist»** to permanently hide it and all future jobs from that domain or employer.

---

## 🧪 Running Tests

The automated test suite covers API endpoints, repository queries, scoring rules, geo tiers, CV diffing, and URL normalizers:

```bash
# Run all tests
pytest -v

# Run only scoring tests
pytest tests/test_scorer.py -v

# Run CV diff & category tests
pytest tests/test_skills_diff.py -v
```

---

## 📖 Documentation & Release History

- 📘 [System Design & Architecture Document](docs/design.md) — detailed system architecture, database schemas, scoring formulas, and pipeline sequence diagrams.
- 📜 [Release Notes & Version History](RELEASE_NOTES.md) — full changelog, version history, new features, and bug fixes for all releases.

---

## ❤️ Support the Project

**Job Filter** is a free, open-source project built and maintained to help developers and job seekers streamline their job search.

If you find this project useful and would like to support its ongoing development, you can make a donation via DonationAlerts:

[![Support via DonationAlerts](https://img.shields.io/badge/Support%20via%20DonationAlerts-F57507?style=for-the-badge)](https://www.donationalerts.com/r/vladlerkin)

👉 [https://www.donationalerts.com/r/vladlerkin](https://www.donationalerts.com/r/vladlerkin)

Thank you for supporting open-source! 🙏
