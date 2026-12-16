"""Чтение свежих писем из Gmail по IMAP (через Google App Password) для трекера откликов."""
from __future__ import annotations

import datetime as dt
import email
from email.header import decode_header
from email.utils import parsedate_to_datetime
import html
import imaplib
import logging
import quopri
import re
from typing import Any
from urllib.parse import quote

from job_filter import config
from job_filter.llm.application_tracker import _company_tokens
from job_filter.utils.dedup import is_generic_company, normalize_company

logger = logging.getLogger(__name__)

# Ключевые слова в теме/отправителе/сниппете, указывающие на письма по вакансиям/откликам
JOB_EMAIL_KEYWORDS = (
    "application",
    "applied",
    "applying",
    "thank you for your interest",
    "interview",
    "recruiter",
    "recruiting",
    "talent",
    "hiring",
    "candidate",
    "assessment",
    "coding challenge",
    "take-home",
    "hackerrank",
    "codility",
    "hirevue",
    "calendly",
    "mercor",
    "micro1",
    "ribbon",
    "offer",
    "unfortunately",
    "not moving forward",
    "other candidates",
    "next step",
    "next steps",
    "greenhouse",
    "lever.co",
    "ashbyhq",
    "workday",
    "smartrecruiters",
    "icims",
    "workable",
    "breezy",
    "bamboohr",
    "rippling",
    "отклик",
    "ваканси",
    "собеседован",
    "интервью",
    "тестовое",
    "рекрутер",
    "оффер",
)

_THRID_RE = re.compile(rb"X-GM-THRID\s+(\d+)")
_SEQ_START_RE = re.compile(rb"^\d+\s+\(")
_TAG_RE = re.compile(r"<[^>]+>")
_STYLE_SCRIPT_RE = re.compile(r"<(style|script)[^>]*>.*?</\1>", re.IGNORECASE | re.DOTALL)
_WHITESPACE_RE = re.compile(r"\s+")
_MONTHS_EN = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")


class GmailImapError(RuntimeError):
    """Ошибка подключения или чтения почты по IMAP."""


def mask_email(addr: str | None) -> str | None:
    """Маскирует email для отображения в UI (vl***@gmail.com)."""
    s = (addr or "").strip()
    if "@" not in s:
        return None
    local, domain = s.split("@", 1)
    if len(local) <= 2:
        masked_local = local[0] + "***" if local else "***"
    else:
        masked_local = local[:2] + "***"
    return f"{masked_local}@{domain}"


def decode_mime_header(value: str | None) -> str:
    """Декодирует MIME-заголовки (UTF-8 / Base64 / Quoted-Printable) в обычную строку."""
    if not value:
        return ""
    parts: list[str] = []
    for chunk, charset in decode_header(value):
        if isinstance(chunk, bytes):
            enc = charset or "utf-8"
            try:
                parts.append(chunk.decode(enc, errors="replace"))
            except LookupError:
                parts.append(chunk.decode("utf-8", errors="replace"))
        else:
            parts.append(str(chunk))
    return _WHITESPACE_RE.sub(" ", "".join(parts)).strip()


def format_gmail_thread_hex(decimal_thrid: str | int | None) -> str | None:
    """Конвертирует десятичный X-GM-THRID от Gmail IMAP в hex thread_id."""
    if decimal_thrid is None:
        return None
    raw = str(decimal_thrid).strip()
    if not raw.isdigit():
        return None
    return format(int(raw), "x")


def build_gmail_rfc822_url(
    message_id: str | None,
    *,
    authuser: str | None = None,
) -> str | None:
    """Формирует надёжную ссылку на конкретное письмо в Gmail через оператор rfc822msgid.

    В отличие от устаревшего `#all/<hex_thread_id>` (который часто не открывается в современном
    веб-интерфейсе Gmail при «холодном» переходе из внешнего приложения), поиск по `rfc822msgid:`
    всегда находит и открывает ровно нужное письмо/цепочку.
    """
    raw = (message_id or "").strip()
    if not raw:
        return None
    # Берём первый угловой блок <...> если есть, иначе чистим пробелы
    m = re.search(r"<([^<>\s]+)>", raw)
    clean_id = m.group(1) if m else raw.strip("<>").strip()
    if not clean_id or "@" not in clean_id:
        return None
    query = f"rfc822msgid:{clean_id}"
    encoded_query = quote(query, safe="")
    if authuser:
        return f"https://mail.google.com/mail/?authuser={quote(authuser, safe='@')}#search/{encoded_query}"
    return f"https://mail.google.com/mail/u/0/#search/{encoded_query}"


def clean_body_snippet(raw_bytes: bytes, max_chars: int = 380) -> str:
    """Извлекает читаемый текстовый сниппет из сырого куска BODY.PEEK[TEXT]."""
    if not raw_bytes:
        return ""
    try:
        text = raw_bytes.decode("utf-8", errors="replace")
    except Exception:
        text = raw_bytes.decode("latin-1", errors="replace")

    # Если это quoted-printable — аккуратно декодируем
    if "=3D" in text or "=\r\n" in text or "=\n" in text or "=20" in text:
        try:
            text = quopri.decodestring(text.encode("utf-8", errors="ignore")).decode("utf-8", errors="replace")
        except Exception:
            pass

    # Убираем MIME-границы и служебные заголовки внутри multipart
    cleaned_lines = []
    for line in text.splitlines():
        s = line.strip()
        if not s:
            continue
        if s.startswith("--") and len(s) > 10:
            continue
        if re.match(r"^(Content-Type|Content-Transfer-Encoding|Content-Disposition|MIME-Version):", s, re.IGNORECASE):
            continue
        cleaned_lines.append(s)
    text = " ".join(cleaned_lines)

    # Убираем <style>/<script> и HTML-теги
    text = _STYLE_SCRIPT_RE.sub(" ", text)
    text = _TAG_RE.sub(" ", text)
    text = html.unescape(text)
    text = _WHITESPACE_RE.sub(" ", text).strip()
    if len(text) > max_chars:
        text = text[: max_chars - 3].rstrip() + "..."
    return text


def _select_all_mail_mailbox(imap: imaplib.IMAP4_SSL) -> str:
    """Находит папку «Вся почта» (\\All) независимо от языка интерфейса Gmail, с фолбэком на INBOX."""
    try:
        status, mailboxes = imap.list()
        if status == "OK" and mailboxes:
            for item in mailboxes:
                if not item:
                    continue
                line = item.decode("utf-8", errors="replace") if isinstance(item, bytes) else str(item)
                if "\\All" in line:
                    # Формат: (\HasNoChildren \All) "/" "[Gmail]/All Mail"
                    m = re.search(r'"[^"]*"\s+(".*"|\S+)$', line.strip())
                    if m:
                        mb = m.group(1).strip()
                        sel_status, _ = imap.select(mb, readonly=True)
                        if sel_status == "OK":
                            return mb
    except Exception as e:
        logger.debug("Could not select \\All mailbox: %s", e)

    sel_status, _ = imap.select("INBOX", readonly=True)
    if sel_status != "OK":
        raise GmailImapError("Не удалось открыть папку INBOX в Gmail.")
    return "INBOX"


def _format_imap_since_date(days: int) -> str:
    """Форматирует дату для IMAP SINCE строго на английском (не зависит от системной локали)."""
    since_dt = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=max(1, days))
    return f"{since_dt.day:02d}-{_MONTHS_EN[since_dt.month - 1]}-{since_dt.year}"


def _parse_date_iso(raw_date: str | None) -> str:
    if not raw_date:
        return ""
    try:
        parsed = parsedate_to_datetime(raw_date)
        return parsed.strftime("%Y-%m-%d")
    except Exception:
        return (raw_date or "")[:16].strip()


def fetch_recent_gmail_messages(
    *,
    email_address: str | None = None,
    app_password: str | None = None,
    days: int | None = None,
    max_messages: int | None = None,
    host: str = config.GMAIL_IMAP_HOST,
    port: int = config.GMAIL_IMAP_PORT,
) -> list[dict[str, Any]]:
    """Подключается к Gmail по IMAP (readonly) и возвращает свежие письма с X-GM-THRID и сниппетом."""
    cfg_email, cfg_pw = config.get_gmail_imap_credentials()
    user = (email_address or cfg_email or "").strip()
    password = (app_password or cfg_pw or "").replace(" ", "").strip()

    if not user or not password:
        raise GmailImapError(
            "Gmail IMAP не настроен. Добавьте GMAIL_EMAIL и GMAIL_APP_PASSWORD в файл .env "
            "(App Password создаётся на https://myaccount.google.com/apppasswords)."
        )

    lookback_days = max(1, int(days or config.GMAIL_IMAP_DAYS))
    limit = max(10, int(max_messages or config.GMAIL_IMAP_MAX_MESSAGES))
    since_str = _format_imap_since_date(lookback_days)

    imap: imaplib.IMAP4_SSL | None = None
    try:
        imap = imaplib.IMAP4_SSL(host, port, timeout=20)
        try:
            imap.login(user, password)
        except imaplib.IMAP4.error as auth_err:
            raise GmailImapError(
                f"Ошибка входа в Gmail IMAP ({auth_err}). Проверьте GMAIL_EMAIL и 16-символьный GMAIL_APP_PASSWORD."
            ) from auth_err

        mailbox = _select_all_mail_mailbox(imap)
        logger.info("Gmail IMAP: connected to %s (mailbox=%s, days=%s)", mask_email(user), mailbox, lookback_days)

        # Используем индексированный поиск Gmail X-GM-RAW (в ~20 раз быстрее обычного SINCE на большой «Всей почте»)
        try:
            search_status, search_data = imap.search(None, "X-GM-RAW", f'"newer_than:{lookback_days}d"')
        except imaplib.IMAP4.error:
            search_status, search_data = imap.search(None, "SINCE", since_str)
        if search_status != "OK" or not search_data or not search_data[0]:
            return []

        msg_ids = search_data[0].split()
        if not msg_ids:
            return []

        # Берём самые свежие limit писем
        recent_ids = msg_ids[-limit:]
        id_set = b",".join(recent_ids).decode("ascii")

        fetch_status, fetch_data = imap.fetch(
            id_set,
            "(X-GM-THRID BODY.PEEK[HEADER.FIELDS (FROM SUBJECT DATE MESSAGE-ID)] BODY.PEEK[TEXT]<0.1400>)",
        )
        if fetch_status != "OK" or not fetch_data:
            return []

        return _parse_imap_fetch_data(fetch_data)
    except GmailImapError:
        raise
    except Exception as e:
        raise GmailImapError(f"Ошибка при чтении Gmail по IMAP: {e}") from e
    finally:
        if imap is not None:
            try:
                imap.logout()
            except Exception:
                pass


def _parse_imap_fetch_data(fetch_data: list[Any]) -> list[dict[str, Any]]:
    """Парсит сырой ответ imap.fetch(), корректно группируя BODY[TEXT], HEADER.FIELDS и X-GM-THRID по каждому письму."""
    messages: list[dict[str, Any]] = []
    current: dict[str, Any] | None = None

    def _new_msg() -> dict[str, Any]:
        return {
            "from": "",
            "subject": "",
            "date": "",
            "message_id": None,
            "thread_id": None,
            "email_url": None,
            "snippet": "",
        }

    def _attach_thrid(target: dict[str, Any], raw_meta: bytes) -> None:
        m = _THRID_RE.search(raw_meta)
        if m and not target.get("thread_id"):
            thrid_hex = format_gmail_thread_hex(m.group(1).decode("ascii"))
            target["thread_id"] = thrid_hex
            if thrid_hex and not target.get("email_url"):
                target["email_url"] = f"https://mail.google.com/mail/u/0/#all/{thrid_hex}"

    for item in fetch_data:
        if isinstance(item, tuple) and len(item) >= 2:
            meta = item[0] if isinstance(item[0], bytes) else str(item[0]).encode("utf-8", errors="ignore")
            payload = item[1] if isinstance(item[1], bytes) else str(item[1]).encode("utf-8", errors="ignore")

            if _SEQ_START_RE.match(meta) or current is None:
                if current is not None:
                    messages.append(current)
                current = _new_msg()

            _attach_thrid(current, meta)

            if b"HEADER.FIELDS" in meta:
                msg_obj = email.message_from_bytes(payload)
                current["from"] = decode_mime_header(msg_obj.get("From"))
                current["subject"] = decode_mime_header(msg_obj.get("Subject"))
                current["date"] = _parse_date_iso(msg_obj.get("Date"))
                raw_msgid = (msg_obj.get("Message-ID") or "").strip()
                if raw_msgid:
                    current["message_id"] = raw_msgid
                    rfc_url = build_gmail_rfc822_url(raw_msgid)
                    if rfc_url:
                        current["email_url"] = rfc_url
            elif b"BODY[TEXT]" in meta:
                current["snippet"] = clean_body_snippet(payload)
        elif isinstance(item, bytes):
            if current is not None:
                _attach_thrid(current, item)
                if item.strip() == b")":
                    messages.append(current)
                    current = None

    if current is not None:
        messages.append(current)

    # Новые письма сверху
    messages.reverse()
    return messages


_JOB_ALERT_NOISE_SUBJECTS = (
    "job alert",
    "new jobs for you",
    "jobs matching your",
    "top jobs for you",
    "recommended jobs",
    "jobs you may be interested in",
    "weekly digest",
    "daily digest",
    "новые вакансии для вас",
    "подборка вакансий",
)


def filter_relevant_messages(
    messages: list[dict[str, Any]],
    applied_jobs: list[dict[str, Any]],
    max_output: int = 80,
) -> list[dict[str, Any]]:
    """Оставляет письма, относящиеся к активным Applied-компаниям или явно похожие на ответы по вакансиям."""
    company_tokens: set[str] = set()
    for j in applied_jobs:
        if (j.get("application_stage") or "applied") == "rejected_by_company":
            continue
        comp = (j.get("company") or "").strip()
        if not comp or is_generic_company(normalize_company(comp)):
            continue
        tok = _company_tokens(comp)
        if len(tok) >= 3:
            company_tokens.add(tok)
        for word in tok.split():
            if len(word) >= 4:
                company_tokens.add(word)

    company_hits: list[dict[str, Any]] = []
    keyword_hits: list[dict[str, Any]] = []

    for msg in messages:
        subj_low = (msg.get("subject") or "").lower()
        haystack = " ".join(
            [msg.get("from") or "", msg.get("subject") or "", msg.get("snippet") or ""]
        ).lower()
        if not haystack.strip():
            continue

        if any(tok in haystack for tok in company_tokens):
            company_hits.append(msg)
        elif any(noise in subj_low for noise in _JOB_ALERT_NOISE_SUBJECTS):
            continue
        elif any(kw in haystack for kw in JOB_EMAIL_KEYWORDS):
            keyword_hits.append(msg)

    combined = company_hits + keyword_hits
    return combined[:max_output]


def format_messages_as_report(messages: list[dict[str, Any]]) -> str:
    """Форматирует отобранные письма в компактный текстовый отчёт для sync_tracker_with_llm."""
    if not messages:
        return ""
    lines: list[str] = []
    for idx, m in enumerate(messages, start=1):
        date_str = m.get("date") or "unknown-date"
        sender = m.get("from") or "unknown"
        subj = m.get("subject") or "(без темы)"
        thrid = m.get("thread_id") or ""
        url = m.get("email_url") or ""
        snippet = m.get("snippet") or ""

        header = f"{idx}. [{date_str}] From: {sender} | Subject: {subj}"
        if thrid:
            header += f" | thread_id: {thrid}"
        if url:
            header += f" | email_url: {url}"
        lines.append(header)
        if snippet:
            lines.append(f"   Snippet: {snippet}")
    return "\n".join(lines)


_GMAIL_URL_THRID_HEX_RE = re.compile(
    r"mail\.google\.com/mail/[^#]*#(?:all|inbox|sent|trash|spam|starred|label/[^/]+)/([0-9a-fA-F]{12,24})(?:[/?#]|$)",
    re.IGNORECASE,
)
_GMAIL_URL_THRID_DEC_RE = re.compile(r"(?:thread|msg)-f:(\d+)", re.IGNORECASE)
_GMAIL_URL_AUTHUSER_RE = re.compile(r"[?&]authuser=([^&#]+)", re.IGNORECASE)


def extract_gmail_thrid_decimal(url: str | None) -> str | None:
    """Извлекает десятичный X-GM-THRID из Gmail-ссылки вида #all/<hex> или #all/thread-f:<dec>."""
    raw = (url or "").strip()
    if not raw or "mail.google.com" not in raw.lower():
        return None
    if "rfc822msgid" in raw.lower():
        return None
    m_dec = _GMAIL_URL_THRID_DEC_RE.search(raw)
    if m_dec:
        return m_dec.group(1)
    m_hex = _GMAIL_URL_THRID_HEX_RE.search(raw)
    if m_hex:
        try:
            return str(int(m_hex.group(1), 16))
        except ValueError:
            return None
    return None


def resolve_gmail_urls_via_imap(
    urls: list[str],
    *,
    email_address: str | None = None,
    app_password: str | None = None,
    host: str = config.GMAIL_IMAP_HOST,
    port: int = config.GMAIL_IMAP_PORT,
) -> dict[str, str]:
    """Конвертирует список Gmail-ссылок (#all/<hex> или thread-f:<dec>) в надёжные #search/rfc822msgid:... через IMAP."""
    from urllib.parse import unquote

    to_resolve: list[tuple[str, str, str | None]] = []
    seen: set[str] = set()
    for u in urls:
        raw = (u or "").strip()
        if not raw or raw in seen:
            continue
        seen.add(raw)
        dec = extract_gmail_thrid_decimal(raw)
        if dec:
            m_auth = _GMAIL_URL_AUTHUSER_RE.search(raw)
            authuser = unquote(m_auth.group(1)).strip() if m_auth else None
            to_resolve.append((raw, dec, authuser))

    if not to_resolve:
        return {}

    cfg_email, cfg_pw = config.get_gmail_imap_credentials()
    user = (email_address or cfg_email or "").strip()
    password = (app_password or cfg_pw or "").replace(" ", "").strip()
    if not user or not password:
        return {}

    resolved: dict[str, str] = {}
    imap: imaplib.IMAP4_SSL | None = None
    try:
        imap = imaplib.IMAP4_SSL(host, port, timeout=20)
        imap.login(user, password)
        _select_all_mail_mailbox(imap)

        thrid_cache: dict[str, str | None] = {}
        for orig_url, dec_thrid, authuser in to_resolve:
            if dec_thrid not in thrid_cache:
                msg_id: str | None = None
                try:
                    st, data = imap.search(None, "X-GM-THRID", dec_thrid)
                    ids = data[0].split() if st == "OK" and data and data[0] else []
                    if ids:
                        st2, fdata = imap.fetch(ids[-1], "(BODY.PEEK[HEADER.FIELDS (MESSAGE-ID)])")
                        if st2 == "OK" and fdata:
                            for item in fdata:
                                if isinstance(item, tuple) and len(item) >= 2:
                                    msg_obj = email.message_from_bytes(item[1])
                                    cand = (msg_obj.get("Message-ID") or "").strip()
                                    if cand:
                                        msg_id = cand
                                        break
                except Exception as e:
                    logger.debug("Failed to resolve X-GM-THRID %s via IMAP: %s", dec_thrid, e)
                thrid_cache[dec_thrid] = msg_id

            msgid = thrid_cache.get(dec_thrid)
            if msgid:
                new_url = build_gmail_rfc822_url(msgid, authuser=authuser)
                if new_url:
                    resolved[orig_url] = new_url
    except Exception as e:
        logger.warning("Could not resolve Gmail thread URLs via IMAP: %s", e)
    finally:
        if imap is not None:
            try:
                imap.logout()
            except Exception:
                pass

    return resolved
