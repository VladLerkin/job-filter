"""Двуязычные (RU/EN) шаблоны логов пайплайна с живым рендерингом под язык интерфейса."""
from __future__ import annotations

from typing import Any

SUPPORTED_LANGS = ("ru", "en")

LOG_TEMPLATES: dict[str, dict[str, str]] = {
    # PipelineRunner
    "runner.stop_requested": {
        "ru": "⏹️ Запрошена остановка пайплайна...",
        "en": "⏹️ Pipeline stop requested...",
    },
    "runner.completed": {
        "ru": "✅ Пайплайн успешно завершен!",
        "en": "✅ Pipeline completed successfully!",
    },
    "runner.failed": {
        "ru": "❌ Ошибка выполнения пайплайна: {error}",
        "en": "❌ Pipeline execution failed: {error}",
    },
    # LLM Enrichment
    "enrich.all_done": {
        "ru": "✨ Все кандидаты в базе уже обогащены через LLM.",
        "en": "✨ All candidate jobs in the database are already enriched by LLM.",
    },
    "enrich.agy_missing": {
        "ru": (
            "⚠️ Antigravity CLI (`agy`) не установлен — ИИ-разбор пропущен. "
            "Найдено вакансий в очереди: {count} (сохранены во вкладке «Ожидают ИИ»). "
            "Нажмите «Что делать?» в верхнем баннере интерфейса, чтобы настроить ИИ."
        ),
        "en": (
            "⚠️ Antigravity CLI (`agy`) is not installed — AI analysis skipped. "
            "Jobs queued: {count} (saved in the “Pending AI” tab). "
            "Click “How to fix?” in the top banner to set up AI."
        ),
    },
    "enrich.start": {
        "ru": "🤖 Запуск LLM-обогащения ({model}, воркеров: {workers}) и скоринга для {count} вакансий...",
        "en": "🤖 Starting LLM enrichment ({model}, workers: {workers}) and scoring for {count} jobs...",
    },
    "enrich.item": {
        "ru": "🧠 [{idx}/{total}] ИИ-разбор: {title} @ {company} ({job_id})...",
        "en": "🧠 [{idx}/{total}] AI analysis: {title} @ {company} ({job_id})...",
    },
    "enrich.stopped": {
        "ru": "⏹️ Обогащение остановлено пользователем.",
        "en": "⏹️ Enrichment stopped by user.",
    },
    "enrich.llm_error": {
        "ru": "  ⚠️ Ошибка LLM для {job_id}: {error}",
        "en": "  ⚠️ LLM error for {job_id}: {error}",
    },
    "enrich.scored": {
        "ru": "  ↳ [{job_id}] {badge} | Score: {score}/100 | {tier} | Совпало: {matched}, Пробелов: {missing}",
        "en": "  ↳ [{job_id}] {badge} | Score: {score}/100 | {tier} | Matched: {matched}, Missing: {missing}",
    },
    "enrich.save_error": {
        "ru": "  ⚠️ Ошибка сохранения скоринга для {job_id}: {error}",
        "en": "  ⚠️ Error saving score for {job_id}: {error}",
    },
    # Fetch & Filter
    "fetch.db_processed": {
        "ru": "🗄️ В базе уже обработано вакансий: {count}",
        "en": "🗄️ Jobs already processed in DB: {count}",
    },
    "fetch.hirify_no_key": {
        "ru": "⚠️ HIRIFY_API_KEY не установлен. Укажите ключ в файле .env.",
        "en": "⚠️ HIRIFY_API_KEY is not set. Add it to your .env file.",
    },
    "fetch.hirify_feeds_start": {
        "ru": "🔍 [hirify] Поиск по сохранённым фильтрам ({count} шт., за последние {hours}ч)...",
        "en": "🔍 [hirify] Searching saved feeds ({count} feed(s), last {hours}h)...",
    },
    "fetch.hirify_feed_item": {
        "ru": "  ↳ Сбор по фильтру '{name}' (ID: {feed_id})...",
        "en": "  ↳ Fetching feed '{name}' (ID: {feed_id})...",
    },
    "fetch.provider_msg_indented": {
        "ru": "    ⚠️ [{site}] Сообщение: {msg}",
        "en": "    ⚠️ [{site}] Message: {msg}",
    },
    "fetch.hirify_feed_found": {
        "ru": "    ↳ Найдено вакансий: {count}",
        "en": "    ↳ Jobs found: {count}",
    },
    "fetch.hirify_feed_empty": {
        "ru": "    ↳ По фильтру '{name}' новых вакансий не найдено.",
        "en": "    ↳ No new jobs found for feed '{name}'.",
    },
    "fetch.hirify_error": {
        "ru": "  ⚠️ [hirify] Ошибка при сборе по фильтрам: {error}",
        "en": "  ⚠️ [hirify] Error fetching feeds: {error}",
    },
    "fetch.freehire_start": {
        "ru": "🔍 [freehire] Фасетный поиск (за последние {hours}ч, лимит {limit}){q_part}...",
        "en": "🔍 [freehire] Faceted search (last {hours}h, limit {limit}){q_part}...",
    },
    "fetch.provider_msg": {
        "ru": "  ⚠️ [{site}] Сообщение: {msg}",
        "en": "  ⚠️ [{site}] Message: {msg}",
    },
    "fetch.freehire_found": {
        "ru": "  ↳ [freehire] Получено новых карточек: {count}",
        "en": "  ↳ [freehire] Fetched new jobs: {count}",
    },
    "fetch.freehire_found_total": {
        "ru": "  ↳ [freehire] Получено новых карточек: {count} (всего по срезу: {total})",
        "en": "  ↳ [freehire] Fetched new jobs: {count} (total matching slice: {total})",
    },
    "fetch.freehire_empty": {
        "ru": "  ↳ [freehire] Новых вакансий по выбранным фасетам не найдено.",
        "en": "  ↳ [freehire] No new jobs found for selected facets.",
    },
    "fetch.freehire_error": {
        "ru": "  ⚠️ [freehire] Ошибка при фасетном сборе: {error}",
        "en": "  ⚠️ [freehire] Faceted search error: {error}",
    },
    "fetch.stopped": {
        "ru": "⏹️ Поиск остановлен пользователем.",
        "en": "⏹️ Search stopped by user.",
    },
    "fetch.linkedin_pause": {
        "ru": "⏳ [linkedin] Пауза {delay:.1f}с перед следующим запросом '{term}'...",
        "en": "⏳ [linkedin] Pausing {delay:.1f}s before next query '{term}'...",
    },
    "fetch.query": {
        "ru": "🔍 Поиск [{site}] '{term}' в '{location}' (за последние {hours}ч)...",
        "en": "🔍 Searching [{site}] '{term}' in '{location}' (last {hours}h)...",
    },
    "fetch.query_easy_apply": {
        "ru": "🔍 Поиск [{site}] '{term}' в '{location}' (за последние {hours}ч) [⚡ Только Easy Apply]...",
        "en": "🔍 Searching [{site}] '{term}' in '{location}' (last {hours}h) [⚡ Easy Apply only]...",
    },
    "fetch.provider_notice": {
        "ru": "  ⚠️ [{site}] Сообщение провайдера: {msg}",
        "en": "  ⚠️ [{site}] Provider notice: {msg}",
    },
    "fetch.query_found": {
        "ru": "  ↳ [{site}] Найдено по '{term}': {count}",
        "en": "  ↳ [{site}] Found for '{term}': {count}",
    },
    "fetch.query_empty": {
        "ru": "  ↳ [{site}] По '{term}' вакансий не найдено.",
        "en": "  ↳ [{site}] No jobs found for '{term}'.",
    },
    "fetch.query_error": {
        "ru": "  ⚠️ [{site}] Ошибка поиска для '{term}': {error}",
        "en": "  ⚠️ [{site}] Search error for '{term}': {error}",
    },
    "fetch.raw_with_dups": {
        "ru": (
            "📦 Суммарно карточек со всех запросов: {raw} → уникальных: {unique} "
            "(убрано дублей: {dup_total} — по ID между запросами: {dup_id}, "
            "мульти-локации Title+Company: {dup_tc})"
        ),
        "en": (
            "📦 Total raw jobs across queries: {raw} → unique: {unique} "
            "(removed duplicates: {dup_total} — by ID: {dup_id}, "
            "multi-location Title+Company: {dup_tc})"
        ),
    },
    "fetch.raw_total": {
        "ru": "📦 Суммарно карточек со всех запросов: {raw}",
        "en": "📦 Total raw jobs across queries: {raw}",
    },
    "fetch.skipped_seen": {
        "ru": "⏭️ Пропущено уже обработанных ранее вакансий (из БД по ID): {count}",
        "en": "⏭️ Skipped previously processed jobs (already in DB by ID): {count}",
    },
    "fetch.skipped_pre_dups": {
        "ru": "⏭️ Пропущено кросс-борд дублей до загрузки ({details}): {count}",
        "en": "⏭️ Skipped cross-board duplicates before fetch ({details}): {count}",
    },
    "fetch.filter_summary": {
        "ru": "🧹 Отсеяно по заголовку: {title_rej} | Кандидатов для загрузки описания: {candidates}",
        "en": "🧹 Filtered out by title: {title_rej} | Candidates to fetch details: {candidates}",
    },
    "fetch.filter_summary_geo": {
        "ru": (
            "🧹 Отсеяно по заголовку: {title_rej} | Отсеяно по гео-локации (до LLM): {geo_rej} | "
            "Кандидатов для загрузки описания: {candidates}"
        ),
        "en": (
            "🧹 Filtered out by title: {title_rej} | Filtered out by geo (pre-LLM): {geo_rej} | "
            "Candidates to fetch details: {candidates}"
        ),
    },
    "fetch.cards_stopped": {
        "ru": "⏹️ Загрузка карточек остановлена пользователем.",
        "en": "⏹️ Job detail fetching stopped by user.",
    },
    "fetch.card_linkedin": {
        "ru": "📥 [{idx}/{total}] [linkedin] Загрузка карточки: {title} @ {company} ({job_id})...",
        "en": "📥 [{idx}/{total}] [linkedin] Fetching details: {title} @ {company} ({job_id})...",
    },
    "fetch.card_failed": {
        "ru": "  ❌ Не удалось загрузить карточку {job_id}, оставляем на следующий запуск.",
        "en": "  ❌ Failed to fetch job {job_id}, keeping for next run.",
    },
    "fetch.card_other": {
        "ru": "📥 [{idx}/{total}] [{site}] Обработка карточки: {title} @ {company} ({job_id})...",
        "en": "📥 [{idx}/{total}] [{site}] Processing job: {title} @ {company} ({job_id})...",
    },
    "fetch.card_passed": {
        "ru": "  ✅ Прошла базовый фильтр ({seniority} | {industry})",
        "en": "  ✅ Passed basic filter ({seniority} | {industry})",
    },
    "fetch.card_dup": {
        "ru": "  ⏭️ Дубль ({reason} → {orig_id}), пропущено.",
        "en": "  ⏭️ Duplicate ({reason} → {orig_id}), skipped.",
    },
    "fetch.card_rejected": {
        "ru": "  ➖ Отклонено ({reason}).",
        "en": "  ➖ Rejected ({reason}).",
    },
    "fetch.all_in_db": {
        "ru": "Все найденные карточки из поиска уже были в БД.",
        "en": "All jobs returned by search were already in the database.",
    },
    "fetch.empty_results": {
        "ru": "Поисковая выдача пуста.",
        "en": "Search returned no results.",
    },
    "fetch.stopped_before_llm": {
        "ru": "⏹️ Пайплайн остановлен до запуска LLM.",
        "en": "⏹️ Pipeline stopped before LLM enrichment.",
    },
    "fetch.no_new_for_llm": {
        "ru": "⏭️ Новых кандидатов для ИИ-оценки не появилось — запуск LLM пропущен.",
        "en": "⏭️ No new candidates for AI evaluation — skipping LLM step.",
    },
    # LinkedIn retry
    "linkedin.retry_status": {
        "ru": "  ⏳ [{job_id}] Статус {status} (попытка {attempt}/{max_retries}), пауза {backoff:.1f}с...",
        "en": "  ⏳ [{job_id}] HTTP {status} (attempt {attempt}/{max_retries}), retrying in {backoff:.1f}s...",
    },
    "linkedin.retry_network": {
        "ru": "  ⏳ [{job_id}] Сбой сети (попытка {attempt}/{max_retries}), повтор через {backoff:.1f}с...",
        "en": "  ⏳ [{job_id}] Network error (attempt {attempt}/{max_retries}), retrying in {backoff:.1f}s...",
    },
    # Macro pipeline
    "macro.start_per_provider": {
        "ru": "⚡ Старт МАКРО-ОБХОДА ({count} систем) | Режим: По очереди по системам (Сбор → ИИ → Скоринг)",
        "en": "⚡ Starting AUTO-CRAWL ({count} boards) | Mode: Per board immediately (Scrape → AI → Score)",
    },
    "macro.start_batch": {
        "ru": "⚡ Старт МАКРО-ОБХОДА ({count} систем) | Режим: Сначала сбор всех карточек со всех систем → Единый ИИ-разбор в конце",
        "en": "⚡ Starting AUTO-CRAWL ({count} boards) | Mode: Scrape all boards first → Single AI pass at the end",
    },
    "macro.stopped": {
        "ru": "⏹️ Макро-обход остановлен пользователем.",
        "en": "⏹️ Auto-crawl stopped by user.",
    },
    "macro.step_auto": {
        "ru": "🚀 === Шаг [{idx}/{total}]: {site} (последняя проверка {hours_since}ч назад → авто-окно {hours}ч) ===",
        "en": "🚀 === Step [{idx}/{total}]: {site} (last check {hours_since}h ago → auto window {hours}h) ===",
    },
    "macro.step_first": {
        "ru": "🚀 === Шаг [{idx}/{total}]: {site} (первый запуск → окно {hours}ч) ===",
        "en": "🚀 === Step [{idx}/{total}]: {site} (first run → window {hours}h) ===",
    },
    "macro.step_fixed": {
        "ru": "🚀 === Шаг [{idx}/{total}]: {site} (фиксированный режим → окно {hours}ч) ===",
        "en": "🚀 === Step [{idx}/{total}]: {site} (fixed mode → window {hours}h) ===",
    },
    "macro.next_location": {
        "ru": "⏳ [{site}] Переход к следующей локации '{location}' ({idx}/{total})...",
        "en": "⏳ [{site}] Moving to next location '{location}' ({idx}/{total})...",
    },
    "macro.final_llm": {
        "ru": "🧠 === Финальный этап макроса: единый ИИ-разбор и скоринг всех собранных карточек ===",
        "en": "🧠 === Final auto-crawl stage: batch AI analysis & scoring for all collected jobs ===",
    },
    "macro.finished": {
        "ru": "🏁 Макро-обход завершён (выполнено систем: {completed}/{total})!",
        "en": "🏁 Auto-crawl finished (boards completed: {completed}/{total})!",
    },
}


def render_log(key: str, lang: str = "ru", **params: Any) -> str:
    """Рендерит шаблон лога на нужном языке ('ru' или 'en')."""
    entry = LOG_TEMPLATES.get(key)
    if not entry:
        return key
    norm_lang = "en" if str(lang).lower().startswith("en") else "ru"
    template = entry.get(norm_lang) or entry["ru"]
    try:
        return template.format(**params)
    except Exception:
        return template


class LocalizedLog(str):
    """Строка лога с метаданными ключа и параметров для живого переключения языка в UI."""

    key: str
    params: dict[str, Any]

    def __new__(cls, key: str, **params: Any) -> LocalizedLog:
        rendered = render_log(key, "ru", **params)
        obj = super().__new__(cls, rendered)
        obj.key = key
        obj.params = params
        return obj

    def render(self, lang: str = "ru") -> str:
        return render_log(self.key, lang, **self.params)
