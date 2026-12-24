"""Централизованная конфигурация приложения.

Все пути, параметры LLM, пороги скоринга и правила первичной фильтрации собраны здесь.
Значения можно переопределить переменными окружения (JOB_FILTER_DB, AGY_BIN, JOB_FILTER_MODEL).
"""
import os
import shutil
import sys
from pathlib import Path

# --- Пути ---
PACKAGE_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = PACKAGE_DIR.parent
IS_SOURCE_CHECKOUT = (PROJECT_ROOT / "app.py").is_file() and (PROJECT_ROOT / "frontend").is_dir()


def get_default_data_dir() -> Path:
    """Возвращает каталог для пользовательских данных (jobs.db, .env).

    В режиме разработки (git-репозиторий) используется корень проекта.
    В установленном пакете (uv tool / pip) — стандартный каталог ОС:
      - macOS: ~/Library/Application Support/JobFilter
      - Windows: %APPDATA%\\JobFilter
      - Linux: ~/.local/share/JobFilter
    """
    env_dir = os.getenv("JOB_FILTER_DATA_DIR")
    if env_dir:
        return Path(env_dir).expanduser()
    if IS_SOURCE_CHECKOUT:
        return PROJECT_ROOT
    if sys.platform == "darwin":
        return Path.home() / "Library" / "Application Support" / "JobFilter"
    if sys.platform == "win32":
        appdata = os.getenv("APPDATA")
        base = Path(appdata) if appdata else Path.home() / "AppData" / "Roaming"
        return base / "JobFilter"
    xdg = os.getenv("XDG_DATA_HOME")
    base = Path(xdg).expanduser() if xdg else Path.home() / ".local" / "share"
    return base / "JobFilter"


def _load_env_file(path: Path) -> None:
    """Загружает переменные из .env файла в os.environ, если они ещё не заданы."""
    if not path.is_file():
        return
    try:
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k, v = k.strip(), v.strip().strip("'\"")
            if k and k not in os.environ:
                os.environ[k] = v
    except Exception:
        pass


DATA_DIR = get_default_data_dir()
_load_env_file(DATA_DIR / ".env")
if IS_SOURCE_CHECKOUT and DATA_DIR != PROJECT_ROOT:
    _load_env_file(PROJECT_ROOT / ".env")

APP_VERSION = "2.10.0"
GITHUB_REPO = os.getenv("JOB_FILTER_GITHUB_REPO", "VladLerkin/job-filter")
DB_PATH = Path(os.getenv("JOB_FILTER_DB", DATA_DIR / "jobs.db"))

_DEV_FRONTEND_DIST_DIR = PROJECT_ROOT / "frontend" / "dist"
_BUNDLED_FRONTEND_DIST_DIR = PACKAGE_DIR / "_web" / "v2"
FRONTEND_DIST_DIR = (
    _DEV_FRONTEND_DIST_DIR if _DEV_FRONTEND_DIST_DIR.is_dir() else _BUNDLED_FRONTEND_DIST_DIR
)

# --- LLM (agy CLI) ---
AGY_BIN = os.getenv("AGY_BIN") or shutil.which("agy") or str(Path.home() / ".local" / "bin" / "agy")
DEFAULT_MODEL = os.getenv("JOB_FILTER_MODEL", "gemini-helium-low")
JOB_ENRICH_TIMEOUT_SEC = 90
CV_ANALYZE_TIMEOUT_SEC = 120
LLM_ENRICH_WORKERS = max(1, int(os.getenv("JOB_FILTER_LLM_WORKERS", "2")))

# --- Hirify Agent API ---
HIRIFY_API_KEY = os.getenv("HIRIFY_API_KEY", "")
HIRIFY_API_URL = os.getenv("HIRIFY_API_URL", "https://api.hirify.me/api/agent")

# --- FreeHire Public / Agent API ---
FREEHIRE_API_KEY = os.getenv("FREEHIRE_API_KEY", "")
FREEHIRE_API_URL = os.getenv("FREEHIRE_API_URL", "https://freehire.me/api/v1")

# --- Apify (Upwork Job Scraper Actors) ---
APIFY_API_KEY = os.getenv("APIFY_API_KEY") or os.getenv("APIFY_TOKEN") or ""
APIFY_API_URL = os.getenv("APIFY_API_URL", "https://api.apify.com/v2")
APIFY_UPWORK_ACTOR_ID = os.getenv("APIFY_UPWORK_ACTOR_ID", "blackfalcondata~upwork-scraper")
UPWORK_PAYMENT_VERIFIED_ONLY = os.getenv("UPWORK_PAYMENT_VERIFIED_ONLY", "false").strip().lower() in ("1", "true", "yes")

# --- Gmail IMAP (автосинхронизация статусов откликов) ---
GMAIL_EMAIL = os.getenv("GMAIL_EMAIL", "").strip()
GMAIL_APP_PASSWORD = os.getenv("GMAIL_APP_PASSWORD", "").replace(" ", "").strip()
GMAIL_IMAP_HOST = os.getenv("GMAIL_IMAP_HOST", "imap.gmail.com").strip()
GMAIL_IMAP_PORT = int(os.getenv("GMAIL_IMAP_PORT", "993"))
GMAIL_IMAP_DAYS = max(1, int(os.getenv("GMAIL_IMAP_DAYS", "30")))
GMAIL_IMAP_MAX_MESSAGES = max(10, int(os.getenv("GMAIL_IMAP_MAX_MESSAGES", "400")))


def get_gmail_imap_credentials() -> tuple[str, str]:
    """Возвращает (email, app_password), при необходимости дочитывая свежий .env без рестарта сервера."""
    email_addr = os.getenv("GMAIL_EMAIL", "").strip() or GMAIL_EMAIL
    app_pw = os.getenv("GMAIL_APP_PASSWORD", "").replace(" ", "").strip() or GMAIL_APP_PASSWORD
    if not email_addr or not app_pw:
        _load_env_file(DATA_DIR / ".env")
        if IS_SOURCE_CHECKOUT and DATA_DIR != PROJECT_ROOT:
            _load_env_file(PROJECT_ROOT / ".env")
        email_addr = os.getenv("GMAIL_EMAIL", "").strip()
        app_pw = os.getenv("GMAIL_APP_PASSWORD", "").replace(" ", "").strip()
    return email_addr, app_pw

# --- Пороги скоринга ---
TOP_SCORE_THRESHOLD = 70
GOOD_SCORE_THRESHOLD = 60
FAIR_SCORE_THRESHOLD = 50
NON_PROFILE_TITLE_SCORE_CAP = 68

# --- Связка «последняя открытая вакансия» -> ATS (сек.) ---
LAST_OPENED_TTL_SEC = 1800

# --- Интеграция с job-auto-applier ---
AUTO_APPLIER_URL = os.getenv("JOB_AUTO_APPLIER_URL", "http://127.0.0.1:3000").rstrip("/")
AUTO_APPLIER_DIR = Path(
    os.getenv("JOB_AUTO_APPLIER_DIR", str(PROJECT_ROOT.parent / "job-auto-applier"))
).expanduser()
AUTO_APPLIER_TIMEOUT_SEC = max(30, int(os.getenv("JOB_AUTO_APPLIER_TIMEOUT_SEC", "300")))
APPLY_RESUME_PDF_PATH = DATA_DIR / "apply_resume.pdf"
APPLY_RESUME_META_PATH = DATA_DIR / "apply_resume.meta.json"

# --- Первичная фильтрация вакансий (до LLM) ---
EXCLUDED_TITLE_WORDS = (
    "intern", "junior", "php", "c++", "wordpress", ".net", "c#", "golang", "rust", "ios", "macos", "android",
)
REQUIRED_DESCRIPTION_KEYWORDS = (
    "kotlin", "java", "spring", "python", "langgraph", "microservices", "llm", "agentic", "rag",
)
EXCLUDED_SENIORITIES = frozenset({"internship", "entry level"})
EXCLUDED_INDUSTRIES = frozenset({"staffing and recruiting"})

DEFAULT_SEARCH_TERMS = (
    '("AI Engineer" OR "Agentic" OR "AI Agent")',
    '(Java OR Kotlin OR Python OR Go OR Rust) ("Backend Engineer" OR "Software Engineer")',
)

