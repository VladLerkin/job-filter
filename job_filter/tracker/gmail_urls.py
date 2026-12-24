"""Формирование и нормализация ссылок на письма и цепочки Gmail."""
import re
from urllib.parse import quote

from job_filter.utils.dedup import is_generic_company


def _is_placeholder_company(company: str | None) -> bool:
    """Возвращает True, если компания не указана или является заглушкой ('Confidential', 'Unknown' и т.п.)."""
    return not (company or "").strip() or is_generic_company(company)

_GMAIL_DECIMAL_ID_RE = re.compile(r"(?:thread|msg)-f:(\d+)", re.IGNORECASE)
_GMAIL_CLIENT_ID_RE = re.compile(r"(?:thread|msg)-a:[^\s/#]+", re.IGNORECASE)
_GMAIL_AUTHUSER_RE = re.compile(r"[?&]authuser=([^&#]+)", re.IGNORECASE)
_GMAIL_HEX_URL_RE = re.compile(
    r"mail\.google\.com/mail/[^#]*#(?:all|inbox|sent|trash|spam|starred|search/[^/]+|label/[^/]+)/([0-9a-fA-F]{12,24})(?:[/?#]|$)",
    re.IGNORECASE,
)


def build_gmail_direct_url(
    thread_id: str | None = None,
    message_id: str | None = None,
    *,
    authuser: str | None = None,
) -> str | None:
    """Формирует точную прямую ссылку на конкретное письмо/цепочку в Gmail по thread_id или message_id."""
    raw = (thread_id or message_id or "").strip()
    if not raw:
        return None

    # Внутренние клиентские ID вида thread-a:r... / msg-a:r... не открываются по прямой ссылке Gmail web
    if re.match(r"^(?:thread|msg)-a:", raw, re.IGNORECASE):
        return None

    # Убираем хвост |msg-f:... и префикс thread-f: / msg-f:, конвертируя decimal X-GM-THRID в hex
    m_dec = _GMAIL_DECIMAL_ID_RE.search(raw)
    if m_dec:
        raw = format(int(m_dec.group(1)), "x")
    elif raw.isdigit() and 15 <= len(raw) <= 20:
        raw = format(int(raw), "x")

    # Берём только валидный идентификатор Gmail (hex/alphanumeric без пробелов и URL-мусора)
    if re.fullmatch(r"[A-Za-z0-9_-]{8,64}", raw):
        if authuser:
            return f"https://mail.google.com/mail/?authuser={quote(authuser)}#all/{raw}"
        return f"https://mail.google.com/mail/u/0/#all/{raw}"
    return None


def _extract_gmail_authuser(url: str | None) -> str | None:
    if not url:
        return None
    m = _GMAIL_AUTHUSER_RE.search(url)
    if not m:
        return None
    from urllib.parse import unquote
    return unquote(m.group(1)).strip() or None


def is_generic_gmail_search_url(url: str | None) -> bool:
    """Возвращает True для фолбэк-поиска Gmail (#search/"Company"), но False для точного #search/rfc822msgid:..."""
    u = (url or "").strip().lower()
    return "mail.google.com" in u and "#search/" in u and "rfc822msgid" not in u


def normalize_gmail_email_url(
    email_url: str | None,
    *,
    company: str | None = None,
    email_subject: str | None = None,
    title: str | None = None,
) -> str | None:
    """Нормализует ссылку на письмо в Gmail, исправляя нерабочие форматы thread-f:<dec> / thread-a:r..."""
    raw = (email_url or "").strip()
    if not raw:
        return None
    if "mail.google.com" not in raw.lower():
        return raw

    authuser = _extract_gmail_authuser(raw)

    # 1. thread-f:<decimal> или msg-f:<decimal> (в т.ч. с хвостом |msg-f:...) -> #all/<hex>
    m_dec = _GMAIL_DECIMAL_ID_RE.search(raw)
    if m_dec:
        hex_id = format(int(m_dec.group(1)), "x")
        if authuser:
            return f"https://mail.google.com/mail/?authuser={quote(authuser, safe='@')}#all/{hex_id}"
        return f"https://mail.google.com/mail/u/0/#all/{hex_id}"

    # 2. thread-a:r... / msg-a:r... — внутренний клиентский ID, Gmail web его не открывает -> fallback на поиск
    if _GMAIL_CLIENT_ID_RE.search(raw):
        return build_gmail_search_url(company, email_subject, title=title, authuser=authuser)

    return raw


def _extract_canonical_email_key(email_url: str | None) -> str | None:
    """Нормализует ссылку на письмо в канонический ключ (объединяет hex и decimal Gmail thread_id)."""
    raw = (email_url or "").strip()
    if not raw:
        return None
    m_dec = _GMAIL_DECIMAL_ID_RE.search(raw)
    if m_dec:
        return f"gmail:{format(int(m_dec.group(1)), 'x')}"
    m_hex = _GMAIL_HEX_URL_RE.search(raw)
    if m_hex:
        return f"gmail:{m_hex.group(1).lower()}"
    return f"url:{raw.lower()}"


def build_gmail_search_url(
    company: str | None,
    email_subject: str | None = None,
    *,
    title: str | None = None,
    authuser: str | None = None,
) -> str | None:
    """Формирует прямую ссылку на поиск письма в веб-интерфейсе Gmail по теме или названию компании и роли."""
    subj = (email_subject or "").strip()
    comp = (company or "").strip()
    clean_title = re.sub(r"\([^)]*\)", " ", title or "")
    clean_title = re.sub(r"\s+", " ", clean_title).strip()
    if subj:
        query = f'subject:"{subj}"'
    elif comp and not _is_placeholder_company(comp):
        if clean_title and len(clean_title) >= 4:
            query = f'"{comp}" "{clean_title}"'
        else:
            query = f'"{comp}"'
    else:
        return None
    if authuser:
        return f"https://mail.google.com/mail/?authuser={quote(authuser, safe='@')}#search/{quote(query)}"
    return f"https://mail.google.com/mail/u/0/#search/{quote(query)}"
