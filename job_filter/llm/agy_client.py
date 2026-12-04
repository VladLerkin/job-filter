"""Единый клиент для локального `agy` CLI: запуск модели и извлечение JSON из ответа."""
import json
import logging
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

from job_filter import config

logger = logging.getLogger(__name__)


class LLMError(RuntimeError):
    """Ошибка вызова LLM или разбора её ответа."""


def resolve_agy_bin() -> str | None:
    """Ищет исполняемый файл `agy` динамически (чтобы подхватывать установку без перезапуска)."""
    candidates: list[str] = []
    env_bin = os.getenv("AGY_BIN")
    if env_bin:
        candidates.append(env_bin)
    if config.AGY_BIN and config.AGY_BIN not in candidates:
        candidates.append(config.AGY_BIN)

    which_bin = shutil.which("agy")
    if which_bin and which_bin not in candidates:
        candidates.append(which_bin)

    exe_name = "agy.exe" if sys.platform == "win32" else "agy"
    common_paths = [
        Path.home() / ".local" / "bin" / exe_name,
        Path.home() / ".antigravity" / "bin" / exe_name,
        Path("/opt/homebrew/bin") / exe_name,
        Path("/usr/local/bin") / exe_name,
    ]
    for p in common_paths:
        s = str(p)
        if s not in candidates:
            candidates.append(s)

    for candidate in candidates:
        found = shutil.which(candidate)
        if found:
            return found
        p = Path(candidate).expanduser()
        if p.is_file() and os.access(p, os.X_OK):
            return str(p)
    return None


def check_agy_status() -> dict:
    """Возвращает статус доступности Antigravity CLI (`agy`) для UI и пайплайна."""
    bin_path = resolve_agy_bin()
    return {
        "installed": bin_path is not None,
        "path": bin_path,
        "expected_path": config.AGY_BIN,
        "model": config.DEFAULT_MODEL,
        "docs_url": "https://antigravity.google/docs/getting-started",
        "data_dir": str(config.DATA_DIR),
    }


def run_agy(
    prompt: str,
    model: str | None = None,
    timeout_sec: int = 90,
    json_schema: dict | None = None,
    allow_skills: bool = False,
) -> str:
    """Запускает `agy -p <prompt>` и возвращает stdout.

    Если передан json_schema — включается структурированный вывод (`--output-format json --json-schema`).
    """
    agy_bin = resolve_agy_bin()
    if not agy_bin:
        raise LLMError(
            "Antigravity CLI (`agy`) не найден. Установите `agy` и выполните вход, чтобы включить ИИ-разбор."
        )

    model = model or config.DEFAULT_MODEL
    cmd = [agy_bin, "--model", model]
    if not allow_skills:
        cmd.append("--disable-slash-commands")
    if json_schema is not None:
        cmd += ["--output-format", "json", "--json-schema", json.dumps(json_schema)]
    cmd += ["-p", prompt]

    t0 = time.time()
    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout_sec)
    except FileNotFoundError as e:
        raise LLMError(
            f"Antigravity CLI (`agy`) не найден по пути '{agy_bin}'. Установите `agy` и перезапустите проверку."
        ) from e
    except subprocess.TimeoutExpired as e:
        raise LLMError(f"agy timed out after {timeout_sec}s") from e
    duration = time.time() - t0

    if proc.returncode != 0:
        err_msg = (proc.stderr or proc.stdout or "").strip()[:400]
        logger.error("agy (%s) failed in %.1fs: %s", model, duration, err_msg)
        raise LLMError(f"agy exited with {proc.returncode}: {err_msg}")

    raw = (proc.stdout or "").strip()
    if not raw:
        raise LLMError("agy returned empty response")
    logger.info("agy (%s) responded in %.1fs, %d chars", model, duration, len(raw))
    return raw


def unwrap_structured_output(envelope: dict) -> dict:
    """Достаёт полезную нагрузку из JSON-конверта `agy --output-format json`."""
    if envelope.get("structured_output"):
        return envelope["structured_output"]
    if isinstance(envelope.get("response"), str):
        return extract_json_object(envelope["response"])
    return envelope


def extract_json_object(text: str) -> dict:
    text = text.strip()
    # 1. Сначала пробуем распарсить как есть
    try:
        parsed = json.loads(text)
        if isinstance(parsed, dict):
            return parsed
    except Exception:
        pass

    # 2. Ищем markdown-блок ```json ... ``` или ``` ... ```
    fence = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", text, re.IGNORECASE)
    if fence:
        candidate = fence.group(1).strip()
        try:
            parsed = json.loads(candidate)
            if isinstance(parsed, dict):
                return parsed
        except Exception:
            pass
        start = candidate.find("{")
        end = candidate.rfind("}")
        if start != -1 and end != -1 and end > start:
            try:
                parsed = json.loads(candidate[start : end + 1])
                if isinstance(parsed, dict):
                    return parsed
            except Exception:
                pass

    # 3. Ищем самый внешний блок от первого { до последнего }
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1 and end > start:
        try:
            parsed = json.loads(text[start : end + 1])
            if isinstance(parsed, dict):
                return parsed
        except Exception:
            pass

    # 4. Если вывод содержит несколько строк NDJSON или построчный вывод, ищем последнюю валидную JSON-строку
    for line in reversed(text.splitlines()):
        line_s = line.strip()
        if line_s.startswith("{") and line_s.endswith("}"):
            try:
                parsed = json.loads(line_s)
                if isinstance(parsed, dict):
                    return parsed
            except Exception:
                continue

    raise ValueError("Не удалось обнаружить валидный JSON-объект в ответе модели")
