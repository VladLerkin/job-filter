    let currentTab = 'top';
    let pollTimer = null;
    let logCursor = 0;
    let currentLang = localStorage.getItem('job_filter_lang') || 'en';

    const I18N = {
      en: {
        app_subtitle: "Candidate: Vladislav Yarygin • AI Agentic & Senior Backend (Java, Kotlin, Python) • Remote / B2B",
        search_terms_label: "Search Terms (comma-separated)",
        location_label: "Location / Region",
        hours_label: "Hours Old",
        llm_limit_label: "AI Limit",
        easy_apply_label: "⚡ Easy Apply",
        easy_apply_title: "Filter jobs with quick Easy Apply",
        btn_run_full: "🚀 Search + AI Filter",
        btn_run_enrich: "🧠 AI Only",
        btn_run_enrich_title: "Enrich already scraped jobs in DB via agy CLI without new scraping",
        source_label: "🌐 Source (select one):",
        pipeline_running: "Pipeline running...",
        pipeline_finished: "Pipeline finished",
        hide_log: "Hide Log",
        show_log: "Show Log",
        clear_log: "Clear",
        tab_top_text: "Top Match ≥70",
        tab_good_text: "Good 60–69",
        tab_fair_text: "Fair 50–59",
        tab_pending_text: "Pending AI",
        tab_applied_text: "Applied",
        tab_rejected_text: "Dismissed",
        tab_blacklist_text: "Blacklist",
        tab_skills_text: "Skills & Scoring",
        tab_candidate: "👤 Profile & CV",
        tab_analytics: "📊 Analytics",
        analytics_title: "📊 Job Search Analytics & Funnel",
        analytics_desc: "Processed vacancies, applications, confirmations, interviews, offers, and rejections over time.",
        period_7d: "7d",
        period_30d: "30d",
        period_90d: "90d",
        period_all: "All time",
        btn_refresh: "🔄 Refresh",
        analytics_funnel_title: "🎯 Conversion Funnel",
        analytics_stages_title: "🍩 Applied Status Breakdown",
        analytics_click_hint: "Click a status to filter Applied",
        analytics_timeline_title: "📈 Daily Activity",
        timeline_mode_applied: "Applications & Replies",
        timeline_mode_processed: "Processed & Matched",
        analytics_sources_title: "🌐 Performance by Source",
        analytics_rejects_title: "🛡️ Filter & Dismiss Reasons",
        analytics_company_rejects_title: "❌ Company Rejection Reasons Analysis",
        analytics_company_rejects_desc: "Grouped automatically by root cause. Click any category to inspect matching companies & notes.",
        company_reject_mode_all: "All",
        company_reject_mode_specific: "Specific only",
        reject_mode_auto: "Auto",
        reject_mode_user: "My Not-a-fit",
        btn_rescore_all: "🔄 Rescore Jobs",
        total_in_db: "Total in DB:",
        blacklist_title: "💩 Job Boards & ATS Blacklist",
        blacklist_badge: "Double Redirect LinkedIn → ATS",
        blacklist_desc: "Synchronized with job-auto-applier extension. Navigating to a banned domain displays a warning and binds the employer to this board.",
        last_opened_label: "🔗 Last opened vacancy:",
        last_opened_none: "Not opened yet in this session",
        btn_ban_last_opened: "⛔ Add last opened to Blacklist",
        bad_domain_label: "Domain or full URL of job board (e.g. cims.com or redirect link)",
        bad_domain_placeholder: "cims.com or https://careers-company.icims.com/...",
        btn_clipboard: "📋 From Clipboard",
        bad_reason_label: "Reason (why inaccessible)",
        bad_reason_default: "Impossible to fill form (in blacklist)",
        btn_add_blacklist: "➕ Add to Blacklist",
        banned_domains_title: "🚫 Banned Job Board / ATS Domains",
        banned_companies_title: "🏢 Companies with problematic ATS/boards",
        candidate_title: "👤 Candidate Data in Database",
        candidate_desc: "Used by AI when evaluating resume_fit. Compatible with job-auto-applier format.",
        btn_upload_pdf: "📄 Upload PDF Resume",
        btn_export_json: "⬇️ Export JSON",
        btn_import_json: "⬆️ Import JSON",
        btn_save_db: "💾 Save to DB",
        profile_label: "Your Profile / Preferences (Location, Visa / B2B, Salary expectations):",
        profile_placeholder: "E.g., Number of years of experience, address, salary expectations, Work Authorization note...",
        cv_label: "Your CV / Resume Text (Full structured resume for skills matching):",
        cv_placeholder: "Paste your structured CV / Resume text here...",
        matrix_title: "🎯 Skills Matrix & Scoring Categories",
        matrix_desc: "Define experience in years for each skill. Vacancy score points are calculated via: points = min(years × multiplier, category limit) or adjusted manually.",
        btn_import_cv_skills: "📄 Import from PDF Resume",
        btn_add_category: "➕ Add Category",
        btn_add_skill: "➕ Add Skill",
        btn_reset_defaults: "↺ Reset to Defaults",
        btn_rescore_vacancies: "🔄 Rescore Vacancies",
        modal_blacklist_title: "⛔ Add to Blacklist (Problematic Form)",
        modal_quick_select: "Quick Platform Select (1-click):",
        modal_only_company: "🏢 Only this company",
        modal_url_label: "URL or Domain of Job Board (where redirected):",
        modal_url_placeholder: "E.g. cims.com or paste from browser",
        modal_url_hint: "If left blank, the company itself will be blacklisted and all its future jobs flagged.",
        btn_cancel: "Cancel",
        btn_confirm_blacklist: "⛔ Blacklist and Dismiss",
        modal_cat_title: "Skill Category",
        modal_cat_id_label: "Category ID (slug, e.g. ai_agentic):",
        modal_cat_name_label: "Category Title (with emoji):",
        modal_cat_mult_label: "Multiplier (per 1 year):",
        modal_cat_mult_hint: "Negative for penalty deductions",
        modal_cat_max_label: "Max Points (cap):",
        modal_cat_max_hint: "Category cap in scoring",
        modal_cat_sort_label: "Sort Order (number):",
        btn_save_category: "💾 Save Category",
        modal_skill_title: "Candidate Skill",
        modal_skill_cat_label: "Category:",
        modal_skill_id_label: "Skill ID (slug, e.g. langgraph):",
        modal_skill_name_label: "Skill Name:",
        modal_skill_years_label: "Experience (years):",
        modal_skill_points_label: "Scoring Points:",
        modal_skill_primary_label: "⭐ Primary Skill",
        modal_skill_aliases_label: "Synonyms / Aliases (comma-separated):",
        btn_save_skill: "💾 Save Skill",
        modal_cv_title: "📄 AI Resume Analysis & Skills Matrix",
        modal_cv_desc: "AI extracted structured resume text and calculated experience for each skill. Review and select changes to apply.",
        modal_cv_summary_title: "Candidate Profile Summary:",
        tab_cv_skills_text: "Skills & Experience",
        tab_cv_text: "📄 Structured Resume Text",
        badge_cv_new_label: "New:",
        badge_cv_updated_label: "Updated:",
        badge_cv_unchanged_label: "Unchanged:",
        badge_cv_new: "New",
        badge_cv_updated: "Updated",
        badge_cv_unchanged: "Unchanged",
        col_status: "Status",
        col_skill_cat: "Skill & Category",
        col_experience: "Experience (yrs)",
        col_points: "Score Points",
        col_primary: "Primary",
        col_aliases: "Aliases",
        opt_update_cv: "📝 Update resume text in DB (cv_text)",
        opt_update_skills: "🎯 Apply selected skills to scoring matrix",
        opt_update_profile: "👤 Add summary to candidate preferences",
        opt_rescore_all: "🔄 Rescore all vacancies immediately",
        btn_apply_cv: "✅ Apply Selected Changes",
        loading_cv_title: "AI is Analyzing Resume",
        loading_cv_desc: "Extracting text from PDF, parsing career timeline, and evaluating skill experience...",
        btn_open_job: "🔗 Open Vacancy ↗",
        btn_open_job_bad: "⚠️ Open (Blacklisted) ↗",
        btn_applied_done: "✅ Applied",
        btn_not_fit: "❌ Not a fit",
        btn_not_fit_title: "Mark as not suitable and specify reason for AI learning",
        modal_reject_title: "❌ Why is this job not a fit?",
        modal_reject_quick_select: "Quick reason select (1-click):",
        modal_reject_reason_label: "Reason (will be saved for future AI learning):",
        modal_reject_placeholder: "Specify details or select an option above...",
        btn_confirm_reject: "❌ Save & Dismiss",
        user_reject_reason_label: "Dismissed reason",
        btn_edit_reason: "Edit",
        btn_return_new: "↩ Return to New",
        btn_blacklist_job: "⛔ Blacklist",
        btn_hide_job: "Dismiss",
        btn_hide_immediate: "🗑️ Dismiss Immediately",
        fit_summary_label: "💡 Resume Fit:",
        cat_multiplier_label: "Multiplier:",
        cat_limit_label: "Cap:",
        cat_skills_count_label: "Skills:",
        btn_edit: "✏️ Edit",
        empty_category_notice: "No skills in this category yet. Click «➕ Add Skill».",
        empty_categories_notice: "No categories found. Click «➕ Add Category» to create one.",
        toast_saved: "Profile saved successfully",
        toast_reset: "Default categories and skills restored",
        toast_applied: "Marked as Applied ✅",
        toast_rejected: "Marked as not suitable ❌",
        toast_status_updated: "Status updated",
        filter_rejected_scope: "Filter view:",
        subtab_all_rejected: "All Dismissed",
        subtab_user_rejected: "👤 Dismissed by Me",
        subtab_auto_rejected: "🤖 Filtered by Auto/AI",
        subtab_reasons_title: "📋 Reasons why you dismissed:",
        subtab_categories_title: "🤖 Auto-filter categories:",
        click_to_filter_hint: "Click to filter list",
        all_reasons_chip: "All Reasons",
        all_categories_chip: "All Categories",
        user_hidden_reason: "Hidden to trash",
        btn_restore_to_feed: "↩ Restore to Feed",
        toast_job_restored: "Job restored to list! ⭐",
        cat_location: "📍 Country / Location",
        cat_low_score: "🎯 Low AI Score (<50)",
        cat_missing_keywords: "🔍 Missing Keywords",
        cat_excluded_title: "🚫 Excluded Title",
        cat_seniority: "👶 Seniority Mismatch",
        cat_language: "🗣️ Language Requirement",
        cat_industry: "🏢 Staffing / Agency",
        cat_bad_board: "⛔ Blacklisted ATS",
        cat_contract: "📄 Contract Lock",
        cat_other: "⚙️ Other Filters",
        cat_unmatched: "❓ Search Mismatch",
        applied_funnel_label: "Application Funnel:",
        applied_stage_all: "All Applied",
        applied_stage_waiting: "Waiting Reply",
        applied_stage_confirmed: "Confirmed",
        applied_stage_interview: "HR / Interview",
        applied_stage_rejected: "Company Rejected",
        applied_stage_followup: "Follow-up",
        btn_copy_tracker_prompt: "Prompt for @job-application-tracker",
        btn_sync_tracker: "Sync with @job-application-tracker",
        applied_company_reasons_title: "📋 Company Rejection Reasons (from emails):",
        modal_tracker_title: "Sync Applications with @job-application-tracker",
        modal_tracker_desc: "Query @job-application-tracker directly via agy CLI or paste its report from Web Gemini — AI will match companies and mark confirmations, rejections with reasons, and interview invites.",
        modal_tracker_step1: "Query for @job-application-tracker (with your Applied companies):",
        btn_copy_prompt: "Copy Prompt for Gemini",
        btn_run_direct_agy: "Query Directly via agy CLI",
        modal_tracker_show_prompt: "Show prompt text with companies list",
        modal_tracker_step2: "Or paste the response from @job-application-tracker here (text, table, list):",
        modal_tracker_placeholder: "Paste output from @job-application-tracker (e.g. list of companies with confirmations, rejections + reasons, or HR screening invites)...",
        btn_parse_and_mark: "Parse with AI & Mark Vacancies",
        modal_company_stage_title: "📬 Company Response Status",
        modal_company_stage_select_label: "Application Stage:",
        modal_company_reason_label: "Company rejection reason or interview details:",
        btn_run_macro: "⚡ Auto-All",
        btn_run_macro_title: "Automatically iterate through all enabled job systems using last check time",
        btn_macro_settings_title: "Configure Multi-System Macro Pipeline",
        btn_stop_pipeline: "⏹️ Stop",
        modal_macro_title: "Multi-System Auto-Run (Macro Pipeline)",
        modal_macro_desc: "Iterates through enabled job boards in order, calculates Hours Old from each system's last check time, and deduplicates vacancies by Title + Company across boards.",
        macro_exec_mode_label: "1️⃣ Execution & AI Enrichment Strategy:",
        macro_mode_per_provider_title: "🔄 Per System Immediately (Recommended)",
        macro_mode_per_provider_desc: "System → Scrape → AI Enrich & Score → Next System. Top matches appear immediately after each board.",
        macro_mode_batch_title: "📦 Scrape All Cards First → AI Batch at End",
        macro_mode_batch_desc: "Quickly scrapes candidate cards from all enabled systems into Pending AI, then runs one combined AI enrichment pass.",
        macro_hours_mode_label: "2️⃣ Search Depth (Hours Old) & Limits:",
        macro_hours_auto_title: "🕒 Auto from Last Check (+1h buffer)",
        macro_hours_auto_desc: "Uses elapsed time since each system's previous check + 1 hour so nothing is missed or re-scraped.",
        macro_hours_fixed_title: "📌 Fixed Hours for All Systems",
        macro_hours_fixed_desc: "Always use the Default Hours Old value for every system regardless of last check timestamp.",
        macro_default_hours_label: "Default Hours (1st run):",
        macro_max_auto_hours_label: "Max Auto Hours (cap):",
        macro_results_wanted_label: "Cards Limit / Step:",
        macro_llm_limit_label: "AI Enrich Limit:",
        macro_steps_label: "3️⃣ Systems & Locations Queue:",
        macro_steps_hint: "Toggle job boards and select one or more locations/countries per system",
        btn_macro_save: "Save Settings",
        btn_macro_save_and_run: "Save & Run Macro"
      },
      ru: {
        app_subtitle: "Кандидат: Владислав Ярыгин • AI Agentic & Senior Backend (Java, Kotlin, Python) • Удалёнка из Грузии (B2B)",
        search_terms_label: "Поисковые запросы (через запятую)",
        location_label: "Локация / Регион",
        hours_label: "Часов",
        llm_limit_label: "Лимит ИИ",
        easy_apply_label: "⚡ Easy Apply",
        easy_apply_title: "Искать только вакансии с быстрым откликом Easy Apply",
        btn_run_full: "🚀 Собрать + ИИ-фильтр",
        btn_run_enrich: "🧠 Только ИИ",
        btn_run_enrich_title: "Обогатить через agy CLI уже скачанные в БД вакансии без нового парсинга",
        source_label: "🌐 Источник (выбери один):",
        pipeline_running: "Выполняется пайплайн...",
        pipeline_finished: "Пайплайн завершен",
        hide_log: "Скрыть лог",
        show_log: "Показать лог",
        clear_log: "Очистить",
        tab_top_text: "Топ ≥70",
        tab_good_text: "Хорошие 60–69",
        tab_fair_text: "Проходные 50–59",
        tab_pending_text: "Ждут ИИ",
        tab_applied_text: "Откликнулся",
        tab_rejected_text: "Отсеянные",
        tab_blacklist_text: "Чёрный список",
        tab_skills_text: "Навыки и Скоринг",
        tab_candidate: "👤 Профиль и CV",
        tab_analytics: "📊 Аналитика",
        analytics_title: "📊 Аналитика и воронка поиска работы",
        analytics_desc: "Обработанные вакансии, отклики, подтверждения, интервью, офферы и отказы по дням и источникам.",
        period_7d: "7д",
        period_30d: "30д",
        period_90d: "90д",
        period_all: "Всё время",
        btn_refresh: "🔄 Обновить",
        analytics_funnel_title: "🎯 Воронка конверсии",
        analytics_stages_title: "🍩 Статусы откликов",
        analytics_click_hint: "Нажмите на статус для фильтрации",
        analytics_timeline_title: "📈 Динамика по дням",
        timeline_mode_applied: "Отклики и ответы",
        timeline_mode_processed: "Обработанные вакансии",
        analytics_sources_title: "🌐 Статистика по источникам",
        analytics_rejects_title: "🛡️ Причины отсева и отклонений",
        analytics_company_rejects_title: "❌ Анализ причин отказов компаний",
        analytics_company_rejects_desc: "Автоматическая группировка по смыслу. Нажмите на категорию, чтобы посмотреть компании и заметки.",
        company_reject_mode_all: "Все отказы",
        company_reject_mode_specific: "Только конкретные",
        reject_mode_auto: "Авто-фильтр",
        reject_mode_user: "Мои отклонения",
        btn_rescore_all: "🔄 Пересчитать скоринг",
        total_in_db: "Всего в БД:",
        blacklist_title: "💩 Чёрный список джоб-бордов и ATS",
        blacklist_badge: "Двойной переход LinkedIn → ATS",
        blacklist_desc: "Синхронизировано с расширением job-auto-applier. При переходе на забаненный домен всплывает предупреждение, а компания привязывается к этому борду.",
        last_opened_label: "🔗 Последняя открытая вакансия:",
        last_opened_none: "Пока не открывалась в этой сессии",
        btn_ban_last_opened: "⛔ Добавить последнюю открытую в черный список",
        bad_domain_label: "Домен или полный URL джоб-борда (например, cims.com или ссылка с редиректа)",
        bad_domain_placeholder: "cims.com или https://careers-company.icims.com/...",
        btn_clipboard: "📋 Из буфера",
        bad_reason_label: "Причина (почему не заполняется)",
        bad_reason_default: "Невозможно заполнить форму (в чёрном списке)",
        btn_add_blacklist: "➕ В чёрный список",
        banned_domains_title: "🚫 Забаненные домены джоб-бордов / ATS",
        banned_companies_title: "🏢 Компании с проблемными ATS/бордами",
        candidate_title: "👤 Данные кандидата в базе",
        candidate_desc: "Используется ИИ при оценке resume_fit. Совместимо с форматом экспорта/импорта job-auto-applier.",
        btn_upload_pdf: "📄 Загрузить PDF резюме",
        btn_export_json: "⬇️ Экспорт JSON",
        btn_import_json: "⬆️ Импорт JSON",
        btn_save_db: "💾 Сохранить в БД",
        profile_label: "Your Profile / Preferences (Предпочтения, локация, виза / B2B, зарплатные ожидания):",
        profile_placeholder: "E.g., Number of years of experience, address, salary expectations, Work Authorization note...",
        cv_label: "Your CV / Resume Text (Полный текст резюме для сопоставления навыков):",
        cv_placeholder: "Paste your structured CV / Resume text here...",
        matrix_title: "🎯 Матрица навыков и категории скоринга",
        matrix_desc: "Задавайте опыт в годах для каждого навыка. Баллы в скоринге вакансий рассчитываются по формуле: баллы = min(годы × множитель, лимит категории) или настраиваются вручную.",
        btn_import_cv_skills: "📄 Импорт из PDF резюме",
        btn_add_category: "➕ Добавить категорию",
        btn_add_skill: "➕ Добавить навык",
        btn_reset_defaults: "↺ Сбросить к базовым",
        btn_rescore_vacancies: "🔄 Пересчитать скоринг вакансий",
        modal_blacklist_title: "⛔ Добавить в чёрный список (проблемная форма)",
        modal_quick_select: "Быстрый выбор платформы (1 клик):",
        modal_only_company: "🏢 Только эту компанию",
        modal_url_label: "URL или домен джоб-борда (куда перекинуло после LinkedIn):",
        modal_url_placeholder: "Например: cims.com или вставь URL из браузера",
        modal_url_hint: "Если оставить пустым — в чёрный список занесётся сама компания, и все её будущие вакансии будут помечены.",
        btn_cancel: "Отмена",
        btn_confirm_blacklist: "⛔ Занести в чёрный список и скрыть",
        modal_cat_title: "Категория навыков",
        modal_cat_id_label: "ID категории (латиницей, например ai_agentic):",
        modal_cat_name_label: "Название категории (с эмодзи):",
        modal_cat_mult_label: "Множитель (за 1 год):",
        modal_cat_mult_hint: "Отрицательный для штрафов",
        modal_cat_max_label: "Максимум баллов (лимит):",
        modal_cat_max_hint: "Потолок категории в скоринге",
        modal_cat_sort_label: "Порядок сортировки (число):",
        btn_save_category: "💾 Сохранить категорию",
        modal_skill_title: "Навык кандидата",
        modal_skill_cat_label: "Категория:",
        modal_skill_id_label: "ID навыка (латиницей):",
        modal_skill_name_label: "Название навыка:",
        modal_skill_years_label: "Опыт (в годах):",
        modal_skill_points_label: "Баллы в скоринге:",
        modal_skill_primary_label: "⭐ Ключевой навык (Primary)",
        modal_skill_aliases_label: "Синонимы / алиасы (через запятую):",
        btn_save_skill: "💾 Сохранить навык",
        modal_cv_title: "📄 ИИ-разбор резюме и матрица навыков",
        modal_cv_desc: "ИИ извлек структурированный текст резюме и рассчитал стаж по каждому навыку. Выберите, какие изменения применить в базе.",
        modal_cv_summary_title: "Резюме профиля кандидата:",
        tab_cv_skills_text: "Навыки и стаж",
        tab_cv_text: "📄 Структурированный текст резюме",
        badge_cv_new_label: "Новых:",
        badge_cv_updated_label: "Обновленных:",
        badge_cv_unchanged_label: "Без изменений:",
        badge_cv_new: "Новый",
        badge_cv_updated: "Изменился",
        badge_cv_unchanged: "Без изм.",
        col_status: "Статус",
        col_skill_cat: "Навык & Категория",
        col_experience: "Стаж (годы)",
        col_points: "Баллы скоринга",
        col_primary: "Primary",
        col_aliases: "Алиасы",
        opt_update_cv: "📝 Обновить текст резюме в базе (cv_text)",
        opt_update_skills: "🎯 Применить отмеченные навыки в матрицу скоринга",
        opt_update_profile: "👤 Добавить summary в предпочтения кандидата",
        opt_rescore_all: "🔄 Пересчитать скоринг всех вакансий сразу",
        btn_apply_cv: "✅ Применить выбранные изменения",
        loading_cv_title: "ИИ анализирует резюме",
        loading_cv_desc: "Извлекаем текст из PDF, восстанавливаем структуру карьеры и оцениваем стаж по навыкам...",
        btn_open_job: "🔗 Открыть вакансию ↗",
        btn_open_job_bad: "⚠️ Открыть (В чёрном списке) ↗",
        btn_applied_done: "✅ Откликнулся",
        btn_not_fit: "❌ Не подошла",
        btn_not_fit_title: "Отметить как не подходящую и указать причину для обучения ИИ",
        modal_reject_title: "❌ Почему вакансия не подошла?",
        modal_reject_quick_select: "Быстрый выбор типовой причины:",
        modal_reject_reason_label: "Причина (будет сохранена для последующего обучения):",
        modal_reject_placeholder: "Укажите подробности или выберите вариант выше...",
        btn_confirm_reject: "❌ Сохранить и скрыть",
        user_reject_reason_label: "Причина отклонения",
        btn_edit_reason: "Изменить",
        btn_return_new: "↩ Вернуть в новые",
        btn_blacklist_job: "⛔ В черный список",
        btn_hide_job: "Скрыть",
        btn_hide_immediate: "🗑️ Скрыть сразу",
        fit_summary_label: "💡 Резюме-фит:",
        cat_multiplier_label: "Множитель:",
        cat_limit_label: "Лимит:",
        cat_skills_count_label: "Навыков:",
        btn_edit: "✏️ Изменить",
        empty_category_notice: "В этой категории пока нет навыков. Нажмите «➕ Добавить навык».",
        empty_categories_notice: "Категории не найдены. Нажмите «➕ Добавить категорию», чтобы создать первую.",
        toast_saved: "Профиль успешно сохранен",
        toast_reset: "Базовый набор категорий и навыков восстановлен",
        toast_applied: "Отмечено как «Откликнулся» ✅",
        toast_rejected: "Отмечено как «Не подошла» ❌",
        toast_status_updated: "Статус обновлен",
        filter_rejected_scope: "Срез отсева:",
        subtab_all_rejected: "Все отсеянные",
        subtab_user_rejected: "👤 Отклонил я",
        subtab_auto_rejected: "🤖 Отсеяно автоматом",
        subtab_reasons_title: "📋 Причины, почему вы отказали:",
        subtab_categories_title: "🤖 Категории авто-отсева системой:",
        click_to_filter_hint: "Кликните по причине для фильтрации",
        all_reasons_chip: "Все причины",
        all_categories_chip: "Все категории",
        user_hidden_reason: "Скрыто в корзину",
        btn_restore_to_feed: "↩ Восстановить в поток",
        toast_job_restored: "Вакансия возвращена в список! ⭐",
        cat_location: "📍 Локация / Страна",
        cat_low_score: "🎯 Низкий скор ИИ (<50)",
        cat_missing_keywords: "🔍 Не хватает ключевых слов",
        cat_excluded_title: "🚫 Неподходящий тайтл",
        cat_seniority: "👶 Неподходящий грейд",
        cat_language: "🗣️ Языковые требования",
        cat_industry: "🏢 Отрасль / Рекрутинг",
        cat_bad_board: "⛔ Чёрный список ATS",
        cat_contract: "📄 Формат контракта",
        cat_other: "⚙️ Прочие фильтры",
        cat_unmatched: "❓ Не соответствует поиску",
        applied_funnel_label: "Воронка откликов:",
        applied_stage_all: "Все отклики",
        applied_stage_waiting: "Ждём ответа",
        applied_stage_confirmed: "Подтверждено",
        applied_stage_interview: "HR / Интервью",
        applied_stage_rejected: "Отказ компании",
        applied_stage_followup: "Фоллоу-ап",
        btn_copy_tracker_prompt: "Промпт для @job-application-tracker",
        btn_sync_tracker: "Синхронизировать с @job-application-tracker",
        applied_company_reasons_title: "📋 Причины отказов от компаний (из писем):",
        modal_tracker_title: "Синхронизация откликов с @job-application-tracker",
        modal_tracker_desc: "Опросите скилл @job-application-tracker напрямую через agy CLI или вставьте его отчёт из веб-Gemini — ИИ сопоставит компании и проставит подтверждения, отказы с причинами и приглашения на интервью.",
        modal_tracker_step1: "Запрос к скиллу @job-application-tracker (со списком ваших Applied-компаний):",
        btn_copy_prompt: "Скопировать запрос для Gemini",
        btn_run_direct_agy: "Опросить напрямую через agy CLI",
        modal_tracker_show_prompt: "Показать текст промпта со списком компаний",
        modal_tracker_step2: "Или вставьте сюда ответ от @job-application-tracker из Gemini (текст, таблица, список):",
        modal_tracker_placeholder: "Вставьте ответ от @job-application-tracker (например, список компаний с подтверждениями, отказами и причинами или приглашениями на HR-скрининг)...",
        btn_parse_and_mark: "Разобрать через ИИ и отметить вакансии",
        modal_company_stage_title: "📬 Статус ответа компании",
        modal_company_stage_select_label: "Этап отклика:",
        modal_company_reason_label: "Причина отказа компании или детали приглашения на интервью:",
        btn_run_macro: "⚡ Авто-обход",
        btn_run_macro_title: "Автоматически обойти все включенные системы по очереди с учётом времени последней проверки",
        btn_macro_settings_title: "Настройки макроса авто-обхода систем",
        btn_stop_pipeline: "⏹️ Стоп",
        modal_macro_title: "Авто-обход всех систем (Макрос)",
        modal_macro_desc: "Автоматически обходит выбранные площадки по очереди, рассчитывает глубину поиска (Hours Old) с момента последней проверки каждой системы и дедуплицирует вакансии по паре «Название + Компания» между бордами.",
        macro_exec_mode_label: "1️⃣ Стратегия обхода и ИИ-распознавания:",
        macro_mode_per_provider_title: "🔄 По каждой системе сразу (Рекомендуется)",
        macro_mode_per_provider_desc: "Система → Сбор карточек → ИИ-разбор и скоринг → Следующая система. Новые Топ-вакансии появляются в списке сразу после каждого борда.",
        macro_mode_batch_title: "📦 Сначала собрать все карточки → затем ИИ",
        macro_mode_batch_desc: "Быстро собирает карточки со всех включенных систем в «Ждут ИИ», а в конце запускает единый общий проход ИИ-обогащения и скоринга.",
        macro_hours_mode_label: "2️⃣ Глубина поиска (Hours Old) и лимиты:",
        macro_hours_auto_title: "🕒 Автоматически от последней проверки (+1ч запас)",
        macro_hours_auto_desc: "Для каждой системы берет время с её прошлого запуска + 1 час, чтобы ничего не пропустить и не парсить лишнее.",
        macro_hours_fixed_title: "📌 Фиксированное число часов для всех",
        macro_hours_fixed_desc: "Использовать одинаковое значение «Часов по умолчанию» для всех систем независимо от времени прошлой проверки.",
        macro_default_hours_label: "Часов по умолч. (1-й запуск):",
        macro_max_auto_hours_label: "Макс. авто-часов (потолок):",
        macro_results_wanted_label: "Лимит карточек / шаг:",
        macro_llm_limit_label: "Лимит ИИ-разбора:",
        macro_steps_label: "3️⃣ Системы и локации для поочередного обхода:",
        macro_steps_hint: "Отметьте площадки и одну или несколько стран/регионов",
        btn_macro_save: "Сохранить настройки",
        btn_macro_save_and_run: "Сохранить и запустить обход"
      }
    };

    function t(key) {
      if (I18N[currentLang] && I18N[currentLang][key] !== undefined) {
        return I18N[currentLang][key];
      }
      if (I18N.en && I18N.en[key] !== undefined) {
        return I18N.en[key];
      }
      return key;
    }

    function applyLanguage() {
      document.documentElement.lang = currentLang;

      const btnEn = document.getElementById('langBtnEn');
      const btnRu = document.getElementById('langBtnRu');
      if (btnEn && btnRu) {
        if (currentLang === 'en') {
          btnEn.className = 'px-2.5 py-1 rounded-md transition text-white bg-indigo-600 font-bold';
          btnRu.className = 'px-2.5 py-1 rounded-md transition text-slate-400 hover:text-white font-medium';
        } else {
          btnRu.className = 'px-2.5 py-1 rounded-md transition text-white bg-indigo-600 font-bold';
          btnEn.className = 'px-2.5 py-1 rounded-md transition text-slate-400 hover:text-white font-medium';
        }
      }

      document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        const val = t(key);
        if (val) el.textContent = val;
      });

      document.querySelectorAll('[data-i18n-html]').forEach(el => {
        const key = el.getAttribute('data-i18n-html');
        const val = t(key);
        if (val) el.innerHTML = val;
      });

      document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        const val = t(key);
        if (val) el.placeholder = val;
      });

      document.querySelectorAll('[data-i18n-title]').forEach(el => {
        const key = el.getAttribute('data-i18n-title');
        const val = t(key);
        if (val) el.title = val;
      });

      if (typeof updateTabsText === 'function') {
        updateTabsText();
      }

      if (typeof updateLogButtonState === 'function') {
        updateLogButtonState();
      }
      if (typeof renderProviderCheckBadges === 'function') {
        renderProviderCheckBadges();
      }

      if (currentTab === 'skills' && typeof renderSkillsMatrix === 'function' && cachedSkillsMatrix && cachedSkillsMatrix.categories) {
        renderSkillsMatrix(cachedSkillsMatrix);
      } else if (currentTab === 'analytics' && typeof renderAnalytics === 'function' && cachedAnalyticsData) {
        renderAnalytics(cachedAnalyticsData);
      } else if (currentTab !== 'candidate' && currentTab !== 'blacklist' && currentTab !== 'analytics') {
        if (typeof renderJobsList === 'function' && cachedJobs && cachedJobs.length > 0) {
          renderJobsList();
        }
      }
    }

    function setLanguage(lang) {
      currentLang = (lang === 'ru') ? 'ru' : 'en';
      localStorage.setItem('job_filter_lang', currentLang);
      applyLanguage();
    }

    const SNIPPETS = {
      workAuth: "I am legally authorized to work from Georgia (country) and do not require visa sponsorship. I am seeking remote-only roles (e.g., via B2B contract, independent contractor, or Employer of Record/EOR) and do not require work authorization in the employer’s country (such as the US).",
      usAuthNote: "No, but I am seeking remote engagement from Georgia (country) as an independent contractor / B2B, which does not require US/local work authorization or visa sponsorship.",
      linkedin: "https://www.linkedin.com/in/iarygin-vladislav"
    };

    const PROVIDER_CONFIG = {
      linkedin: {
        label: "Охват поиска (LinkedIn)",
        remoteMechanism: "🌍 Единая мировая база • Макрорегионы Worldwide и EMEA ищут глобальную удалёнку одним запросом",
        hint: "LinkedIn: выберите Worldwide или EMEA для поиска глобальной удалёнки по всему миру или региону EMEA",
        supportsEasyApply: true,
        options: [
          { value: "EMEA", label: "🌍 EMEA (Европа, Ближний Восток, Африка)" },
          { value: "Worldwide", label: "🌐 Worldwide (Весь мир — глобальная удалёнка)" },
          { value: "European Union", label: "🇪🇺 European Union" },
          { value: "United Kingdom", label: "🇬🇧 United Kingdom" },
          { value: "Germany", label: "🇩🇪 Germany" },
          { value: "Netherlands", label: "🇳🇱 Netherlands" },
          { value: "Poland", label: "🇵🇱 Poland" },
          { value: "Spain", label: "🇪🇸 Spain" },
          { value: "Ireland", label: "🇮🇪 Ireland" },
          { value: "Switzerland", label: "🇨🇭 Switzerland" },
          { value: "United Arab Emirates", label: "🇦🇪 United Arab Emirates" },
          { value: "United States", label: "🇺🇸 United States" }
        ]
      },
      hirify: {
        label: "Локация / Рынок (Hirify)",
        remoteMechanism: "🌐 REST API • фильтр work_format=remote + worldwide_remote=true",
        hint: "Hirify: IT-агрегатор для агентов, проверяет доступность удалёнки из вашей страны",
        supportsEasyApply: false,
        options: [
          { value: "Worldwide", label: "🌐 Worldwide (Весь мир)" },
          { value: "Georgia", label: "🇬🇪 Georgia (country)" },
          { value: "Europe", label: "🇪🇺 Europe" },
          { value: "United Kingdom", label: "🇬🇧 United Kingdom" },
          { value: "Germany", label: "🇩🇪 Germany" },
          { value: "Poland", label: "🇵🇱 Poland" }
        ]
      },
      upwork: {
        label: "Охват / Рынок заказчика (Upwork • Apify)",
        remoteMechanism: "🟢 Apify Actor API • Глобальный рынок фриланс-контрактов (Worldwide Remote)",
        hint: "Upwork через Apify: собирает B2B/фриланс-заказы со ставкой, бюджетом, историей трат и страной клиента (требуется APIFY_API_KEY в .env)",
        supportsEasyApply: false,
        options: [
          { value: "Worldwide", label: "🌐 Worldwide (Весь мир — глобальный пул Upwork)" },
          { value: "EMEA", label: "🌍 EMEA (Заказчики и контракты в Европе / MENA)" },
          { value: "Europe", label: "🇪🇺 Europe (Европейские заказчики)" },
          { value: "United States", label: "🇺🇸 United States (Заказчики из США на Worldwide)" },
          { value: "United Kingdom", label: "🇬🇧 United Kingdom (Заказчики из UK)" }
        ]
      },
      freehire: {
        label: "Охват (FreeHire Facets)",
        remoteMechanism: "⚡ FreeHire Public/Agent API • 5M+ прямых ATS-вакансий, живые фасеты и Markdown-описания (без API-ключа)",
        hint: "FreeHire: поиск по структурированным фасетам (AI Archetype, Category, Seniority, Remote Geo, Skills) с живым счётчиком до запуска",
        supportsEasyApply: false,
        options: [
          { value: "Worldwide", label: "🌐 Worldwide (управляется фасетами)" }
        ]
      }
    };

    const SITE_REMOTE_BADGE_LABELS = {
      linkedin: "🏠 Remote / WFH",
      hirify: "🌐 Agent API • Remote",
      upwork: "🟢 Upwork • Worldwide Contract",
      freehire: "⚡ FreeHire • ATS Facets"
    };

    // --- FreeHire Facets UI state & live counters ---
    const FREEHIRE_STORAGE_KEY = 'job_filter_freehire_facets_v1';
    const FREEHIRE_FACET_OPTIONS = {
      ai_archetype: [
        { value: 'agent_builder', label: 'Agent Builder' },
        { value: 'rag_app_builder', label: 'RAG App' },
        { value: 'fullstack_ai_engineer', label: 'Fullstack AI' },
        { value: 'cloud_ml_platform_engineer', label: 'Cloud ML Platform' },
        { value: 'ml_trainer_researcher', label: 'ML Researcher' },
        { value: 'devops_infra_engineer', label: 'AI Infra/DevOps' },
      ],
      category: [
        { value: 'ai_engineering', label: 'AI Engineering' },
        { value: 'backend', label: 'Backend' },
        { value: 'software_engineering', label: 'Software Eng' },
        { value: 'ml_ai', label: 'ML / AI' },
        { value: 'architecture', label: 'Architecture' },
        { value: 'fullstack', label: 'Fullstack' },
        { value: 'devops', label: 'DevOps' },
        { value: 'data_engineering', label: 'Data Eng' },
        { value: 'sre', label: 'SRE' },
      ],
      seniority: [
        { value: 'senior', label: 'Senior' },
        { value: 'lead', label: 'Lead' },
        { value: 'staff', label: 'Staff' },
        { value: 'principal', label: 'Principal' },
        { value: 'middle', label: 'Middle' },
      ],
      work_mode: [
        { value: 'remote', label: 'Remote' },
        { value: 'hybrid', label: 'Hybrid' },
      ],
      work_mode_remote_regions: [
        { value: 'eu', label: 'EU' },
        { value: 'global', label: 'Global' },
        { value: 'uk', label: 'UK' },
        { value: 'cis', label: 'CIS' },
        { value: 'north_america', label: 'NA' },
        { value: 'apac', label: 'APAC' },
        { value: 'latam', label: 'LATAM' },
        { value: 'mena', label: 'MENA' },
      ],
    };

    function getDefaultFreeHireFacets() {
      return {
        q: '',
        ai_archetype: [],
        category: ['ai_engineering', 'backend', 'software_engineering', 'ml_ai'],
        seniority: ['senior', 'lead', 'staff', 'principal'],
        seniority_exclude: ['intern', 'junior'],
        work_mode: ['remote'],
        work_mode_remote_anywhere: false,
        work_mode_remote_regions: [],
        skills: [],
        skills_mode: 'or',
        reality: ['fresh'],
        posting_language: ['en'],
        is_tech: ['tech'],
        equity_exclude: ['equity_only'],
        via_recruiter: false,
        requires_clearance: false,
        exclude_blacklisted_ats: true,
      };
    }

    let freehireFacetsState = (function loadSavedFreeHireFacets() {
      try {
        const raw = localStorage.getItem(FREEHIRE_STORAGE_KEY);
        if (raw) return { ...getDefaultFreeHireFacets(), ...JSON.parse(raw) };
      } catch (_) {}
      return getDefaultFreeHireFacets();
    })();

    let freehireLiveCounts = {};
    let freehireFacetsDebounce = null;
    let freehireUiInitialized = false;

    let searchUiSettingsState = {
      provider: 'linkedin',
      search_terms: null,
      locations_by_provider: { linkedin: 'EMEA', upwork: 'Worldwide', hirify: 'Worldwide' },
      llm_limit: 50,
      easy_apply: false,
      hirify_mode: 'feeds',
      hirify_feed_id: 'all_active',
      freehire_facets: null,
    };
    let searchUiSettingsSaveTimer = null;
    let searchUiSettingsHydrated = false;

    function scheduleSaveSearchUiSettings(immediate = false) {
      if (!searchUiSettingsHydrated) return;
      if (searchUiSettingsSaveTimer) clearTimeout(searchUiSettingsSaveTimer);
      const doSave = async () => {
        const provider = getSelectedProvider();
        const locEl = document.getElementById('location');
        if (locEl && locEl.value && provider !== 'freehire') {
          searchUiSettingsState.locations_by_provider = {
            ...(searchUiSettingsState.locations_by_provider || {}),
            [provider]: locEl.value,
          };
        }
        const modeRadio = document.querySelector('input[name="hirifyModeRadio"]:checked');
        const feedEl = document.getElementById('hirifyFeedSelect');
        const termsEl = document.getElementById('searchTerms');
        const llmLimitEl = document.getElementById('llmLimit');
        const easyEl = document.getElementById('easyApply');

        const payload = {
          provider,
          search_terms: termsEl ? termsEl.value : searchUiSettingsState.search_terms,
          locations_by_provider: searchUiSettingsState.locations_by_provider,
          llm_limit: llmLimitEl ? (parseInt(llmLimitEl.value, 10) || 50) : 50,
          easy_apply: easyEl ? !!easyEl.checked : false,
          hirify_mode: modeRadio ? modeRadio.value : 'feeds',
          hirify_feed_id: feedEl ? feedEl.value : 'all_active',
          freehire_facets: getFreeHireFacetsConfig(),
        };
        searchUiSettingsState = { ...searchUiSettingsState, ...payload };
        try {
          await fetch('/api/pipeline/search-settings', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
        } catch (err) {
          console.warn('Не удалось сохранить настройки поиска в БД:', err);
        }
      };
      if (immediate) {
        doSave();
      } else {
        searchUiSettingsSaveTimer = setTimeout(doSave, 300);
      }
    }

    function saveFreeHireFacetsState() {
      try {
        localStorage.setItem(FREEHIRE_STORAGE_KEY, JSON.stringify(freehireFacetsState));
      } catch (_) {}
      scheduleSaveSearchUiSettings();
    }

    function getFreeHireFacetsConfig() {
      return JSON.parse(JSON.stringify(freehireFacetsState));
    }

    function renderFreeHireFacetChips() {
      const chipGroups = ['ai_archetype', 'category', 'seniority', 'work_mode', 'work_mode_remote_regions'];
      chipGroups.forEach(groupKey => {
        const container = document.getElementById('fhChips_' + groupKey);
        if (!container) return;
        const selected = Array.isArray(freehireFacetsState[groupKey]) ? freehireFacetsState[groupKey] : [];
        const liveMapKey = groupKey === 'work_mode_remote_regions' ? 'regions' : groupKey;
        const liveMap = freehireLiveCounts[liveMapKey] || {};

        container.innerHTML = (FREEHIRE_FACET_OPTIONS[groupKey] || []).map(opt => {
          const isSel = selected.includes(opt.value);
          const cnt = liveMap[opt.value];
          const cntHtml = (cnt !== undefined && cnt !== null)
            ? ` <span class="opacity-70 font-mono text-[10px]">${Number(cnt).toLocaleString()}</span>`
            : '';
          const cls = isSel
            ? 'px-2 py-0.5 rounded-md text-[11px] font-medium bg-cyan-600 text-white border border-cyan-400 cursor-pointer transition'
            : 'px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-900 text-slate-400 border border-slate-700 hover:border-slate-500 hover:text-slate-200 cursor-pointer transition';
          return `<button type="button" onclick="toggleFreeHireChip('${groupKey}', '${escapeJsArg(opt.value)}')" class="${cls}">${escapeHtml(opt.label)}${cntHtml}</button>`;
        }).join('');
      });

      const skillsContainer = document.getElementById('fhSuggestedSkills');
      if (skillsContainer) {
        const activeSkills = new Set(freehireFacetsState.skills || []);
        const topSkills = Object.entries(freehireLiveCounts.skills || {}).slice(0, 18);
        skillsContainer.innerHTML = topSkills.map(([slug, cnt]) => {
          const isSel = activeSkills.has(slug);
          const cls = isSel
            ? 'px-1.5 py-0.5 rounded text-[10px] font-mono bg-indigo-600 text-white border border-indigo-400 cursor-pointer'
            : 'px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-900/90 text-slate-400 border border-slate-800 hover:border-slate-600 hover:text-slate-200 cursor-pointer';
          return `<button type="button" onclick="toggleFreeHireSkillChip('${escapeJsArg(slug)}')" class="${cls}">${escapeHtml(slug)} (${Number(cnt).toLocaleString()})</button>`;
        }).join('');
      }
    }

    function syncFreeHireInputsFromState() {
      const setChk = (id, val) => { const el = document.getElementById(id); if (el) el.checked = !!val; };
      setChk('fhRemoteAnywhere', freehireFacetsState.work_mode_remote_anywhere);
      setChk('fhRealityFresh', (freehireFacetsState.reality || []).includes('fresh'));
      setChk('fhLangEn', (freehireFacetsState.posting_language || []).includes('en'));
      setChk('fhNoRecruiters', freehireFacetsState.via_recruiter === false);
      setChk('fhNoClearance', freehireFacetsState.requires_clearance === false);
      setChk('fhExcludeBlacklistedAts', freehireFacetsState.exclude_blacklisted_ats !== false);

      const skillsEl = document.getElementById('fhSkillsInput');
      if (skillsEl) skillsEl.value = (freehireFacetsState.skills || []).join(', ');
      const modeEl = document.getElementById('fhSkillsMode');
      if (modeEl) modeEl.value = freehireFacetsState.skills_mode || 'or';
      const qEl = document.getElementById('fhQueryInput');
      if (qEl) qEl.value = freehireFacetsState.q || '';

      renderFreeHireFacetChips();
    }

    function toggleFreeHireChip(groupKey, value) {
      const arr = Array.isArray(freehireFacetsState[groupKey]) ? [...freehireFacetsState[groupKey]] : [];
      const idx = arr.indexOf(value);
      if (idx >= 0) arr.splice(idx, 1);
      else arr.push(value);
      freehireFacetsState[groupKey] = arr;
      saveFreeHireFacetsState();
      renderFreeHireFacetChips();
      scheduleFreeHireFacetsRefresh();
    }

    function toggleFreeHireSkillChip(slug) {
      const arr = Array.isArray(freehireFacetsState.skills) ? [...freehireFacetsState.skills] : [];
      const idx = arr.indexOf(slug);
      if (idx >= 0) arr.splice(idx, 1);
      else arr.push(slug);
      freehireFacetsState.skills = arr;
      const skillsEl = document.getElementById('fhSkillsInput');
      if (skillsEl) skillsEl.value = arr.join(', ');
      saveFreeHireFacetsState();
      renderFreeHireFacetChips();
      scheduleFreeHireFacetsRefresh();
    }

    function onFreeHireFacetInputChange(debounced = false) {
      const getChk = (id) => { const el = document.getElementById(id); return el ? el.checked : false; };
      freehireFacetsState.work_mode_remote_anywhere = getChk('fhRemoteAnywhere');
      freehireFacetsState.reality = getChk('fhRealityFresh') ? ['fresh'] : [];
      freehireFacetsState.posting_language = getChk('fhLangEn') ? ['en'] : [];
      freehireFacetsState.via_recruiter = getChk('fhNoRecruiters') ? false : null;
      freehireFacetsState.requires_clearance = getChk('fhNoClearance') ? false : null;
      freehireFacetsState.exclude_blacklisted_ats = getChk('fhExcludeBlacklistedAts');

      const skillsRaw = document.getElementById('fhSkillsInput')?.value || '';
      freehireFacetsState.skills = skillsRaw.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
      freehireFacetsState.skills_mode = document.getElementById('fhSkillsMode')?.value || 'or';
      freehireFacetsState.q = (document.getElementById('fhQueryInput')?.value || '').trim();

      saveFreeHireFacetsState();
      renderFreeHireFacetChips();
      if (debounced) scheduleFreeHireFacetsRefresh(350);
      else scheduleFreeHireFacetsRefresh(150);
    }

    function scheduleFreeHireFacetsRefresh(delayMs = 250) {
      if (freehireFacetsDebounce) clearTimeout(freehireFacetsDebounce);
      freehireFacetsDebounce = setTimeout(() => refreshFreeHireFacets(), delayMs);
    }

    async function refreshFreeHireFacets() {
      const badge = document.getElementById('fhLiveCountBadge');
      const atsInfo = document.getElementById('fhExcludedAtsInfo');
      if (badge) badge.textContent = '⏳ Считаем...';
      const hoursOld = parseInt(document.getElementById('hoursOld')?.value || '24', 10);

      try {
        const res = await fetch('/api/freehire/facets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            facets: getFreeHireFacetsConfig(),
            hours_old: Number.isFinite(hoursOld) && hoursOld > 0 ? hoursOld : 24,
          }),
        });
        const data = await res.json();
        if (!data.ok) {
          if (badge) badge.textContent = '⚠️ Ошибка FreeHire API';
          return;
        }
        freehireLiveCounts = data.facets || {};
        if (badge) {
          badge.textContent = `🎯 Найдено в FreeHire: ${Number(data.total || 0).toLocaleString()}`;
        }
        if (atsInfo) {
          const excl = data.excluded_ats_sources || [];
          if (excl.length > 0) {
            atsInfo.textContent = `⛔ Исключены ATS: ${excl.join(', ')}`;
            atsInfo.classList.remove('hidden');
          } else {
            atsInfo.classList.add('hidden');
          }
        }
        renderFreeHireFacetChips();
      } catch (err) {
        if (badge) badge.textContent = '⚠️ FreeHire недоступен';
      }
    }

    async function fillFreeHireSkillsFromProfile() {
      try {
        const res = await fetch('/api/freehire/profile-skills');
        const data = await res.json();
        if (!data.ok || !data.skills || !data.skills.length) {
          showToast('Не удалось сопоставить навыки профиля с FreeHire');
          return;
        }
        const slugs = data.skills.slice(0, 10).map(s => s.slug);
        freehireFacetsState.skills = slugs;
        syncFreeHireInputsFromState();
        saveFreeHireFacetsState();
        scheduleFreeHireFacetsRefresh(100);
        showToast(`✨ Подставлено ${slugs.length} навыков из матрицы профиля`);
      } catch (err) {
        showToast('Ошибка загрузки навыков профиля: ' + err.message);
      }
    }

    function resetFreeHireFacets() {
      freehireFacetsState = getDefaultFreeHireFacets();
      saveFreeHireFacetsState();
      syncFreeHireInputsFromState();
      scheduleFreeHireFacetsRefresh(100);
      showToast('↺ Фасеты FreeHire сброшены к рекомендуемым');
    }

    function initFreeHireFacetsUI() {
      if (!freehireUiInitialized) {
        freehireUiInitialized = true;
        const hoursEl = document.getElementById('hoursOld');
        if (hoursEl) {
          hoursEl.addEventListener('change', () => {
            if (getSelectedProvider() === 'freehire') scheduleFreeHireFacetsRefresh(200);
          });
        }
      }
      syncFreeHireInputsFromState();
      scheduleFreeHireFacetsRefresh(50);
    }

    function getSelectedProvider() {
      const checked = document.querySelector('input[name="siteProvider"]:checked');
      return checked ? checked.value : 'linkedin';
    }

    let hirifyFeedsCache = null;

    async function loadHirifyFeeds(force = false) {
      const select = document.getElementById('hirifyFeedSelect');
      const statusEl = document.getElementById('hirifyFeedsStatus');
      if (!select) return;

      if (hirifyFeedsCache && !force) {
        renderHirifyFeedsSelect(hirifyFeedsCache);
        return;
      }

      if (statusEl) statusEl.textContent = 'Загрузка...';
      try {
        const res = await fetch('/api/hirify/feeds');
        const data = await res.json();
        if (!data.configured) {
          if (statusEl) statusEl.textContent = 'HIRIFY_API_KEY не задан';
          select.innerHTML = '<option value="">⚠️ HIRIFY_API_KEY не установлен в .env</option>';
          return;
        }
        if (data.error) {
          if (statusEl) statusEl.textContent = 'Ошибка загрузки';
          select.innerHTML = `<option value="">⚠️ Ошибка: ${escapeHtml(data.error)}</option>`;
          return;
        }
        hirifyFeedsCache = data.feeds || [];
        renderHirifyFeedsSelect(hirifyFeedsCache);
      } catch (err) {
        if (statusEl) statusEl.textContent = 'Сбой сети';
        select.innerHTML = `<option value="">⚠️ Не удалось загрузить фильтры</option>`;
      }
    }

    function renderHirifyFeedsSelect(feeds) {
      const select = document.getElementById('hirifyFeedSelect');
      const statusEl = document.getElementById('hirifyFeedsStatus');
      if (!select) return;

      const activeFeeds = feeds.filter(f => f.is_active);
      const inactiveFeeds = feeds.filter(f => !f.is_active);

      if (statusEl) {
        statusEl.textContent = `Активных: ${activeFeeds.length} из ${feeds.length}`;
      }

      let html = `<option value="all_active">★ Все активные фильтры (${activeFeeds.map(f => f.name).join(' + ') || 'нет активных'})</option>`;

      if (activeFeeds.length > 0) {
        html += `<optgroup label="🟢 Активные фильтры">`;
        activeFeeds.forEach(f => {
          html += `<option value="${f.id}">🟢 ${escapeHtml(f.name)} (ID: ${f.id})</option>`;
        });
        html += `</optgroup>`;
      }

      if (inactiveFeeds.length > 0) {
        html += `<optgroup label="⚪ Неактивные фильтры в Hirify">`;
        inactiveFeeds.forEach(f => {
          html += `<option value="${f.id}">⚪ ${escapeHtml(f.name)} (ID: ${f.id}, неактивен)</option>`;
        });
        html += `</optgroup>`;
      }

      select.innerHTML = html;
      const savedFeedId = searchUiSettingsState.hirify_feed_id;
      if (savedFeedId && Array.from(select.options).some(o => String(o.value) === String(savedFeedId))) {
        select.value = String(savedFeedId);
      }
    }

    function onHirifyModeChange(persist = true) {
      const modeRadio = document.querySelector('input[name="hirifyModeRadio"]:checked');
      const mode = modeRadio ? modeRadio.value : 'feeds';
      const feedsWrap = document.getElementById('hirifyFeedsWrap');
      const searchTermsWrap = document.getElementById('searchTermsWrap');
      const locationWrap = document.getElementById('locationWrap');

      if (mode === 'feeds') {
        if (feedsWrap) feedsWrap.classList.remove('hidden');
        if (searchTermsWrap) searchTermsWrap.classList.add('hidden');
        if (locationWrap) locationWrap.classList.add('hidden');
      } else {
        if (feedsWrap) feedsWrap.classList.add('hidden');
        if (searchTermsWrap) searchTermsWrap.classList.remove('hidden');
        if (locationWrap) locationWrap.classList.remove('hidden');
      }
      if (persist) scheduleSaveSearchUiSettings();
    }

    function onProviderChange(persist = true) {
      const provider = getSelectedProvider();
      const cfg = PROVIDER_CONFIG[provider] || PROVIDER_CONFIG.linkedin;
      const locSelect = document.getElementById('location');
      const locLabel = document.getElementById('locationLabel');
      const hintEl = document.getElementById('providerHint');
      const remoteBadgeEl = document.getElementById('remoteMechanismBadge');
      const easyWrap = document.getElementById('easyApplyWrap');
      const easyInput = document.getElementById('easyApply');
      const modeBar = document.getElementById('hirifyModeBar');
      const feedsWrap = document.getElementById('hirifyFeedsWrap');
      const freehirePanel = document.getElementById('freehireFacetsPanel');
      const searchTermsWrap = document.getElementById('searchTermsWrap');
      const locationWrap = document.getElementById('locationWrap');

      locLabel.textContent = cfg.label;
      hintEl.textContent = cfg.hint;
      if (remoteBadgeEl) {
        remoteBadgeEl.textContent = cfg.remoteMechanism || '';
      }
      locSelect.innerHTML = cfg.options
        .map(o => `<option value="${escapeHtml(o.value)}">${escapeHtml(o.label)}</option>`)
        .join('');
      const savedLoc = (searchUiSettingsState.locations_by_provider || {})[provider];
      if (savedLoc && cfg.options.some(o => o.value === savedLoc)) {
        locSelect.value = savedLoc;
      }

      if (cfg.supportsEasyApply) {
        easyWrap.classList.remove('opacity-40', 'pointer-events-none');
      } else {
        easyInput.checked = false;
        easyWrap.classList.add('opacity-40', 'pointer-events-none');
      }

      if (provider === 'hirify') {
        if (modeBar) modeBar.classList.remove('hidden');
        if (freehirePanel) freehirePanel.classList.add('hidden');
        loadHirifyFeeds();
        onHirifyModeChange(false);
      } else if (provider === 'freehire') {
        if (modeBar) modeBar.classList.add('hidden');
        if (feedsWrap) feedsWrap.classList.add('hidden');
        if (searchTermsWrap) searchTermsWrap.classList.add('hidden');
        if (locationWrap) locationWrap.classList.add('hidden');
        if (freehirePanel) freehirePanel.classList.remove('hidden');
        initFreeHireFacetsUI();
      } else {
        if (modeBar) modeBar.classList.add('hidden');
        if (feedsWrap) feedsWrap.classList.add('hidden');
        if (freehirePanel) freehirePanel.classList.add('hidden');
        if (searchTermsWrap) searchTermsWrap.classList.remove('hidden');
        if (locationWrap) locationWrap.classList.remove('hidden');
      }

      if (typeof cachedProviderChecks !== 'undefined' && cachedProviderChecks && cachedProviderChecks[provider]) {
        const pInfo = cachedProviderChecks[provider];
        const hoursEl = document.getElementById('hoursOld');
        if (hoursEl && pInfo.recommended_hours_old) {
          hoursEl.value = pInfo.recommended_hours_old;
        }
      }
      if (persist) scheduleSaveSearchUiSettings();
    }

    let toastTimer = null;
    function showToast(text, durationMs = 3200) {
      const t = document.getElementById('toast');
      if (!t) return;
      t.textContent = text;
      t.classList.remove('hidden');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => t.classList.add('hidden'), durationMs);
    }

    function updateTabsText() {
      const tabs = [
        { tab: 'top', countId: 'cntTop', key: 'tab_top_text', icon: '🟢 ' },
        { tab: 'good', countId: 'cntGood', key: 'tab_good_text', icon: '🟡 ' },
        { tab: 'fair', countId: 'cntFair', key: 'tab_fair_text', icon: '🟠 ' },
        { tab: 'pending', countId: 'cntPending', key: 'tab_pending_text', icon: '⏳ ' },
        { tab: 'applied', countId: 'cntApplied', key: 'tab_applied_text', icon: '✅ ' },
        { tab: 'rejected', countId: 'cntRejected', key: 'tab_rejected_text', icon: '🗑️ ' },
        { tab: 'blacklist', countId: 'cntBadBoards', key: 'tab_blacklist_text', icon: '⛔ ' },
        { tab: 'skills', countId: 'cntSkills', key: 'tab_skills_text', icon: '🎯 ' },
      ];
      tabs.forEach(tInfo => {
        const btn = document.querySelector(`.tab-btn[data-tab="${tInfo.tab}"]`);
        if (btn) {
          const cntEl = document.getElementById(tInfo.countId);
          const cnt = cntEl ? cntEl.textContent : '0';
          btn.innerHTML = `${tInfo.icon}${t(tInfo.key)} (<span id="${tInfo.countId}">${cnt}</span>)`;
        }
      });
      const candBtn = document.querySelector('.tab-btn[data-tab="candidate"]');
      if (candBtn) {
        candBtn.textContent = t('tab_candidate');
      }
      const analyticsBtn = document.querySelector('.tab-btn[data-tab="analytics"]');
      if (analyticsBtn) {
        analyticsBtn.textContent = t('tab_analytics');
      }
    }

    function copySnippet(key) {
      navigator.clipboard.writeText(SNIPPETS[key]);
      showToast(currentLang === 'ru' ? 'Скопировано в буфер обмена!' : 'Copied to clipboard!');
    }

    function switchTab(tab) {
      currentTab = tab;
      document.querySelectorAll('.tab-btn').forEach(btn => {
        if (btn.dataset.tab === tab) {
          btn.className = 'tab-btn px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 text-white';
        } else if (btn.dataset.tab === 'analytics') {
          btn.className = 'tab-btn px-3 py-1.5 rounded-lg text-xs font-medium bg-cyan-950/60 text-cyan-300 hover:bg-cyan-900/60 border border-cyan-800/60';
        } else if (btn.dataset.tab === 'blacklist') {
          btn.className = 'tab-btn px-3 py-1.5 rounded-lg text-xs font-medium bg-red-950/60 text-red-300 hover:bg-red-900/60 border border-red-800/60';
        } else if (btn.dataset.tab === 'skills') {
          btn.className = 'tab-btn px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-950/60 text-indigo-300 hover:bg-indigo-900/60 border border-indigo-800/60';
        } else {
          btn.className = 'tab-btn px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 text-slate-300 hover:bg-slate-700';
        }
      });

      const analyticsSec = document.getElementById('analyticsSection');
      const candSec = document.getElementById('candidateSection');
      const blackSec = document.getElementById('blacklistSection');
      const skillsSec = document.getElementById('skillsSection');
      const jobsSec = document.getElementById('jobsList');
      const rejBar = document.getElementById('rejectedFilterBar');
      const appBar = document.getElementById('appliedTrackerBar');
      if (rejBar) {
        if (tab === 'rejected') {
          rejBar.classList.remove('hidden');
        } else {
          rejBar.classList.add('hidden');
          rejectedSubtab = 'all';
          rejectedReasonFilter = null;
          rejectedCategoryFilter = null;
        }
      }
      if (appBar) {
        if (tab === 'applied') {
          appBar.classList.remove('hidden');
        } else {
          appBar.classList.add('hidden');
          appliedStageFilter = 'all';
          appliedCompanyReasonFilter = null;
        }
      }
      if (tab === 'analytics') {
        if (analyticsSec) analyticsSec.classList.remove('hidden');
        candSec.classList.add('hidden');
        blackSec.classList.add('hidden');
        skillsSec.classList.add('hidden');
        jobsSec.classList.add('hidden');
        loadAnalytics();
      } else if (tab === 'candidate') {
        if (analyticsSec) analyticsSec.classList.add('hidden');
        candSec.classList.remove('hidden');
        blackSec.classList.add('hidden');
        skillsSec.classList.add('hidden');
        jobsSec.classList.add('hidden');
        loadCandidateProfile();
      } else if (tab === 'blacklist') {
        if (analyticsSec) analyticsSec.classList.add('hidden');
        candSec.classList.add('hidden');
        blackSec.classList.remove('hidden');
        skillsSec.classList.add('hidden');
        jobsSec.classList.add('hidden');
        loadBlacklistPanel();
      } else if (tab === 'skills') {
        if (analyticsSec) analyticsSec.classList.add('hidden');
        candSec.classList.add('hidden');
        blackSec.classList.add('hidden');
        skillsSec.classList.remove('hidden');
        jobsSec.classList.add('hidden');
        loadSkillsMatrix();
      } else {
        if (analyticsSec) analyticsSec.classList.add('hidden');
        candSec.classList.add('hidden');
        blackSec.classList.add('hidden');
        skillsSec.classList.add('hidden');
        jobsSec.classList.remove('hidden');
        loadJobs();
      }
    }

    let modalTargetJob = { job_id: null, company: null, title: null };
    let cachedLastOpenedJob = null;

    async function trackJobOpen(jobId) {
      try {
        const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/opened`, { method: 'POST' });
        const data = await res.json();
        if (data.last_opened_job) {
          cachedLastOpenedJob = data.last_opened_job;
          updateLastOpenedBanner(cachedLastOpenedJob);
        }
      } catch (e) {
        // ignore
      }
    }

    function updateLastOpenedBanner(info) {
      const txtEl = document.getElementById('lastOpenedText');
      const btnEl = document.getElementById('btnBanLastOpened');
      if (!txtEl || !btnEl) return;
      if (info && info.job_id) {
        txtEl.innerHTML = `<strong class="text-white">${escapeHtml(info.title || info.job_id)}</strong> @ <span class="text-indigo-300">${escapeHtml(info.company || 'Unknown')}</span> <span class="text-slate-500">(${escapeHtml(info.opened_at || '')})</span>`;
        btnEl.classList.remove('hidden');
      } else {
        txtEl.textContent = 'Пока не открывалась в этой сессии';
        btnEl.classList.add('hidden');
      }
    }

    async function pasteClipboardToInput(inputId) {
      try {
        const text = await navigator.clipboard.readText();
        if (text) {
          document.getElementById(inputId).value = text.trim();
          showToast('Вставлено из буфера обмена 📋');
        }
      } catch (err) {
        showToast('Не удалось прочитать буфер обмена — нажми Cmd+V');
      }
    }

    function extractDomainFromUrl(url) {
      if (!url) return '';
      try {
        const raw = url.includes('://') ? url : 'https://' + url;
        const host = new URL(raw).hostname.toLowerCase().replace(/^www\./, '');
        if (!host || host === 'localhost' || host === '127.0.0.1') return '';

        // Защищенные поисковые агрегаторы и капчи (никогда не считаются ATS)
        const IGNORED_DOMAINS = [
          'linkedin.com', 'hirify.me', 'upwork.com', 'freehire.me',
          'hcaptcha.com', 'recaptcha.net', 'google.com', 'gstatic.com', 'cloudflare.com',
          'challenges.cloudflare.com', 'arkoselabs.com', 'geetest.com', 'doubleclick.net', 'googletagmanager.com'
        ];
        if (IGNORED_DOMAINS.some(d => host === d || host.endsWith('.' + d))) {
          return '';
        }
        if (/(^|\.)(linkedin|hirify|upwork|freehire)\.[a-z.]+$/.test(host)) {
          return '';
        }

        const ATS_LIST = [
          'icims.com', 'cims.com', 'myworkdayjobs.com', 'workday.com',
          'taleo.net', 'successfactors.com', 'successfactors.eu',
          'greenhouse.io', 'lever.co', 'ashbyhq.com', 'smartrecruiters.com',
          'workable.com', 'breezy.hr', 'bamboohr.com', 'jobvite.com',
          'ultipro.com', 'dayforcehcm.com', 'brassring.com', 'oraclecloud.com',
          'pageuppeople.com', 'avature.net', 'recruitee.com', 'teamtailor.com',
          'personio.de', 'personio.com'
        ];
        for (const ats of ATS_LIST) {
          if (host === ats || host.endsWith('.' + ats)) return ats;
        }
        const parts = host.split('.');
        if (parts.length >= 3 && ['co', 'com', 'org', 'net', 'gov'].includes(parts[parts.length - 2]) && parts[parts.length - 1].length === 2) {
          return parts.slice(-3).join('.');
        }
        if (parts.length >= 2) {
          return parts.slice(-2).join('.');
        }
        return host;
      } catch (_) {
        return '';
      }
    }

    function openBadBoardModal(jobId, company, title, existingDomain = '') {
      modalTargetJob = { job_id: jobId, company: company, title: title };
      document.getElementById('modalJobSubtitle').textContent =
        `${title || jobId} @ ${company || 'Unknown'}`;
      document.getElementById('modalBadDomainInput').value = existingDomain || '';
      const modal = document.getElementById('badBoardModal');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }

    function openBadBoardModalForLastOpened() {
      if (!cachedLastOpenedJob || !cachedLastOpenedJob.job_id) return;
      const dom = cachedLastOpenedJob.ats_domain || extractDomainFromUrl(cachedLastOpenedJob.apply_url) || extractDomainFromUrl(cachedLastOpenedJob.url) || '';
      openBadBoardModal(
        cachedLastOpenedJob.job_id,
        cachedLastOpenedJob.company,
        cachedLastOpenedJob.title,
        dom
      );
    }

    function closeBadBoardModal() {
      const modal = document.getElementById('badBoardModal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    function selectPresetBadDomain(domain) {
      document.getElementById('modalBadDomainInput').value = domain;
    }

    async function confirmBadBoardModal() {
      const domain_or_url = document.getElementById('modalBadDomainInput').value.trim();
      const rawDom = (domain_or_url || '').toLowerCase();
      if (domain_or_url && (/(^|\.)(linkedin|hirify|upwork|freehire)\.[a-z.]+$/.test(rawDom) || /hcaptcha\.com|recaptcha\.net/.test(rawDom))) {
        showToast('Поисковые агрегаторы (LinkedIn, Hirify, Upwork) нельзя блокировать. Заблокируйте только компанию!');
        return;
      }
      const reason = document.getElementById('modalBadReasonInput').value.trim() || 'Невозможно заполнить форму (в чёрном списке)';
      await fetch('/api/blacklist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain_or_url: domain_or_url || null,
          company: modalTargetJob.company || null,
          job_id: modalTargetJob.job_id || null,
          reason: reason,
          hide_job: true
        })
      });
      closeBadBoardModal();
      showToast('Борд и компания добавлены в чёрный список ⛔');
      if (currentTab === 'blacklist') {
        loadBlacklistPanel();
      } else {
        loadJobs();
      }
    }

    let currentRejectJobId = null;

    function openRejectJobModal(jobId, company, title, existingReason = '') {
      currentRejectJobId = jobId;
      const subtitleEl = document.getElementById('modalRejectJobSubtitle');
      if (subtitleEl) subtitleEl.textContent = `${title || ''} @ ${company || ''}`;
      const inputEl = document.getElementById('modalRejectReasonInput');
      if (inputEl) inputEl.value = existingReason || '';
      const modal = document.getElementById('rejectJobModal');
      if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
      }
      setTimeout(() => inputEl && inputEl.focus(), 50);
    }

    function closeRejectJobModal() {
      currentRejectJobId = null;
      const modal = document.getElementById('rejectJobModal');
      if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }
    }

    function selectRejectPreset(reason) {
      const input = document.getElementById('modalRejectReasonInput');
      if (input) {
        input.value = reason;
        input.focus();
      }
    }

    async function confirmRejectJobModal() {
      if (!currentRejectJobId) return;
      const input = document.getElementById('modalRejectReasonInput');
      const reason = (input ? input.value.trim() : '') || (currentLang === 'ru' ? 'Не подошла (причина не указана)' : 'Not suitable (no details given)');
      const jobId = currentRejectJobId;
      closeRejectJobModal();
      await setJobStatus(jobId, 'rejected', reason);
    }

    async function addBadDomainFromPanel() {
      const domain_or_url = document.getElementById('newBadDomainInput').value.trim();
      const reason = document.getElementById('newBadReasonInput').value.trim() || 'Невозможно заполнить форму (в чёрном списке)';
      if (!domain_or_url) {
        showToast('Укажи домен или URL (например, cims.com)');
        return;
      }
      const rawDom = domain_or_url.toLowerCase();
      if (/(^|\.)(linkedin|hirify|upwork|freehire)\.[a-z.]+$/.test(rawDom) || /hcaptcha\.com|recaptcha\.net/.test(rawDom)) {
        showToast('Поисковые агрегаторы (LinkedIn, Hirify, Upwork) нельзя заносить в чёрный список!');
        return;
      }
      await fetch('/api/blacklist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain_or_url,
          reason,
          hide_job: false
        })
      });
      document.getElementById('newBadDomainInput').value = '';
      showToast(`Домен добавлен в чёрный список ⛔`);
      loadBlacklistPanel();
    }

    async function removeBadDomain(domain) {
      await fetch(`/api/blacklist/domain/${encodeURIComponent(domain)}`, { method: 'DELETE' });
      showToast(`Удалено из чёрного списка: ${domain}`);
      loadBlacklistPanel();
    }

    async function removeCompanyAts(companyKey) {
      await fetch(`/api/blacklist/company/${encodeURIComponent(companyKey)}`, { method: 'DELETE' });
      showToast(`Привязка компании удалена`);
      loadBlacklistPanel();
    }

    async function loadBlacklistPanel() {
      const res = await fetch('/api/blacklist');
      const data = await res.json();
      const boards = data.boards || [];
      const companies = data.companies || [];
      document.getElementById('cntBadBoards').textContent = boards.length;

      if (data.last_opened_job) {
        cachedLastOpenedJob = data.last_opened_job;
        updateLastOpenedBanner(cachedLastOpenedJob);
      }

      const bList = document.getElementById('badDomainsList');
      if (boards.length === 0) {
        bList.innerHTML = `<div class="text-xs text-slate-500 italic p-3 bg-slate-900/40 rounded-lg">Чёрный список доменов пуст.</div>`;
      } else {
        bList.innerHTML = boards.map(b => `
          <div class="flex items-center justify-between gap-2 p-3 rounded-lg bg-slate-900 border border-red-900/40">
            <div>
              <div class="text-sm font-mono font-bold text-red-300">💩 ${escapeHtml(b.domain)}</div>
              <div class="text-xs text-slate-400">${escapeHtml(b.reason || '')}</div>
            </div>
            <button onclick="removeBadDomain('${escapeHtml(b.domain)}')" title="Удалить из чёрного списка"
              class="px-2.5 py-1 rounded bg-slate-800 hover:bg-red-900/60 text-slate-400 hover:text-white text-xs">
              ✕
            </button>
          </div>
        `).join('');
      }

      const cList = document.getElementById('badCompaniesList');
      if (companies.length === 0) {
        cList.innerHTML = `<div class="text-xs text-slate-500 italic p-3 bg-slate-900/40 rounded-lg">Пока ни одна компания не привязана к черному списку. Когда ты перейдёшь с LinkedIn на проблемный домен (например, <code>cims.com</code>) или нажмёшь кнопку «⛔ В черный список» на карточке, компания появится здесь.</div>`;
      } else {
        cList.innerHTML = companies.map(c => `
          <div class="flex items-center justify-between gap-2 p-3 rounded-lg bg-slate-900 border border-slate-800">
            <div>
              <div class="text-sm font-semibold text-white">🏢 ${escapeHtml(c.company_name || c.company_key)}</div>
              <div class="text-xs text-red-300 font-mono">↳ ATS: ${escapeHtml(c.ats_domain || '')}</div>
              ${c.sample_url ? `<div class="text-[11px] text-slate-500 truncate max-w-md">${escapeHtml(c.sample_url)}</div>` : ''}
            </div>
            <button onclick="removeCompanyAts('${escapeHtml(c.company_key)}')" title="Отвязать компанию"
              class="px-2.5 py-1 rounded bg-slate-800 hover:bg-red-900/60 text-slate-400 hover:text-white text-xs">
              ✕
            </button>
          </div>
        `).join('');
      }
    }

    async function loadCandidateProfile() {
      const res = await fetch('/api/candidate');
      const data = await res.json();
      document.getElementById('profileTextInput').value = data.profile_text || '';
      document.getElementById('cvTextInput').value = data.cv_text || '';
      const tsEl = document.getElementById('candidateUpdatedAt');
      tsEl.textContent = data.updated_at ? `Обновлено: ${data.updated_at.replace('T', ' ').slice(0, 19)} UTC` : '';

      if (data.geo_preferences) {
        const gp = data.geo_preferences;
        const curLocEl = document.getElementById('geoCurrentLocation');
        if (curLocEl) curLocEl.value = gp.current_location || '';

        const citEl = document.getElementById('geoCitizenships');
        if (citEl) {
          const cits = Array.isArray(gp.citizenships) ? gp.citizenships.join(', ') : (gp.citizenships || 'Russia');
          citEl.value = cits;
        }

        const macroEl = document.getElementById('geoMacroRegions');
        if (macroEl) {
          const macros = Array.isArray(gp.allowed_macro_regions) ? gp.allowed_macro_regions.join(', ') : (gp.allowed_macro_regions || '');
          macroEl.value = macros;
        }

        const reloEl = document.getElementById('geoRelocationPolicy');
        if (reloEl) reloEl.value = gp.relocation_policy || 'with_sponsorship_only';

        const wwEl = document.getElementById('geoAllowWorldwide');
        if (wwEl) wwEl.checked = gp.allow_worldwide_remote !== false;

        const ruRemEl = document.getElementById('geoAllowRuRemote');
        if (ruRemEl) ruRemEl.checked = gp.allow_ru_remote !== false;

        const rejEl = document.getElementById('geoRejectSingleCountry');
        if (rejEl) rejEl.checked = gp.reject_unsupported_single_country !== false;

        const rejTravelEl = document.getElementById('geoRejectBusinessTravel');
        if (rejTravelEl) rejTravelEl.checked = gp.reject_business_travel !== false;

        const notesEl = document.getElementById('geoCustomNotes');
        if (notesEl) notesEl.value = gp.custom_notes || '';
      }
    }

    async function saveCandidateProfile() {
      const profile_text = document.getElementById('profileTextInput').value;
      const cv_text = document.getElementById('cvTextInput').value;

      const rawMacros = document.getElementById('geoMacroRegions')?.value || '';
      const allowed_macro_regions = rawMacros.split(',').map(s => s.trim()).filter(Boolean);

      const rawCits = document.getElementById('geoCitizenships')?.value || '';
      const citizenships = rawCits.split(',').map(s => s.trim()).filter(Boolean);

      const geo_preferences = {
        current_location: document.getElementById('geoCurrentLocation')?.value?.trim() || 'Georgia, Tbilisi (UTC+4)',
        citizenships: citizenships.length > 0 ? citizenships : ['Russia'],
        allow_ru_remote: document.getElementById('geoAllowRuRemote')?.checked !== false,
        allowed_macro_regions: allowed_macro_regions.length > 0 ? allowed_macro_regions : ['Georgia', 'Caucasus', 'Eastern Europe', 'CEE', 'EMEA'],
        relocation_policy: document.getElementById('geoRelocationPolicy')?.value || 'with_sponsorship_only',
        allow_worldwide_remote: document.getElementById('geoAllowWorldwide')?.checked !== false,
        reject_unsupported_single_country: document.getElementById('geoRejectSingleCountry')?.checked !== false,
        reject_business_travel: document.getElementById('geoRejectBusinessTravel')?.checked !== false,
        custom_notes: document.getElementById('geoCustomNotes')?.value?.trim() || ''
      };

      const res = await fetch('/api/candidate', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile_text, cv_text, geo_preferences })
      });
      const data = await res.json();
      const tsEl = document.getElementById('candidateUpdatedAt');
      tsEl.textContent = data.updated_at ? `Обновлено: ${data.updated_at.replace('T', ' ').slice(0, 19)} UTC` : '';
      showToast('Профиль, CV и гео-преференции сохранены в базу данных jobs.db ✅');
    }

    function exportCandidateJson() {
      const rawMacros = document.getElementById('geoMacroRegions')?.value || '';
      const allowed_macro_regions = rawMacros.split(',').map(s => s.trim()).filter(Boolean);

      const rawCits = document.getElementById('geoCitizenships')?.value || '';
      const citizenships = rawCits.split(',').map(s => s.trim()).filter(Boolean);

      const payload = {
        profile: document.getElementById('profileTextInput').value,
        cv: document.getElementById('cvTextInput').value,
        geo_preferences: {
          current_location: document.getElementById('geoCurrentLocation')?.value?.trim() || '',
          citizenships: citizenships.length > 0 ? citizenships : ['Russia'],
          allow_ru_remote: document.getElementById('geoAllowRuRemote')?.checked !== false,
          allowed_macro_regions: allowed_macro_regions,
          relocation_policy: document.getElementById('geoRelocationPolicy')?.value || 'with_sponsorship_only',
          allow_worldwide_remote: document.getElementById('geoAllowWorldwide')?.checked !== false,
          reject_unsupported_single_country: document.getElementById('geoRejectSingleCountry')?.checked !== false,
          reject_business_travel: document.getElementById('geoRejectBusinessTravel')?.checked !== false,
          custom_notes: document.getElementById('geoCustomNotes')?.value?.trim() || ''
        }
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'candidate-profile-settings.json';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 400);
    }

    async function importCandidateJson(event) {
      const file = event.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (parsed.profile !== undefined) {
          document.getElementById('profileTextInput').value = parsed.profile;
        } else if (parsed.profile_text !== undefined) {
          document.getElementById('profileTextInput').value = parsed.profile_text;
        }
        if (parsed.cv !== undefined) {
          document.getElementById('cvTextInput').value = parsed.cv;
        } else if (parsed.cv_text !== undefined) {
          document.getElementById('cvTextInput').value = parsed.cv_text;
        }
        await saveCandidateProfile();
      } catch (err) {
        alert('Ошибка чтения JSON: ' + err.message);
      }
      event.target.value = '';
    }

    async function setJobStatus(jobId, status, rejectReason = null) {
      const payload = { user_status: status };
      if (rejectReason !== null) {
        payload.user_reject_reason = rejectReason;
      }
      await fetch(`/api/jobs/${encodeURIComponent(jobId)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (status === 'applied') {
        showToast(t('toast_applied'));
      } else if (status === 'rejected') {
        showToast(t('toast_rejected'));
      } else {
        showToast(t('toast_status_updated'));
      }
      loadJobs();
    }

    async function rescoreAll() {
      const res = await fetch('/api/jobs/rescore', { method: 'POST' });
      const data = await res.json();
      showToast(`Пересчитан скоринг для ${data.rescored} вакансий`);
      loadJobs();
    }

    async function startPipeline(enrichOnly) {
      const termsRaw = document.getElementById('searchTerms').value;
      const searchTerms = termsRaw.split(',').map(s => s.trim()).filter(Boolean);
      const provider = getSelectedProvider();
      const location = document.getElementById('location').value.trim() || 'EMEA';
      const hoursOld = parseInt(document.getElementById('hoursOld').value || '4', 10);
      const llmLimit = parseInt(document.getElementById('llmLimit').value || '50', 10);
      const easyApply = document.getElementById('easyApply').checked;
      const siteNames = [provider];

      let hirifyMode = 'feeds';
      let hirifyFeedId = 'all_active';
      if (provider === 'hirify') {
        const modeRadio = document.querySelector('input[name="hirifyModeRadio"]:checked');
        hirifyMode = modeRadio ? modeRadio.value : 'feeds';
        const feedSelect = document.getElementById('hirifyFeedSelect');
        hirifyFeedId = feedSelect ? feedSelect.value : 'all_active';
      }

      const logContainer = document.getElementById('logContainer');
      if (logContainer) logContainer.classList.remove('hidden');
      const logOutput = document.getElementById('logOutput');
      if (logOutput) logOutput.textContent = '';
      logCursor = 0;
      updateLogButtonState(true);

      await fetch('/api/pipeline/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          search_terms: searchTerms,
          site_names: siteNames,
          location: location,
          results_wanted: 50,
          hours_old: hoursOld,
          easy_apply: easyApply,
          llm_limit: llmLimit,
          enrich_only: enrichOnly,
          hirify_mode: hirifyMode,
          hirify_feed_id: hirifyFeedId,
          freehire_facets: provider === 'freehire' ? getFreeHireFacetsConfig() : null
        })
      });

      if (pollTimer) clearInterval(pollTimer);
      pollTimer = setInterval(pollPipelineStatus, 1500);
      pollPipelineStatus();
    }

    function toggleLog() {
      const container = document.getElementById('logContainer');
      if (!container) return;
      const isHidden = container.classList.contains('hidden');
      if (isHidden) {
        container.classList.remove('hidden');
      } else {
        container.classList.add('hidden');
      }
      updateLogButtonState();
    }

    function clearLog() {
      const pre = document.getElementById('logOutput');
      if (pre) pre.textContent = '';
      logCursor = 0;
      updateLogButtonState();
    }

    function updateLogButtonState(running = null) {
      const container = document.getElementById('logContainer');
      const isHidden = container ? container.classList.contains('hidden') : true;
      const btnText = document.getElementById('btnToggleLogText');
      const dot = document.getElementById('logStatusDot');
      const collapseText = document.getElementById('btnCollapseLogText');

      if (running === null) {
        running = pollTimer !== null;
      }

      if (dot) {
        if (running) {
          dot.className = 'w-2 h-2 rounded-full bg-indigo-400 animate-ping';
        } else {
          const pre = document.getElementById('logOutput');
          const hasLogs = pre && pre.textContent.trim().length > 0;
          dot.className = hasLogs ? 'w-2 h-2 rounded-full bg-emerald-400' : 'w-2 h-2 rounded-full bg-slate-500';
        }
      }

      if (btnText) {
        if (isHidden) {
          btnText.textContent = running
            ? (currentLang === 'ru' ? '⚡ Лог (выполняется...)' : '⚡ Log (running...)')
            : t('show_log');
        } else {
          btnText.textContent = t('hide_log');
        }
      }

      if (collapseText) {
        collapseText.textContent = t('hide_log');
      }
    }

    async function pollPipelineStatus() {
      try {
        const res = await fetch(`/api/pipeline/status?since=${logCursor}`);
        const data = await res.json();
        if (data.provider_checks && typeof renderProviderCheckBadges === 'function') {
          cachedProviderChecks = data.provider_checks;
          renderProviderCheckBadges();
        }
        const stopBtn = document.getElementById('btnStopPipeline');
        if (stopBtn) {
          if (data.running) {
            stopBtn.classList.remove('hidden');
          } else {
            stopBtn.classList.add('hidden');
          }
        }
        const pre = document.getElementById('logOutput');
        if (data.logs && data.logs.length > 0) {
          pre.textContent += data.logs.join('\n') + '\n';
          pre.scrollTop = pre.scrollHeight;
          logCursor = data.next_index;
          loadJobs();
        }
        const badge = document.getElementById('pipelineBadge');
        if (!data.running) {
          if (badge) {
            badge.innerHTML = `✅ ${t('pipeline_finished') || 'Пайплайн завершен'}`;
            badge.className = 'text-xs font-medium text-emerald-400';
          }
          if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
            loadJobs();
          }
          updateLogButtonState(false);
        } else {
          if (badge) {
            badge.innerHTML = `<span class="animate-ping inline-block w-2 h-2 rounded-full bg-indigo-400"></span> ${t('pipeline_running') || 'Выполняется пайплайн...'}`;
            badge.className = 'text-xs font-medium text-indigo-400 flex items-center gap-1.5';
          }
          if (!pollTimer) {
            pollTimer = setInterval(pollPipelineStatus, 1500);
          }
          updateLogButtonState(true);
        }
      } catch (err) {
        console.error('Ошибка проверки статуса пайплайна:', err);
      }
    }

    async function stopPipeline() {
      try {
        await fetch('/api/pipeline/stop', { method: 'POST' });
        showToast(currentLang === 'ru' ? '⏹️ Остановка пайплайна запрошена...' : '⏹️ Stopping pipeline...');
        pollPipelineStatus();
      } catch (err) {
        showToast('Ошибка остановки: ' + err.message);
      }
    }

    function escapeHtml(str) {
      if (!str) return '';
      return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function escapeJsArg(str) {
      if (!str) return '';
      return String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;').replace(/\n/g, ' ');
    }

    async function loadJobDescriptionOnToggle(detailsEl, jobId) {
      if (!detailsEl || !detailsEl.open || detailsEl.dataset.loaded === '1') return;
      const preEl = detailsEl.querySelector('pre');
      if (!preEl) return;
      try {
        const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/description`);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        preEl.textContent = data.description || '';
        detailsEl.dataset.loaded = '1';
      } catch (err) {
        preEl.textContent = 'Не удалось загрузить описание: ' + err.message;
      }
    }

    function renderJobCard(job) {
      const e = job.enrichment || {};
      const sd = job.score_details || {};
      const score = job.score;
      const isTop = score !== null && score >= 70;
      const isGood = score !== null && score >= 60 && score < 70;
      const isFair = score !== null && score >= 50 && score < 60;

      const scoreBadgeClass = isTop ? 'badge-top' : isGood ? 'badge-good' : isFair ? 'badge-fair' : 'badge-low';
      const scoreLabel = score !== null ? `🎯 Score: ${score}/100` : '⏳ Без ИИ-оценки';

      const matched = (sd.matched_skills || (e.resume_fit && e.resume_fit.matched_required) || []);
      const missing = (sd.missing_skills || (e.resume_fit && e.resume_fit.missing_required) || []);
      const breakdown = (sd.breakdown || []).join(', ');
      const responsibilities = (e.responsibilities || []).slice(0, 5);
      const requirements = (e.requirements || []).slice(0, 5);
      const locRestrictions = (e.location_restrictions || []).join(', ');
      const remoteDetail = e.remote_policy_detail || '';
      const fitSummary = (e.resume_fit && e.resume_fit.summary) ? e.resume_fit.summary : '';

      const siteKey = (job.site || 'linkedin').toLowerCase();
      const titleAndLoc = `${job.title || ''} ${job.location || ''}`.toLowerCase();
      const detectedRemoteByKeyword = /remote|work from home|\bwfh\b|télétravail|anywhere|distributed/.test(titleAndLoc);
      const isRemoteFlag = job.is_remote === 1 || job.is_remote === true || detectedRemoteByKeyword;
      const remoteBadgeText = isRemoteFlag
        ? (SITE_REMOTE_BADGE_LABELS[siteKey] || '🏠 Remote')
        : (remoteDetail ? `🏠 ${remoteDetail}` : '');

      const isBadBoard = Boolean(job.is_bad_board);
      const atsDomain = job.ats_domain || extractDomainFromUrl(job.apply_url) || extractDomainFromUrl(job.url) || '';
      const cardBorderClass = isBadBoard
        ? 'border-red-600/80 bg-red-950/15 hover:border-red-500'
        : 'hover:border-slate-600';

      return `
        <article class="card rounded-xl p-5 shadow transition ${cardBorderClass}">
          ${isBadBoard ? `
            <div class="mb-3 px-3.5 py-2.5 rounded-lg bg-red-950/90 border border-red-600 text-red-200 text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="text-base">⛔</span>
                <span>ВНИМАНИЕ: В ЧЁРНОМ СПИСКЕ <code class="px-1.5 py-0.5 rounded bg-red-900/90 text-white font-mono">${escapeHtml(atsDomain || 'в чёрном списке')}</code> — ${escapeHtml(job.bad_board_reason || 'форму невозможно заполнить')}! Не трать время.</span>
              </div>
              ${job.user_status !== 'hidden' ? `
                <button onclick="setJobStatus('${escapeJsArg(job.job_id)}', 'hidden')" class="px-2.5 py-1 rounded bg-red-800 hover:bg-red-700 text-white text-xs">
                  🗑️ Скрыть сразу
                </button>
              ` : ''}
            </div>
          ` : ''}

          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-xs font-bold px-2.5 py-1 rounded-md ${scoreBadgeClass}">
                  ${isTop ? '🟢 TOP MATCH • ' : isGood ? '🟡 GOOD MATCH • ' : ''}${scoreLabel}
                </span>
                <span class="text-xs px-2 py-0.5 rounded bg-indigo-950/80 text-indigo-300 border border-indigo-800/60 uppercase font-semibold">${escapeHtml(job.site || 'linkedin')}</span>
                ${atsDomain ? `<span class="text-xs px-2 py-0.5 rounded ${isBadBoard ? 'bg-red-950 text-red-300 border border-red-700 font-bold' : 'bg-slate-800 text-slate-300 border border-slate-700'} font-mono">${isBadBoard ? '💩 ' : '🌐 ATS: '}${escapeHtml(atsDomain)}</span>` : ''}
                ${remoteBadgeText ? `<span class="text-xs px-2 py-0.5 rounded bg-teal-950/80 text-teal-300 border border-teal-800/60 font-medium">${escapeHtml(remoteBadgeText)}</span>` : ''}
                ${job.location && job.location !== 'None' ? `<span class="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">📍 ${escapeHtml(job.location)}</span>` : ''}
                ${job.tier ? `<span class="text-xs px-2.5 py-1 rounded-md bg-slate-800 text-slate-200 border border-slate-700">${escapeHtml(job.tier)}</span>` : ''}
                ${job.seniority_level ? `<span class="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-400">${escapeHtml(job.seniority_level)}</span>` : ''}
                ${job.salary ? `<span class="text-xs px-2.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">💰 ${escapeHtml(job.salary)}</span>` : ''}
                ${job.user_status === 'saved' ? `<span class="text-xs px-2.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700 font-semibold">⭐ ${currentLang === 'ru' ? 'Восстановлено' : 'Restored'}</span>` : ''}
                ${job.rejection_reason_display && job.rejection_source === 'auto' ? `<span class="text-xs px-2 py-0.5 rounded bg-amber-950/80 text-amber-300 border border-amber-800/70">🤖 ${escapeHtml(job.rejection_reason_display)}</span>` : (job.reject_reason ? `<span class="text-xs px-2 py-0.5 rounded bg-red-950 text-red-300 border border-red-800">Причина: ${escapeHtml(job.reject_reason)}</span>` : '')}
              </div>

              <h2 class="text-lg font-bold text-white pt-1">
                <a href="${escapeHtml(job.url)}" target="_blank" rel="noopener" onclick="trackJobOpen('${escapeJsArg(job.job_id)}')" class="hover:text-indigo-400 underline decoration-slate-600 underline-offset-4">
                  ${escapeHtml(job.title)}
                </a>
                <span class="text-slate-400 font-normal text-base"> @ ${escapeHtml(job.company || 'Unknown')}</span>
              </h2>

              <div class="text-xs text-slate-400 flex flex-wrap gap-3 items-center">
                <span>📅 ${escapeHtml(job.date_posted || '')}</span>
                <code class="text-slate-500 bg-slate-900 px-1.5 py-0.5 rounded">${escapeHtml(job.url)}</code>
                ${job.apply_url ? `<a href="${escapeHtml(job.apply_url)}" target="_blank" rel="noopener" onclick="trackJobOpen('${escapeJsArg(job.job_id)}')" class="text-indigo-400 hover:underline font-mono">⚡ ${currentLang === 'ru' ? 'Прямой Apply URL ↗' : 'Direct Apply URL ↗'}</a>` : ''}
                ${job.industry ? `<span>🏢 ${escapeHtml(job.industry)}</span>` : ''}
              </div>
            </div>

            <!-- Action buttons -->
            <div class="flex flex-wrap items-center gap-2">
              <a href="${escapeHtml(job.url)}" target="_blank" rel="noopener" onclick="trackJobOpen('${escapeJsArg(job.job_id)}')"
                class="px-3.5 py-1.5 rounded-lg ${isBadBoard ? 'bg-red-900/70 hover:bg-red-800 text-red-200 border border-red-700' : 'bg-indigo-600 hover:bg-indigo-500 text-white'} text-xs font-semibold transition">
                ${isBadBoard ? t('btn_open_job_bad') : t('btn_open_job')}
              </a>
              ${job.user_status !== 'applied' ? `
                <button onclick="setJobStatus('${escapeJsArg(job.job_id)}', 'applied')"
                  class="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-300 border border-emerald-500/30 text-xs font-medium transition">
                  ${t('btn_applied_done')}
                </button>
              ` : `
                <button onclick="setJobStatus('${escapeJsArg(job.job_id)}', 'new')"
                  class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition">
                  ${t('btn_return_new')}
                </button>
              `}
              ${(job.user_status === 'rejected' || job.user_status === 'hidden' || job.user_status === 'saved') ? `
                <button onclick="setJobStatus('${escapeJsArg(job.job_id)}', 'new')"
                  class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition" title="${t('btn_return_new')}">
                  ${t('btn_return_new')}
                </button>
              ` : `
                <button onclick="openRejectJobModal('${escapeJsArg(job.job_id)}', '${escapeJsArg(job.company)}', '${escapeJsArg(job.title)}', '${escapeJsArg(job.user_reject_reason || '')}')"
                  class="px-3 py-1.5 rounded-lg bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border border-rose-800/40 text-xs font-medium transition"
                  title="${t('btn_not_fit_title')}">
                  ${t('btn_not_fit')}
                </button>
              `}
              <button onclick="openBadBoardModal('${escapeJsArg(job.job_id)}', '${escapeJsArg(job.company)}', '${escapeJsArg(job.title)}', '${escapeJsArg(atsDomain)}')"
                title="Blacklist job board and company"
                class="px-2.5 py-1.5 rounded-lg bg-red-950/50 hover:bg-red-900/80 text-red-300 border border-red-800/60 text-xs font-medium transition">
                ${t('btn_blacklist_job')}
              </button>
              ${job.user_status !== 'hidden' ? `
                <button onclick="setJobStatus('${escapeJsArg(job.job_id)}', 'hidden')"
                  class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-red-950/60 text-slate-400 hover:text-red-300 border border-slate-700 text-xs transition" title="${t('btn_hide_job')}">
                  🗑️
                </button>
              ` : ''}
            </div>
          </div>

          ${job.user_status === 'applied' ? (() => {
            const st = job.application_stage || 'applied';
            const meta = getAppStageMeta(st);
            const rsn = job.company_reject_reason || '';
            const notes = job.personal_notes || '';
            const expSalary = job.expected_salary || '';
            const recruiter = job.recruiter_contact || '';
            const appliedDateStr = formatShortDate(job.applied_at || job.application_updated_at);
            const daysAgo = formatDaysAgoLabel(job.applied_at || job.application_updated_at);
            const compName = (job.company || '').trim();
            const fallbackGmailUrl = (compName && compName.toLowerCase() !== 'unknown' && compName.toLowerCase() !== 'confidential')
              ? `https://mail.google.com/mail/u/0/#search/${encodeURIComponent('"' + compName + '"')}`
              : '';
            const emailUrl = job.application_email_url || (ACTIVE_INTERVIEW_STAGE_SET.has(st) || st === 'offer' ? fallbackGmailUrl : '');
            const history = Array.isArray(job.application_stage_history) ? job.application_stage_history : [];
            const interviewPlan = Array.isArray(job.interview_plan) ? job.interview_plan : [];
            const effectiveFollowUp = getEffectiveFollowUp(job);
            const followUpBadgeHtml = renderFollowUpBadge(effectiveFollowUp, st);
            const rejectedAfterHtml = (st === 'rejected_by_company' && job.rejected_after_stage)
              ? (() => {
                  const rm = getAppStageMeta(job.rejected_after_stage);
                  const lbl = job.rejected_after_stage === 'applied'
                    ? (currentLang === 'ru' ? 'Скрининг CV' : 'CV screen')
                    : rm.shortLabel;
                  return `<span class="px-2 py-0.5 rounded bg-rose-950/80 border border-rose-800/70 text-rose-200 text-[11px]" title="${currentLang === 'ru' ? 'После какого этапа получен отказ' : 'Rejected after stage'}">📍 ${currentLang === 'ru' ? 'После:' : 'After:'} ${rm.icon} ${escapeHtml(lbl)}</span>`;
                })()
              : '';
            const roadmapStripHtml = renderInterviewRoadmapStrip(interviewPlan);
            const timelineHtml = history.length > 0 ? history.map((h, idx) => {
              const hm = getAppStageMeta(h.stage);
              const dt = formatShortDate(h.at);
              return `<span class="inline-flex items-center gap-1 ${idx === history.length - 1 ? 'text-white font-semibold' : 'text-slate-400'}">${dt ? `<span class="font-mono text-[10px] opacity-75">${escapeHtml(dt)}</span>` : ''}<span>${hm.icon} ${escapeHtml(hm.shortLabel)}</span></span>`;
            }).join('<span class="text-slate-600 mx-1">→</span>') : '';

            const stageOptions = APP_STAGE_ORDER.map(key => {
              const m = getAppStageMeta(key);
              const selected = (st === key || (st === 'interview' && key === 'hr_interview')) ? 'selected' : '';
              return `<option value="${key}" ${selected}>${m.icon} ${escapeHtml(m.label)}</option>`;
            }).join('');

            return `
              <div class="mt-3 text-xs ${meta.boxClass} border rounded-lg px-3.5 py-2.5 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="px-2.5 py-0.5 rounded border font-semibold ${meta.badgeClass}">${meta.icon} ${escapeHtml(meta.label)}</span>
                    ${rejectedAfterHtml}
                    ${followUpBadgeHtml}
                    ${appliedDateStr ? `<span class="text-[11px] text-slate-400 font-mono" title="${currentLang === 'ru' ? 'Дата отклика' : 'Date Applied'}">📅 ${escapeHtml(appliedDateStr)}${daysAgo ? ` (${escapeHtml(daysAgo)})` : ''}</span>` : ''}
                    ${expSalary ? `<span class="px-2 py-0.5 rounded bg-slate-900/90 border border-amber-700/50 text-amber-200 text-[11px]" title="${currentLang === 'ru' ? 'Запрошенная ЗП' : 'Expected Salary'}">💰 ${escapeHtml(expSalary)}</span>` : ''}
                    ${job.work_type ? `<span class="px-2 py-0.5 rounded bg-slate-900/90 border border-slate-700 text-slate-300 text-[11px] uppercase">${escapeHtml(job.work_type)}</span>` : ''}
                    ${emailUrl ? `
                      <a href="${escapeHtml(emailUrl)}" target="_blank" rel="noopener" class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-700 hover:bg-emerald-600 text-white font-semibold shadow transition">
                        ✉️ ${currentLang === 'ru' ? 'Письмо / Интервью ↗' : 'Email / Interview ↗'}
                      </a>
                    ` : ''}
                  </div>
                  <div class="flex flex-wrap items-center gap-1.5">
                    <select onchange="quickSetCompanyStage('${escapeJsArg(job.job_id)}', this.value)"
                      class="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 text-[11px] focus:outline-none focus:border-indigo-500 cursor-pointer"
                      title="${currentLang === 'ru' ? 'Быстро сменить стадию воронки' : 'Quickly switch application stage'}">
                      ${stageOptions}
                    </select>
                    <button onclick="openCompanyStageModal('${escapeJsArg(job.job_id)}')" class="px-2.5 py-1 rounded bg-indigo-950/90 hover:bg-indigo-900 text-indigo-200 border border-indigo-700/70 text-[11px] font-medium transition" title="${currentLang === 'ru' ? 'Редактировать карточку отклика, этапы интервью, фоллоу-ап и заметки' : 'Edit application details, interview plan, follow-up, notes'}">
                      📝 ${currentLang === 'ru' ? 'Заметки / Этапы' : 'Notes / Stages'}
                    </button>
                  </div>
                </div>

                ${roadmapStripHtml}

                ${(rsn || notes || recruiter) ? `
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-slate-800/60 text-[11px]">
                    ${rsn ? `
                      <div class="bg-slate-950/60 rounded px-2.5 py-1.5 border border-slate-800/70">
                        <span class="text-slate-400 font-semibold">${st === 'rejected_by_company' ? (currentLang === 'ru' ? '❌ Причина отказа:' : '❌ Rejection reason:') : (currentLang === 'ru' ? '💬 Фидбек / этап:' : '💬 Feedback / stage:')}</span>
                        <div class="text-slate-200 mt-0.5 whitespace-pre-wrap break-words">${escapeHtml(rsn)}</div>
                      </div>
                    ` : ''}
                    ${notes ? `
                      <div class="bg-slate-950/60 rounded px-2.5 py-1.5 border border-slate-800/70">
                        <span class="text-slate-400 font-semibold">📝 ${currentLang === 'ru' ? 'Личные заметки:' : 'Personal notes:'}</span>
                        <div class="text-slate-200 mt-0.5 whitespace-pre-wrap break-words">${escapeHtml(notes)}</div>
                      </div>
                    ` : ''}
                    ${recruiter ? `
                      <div class="bg-slate-950/60 rounded px-2.5 py-1.5 border border-slate-800/70 ${(!rsn || !notes) ? '' : 'sm:col-span-2'}">
                        <span class="text-slate-400 font-semibold">👤 ${currentLang === 'ru' ? 'Рекрутер:' : 'Recruiter:'}</span>
                        <span class="text-slate-200 ml-1 whitespace-pre-wrap break-words">${escapeHtml(recruiter)}</span>
                      </div>
                    ` : ''}
                  </div>
                ` : ''}

                ${timelineHtml ? `
                  <div class="flex flex-wrap items-center gap-0.5 pt-1 border-t border-slate-800/50 text-[11px]">
                    <span class="text-slate-500 mr-1.5">🕒</span>
                    ${timelineHtml}
                  </div>
                ` : ''}
              </div>
            `;
          })() : ''}

          ${job.rejection_source === 'user' ? `
            <div class="mt-3 text-xs text-rose-200 bg-rose-950/40 border border-rose-800/60 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="text-sm">${job.user_status === 'hidden' ? '🗑️' : '❌'}</span>
                <div>
                  <strong>${job.user_status === 'hidden' ? (t('user_hidden_reason') || 'Скрыто в корзину') : (t('user_reject_reason_label') + ':')}</strong>
                  ${job.user_status !== 'hidden' ? `<span>${escapeHtml(job.user_reject_reason || 'Без указания причины')}</span>` : ''}
                </div>
              </div>
              <div class="flex items-center gap-2">
                ${job.user_status !== 'hidden' ? `
                  <button onclick="openRejectJobModal('${escapeJsArg(job.job_id)}', '${escapeJsArg(job.company)}', '${escapeJsArg(job.title)}', '${escapeJsArg(job.user_reject_reason || '')}')" class="text-xs text-rose-400 hover:text-rose-200 underline whitespace-nowrap">
                    ${t('btn_edit_reason')}
                  </button>
                ` : ''}
                <button onclick="setJobStatus('${escapeJsArg(job.job_id)}', 'new')" class="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs transition">
                  ${t('btn_return_new')}
                </button>
              </div>
            </div>
          ` : (job.rejection_source === 'auto' ? `
            <div class="mt-3 text-xs text-amber-200 bg-amber-950/40 border border-amber-800/60 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="text-sm">🤖</span>
                <div>
                  <strong>${currentLang === 'ru' ? 'Отсеяно фильтром / ИИ:' : 'Auto-filtered by:'}</strong>
                  <span>${escapeHtml(job.rejection_reason_display || job.reject_reason || 'Не соответствует критериям')}</span>
                </div>
              </div>
              <button onclick="restoreAutoRejectedJob('${escapeJsArg(job.job_id)}')" class="px-2.5 py-1 rounded bg-emerald-900/70 hover:bg-emerald-800 text-emerald-200 border border-emerald-700 text-xs font-medium transition" title="${currentLang === 'ru' ? 'Одобрить и вернуть в активный список (сухой остаток)' : 'Approve and restore to active list'}">
                ${t('btn_restore_to_feed')}
              </button>
            </div>
          ` : (job.user_status === 'saved' ? `
            <div class="mt-3 text-xs text-emerald-200 bg-emerald-950/40 border border-emerald-800/60 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="text-sm">⭐</span>
                <div>
                  <strong>${currentLang === 'ru' ? 'Восстановлено вами вручную' : 'Manually restored to active list'}</strong>
                </div>
              </div>
              <button onclick="setJobStatus('${escapeJsArg(job.job_id)}', 'new')" class="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs transition">
                ${t('btn_return_new')}
              </button>
            </div>
          ` : ''))}

          ${fitSummary ? `
            <div class="mt-3 text-sm text-indigo-200 bg-indigo-950/40 border border-indigo-800/50 rounded-lg px-3 py-2">
              <strong>${t('fit_summary_label')}</strong> ${escapeHtml(fitSummary)}
            </div>
          ` : ''}

          <!-- Совпавшие и недостающие навыки -->
          ${(matched.length > 0 || missing.length > 0) ? `
            <div class="mt-3 space-y-1.5 text-xs">
              ${matched.length > 0 ? `
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="text-slate-400 font-medium">✅ ${currentLang === 'ru' ? 'Совпало' : 'Matched'} (${matched.length}):</span>
                  ${matched.map(s => `<span class="px-2 py-0.5 rounded chip-match font-mono">${escapeHtml(s)}</span>`).join('')}
                </div>
              ` : ''}
              ${missing.length > 0 ? `
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="text-slate-400 font-medium">⚠️ ${currentLang === 'ru' ? 'Не указано в резюме' : 'Missing from CV'} (${missing.length}):</span>
                  ${missing.map(s => `<span class="px-2 py-0.5 rounded chip-miss font-mono">${escapeHtml(s)}</span>`).join('')}
                </div>
              ` : ''}
            </div>
          ` : ''}

          ${breakdown ? `
            <div class="mt-2 text-xs text-slate-400 italic">
              📊 ${currentLang === 'ru' ? 'Скоринг детали:' : 'Score breakdown:'} ${escapeHtml(breakdown)}
            </div>
          ` : ''}

          ${(locRestrictions || remoteDetail) ? `
            <div class="mt-2 text-xs text-slate-300 bg-slate-900/70 rounded-lg px-3 py-1.5 border border-slate-800">
              📍 <strong>Условия локации / Remote:</strong>
              ${locRestrictions ? `Ограничения: <span class="text-amber-300">${escapeHtml(locRestrictions)}</span>` : ''}
              ${remoteDetail ? ` • Формат: <span class="text-emerald-300">${escapeHtml(remoteDetail)}</span>` : ''}
            </div>
          ` : ''}

          <!-- Структурированная выжимка из JobEnrichment -->
          ${(responsibilities.length > 0 || requirements.length > 0) ? `
            <div class="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-800 text-xs text-slate-300">
              ${responsibilities.length > 0 ? `
                <div>
                  <h4 class="font-semibold text-slate-200 mb-1">🛠️ Чем предстоит заниматься:</h4>
                  <ul class="list-disc list-inside space-y-0.5 text-slate-400">
                    ${responsibilities.map(r => `<li>${escapeHtml(r)}</li>`).join('')}
                  </ul>
                </div>
              ` : ''}
              ${requirements.length > 0 ? `
                <div>
                  <h4 class="font-semibold text-slate-200 mb-1">📋 Ключевые требования:</h4>
                  <ul class="list-disc list-inside space-y-0.5 text-slate-400">
                    ${requirements.map(r => `<li>${escapeHtml(r)}</li>`).join('')}
                  </ul>
                </div>
              ` : ''}
            </div>
          ` : ''}

          <!-- Спойлер с полным текстом описания -->
          ${(job.description || job.has_description) ? `
            <details class="mt-3 pt-2 border-t border-slate-800/60 text-xs"
              ${job.description ? 'data-loaded="1"' : `ontoggle="loadJobDescriptionOnToggle(this, '${escapeJsArg(job.job_id)}')"`}>
              <summary class="cursor-pointer text-slate-400 hover:text-slate-200 select-none">
                📄 Показать оригинальный текст вакансии
              </summary>
              <pre class="mt-2 p-3 rounded-lg bg-slate-950 text-slate-300 whitespace-pre-wrap font-sans leading-relaxed max-h-96 overflow-y-auto">${job.description ? escapeHtml(job.description) : 'Загрузка текста вакансии...'}</pre>
            </details>
          ` : ''}
        </article>
      `;
    }

    let cachedJobs = [];
    let cachedStats = {};

    let rejectedSubtab = 'all'; // 'all' | 'user' | 'auto'
    let rejectedReasonFilter = null;
    let rejectedCategoryFilter = null;

    function setRejectedSubtab(subtab) {
      rejectedSubtab = subtab;
      rejectedReasonFilter = null;
      rejectedCategoryFilter = null;
      renderJobsList();
    }

    function setRejectedReasonFilter(reason) {
      rejectedReasonFilter = (rejectedReasonFilter === reason) ? null : reason;
      renderJobsList();
    }

    function setRejectedCategoryFilter(category) {
      rejectedCategoryFilter = (rejectedCategoryFilter === category) ? null : category;
      renderJobsList();
    }

    async function restoreAutoRejectedJob(jobId) {
      await setJobStatus(jobId, 'saved');
      showToast(t('toast_job_restored'));
    }

    function renderRejectedFilterBar() {
      const bar = document.getElementById('rejectedFilterBar');
      if (!bar) return;

      const userJobs = (cachedJobs || []).filter(j => j.rejection_source === 'user');
      const autoJobs = (cachedJobs || []).filter(j => j.rejection_source === 'auto');

      const cntAll = document.getElementById('cntSubtabAll');
      const cntUser = document.getElementById('cntSubtabUser');
      const cntAuto = document.getElementById('cntSubtabAuto');
      if (cntAll) cntAll.textContent = (cachedJobs || []).length;
      if (cntUser) cntUser.textContent = userJobs.length;
      if (cntAuto) cntAuto.textContent = autoJobs.length;

      const allBtn = document.getElementById('btnSubtabAll');
      const userBtn = document.getElementById('btnSubtabUser');
      const autoBtn = document.getElementById('btnSubtabAuto');
      const activeBtnClass = 'px-3 py-1.5 rounded-lg text-xs font-semibold transition bg-indigo-600 text-white shadow';
      const inactiveBtnClass = 'px-3 py-1.5 rounded-lg text-xs font-medium transition bg-slate-800 text-slate-300 hover:bg-slate-700';
      if (allBtn) allBtn.className = (rejectedSubtab === 'all') ? activeBtnClass : inactiveBtnClass;
      if (userBtn) userBtn.className = (rejectedSubtab === 'user') ? activeBtnClass : inactiveBtnClass;
      if (autoBtn) autoBtn.className = (rejectedSubtab === 'auto') ? activeBtnClass : inactiveBtnClass;

      const userWrap = document.getElementById('rejectedUserReasonsWrap');
      const autoWrap = document.getElementById('rejectedAutoCategoriesWrap');

      if (rejectedSubtab === 'user') {
        userWrap?.classList.remove('hidden');
        autoWrap?.classList.add('hidden');
      } else if (rejectedSubtab === 'auto') {
        userWrap?.classList.add('hidden');
        autoWrap?.classList.remove('hidden');
      } else {
        userWrap?.classList.remove('hidden');
        autoWrap?.classList.remove('hidden');
      }

      // Причины, указанные пользователем
      const userChipsContainer = document.getElementById('rejectedUserReasonsChips');
      if (userChipsContainer) {
        const reasonCounts = {};
        userJobs.forEach(j => {
          const r = j.rejection_reason_display || (j.user_status === 'hidden' ? (t('user_hidden_reason') || 'Скрыто в корзину') : 'Без указания причины');
          reasonCounts[r] = (reasonCounts[r] || 0) + 1;
        });

        const activeChipClass = 'px-2.5 py-1 rounded-md text-xs font-semibold bg-rose-600 text-white shadow cursor-pointer transition';
        const inactiveChipClass = 'px-2.5 py-1 rounded-md text-xs font-medium bg-slate-900 border border-slate-700 hover:border-slate-500 text-slate-300 cursor-pointer transition';

        let html = `
          <button onclick="setRejectedReasonFilter(null)" class="${!rejectedReasonFilter ? activeChipClass : inactiveChipClass}">
            ${t('all_reasons_chip')} (${userJobs.length})
          </button>
        `;

        Object.entries(reasonCounts)
          .sort((a, b) => b[1] - a[1])
          .forEach(([reason, count]) => {
            const isAct = rejectedReasonFilter === reason;
            html += `
              <button onclick="setRejectedReasonFilter('${escapeJsArg(reason)}')" class="${isAct ? activeChipClass : inactiveChipClass}">
                ${escapeHtml(reason)} <span class="opacity-80 font-mono">(${count})</span>
              </button>
            `;
          });
        userChipsContainer.innerHTML = html;
      }

      // Категории автоматического отсева
      const autoChipsContainer = document.getElementById('rejectedAutoCategoriesChips');
      if (autoChipsContainer) {
        const catCounts = {};
        autoJobs.forEach(j => {
          const c = j.rejection_category || 'other';
          catCounts[c] = (catCounts[c] || 0) + 1;
        });

        const activeCatClass = 'px-2.5 py-1 rounded-md text-xs font-semibold bg-indigo-600 text-white shadow cursor-pointer transition';
        const inactiveCatClass = 'px-2.5 py-1 rounded-md text-xs font-medium bg-slate-900 border border-slate-700 hover:border-slate-500 text-slate-300 cursor-pointer transition';

        let html = `
          <button onclick="setRejectedCategoryFilter(null)" class="${!rejectedCategoryFilter ? activeCatClass : inactiveCatClass}">
            ${t('all_categories_chip')} (${autoJobs.length})
          </button>
        `;

        Object.entries(catCounts)
          .sort((a, b) => b[1] - a[1])
          .forEach(([cat, count]) => {
            const isAct = rejectedCategoryFilter === cat;
            const catTitle = t('cat_' + cat) || cat;
            html += `
              <button onclick="setRejectedCategoryFilter('${escapeJsArg(cat)}')" class="${isAct ? activeCatClass : inactiveCatClass}">
                ${escapeHtml(catTitle)} <span class="opacity-80 font-mono">(${count})</span>
              </button>
            `;
          });
        autoChipsContainer.innerHTML = html;
      }
    }

    let appliedStageFilter = 'all'; // 'all' | 'applied' | 'confirmed' | 'interview' | 'rejected_by_company'
    let appliedCompanyReasonFilter = null;

    function setAppliedStageFilter(stage) {
      appliedStageFilter = stage;
      appliedCompanyReasonFilter = null;
      renderJobsList();
    }

    function setAppliedCompanyReasonFilter(reason) {
      appliedCompanyReasonFilter = (appliedCompanyReasonFilter === reason) ? null : reason;
      renderJobsList();
    }

    const ACTIVE_INTERVIEW_STAGE_SET = new Set([
      'ai_interview',
      'hr_interview',
      'interview',
      'test_task',
      'tech_interview',
      'final_interview',
    ]);

    const APP_STAGE_ORDER = [
      'applied',
      'confirmed',
      'ai_interview',
      'hr_interview',
      'test_task',
      'tech_interview',
      'final_interview',
      'offer',
      'no_response',
      'rejected_by_company',
    ];

    function getAppStageMeta(stage) {
      const ru = currentLang === 'ru';
      const map = {
        applied: {
          icon: '⏳',
          label: ru ? 'Отправлено • Ждём' : 'Applied • Waiting',
          shortLabel: ru ? 'Отправлено' : 'Applied',
          boxClass: 'bg-slate-900/80 border-slate-700/80 text-slate-300',
          badgeClass: 'bg-slate-800 text-slate-300 border-slate-700',
          modalActive: 'border-indigo-500 bg-indigo-950/80 text-white font-semibold',
        },
        confirmed: {
          icon: '📩',
          label: ru ? 'Подтверждено / Просмотрено' : 'Confirmed / Viewed',
          shortLabel: ru ? 'Подтверждено' : 'Confirmed',
          boxClass: 'bg-sky-950/35 border-sky-700/60 text-sky-200',
          badgeClass: 'bg-sky-900/80 text-sky-200 border-sky-600',
          modalActive: 'border-sky-500 bg-sky-950/80 text-sky-200 font-semibold',
        },
        ai_interview: {
          icon: '🤖',
          label: ru ? 'AI-интервью' : 'AI Interview',
          shortLabel: 'AI-интервью',
          boxClass: 'bg-violet-950/45 border-violet-600/70 text-violet-200',
          badgeClass: 'bg-violet-800/90 text-white border-violet-500 shadow',
          modalActive: 'border-violet-500 bg-violet-950/80 text-violet-200 font-semibold',
        },
        hr_interview: {
          icon: '📞',
          label: ru ? 'HR-скрининг' : 'HR Interview',
          shortLabel: 'HR',
          boxClass: 'bg-emerald-950/45 border-emerald-600/70 text-emerald-200',
          badgeClass: 'bg-emerald-800/90 text-white border-emerald-500 shadow',
          modalActive: 'border-emerald-500 bg-emerald-950/80 text-emerald-200 font-semibold',
        },
        interview: {
          icon: '🎤',
          label: ru ? 'Интервью' : 'Interview',
          shortLabel: ru ? 'Интервью' : 'Interview',
          boxClass: 'bg-emerald-950/45 border-emerald-600/70 text-emerald-200',
          badgeClass: 'bg-emerald-800/90 text-white border-emerald-500 shadow',
          modalActive: 'border-emerald-500 bg-emerald-950/80 text-emerald-200 font-semibold',
        },
        test_task: {
          icon: '💻',
          label: ru ? 'Тестовое задание' : 'Test Task',
          shortLabel: ru ? 'Тестовое' : 'Test Task',
          boxClass: 'bg-amber-950/40 border-amber-600/70 text-amber-200',
          badgeClass: 'bg-amber-800/90 text-white border-amber-500 shadow',
          modalActive: 'border-amber-500 bg-amber-950/80 text-amber-200 font-semibold',
        },
        tech_interview: {
          icon: '🛠',
          label: ru ? 'Техническое интервью' : 'Technical Interview',
          shortLabel: ru ? 'Техническое' : 'Tech',
          boxClass: 'bg-cyan-950/45 border-cyan-600/70 text-cyan-200',
          badgeClass: 'bg-cyan-800/90 text-white border-cyan-500 shadow',
          modalActive: 'border-cyan-500 bg-cyan-950/80 text-cyan-200 font-semibold',
        },
        final_interview: {
          icon: '🎯',
          label: ru ? 'Финальное интервью' : 'Final Interview',
          shortLabel: ru ? 'Финал' : 'Final',
          boxClass: 'bg-teal-950/50 border-teal-500/80 text-teal-200',
          badgeClass: 'bg-teal-700 text-white border-teal-400 shadow',
          modalActive: 'border-teal-400 bg-teal-950/80 text-teal-200 font-semibold',
        },
        offer: {
          icon: '🎉',
          label: ru ? 'Оффер!' : 'Offer!',
          shortLabel: ru ? 'Оффер' : 'Offer',
          boxClass: 'bg-amber-900/35 border-amber-400/80 text-amber-100',
          badgeClass: 'bg-amber-600 text-white border-amber-300 shadow font-bold',
          modalActive: 'border-amber-400 bg-amber-900/80 text-amber-100 font-semibold',
        },
        no_response: {
          icon: '👻',
          label: ru ? 'Нет ответа' : 'No Response',
          shortLabel: ru ? 'Нет ответа' : 'No Response',
          boxClass: 'bg-slate-900/60 border-slate-700/60 text-slate-400',
          badgeClass: 'bg-slate-800 text-slate-400 border-slate-700',
          modalActive: 'border-slate-500 bg-slate-800 text-slate-200 font-semibold',
        },
        rejected_by_company: {
          icon: '❌',
          label: ru ? 'Отказ компании' : 'Rejected',
          shortLabel: ru ? 'Отказ' : 'Rejected',
          boxClass: 'bg-rose-950/45 border-rose-700/70 text-rose-200',
          badgeClass: 'bg-rose-900/80 text-rose-200 border-rose-600',
          modalActive: 'border-rose-500 bg-rose-950/80 text-rose-200 font-semibold',
        },
      };
      return map[stage] || map.applied;
    }

    function formatShortDate(isoStr) {
      if (!isoStr) return '';
      const d = new Date(isoStr.length === 10 ? isoStr + 'T00:00:00' : isoStr);
      if (isNaN(d.getTime())) return String(isoStr).slice(0, 10);
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yyyy = d.getFullYear();
      return `${dd}.${mm}.${yyyy}`;
    }

    function formatDaysAgoLabel(isoStr) {
      if (!isoStr) return '';
      const d = new Date(isoStr.length === 10 ? isoStr + 'T00:00:00' : isoStr);
      if (isNaN(d.getTime())) return '';
      const diffDays = Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays <= 0) return currentLang === 'ru' ? 'сегодня' : 'today';
      if (diffDays === 1) return currentLang === 'ru' ? '1 дн. назад' : '1d ago';
      return currentLang === 'ru' ? `${diffDays} дн. назад` : `${diffDays}d ago`;
    }

    function renderAppliedTrackerBar() {
      const bar = document.getElementById('appliedTrackerBar');
      if (!bar) return;

      const allJobs = cachedJobs || [];
      const waitingJobs = allJobs.filter(j => (j.application_stage || 'applied') === 'applied');
      const confirmedJobs = allJobs.filter(j => j.application_stage === 'confirmed');
      const interviewJobs = allJobs.filter(j => ACTIVE_INTERVIEW_STAGE_SET.has(j.application_stage));
      const offerJobs = allJobs.filter(j => j.application_stage === 'offer');
      const noResponseJobs = allJobs.filter(j => j.application_stage === 'no_response');
      const rejectedJobs = allJobs.filter(j => j.application_stage === 'rejected_by_company');
      const followUpJobs = allJobs.filter(j => {
        const st = j.application_stage || 'applied';
        if (st === 'rejected_by_company' || st === 'offer') return false;
        const fu = getEffectiveFollowUp(j);
        return Boolean(fu && fu.date);
      });

      const setCnt = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      };
      setCnt('cntAppliedAll', allJobs.length);
      setCnt('cntAppliedWaiting', waitingJobs.length);
      setCnt('cntAppliedConfirmed', confirmedJobs.length);
      setCnt('cntAppliedInterview', interviewJobs.length);
      setCnt('cntAppliedOffer', offerJobs.length);
      setCnt('cntAppliedNoResponse', noResponseJobs.length);
      setCnt('cntAppliedRejected', rejectedJobs.length);
      setCnt('cntAppliedFollowUp', followUpJobs.length);

      const isInterviewGroupActive = appliedStageFilter === 'active_interviews' || ACTIVE_INTERVIEW_STAGE_SET.has(appliedStageFilter);
      const btnMap = {
        all: { id: 'btnAppliedStageAll', active: 'px-2.5 py-1.5 rounded-lg text-xs font-semibold transition bg-indigo-600 text-white shadow', inactive: 'px-2.5 py-1.5 rounded-lg text-xs font-medium transition bg-slate-800 text-slate-300 hover:bg-slate-700' },
        applied: { id: 'btnAppliedStageWaiting', active: 'px-2.5 py-1.5 rounded-lg text-xs font-semibold transition bg-slate-600 text-white shadow', inactive: 'px-2.5 py-1.5 rounded-lg text-xs font-medium transition bg-slate-800 text-slate-300 hover:bg-slate-700' },
        confirmed: { id: 'btnAppliedStageConfirmed', active: 'px-2.5 py-1.5 rounded-lg text-xs font-semibold transition bg-sky-600 text-white shadow', inactive: 'px-2.5 py-1.5 rounded-lg text-xs font-medium transition bg-slate-800 text-sky-300 hover:bg-slate-700' },
        active_interviews: { id: 'btnAppliedStageInterview', active: 'px-2.5 py-1.5 rounded-lg text-xs font-semibold transition bg-emerald-600 text-white shadow', inactive: 'px-2.5 py-1.5 rounded-lg text-xs font-medium transition bg-slate-800 text-emerald-300 hover:bg-slate-700' },
        offer: { id: 'btnAppliedStageOffer', active: 'px-2.5 py-1.5 rounded-lg text-xs font-semibold transition bg-amber-600 text-white shadow', inactive: 'px-2.5 py-1.5 rounded-lg text-xs font-medium transition bg-slate-800 text-amber-300 hover:bg-slate-700' },
        no_response: { id: 'btnAppliedStageNoResponse', active: 'px-2.5 py-1.5 rounded-lg text-xs font-semibold transition bg-slate-600 text-white shadow', inactive: 'px-2.5 py-1.5 rounded-lg text-xs font-medium transition bg-slate-800 text-slate-400 hover:bg-slate-700' },
        rejected_by_company: { id: 'btnAppliedStageRejected', active: 'px-2.5 py-1.5 rounded-lg text-xs font-semibold transition bg-rose-600 text-white shadow', inactive: 'px-2.5 py-1.5 rounded-lg text-xs font-medium transition bg-slate-800 text-rose-300 hover:bg-slate-700' },
        follow_up: { id: 'btnAppliedStageFollowUp', active: 'px-2.5 py-1.5 rounded-lg text-xs font-semibold transition bg-amber-600 text-white shadow border border-amber-500', inactive: 'px-2.5 py-1.5 rounded-lg text-xs font-medium transition bg-amber-950/60 text-amber-300 hover:bg-amber-900/60 border border-amber-700/60' },
      };

      Object.entries(btnMap).forEach(([stageKey, cfg]) => {
        const el = document.getElementById(cfg.id);
        const isActive = (stageKey === 'active_interviews') ? isInterviewGroupActive : (appliedStageFilter === stageKey);
        if (el) el.className = isActive ? cfg.active : cfg.inactive;
      });

      // Подфильтры по этапам интервью
      const subWrap = document.getElementById('appliedInterviewSubStagesWrap');
      const subChips = document.getElementById('appliedInterviewSubStagesChips');
      if (subWrap && subChips) {
        if (interviewJobs.length > 0 && (appliedStageFilter === 'all' || isInterviewGroupActive)) {
          subWrap.classList.remove('hidden');
          const subDefs = [
            { key: 'ai_interview', icon: '🤖', label: currentLang === 'ru' ? 'AI-интервью' : 'AI Interview' },
            { key: 'hr_interview', icon: '📞', label: currentLang === 'ru' ? 'HR-скрининг' : 'HR' },
            { key: 'test_task', icon: '💻', label: currentLang === 'ru' ? 'Тестовое' : 'Test Task' },
            { key: 'tech_interview', icon: '🛠', label: currentLang === 'ru' ? 'Техническое' : 'Tech' },
            { key: 'final_interview', icon: '🎯', label: currentLang === 'ru' ? 'Финал' : 'Final' },
          ];
          const activeChip = 'px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-600 text-white shadow cursor-pointer transition';
          const inactiveChip = 'px-2.5 py-1 rounded-md text-xs font-medium bg-slate-900 border border-slate-700 hover:border-slate-500 text-emerald-200 cursor-pointer transition';
          let html = `
            <span class="text-[11px] text-slate-400 mr-1">${currentLang === 'ru' ? 'Этапы интервью:' : 'Interview stages:'}</span>
            <button onclick="setAppliedStageFilter('active_interviews')" class="${appliedStageFilter === 'active_interviews' ? activeChip : inactiveChip}">
              ${currentLang === 'ru' ? 'Все интервью' : 'All interviews'} (${interviewJobs.length})
            </button>
          `;
          subDefs.forEach(sd => {
            const cnt = allJobs.filter(j => j.application_stage === sd.key || (sd.key === 'hr_interview' && j.application_stage === 'interview')).length;
            if (cnt > 0 || appliedStageFilter === sd.key) {
              html += `
                <button onclick="setAppliedStageFilter('${sd.key}')" class="${appliedStageFilter === sd.key ? activeChip : inactiveChip}">
                  ${sd.icon} ${sd.label} <span class="opacity-80 font-mono">(${cnt})</span>
                </button>
              `;
            }
          });
          subChips.innerHTML = html;
        } else {
          subWrap.classList.add('hidden');
        }
      }

      const reasonsWrap = document.getElementById('appliedCompanyReasonsWrap');
      const reasonsChips = document.getElementById('appliedCompanyReasonsChips');
      if (reasonsWrap && reasonsChips) {
        if (rejectedJobs.length > 0 && (appliedStageFilter === 'all' || appliedStageFilter === 'rejected_by_company')) {
          reasonsWrap.classList.remove('hidden');
          const reasonCounts = {};
          rejectedJobs.forEach(j => {
            const r = (j.company_reject_reason || (currentLang === 'ru' ? 'Без указания причины в письме' : 'No specific reason stated')).trim();
            reasonCounts[r] = (reasonCounts[r] || 0) + 1;
          });

          const activeChip = 'px-2.5 py-1 rounded-md text-xs font-semibold bg-rose-600 text-white shadow cursor-pointer transition';
          const inactiveChip = 'px-2.5 py-1 rounded-md text-xs font-medium bg-slate-900 border border-slate-700 hover:border-slate-500 text-rose-200 cursor-pointer transition';

          let html = `
            <button onclick="setAppliedCompanyReasonFilter(null)" class="${!appliedCompanyReasonFilter ? activeChip : inactiveChip}">
              ${t('all_reasons_chip')} (${rejectedJobs.length})
            </button>
          `;
          Object.entries(reasonCounts)
            .sort((a, b) => b[1] - a[1])
            .forEach(([reason, cnt]) => {
              const isAct = appliedCompanyReasonFilter === reason;
              html += `
                <button onclick="setAppliedCompanyReasonFilter('${escapeJsArg(reason)}')" class="${isAct ? activeChip : inactiveChip}">
                  ${escapeHtml(reason)} <span class="opacity-80 font-mono">(${cnt})</span>
                </button>
              `;
            });
          reasonsChips.innerHTML = html;
        } else {
          reasonsWrap.classList.add('hidden');
        }
      }
    }

    function renderJobsList() {
      const container = document.getElementById('jobsList');
      if (!container) return;

      if (currentTab === 'rejected') {
        renderRejectedFilterBar();
      } else if (currentTab === 'applied') {
        renderAppliedTrackerBar();
      }

      let jobsToRender = cachedJobs || [];
      if (currentTab === 'applied') {
        if (appliedStageFilter === 'follow_up') {
          jobsToRender = jobsToRender
            .filter(j => {
              const st = j.application_stage || 'applied';
              if (st === 'rejected_by_company' || st === 'offer') return false;
              const fu = getEffectiveFollowUp(j);
              return Boolean(fu && fu.date);
            })
            .slice()
            .sort((a, b) => {
              const da = (getEffectiveFollowUp(a)?.date) || '9999-12-31';
              const db = (getEffectiveFollowUp(b)?.date) || '9999-12-31';
              return da.localeCompare(db);
            });
        } else if (appliedStageFilter === 'active_interviews') {
          jobsToRender = jobsToRender.filter(j => ACTIVE_INTERVIEW_STAGE_SET.has(j.application_stage));
        } else if (appliedStageFilter === 'hr_interview') {
          jobsToRender = jobsToRender.filter(j => j.application_stage === 'hr_interview' || j.application_stage === 'interview');
        } else if (appliedStageFilter !== 'all') {
          jobsToRender = jobsToRender.filter(j => (j.application_stage || 'applied') === appliedStageFilter);
        }
        if (appliedCompanyReasonFilter) {
          jobsToRender = jobsToRender.filter(j => {
            if (j.application_stage !== 'rejected_by_company') return false;
            const r = (j.company_reject_reason || (currentLang === 'ru' ? 'Без указания причины в письме' : 'No specific reason stated')).trim();
            return r === appliedCompanyReasonFilter;
          });
        }
        const tipEl = document.getElementById('appliedActiveFilterTip');
        if (tipEl) {
          tipEl.textContent = `${currentLang === 'ru' ? 'Показано' : 'Showing'}: ${jobsToRender.length} ${currentLang === 'ru' ? 'из' : 'of'} ${(cachedJobs || []).length}`;
        }
      } else if (currentTab === 'rejected') {
        if (rejectedSubtab === 'user') {
          jobsToRender = jobsToRender.filter(j => j.rejection_source === 'user');
        } else if (rejectedSubtab === 'auto') {
          jobsToRender = jobsToRender.filter(j => j.rejection_source === 'auto');
        }

        if (rejectedReasonFilter) {
          jobsToRender = jobsToRender.filter(j => {
            const r = j.rejection_reason_display || (j.user_status === 'hidden' ? (t('user_hidden_reason') || 'Скрыто в корзину') : 'Без указания причины');
            return r === rejectedReasonFilter;
          });
        }
        if (rejectedCategoryFilter) {
          jobsToRender = jobsToRender.filter(j => (j.rejection_category || 'other') === rejectedCategoryFilter);
        }

        const tipEl = document.getElementById('rejectedActiveFilterTip');
        if (tipEl) {
          const filterDesc = rejectedReasonFilter ? ` • ${currentLang === 'ru' ? 'Причина' : 'Reason'}: «${rejectedReasonFilter}»` : (rejectedCategoryFilter ? ` • ${currentLang === 'ru' ? 'Категория' : 'Category'}: «${t('cat_' + rejectedCategoryFilter) || rejectedCategoryFilter}»` : '');
          tipEl.textContent = `${currentLang === 'ru' ? 'Показано' : 'Showing'}: ${jobsToRender.length} ${currentLang === 'ru' ? 'из' : 'of'} ${(cachedJobs || []).length}${filterDesc}`;
        }
      }

      if (!jobsToRender || jobsToRender.length === 0) {
        const pendingCount = cachedStats.pending_llm || 0;
        const noJobsText = (currentLang === 'ru') ? 'В этой выборке пока нет вакансий.' : 'No vacancies in this view yet.';
        const pendingTip = (currentLang === 'ru')
          ? `В базе есть ${pendingCount} скачанных вакансий, ожидающих ИИ-разбора — нажми кнопку <strong>«🧠 Только ИИ»</strong> выше!`
          : `There are ${pendingCount} scraped vacancies awaiting AI analysis in DB — click <strong>«🧠 AI Only»</strong> above!`;
        container.innerHTML = `
          <div class="card rounded-xl p-10 text-center text-slate-400">
            <p class="text-base">${noJobsText}</p>
            ${pendingCount > 0 ? `<p class="text-xs mt-2 text-indigo-400">${pendingTip}</p>` : ''}
          </div>
        `;
        return;
      }
      container.innerHTML = jobsToRender.map(renderJobCard).join('');
    }

    async function loadJobs() {
      try {
        const res = await fetch(`/api/jobs?tab=${encodeURIComponent(currentTab)}`);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        const s = data.stats || {};
        cachedStats = s;
        cachedJobs = data.jobs || [];

        const setTxt = (id, val) => {
          const el = document.getElementById(id);
          if (el) el.textContent = val;
        };

        setTxt('cntTotal', s.total_in_db || 0);
        setTxt('cntTop', s.top_match || 0);
        setTxt('cntGood', s.good_match || 0);
        setTxt('cntFair', s.fair_match || 0);
        setTxt('cntPending', s.pending_llm || 0);
        setTxt('cntApplied', s.applied || 0);
        setTxt('cntRejected', s.rejected || 0);
        if (s.bad_boards_count !== undefined) {
          setTxt('cntBadBoards', s.bad_boards_count);
        }
        if (data.last_opened_job) {
          cachedLastOpenedJob = data.last_opened_job;
          updateLastOpenedBanner(cachedLastOpenedJob);
        }

        renderJobsList();
      } catch (err) {
        console.error('Failed to load jobs:', err);
      }
    }

    let cachedSkillsMatrix = { categories: [], skills: [] };

    async function loadSkillsMatrix() {
      try {
        const res = await fetch('/api/skills/matrix');
        if (!res.ok) throw new Error('Ошибка загрузки матрицы');
        cachedSkillsMatrix = await res.json();
        const cntEl = document.getElementById('cntSkills');
        if (cntEl) cntEl.textContent = (cachedSkillsMatrix.skills || []).length;
        renderSkillsMatrix(cachedSkillsMatrix);
      } catch (err) {
        showToast('Ошибка загрузки матрицы навыков: ' + err.message);
      }
    }

    function renderSkillsMatrix(data) {
      const container = document.getElementById('skillsCategoriesContainer');
      if (!container) return;
      const categories = data.categories || [];
      const skills = data.skills || [];

      const skillsByCat = {};
      skills.forEach(s => {
        if (!skillsByCat[s.category_id]) skillsByCat[s.category_id] = [];
        skillsByCat[s.category_id].push(s);
      });

      if (categories.length === 0) {
        container.innerHTML = `
          <div class="card rounded-xl p-8 text-center text-slate-400">
            ${t('empty_categories_notice')}
          </div>
        `;
        return;
      }

      container.innerHTML = categories.map(cat => {
        const catSkills = skillsByCat[cat.category_id] || [];
        const isPenalty = cat.multiplier < 0 || cat.max_points < 0;
        const badgeBorder = isPenalty ? 'border-red-800 bg-red-950/60 text-red-300' : 'border-indigo-800 bg-indigo-950/60 text-indigo-300';
        const ptsUnit = (currentLang === 'ru') ? 'б.' : 'pts';
        const yrsUnit = (currentLang === 'ru') ? 'л.' : 'yrs';

        return `
          <div class="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-2.5">
              <div class="flex flex-wrap items-center gap-2">
                <h3 class="text-sm font-bold text-white">${escapeHtml(cat.title)}</h3>
                <code class="text-[11px] px-1.5 py-0.5 rounded bg-slate-950 text-slate-400 font-mono">${escapeHtml(cat.category_id)}</code>
                <span class="text-xs px-2 py-0.5 rounded-full border ${badgeBorder}">
                  ${t('cat_multiplier_label')} <strong>${cat.multiplier}x</strong>
                </span>
                <span class="text-xs px-2 py-0.5 rounded-full border border-slate-700 bg-slate-800 text-slate-300">
                  ${t('cat_limit_label')} <strong>${cat.max_points} ${ptsUnit}</strong>
                </span>
                <span class="text-xs px-2 py-0.5 rounded-full bg-slate-800/60 text-slate-400">
                  ${t('cat_skills_count_label')} <strong>${catSkills.length}</strong>
                </span>
              </div>
              <div class="flex items-center gap-1.5">
                <button onclick="openSkillModal('${escapeHtml(cat.category_id)}')" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition" title="Add skill to this category">
                  ${t('btn_add_skill')}
                </button>
                <button onclick="openCategoryModal('${escapeHtml(cat.category_id)}')" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-medium transition" title="Edit category parameters">
                  ${t('btn_edit')}
                </button>
                <button onclick="deleteCategory('${escapeHtml(cat.category_id)}')" class="px-2.5 py-1 rounded-lg bg-red-950/70 hover:bg-red-900 text-red-300 border border-red-800/60 text-xs transition" title="Delete category with all skills">
                  🗑️
                </button>
              </div>
            </div>

            <!-- Таблица навыков категории -->
            ${catSkills.length === 0 ? `
              <div class="text-xs text-slate-500 italic py-2">${t('empty_category_notice')}</div>
            ` : `
              <div class="overflow-x-auto">
                <table class="w-full text-left text-xs">
                  <thead>
                    <tr class="text-slate-400 border-b border-slate-800 text-[11px] uppercase tracking-wider">
                      <th class="py-2 pr-3">${currentLang === 'ru' ? 'Навык' : 'Skill'}</th>
                      <th class="py-2 px-3 text-center" title="Experience in years">${currentLang === 'ru' ? 'Опыт (годы)' : 'Experience (yrs)'}</th>
                      <th class="py-2 px-3 text-center" title="Score points">${currentLang === 'ru' ? 'Баллы скоринга' : 'Score Points'}</th>
                      <th class="py-2 px-3 text-center">Primary</th>
                      <th class="py-2 px-3">${currentLang === 'ru' ? 'Синонимы / Алиасы' : 'Synonyms / Aliases'}</th>
                      <th class="py-2 pl-3 text-right">${currentLang === 'ru' ? 'Действия' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-800/50">
                    ${catSkills.map(s => {
                      const aliasesStr = (s.aliases || []).join(', ');
                      const ptsColor = s.weight_points > 0 ? 'text-emerald-400' : (s.weight_points < 0 ? 'text-red-400' : 'text-slate-400');
                      return `
                        <tr class="hover:bg-slate-800/40 transition">
                          <td class="py-2 pr-3 whitespace-nowrap">
                            <div class="font-semibold text-slate-200">${escapeHtml(s.name)}</div>
                            <code class="text-[10px] text-slate-500 font-mono">${escapeHtml(s.skill_id)}</code>
                          </td>
                          <td class="py-2 px-3 text-center whitespace-nowrap">
                            <div class="flex items-center justify-center gap-1">
                              <input type="number" step="0.5" min="0" max="40"
                                id="years_${escapeHtml(s.skill_id)}"
                                value="${s.years_experience}"
                                oninput="onSkillYearsChange('${escapeHtml(s.skill_id)}', ${cat.multiplier}, ${cat.max_points})"
                                class="w-16 px-2 py-1 bg-slate-950 border border-slate-700 rounded text-center text-xs text-white focus:outline-none focus:border-indigo-500 font-mono" />
                              <span class="text-slate-500 text-[11px]">${yrsUnit}</span>
                            </div>
                          </td>
                          <td class="py-2 px-3 text-center whitespace-nowrap">
                            <div class="flex items-center justify-center gap-1">
                              <input type="number" step="1"
                                id="points_${escapeHtml(s.skill_id)}"
                                value="${s.weight_points}"
                                class="w-16 px-2 py-1 bg-slate-950 border border-slate-700 rounded text-center text-xs font-bold ${ptsColor} focus:outline-none focus:border-indigo-500 font-mono" />
                              <span class="text-slate-500 text-[11px]">${ptsUnit}</span>
                            </div>
                          </td>
                          <td class="py-2 px-3 text-center whitespace-nowrap">
                            <input type="checkbox"
                              id="primary_${escapeHtml(s.skill_id)}"
                              ${s.is_primary ? 'checked' : ''}
                              class="rounded bg-slate-950 border-slate-700 text-indigo-600 focus:ring-0 cursor-pointer" />
                          </td>
                          <td class="py-2 px-3">
                            <input type="text"
                              id="aliases_${escapeHtml(s.skill_id)}"
                              value="${escapeHtml(aliasesStr)}"
                              class="w-full min-w-[200px] px-2.5 py-1 bg-slate-950 border border-slate-700 rounded text-xs text-slate-300 focus:outline-none focus:border-indigo-500" />
                          </td>
                          <td class="py-2 pl-3 text-right whitespace-nowrap">
                            <div class="flex items-center justify-end gap-1.5">
                              <button onclick="quickSaveSkill('${escapeHtml(s.skill_id)}', '${escapeHtml(cat.category_id)}', '${escapeHtml(s.name)}')"
                                class="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition shadow"
                                title="Сохранить изменения этого навыка">
                                💾
                              </button>
                              <button onclick="deleteSkillItem('${escapeHtml(s.skill_id)}')"
                                class="px-2 py-1 rounded bg-red-950/80 hover:bg-red-900 text-red-300 border border-red-800/60 text-xs transition"
                                title="Удалить навык">
                                🗑️
                              </button>
                            </div>
                          </td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            `}
          </div>
        `;
      }).join('');
    }

    function onSkillYearsChange(skillId, multiplier, maxPoints) {
      const yearsEl = document.getElementById('years_' + skillId);
      const pointsEl = document.getElementById('points_' + skillId);
      if (!yearsEl || !pointsEl) return;
      const years = parseFloat(yearsEl.value) || 0.0;
      let pts;
      if (multiplier < 0) {
        pts = maxPoints;
      } else {
        pts = Math.min(Math.round(years * multiplier), maxPoints);
      }
      pointsEl.value = pts;
      pointsEl.className = pointsEl.className.replace(/text-(emerald|red|slate)-400/g, '');
      pointsEl.classList.add(pts > 0 ? 'text-emerald-400' : (pts < 0 ? 'text-red-400' : 'text-slate-400'));
    }

    async function quickSaveSkill(skillId, categoryId, skillName) {
      const yearsEl = document.getElementById('years_' + skillId);
      const pointsEl = document.getElementById('points_' + skillId);
      const primaryEl = document.getElementById('primary_' + skillId);
      const aliasesEl = document.getElementById('aliases_' + skillId);

      const years = parseFloat(yearsEl ? yearsEl.value : 0) || 0.0;
      const points = parseInt(pointsEl ? pointsEl.value : 0, 10);
      const isPrimary = primaryEl ? primaryEl.checked : false;
      const aliasesRaw = aliasesEl ? aliasesEl.value : '';
      const aliases = aliasesRaw.split(',').map(a => a.trim()).filter(Boolean);

      try {
        const res = await fetch('/api/skills/item', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            skill_id: skillId,
            category_id: categoryId,
            name: skillName,
            years_experience: years,
            weight_points: points,
            is_primary: isPrimary,
            aliases: aliases
          })
        });
        if (!res.ok) throw new Error('Ошибка сервера');
        showToast(`✅ Навык «${skillName}» сохранен (${years} л. → ${points} б.)`);
        loadSkillsMatrix();
      } catch (err) {
        showToast('Ошибка сохранения навыка: ' + err.message);
      }
    }

    let isEditingCategory = false;

    function openCategoryModal(catId = null) {
      isEditingCategory = !!catId;
      const modal = document.getElementById('categoryModal');
      const titleEl = document.getElementById('categoryModalTitle');
      const idEl = document.getElementById('modalCatId');
      const nameEl = document.getElementById('modalCatTitle');
      const multEl = document.getElementById('modalCatMultiplier');
      const maxEl = document.getElementById('modalCatMaxPoints');
      const sortEl = document.getElementById('modalCatSortOrder');

      if (catId) {
        titleEl.textContent = '✏️ Редактирование категории';
        const cat = (cachedSkillsMatrix.categories || []).find(c => c.category_id === catId);
        if (cat) {
          idEl.value = cat.category_id;
          idEl.disabled = true;
          nameEl.value = cat.title;
          multEl.value = cat.multiplier;
          maxEl.value = cat.max_points;
          sortEl.value = cat.sort_order;
        }
      } else {
        titleEl.textContent = '➕ Добавление новой категории';
        idEl.value = '';
        idEl.disabled = false;
        nameEl.value = '';
        multEl.value = 2.0;
        maxEl.value = 20;
        sortEl.value = (cachedSkillsMatrix.categories || []).length + 1;
      }
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }

    function closeCategoryModal() {
      const modal = document.getElementById('categoryModal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    async function saveCategoryFromModal() {
      const id = document.getElementById('modalCatId').value.trim();
      const title = document.getElementById('modalCatTitle').value.trim();
      const mult = parseFloat(document.getElementById('modalCatMultiplier').value) || 2.0;
      const maxP = parseInt(document.getElementById('modalCatMaxPoints').value, 10) || 20;
      const sortOrder = parseInt(document.getElementById('modalCatSortOrder').value, 10) || 0;

      if (!id || !title) {
        showToast('Укажите ID и название категории');
        return;
      }

      try {
        const res = await fetch('/api/skills/category', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category_id: id,
            title: title,
            multiplier: mult,
            max_points: maxP,
            sort_order: sortOrder
          })
        });
        if (!res.ok) throw new Error('Ошибка сервера');
        closeCategoryModal();
        showToast(`✅ Категория «${title}» сохранена`);
        loadSkillsMatrix();
      } catch (err) {
        showToast('Ошибка сохранения: ' + err.message);
      }
    }

    async function deleteCategory(catId) {
      if (!confirm(`Удалить категорию «${catId}» и все входящие в неё навыки?`)) return;
      try {
        const res = await fetch(`/api/skills/category/${encodeURIComponent(catId)}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Ошибка при удалении');
        showToast(`Категория ${catId} удалена`);
        loadSkillsMatrix();
      } catch (err) {
        showToast('Ошибка: ' + err.message);
      }
    }

    function openSkillModal(catId = null, skillId = null) {
      const modal = document.getElementById('skillModal');
      const catSelect = document.getElementById('modalSkillCatSelect');
      const idEl = document.getElementById('modalSkillId');
      const nameEl = document.getElementById('modalSkillName');
      const yearsEl = document.getElementById('modalSkillYears');
      const pointsEl = document.getElementById('modalSkillPoints');
      const primEl = document.getElementById('modalSkillPrimary');
      const aliasesEl = document.getElementById('modalSkillAliases');

      catSelect.innerHTML = (cachedSkillsMatrix.categories || [])
        .map(c => `<option value="${escapeHtml(c.category_id)}">${escapeHtml(c.title)} (${c.multiplier}x, max ${c.max_points})</option>`)
        .join('');

      if (catId) catSelect.value = catId;

      idEl.value = '';
      idEl.disabled = false;
      nameEl.value = '';
      yearsEl.value = '2.0';
      primEl.checked = false;
      aliasesEl.value = '';
      onModalYearsInput();

      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }

    function closeSkillModal() {
      const modal = document.getElementById('skillModal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    function onModalCategoryChange() {
      onModalYearsInput();
    }

    function onModalYearsInput() {
      const catSelect = document.getElementById('modalSkillCatSelect');
      const yearsEl = document.getElementById('modalSkillYears');
      const pointsEl = document.getElementById('modalSkillPoints');
      const catId = catSelect.value;
      const cat = (cachedSkillsMatrix.categories || []).find(c => c.category_id === catId);
      const mult = cat ? cat.multiplier : 2.0;
      const maxP = cat ? cat.max_points : 20;
      const years = parseFloat(yearsEl.value) || 0;
      const pts = mult < 0 ? maxP : Math.min(Math.round(years * mult), maxP);
      pointsEl.value = pts;
    }

    async function saveSkillFromModal() {
      const catId = document.getElementById('modalSkillCatSelect').value;
      const skillId = document.getElementById('modalSkillId').value.trim();
      const name = document.getElementById('modalSkillName').value.trim();
      const years = parseFloat(document.getElementById('modalSkillYears').value) || 0;
      const points = parseInt(document.getElementById('modalSkillPoints').value, 10);
      const isPrimary = document.getElementById('modalSkillPrimary').checked;
      const aliases = document.getElementById('modalSkillAliases').value.split(',').map(s => s.trim()).filter(Boolean);

      if (!skillId || !name) {
        showToast('Укажите ID и название навыка');
        return;
      }

      try {
        const res = await fetch('/api/skills/item', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            skill_id: skillId,
            category_id: catId,
            name: name,
            years_experience: years,
            weight_points: points,
            is_primary: isPrimary,
            aliases: aliases
          })
        });
        if (!res.ok) throw new Error('Ошибка сервера');
        closeSkillModal();
        showToast(`✅ Навык «${name}» сохранен!`);
        loadSkillsMatrix();
      } catch (err) {
        showToast('Ошибка сохранения: ' + err.message);
      }
    }

    async function deleteSkillItem(skillId) {
      if (!confirm(`Удалить навык «${skillId}» из матрицы?`)) return;
      try {
        const res = await fetch(`/api/skills/item/${encodeURIComponent(skillId)}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Ошибка при удалении');
        showToast(`Навык ${skillId} удален`);
        loadSkillsMatrix();
      } catch (err) {
        showToast('Ошибка: ' + err.message);
      }
    }

    async function resetSkillsDefaults() {
      if (!confirm('Восстановить базовый набор категорий и навыков по умолчанию? Существующие категории и навыки будут дополнены базовыми.')) return;
      try {
        const res = await fetch('/api/skills/reset-defaults', { method: 'POST' });
        if (!res.ok) throw new Error('Ошибка при сбросе к базовым');
        const data = await res.json();
        showToast(`✅ Базовый набор восстановлен (${data.categories_count} категорий, ${data.skills_count} навыков)`);
        loadSkillsMatrix();
      } catch (err) {
        showToast('Ошибка: ' + err.message);
      }
    }

    let currentCvAnalysisData = null;

    async function handleCvPdfUpload(event) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;

      event.target.value = '';

      if (!file.name.toLowerCase().endsWith('.pdf')) {
        showToast('Пожалуйста, выберите файл с расширением .pdf');
        return;
      }

      const overlay = document.getElementById('cvLoadingOverlay');
      if (overlay) {
        overlay.classList.remove('hidden');
        overlay.classList.add('flex');
      }

      const formData = new FormData();
      formData.append('file', file);

      try {
        const res = await fetch('/api/candidate/upload-cv-pdf', {
          method: 'POST',
          body: formData
        });

        if (!res.ok) {
          let errMsg = `Ошибка сервера (${res.status})`;
          try {
            const errData = await res.json();
            if (typeof errData.detail === 'string') {
              errMsg = errData.detail;
            } else if (Array.isArray(errData.detail)) {
              errMsg = errData.detail.map(d => d.msg || JSON.stringify(d)).join(', ');
            } else if (errData.detail) {
              errMsg = JSON.stringify(errData.detail);
            }
          } catch (_) {
            try {
              const text = await res.text();
              if (text) errMsg = text.slice(0, 150);
            } catch (_) {}
          }
          throw new Error(errMsg);
        }

        const data = await res.json();
        currentCvAnalysisData = data;
        openCvAnalysisModal(data);
      } catch (err) {
        showToast('Ошибка разбора резюме: ' + err.message);
      } finally {
        if (overlay) {
          overlay.classList.add('hidden');
          overlay.classList.remove('flex');
        }
      }
    }

    function openCvAnalysisModal(data) {
      const modal = document.getElementById('cvAnalysisModal');
      document.getElementById('cvModalFileBadge').textContent = data.filename || 'PDF Resume';
      document.getElementById('cvModalSummaryText').textContent = data.candidate_summary || 'Резюме распознано успешно.';
      document.getElementById('cvModalStructuredText').value = data.structured_cv || '';

      const diff = data.skills_diff || [];
      document.getElementById('cvModalSkillsCount').textContent = diff.length;

      const newCnt = diff.filter(s => s.status === 'new').length;
      const updCnt = diff.filter(s => s.status === 'updated').length;
      const unchCnt = diff.filter(s => s.status === 'unchanged').length;

      document.getElementById('cvCntNew').textContent = newCnt;
      document.getElementById('cvCntUpdated').textContent = updCnt;
      document.getElementById('cvCntUnchanged').textContent = unchCnt;

      renderCvDiffTable(diff);

      switchCvModalTab('skills');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }

    function closeCvAnalysisModal() {
      const modal = document.getElementById('cvAnalysisModal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    function switchCvModalTab(tab) {
      const skillsTab = document.getElementById('cvModalTabSkills');
      const textTab = document.getElementById('cvModalTabText');
      const btnSkills = document.getElementById('cvTabBtnSkills');
      const btnText = document.getElementById('cvTabBtnText');

      if (tab === 'skills') {
        skillsTab.classList.remove('hidden');
        textTab.classList.add('hidden');
        btnSkills.className = 'px-3 py-1 rounded-lg text-xs font-semibold bg-indigo-600 text-white';
        btnText.className = 'px-3 py-1 rounded-lg text-xs font-semibold bg-slate-800 text-slate-400 hover:text-slate-200';
      } else {
        skillsTab.classList.add('hidden');
        textTab.classList.remove('hidden');
        btnSkills.className = 'px-3 py-1 rounded-lg text-xs font-semibold bg-slate-800 text-slate-400 hover:text-slate-200';
        btnText.className = 'px-3 py-1 rounded-lg text-xs font-semibold bg-indigo-600 text-white';
      }
    }

    function toggleSelectAllCvSkills(event) {
      const checked = event.target.checked;
      const tbody = document.getElementById('cvDiffTableBody');
      tbody.querySelectorAll('input[type="checkbox"].diff-chk').forEach(chk => {
        chk.checked = checked;
      });
    }

    function getCvAvailableCategories() {
      if (currentCvAnalysisData && Array.isArray(currentCvAnalysisData.available_categories) && currentCvAnalysisData.available_categories.length > 0) {
        return currentCvAnalysisData.available_categories;
      }
      if (cachedSkillsMatrix && Array.isArray(cachedSkillsMatrix.categories) && cachedSkillsMatrix.categories.length > 0) {
        return cachedSkillsMatrix.categories;
      }
      return [
        { category_id: "ai_agentic", title: "🤖 AI & Agentic Systems", multiplier: 15.0, max_points: 30 },
        { category_id: "core_backend", title: "☕ Core Backend & Languages", multiplier: 2.0, max_points: 20 },
        { category_id: "secondary_backend", title: "🐍 Secondary Languages / TS", multiplier: 3.0, max_points: 18 },
        { category_id: "arch_infra", title: "🏗️ Architecture & Cloud / DevOps", multiplier: 2.0, max_points: 15 },
        { category_id: "domains", title: "💼 Business Domains (FinTech / Banking)", multiplier: 2.0, max_points: 10 }
      ];
    }

    function renderCvPointsCellHtml(s) {
      const ptsUnit = (currentLang === 'ru') ? 'б.' : 'pts';
      if (s.status === 'new') {
        return `<span class="text-emerald-400 font-bold">+${s.new_points} ${ptsUnit}</span>`;
      } else if (s.status === 'updated') {
        return `<span class="text-slate-500 line-through mr-1">${s.old_points}</span><span class="text-blue-400 font-bold">➔ ${s.new_points} ${ptsUnit}</span>`;
      } else {
        return `<span class="text-slate-400">${s.new_points} ${ptsUnit}</span>`;
      }
    }

    function recalculateCvSkillRow(idx) {
      if (!currentCvAnalysisData || !currentCvAnalysisData.skills_diff) return;
      const s = currentCvAnalysisData.skills_diff[idx];
      if (!s) return;

      const catSelect = document.getElementById('cv_cat_' + idx);
      const yearsInput = document.getElementById('cv_years_' + idx);

      const selectedCid = catSelect ? catSelect.value : s.category_id;
      const selectedYears = yearsInput ? (parseFloat(yearsInput.value) || 0) : s.new_years;

      const cats = getCvAvailableCategories();
      const cat = cats.find(c => c.category_id === selectedCid) || {};
      const mult = parseFloat(cat.multiplier !== undefined ? cat.multiplier : 2.0);
      const maxP = parseInt(cat.max_points !== undefined ? cat.max_points : 20);

      let newPts = 0;
      if (mult < 0) {
        newPts = maxP;
      } else {
        newPts = Math.min(Math.round(selectedYears * mult), maxP);
      }

      s.category_id = selectedCid;
      s.category_title = cat.title || selectedCid;
      s.new_years = selectedYears;
      s.new_points = newPts;

      const cell = document.getElementById('cv_points_cell_' + idx);
      if (cell) {
        cell.innerHTML = renderCvPointsCellHtml(s);
      }
    }

    function onCvDiffCategoryChange(idx) {
      recalculateCvSkillRow(idx);
    }

    function onCvDiffYearsChange(idx) {
      recalculateCvSkillRow(idx);
    }

    function renderCvDiffTable(diff) {
      const tbody = document.getElementById('cvDiffTableBody');
      if (!tbody) return;

      if (!diff || diff.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="py-4 text-center text-slate-500 italic">${currentLang === 'ru' ? 'Навыки не распознаны' : 'No skills recognized'}</td></tr>`;
        return;
      }

      const availableCats = getCvAvailableCategories();
      const yrsUnit = (currentLang === 'ru') ? 'л' : 'y';

      tbody.innerHTML = diff.map((s, idx) => {
        let statusBadge = '';
        if (s.status === 'new') {
          statusBadge = `<span class="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 text-[10px] font-semibold">${t('badge_cv_new')}</span>`;
        } else if (s.status === 'updated') {
          statusBadge = `<span class="px-2 py-0.5 rounded bg-blue-950 text-blue-300 border border-blue-800 text-[10px] font-semibold">${t('badge_cv_updated')}</span>`;
        } else {
          statusBadge = `<span class="px-2 py-0.5 rounded bg-slate-900 text-slate-400 border border-slate-800 text-[10px]">${t('badge_cv_unchanged')}</span>`;
        }

        const isChecked = s.selected ? 'checked' : '';
        const aliasesStr = (s.aliases || []).join(', ');

        const catOptions = availableCats.map(cat => {
          const isSelected = (cat.category_id === s.category_id) ? 'selected' : '';
          return `<option value="${escapeHtml(cat.category_id)}" ${isSelected}>${escapeHtml(cat.title || cat.category_id)}</option>`;
        }).join('');

        return `
          <tr class="hover:bg-slate-900/60 transition ${s.status === 'unchanged' ? 'opacity-70' : ''}">
            <td class="py-2.5 px-2 text-center">
              <input type="checkbox" id="cv_chk_${idx}" data-idx="${idx}" class="diff-chk rounded bg-slate-950 border-slate-700 text-indigo-600 focus:ring-0 cursor-pointer" ${isChecked} />
            </td>
            <td class="py-2.5 px-2 whitespace-nowrap">
              ${statusBadge}
            </td>
            <td class="py-2.5 px-2">
              <div class="font-semibold text-white leading-tight">${escapeHtml(s.name)}</div>
              <select id="cv_cat_${idx}" onchange="onCvDiffCategoryChange(${idx})" class="mt-1 w-full max-w-[210px] px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-[11px] text-indigo-300 focus:outline-none focus:border-indigo-500 font-sans">
                ${catOptions}
              </select>
            </td>
            <td class="py-2.5 px-2 text-center whitespace-nowrap font-mono">
              <div class="flex items-center justify-center gap-1">
                ${s.status === 'updated' ? `<span class="text-slate-500 line-through text-[11px]">${s.old_years}${yrsUnit}</span>` : ''}
                <input type="number" step="0.5" min="0" max="40" id="cv_years_${idx}" value="${s.new_years}" onchange="onCvDiffYearsChange(${idx})" class="w-14 px-1 py-0.5 text-center bg-slate-950 border border-slate-700 rounded text-xs text-white focus:outline-none focus:border-indigo-500" />
              </div>
            </td>
            <td class="py-2.5 px-2 text-center whitespace-nowrap font-mono" id="cv_points_cell_${idx}">
              ${renderCvPointsCellHtml(s)}
            </td>
            <td class="py-2.5 px-2 text-center whitespace-nowrap">
              <input type="checkbox" id="cv_primary_${idx}" ${s.is_primary ? 'checked' : ''} class="rounded bg-slate-950 border-slate-700 text-indigo-600 focus:ring-0 cursor-pointer" />
            </td>
            <td class="py-2.5 px-2">
              <input type="text" id="cv_aliases_${idx}" value="${escapeHtml(aliasesStr)}" class="w-full min-w-[140px] px-2 py-0.5 bg-slate-950 border border-slate-800 rounded text-[11px] text-slate-300 focus:outline-none focus:border-indigo-500 font-mono" />
            </td>
          </tr>
        `;
      }).join('');
    }

    async function confirmApplyCvAnalysis() {
      if (!currentCvAnalysisData) return;

      const btn = document.getElementById('btnConfirmApplyCv');
      const origText = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Применение...';

      const updateCv = document.getElementById('applyOptUpdateCv').checked;
      const updateSkills = document.getElementById('applyOptUpdateSkills').checked;
      const updateProfile = document.getElementById('applyOptUpdateProfile').checked;
      const rescore = document.getElementById('applyOptRescore').checked;

      const structuredCvText = document.getElementById('cvModalStructuredText').value;

      const skillsToApply = [];
      const diff = currentCvAnalysisData.skills_diff || [];

      if (updateSkills) {
        diff.forEach((s, idx) => {
          const chk = document.getElementById('cv_chk_' + idx);
          if (chk && chk.checked) {
            const catSelect = document.getElementById('cv_cat_' + idx);
            const yearsInput = document.getElementById('cv_years_' + idx);
            const primChk = document.getElementById('cv_primary_' + idx);
            const aliasesInput = document.getElementById('cv_aliases_' + idx);
            const aliases = aliasesInput ? aliasesInput.value.split(',').map(a => a.trim()).filter(Boolean) : s.aliases;

            const selectedCid = catSelect ? catSelect.value : s.category_id;
            const selectedYears = yearsInput ? (parseFloat(yearsInput.value) || 0) : s.new_years;

            const cats = getCvAvailableCategories();
            const cat = cats.find(c => c.category_id === selectedCid) || {};
            const mult = parseFloat(cat.multiplier !== undefined ? cat.multiplier : 2.0);
            const maxP = parseInt(cat.max_points !== undefined ? cat.max_points : 20);
            const selectedPts = mult < 0 ? maxP : Math.min(Math.round(selectedYears * mult), maxP);

            skillsToApply.push({
              skill_id: s.skill_id,
              category_id: selectedCid,
              name: s.name,
              years_experience: selectedYears,
              weight_points: selectedPts,
              is_primary: primChk ? primChk.checked : s.is_primary,
              aliases: aliases
            });
          }
        });
      }

      try {
        const res = await fetch('/api/candidate/apply-cv-analysis', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            update_cv_text: updateCv,
            structured_cv: structuredCvText,
            update_profile_text: updateProfile,
            candidate_summary: currentCvAnalysisData.candidate_summary,
            apply_skills: updateSkills,
            skills_to_apply: skillsToApply,
            rescore_jobs: rescore
          })
        });

        if (!res.ok) throw new Error('Ошибка сохранения на сервере');
        const respData = await res.json();

        closeCvAnalysisModal();

        let msg = '✅ Резюме успешно обработано!';
        if (respData.skills_applied > 0) msg += ` Применено ${respData.skills_applied} навыков.`;
        if (respData.rescored > 0) msg += ` Пересчитано ${respData.rescored} вакансий.`;
        showToast(msg);

        loadCandidateProfile();
        loadSkillsMatrix();
        if (respData.rescored > 0) loadJobs();

      } catch (err) {
        showToast('Ошибка применения данных: ' + err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = origText;
      }
    }

    // --- Синхронизация со скиллом @job-application-tracker и статусы ответов компаний в Applied ---
    let companyStageTarget = { job_id: null, company: null, title: null, stage: 'applied' };

    async function quickSetCompanyStage(jobId, stage, extraFields = null) {
      try {
        const payload = { application_stage: stage };
        if (extraFields && typeof extraFields === 'object') {
          Object.assign(payload, extraFields);
        }
        const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/application-stage`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        showToast(currentLang === 'ru' ? 'Статус и заметки отклика обновлены ✅' : 'Application stage & notes updated ✅');
        loadJobs();
      } catch (err) {
        showToast('Ошибка обновления статуса: ' + err.message);
      }
    }

    function fillGmailSearchLinkInModal() {
      const comp = (companyStageTarget.company || '').trim();
      const urlEl = document.getElementById('modalCompanyStageEmailUrlInput');
      if (!urlEl || !comp) return;
      urlEl.value = `https://mail.google.com/mail/u/0/#search/${encodeURIComponent('"' + comp + '"')}`;
    }

    let modalInterviewPlan = [];

    function getEffectiveFollowUp(job) {
      if (!job) return null;
      const topDate = (job.follow_up_date || '').trim();
      const topContact = (job.follow_up_contact || '').trim();
      const plan = Array.isArray(job.interview_plan) ? job.interview_plan : [];

      const candidates = [];
      if (topDate) {
        candidates.push({
          date: topDate.slice(0, 10),
          contact: topContact || (job.recruiter_contact || '').split('\n')[0].trim(),
          stageTitle: '',
        });
      }
      plan.forEach(step => {
        if (!step || !step.follow_up_date) return;
        if (step.status === 'skipped') return;
        candidates.push({
          date: String(step.follow_up_date).trim().slice(0, 10),
          contact: (step.contact || topContact || (job.recruiter_contact || '').split('\n')[0] || '').trim(),
          stageTitle: (step.title || '').trim(),
        });
      });

      if (candidates.length === 0) {
        if (topContact) return { date: '', contact: topContact, stageTitle: '' };
        return null;
      }
      candidates.sort((a, b) => a.date.localeCompare(b.date));
      return candidates[0];
    }

    function renderFollowUpBadge(fu, stage) {
      if (!fu || (!fu.date && !fu.contact)) return '';
      if (stage === 'rejected_by_company' || stage === 'offer') return '';
      const ru = currentLang === 'ru';
      const todayStr = new Date().toISOString().slice(0, 10);
      let cls = 'bg-sky-950/70 border-sky-700/60 text-sky-200';
      let prefix = ru ? '⏰ Ждать до:' : '⏰ Follow-up:';
      if (fu.date) {
        if (fu.date < todayStr) {
          cls = 'bg-rose-950/80 border-rose-600/80 text-rose-200 font-semibold';
          prefix = ru ? '⏰ Просрочен:' : '⏰ Overdue:';
        } else if (fu.date === todayStr) {
          cls = 'bg-amber-950/90 border-amber-500/80 text-amber-200 font-semibold';
          prefix = ru ? '⏰ Сегодня:' : '⏰ Due today:';
        }
      }
      const contactPart = fu.contact ? ` • ${fu.contact}` : '';
      const stagePart = fu.stageTitle ? ` (${fu.stageTitle})` : '';
      return `<span class="px-2 py-0.5 rounded border text-[11px] ${cls}" title="${escapeHtml((fu.stageTitle ? fu.stageTitle + ': ' : '') + (fu.date || '') + contactPart)}">${prefix} ${escapeHtml(fu.date || '—')}${escapeHtml(stagePart)}${escapeHtml(contactPart)}</span>`;
    }

    function renderInterviewRoadmapStrip(plan) {
      if (!Array.isArray(plan) || plan.length === 0) return '';
      const ru = currentLang === 'ru';
      const statusMeta = {
        passed: { icon: '✅', cls: 'bg-emerald-950/70 border-emerald-700/70 text-emerald-200' },
        scheduled: { icon: '📅', cls: 'bg-indigo-950/80 border-indigo-600/80 text-indigo-200 font-semibold' },
        planned: { icon: '⬜', cls: 'bg-slate-900/80 border-slate-700/80 text-slate-300' },
        failed: { icon: '❌', cls: 'bg-rose-950/80 border-rose-700/70 text-rose-200' },
        skipped: { icon: '⏭', cls: 'bg-slate-900/50 border-slate-800 text-slate-500 line-through' },
      };

      const pills = plan.map(step => {
        const sm = statusMeta[step.status] || statusMeta.planned;
        const label = step.title || getAppStageMeta(step.stage).shortLabel;
        const dt = step.date ? ` ${String(step.date).slice(5, 10)}` : '';
        const tooltipParts = [label];
        if (step.date) tooltipParts.push((ru ? 'Дата: ' : 'Date: ') + step.date);
        if (step.follow_up_date) tooltipParts.push((ru ? 'Ждать ответ до: ' : 'Follow-up: ') + step.follow_up_date);
        if (step.contact) tooltipParts.push((ru ? 'Контакт: ' : 'Contact: ') + step.contact);
        if (step.notes) tooltipParts.push(step.notes);
        return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] ${sm.cls}" title="${escapeHtml(tooltipParts.join(' | '))}">${sm.icon} ${escapeHtml(label)}${dt ? `<span class="font-mono text-[10px] opacity-80">${escapeHtml(dt)}</span>` : ''}${step.notes ? ' 💬' : ''}</span>`;
      }).join('<span class="text-slate-600 text-[10px]">→</span>');

      const stepsWithDetails = plan.filter(s => (s.notes || s.follow_up_date || s.contact) && s.status !== 'skipped');
      const detailsHtml = stepsWithDetails.length > 0
        ? `<div class="mt-1.5 space-y-1">
            ${stepsWithDetails.map(s => {
              const sm = statusMeta[s.status] || statusMeta.planned;
              const lbl = s.title || getAppStageMeta(s.stage).shortLabel;
              const bits = [];
              if (s.follow_up_date) bits.push(`⏰ ${s.follow_up_date}`);
              if (s.contact) bits.push(`📞 ${s.contact}`);
              if (s.notes) bits.push(s.notes);
              return `<div class="text-[11px] text-slate-300 bg-slate-950/60 border border-slate-800/70 rounded px-2 py-1"><span class="font-semibold text-slate-200">${sm.icon} ${escapeHtml(lbl)}:</span> <span class="text-slate-300">${escapeHtml(bits.join(' • '))}</span></div>`;
            }).join('')}
          </div>`
        : '';

      return `
        <div class="pt-1.5 border-t border-slate-800/60">
          <div class="flex flex-wrap items-center gap-1">
            <span class="text-[11px] text-slate-400 mr-1">🗺️ ${ru ? 'Этапы:' : 'Stages:'}</span>
            ${pills}
          </div>
          ${detailsHtml}
        </div>
      `;
    }

    function shiftModalFollowUpDays(days) {
      const el = document.getElementById('modalCompanyStageFollowUpDateInput');
      if (!el) return;
      const d = new Date();
      d.setDate(d.getDate() + Number(days || 0));
      el.value = d.toISOString().slice(0, 10);
    }

    function clearModalFollowUpDate() {
      const el = document.getElementById('modalCompanyStageFollowUpDateInput');
      if (el) el.value = '';
    }

    const SYNCABLE_INTERVIEW_STAGES = new Set([
      'ai_interview', 'hr_interview', 'test_task', 'tech_interview', 'final_interview', 'offer'
    ]);

    function getDefaultPlanTitle(stage) {
      const ru = currentLang === 'ru';
      const map = {
        ai_interview: ru ? 'AI-интервью' : 'AI Interview',
        hr_interview: ru ? 'HR-скрининг' : 'HR Screening',
        test_task: ru ? 'Тестовое задание' : 'Test Task',
        tech_interview: ru ? 'Техническое интервью' : 'Technical Interview',
        final_interview: ru ? 'Финальное интервью' : 'Final Interview',
        offer: ru ? 'Оффер / Обсуждение' : 'Offer Discussion',
      };
      return map[stage] || (ru ? 'Этап интервью' : 'Interview Stage');
    }

    function updateModalSyncBadge() {
      const badge = document.getElementById('modalStageSyncBadge');
      if (!badge) return;
      if (modalInterviewPlan.length > 0) {
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }

    function addInterviewPlanStep(stage, defaultTitle, initialStatus = 'planned') {
      const recDefault = (document.getElementById('modalCompanyStageFollowUpContactInput')?.value || '').trim();
      modalInterviewPlan.push({
        stage: stage || 'custom',
        title: defaultTitle || getDefaultPlanTitle(stage),
        status: initialStatus,
        date: '',
        follow_up_date: '',
        contact: recDefault,
        notes: '',
      });
      if (initialStatus === 'scheduled' || initialStatus === 'passed' || initialStatus === 'failed') {
        syncTopStageFromPlan(modalInterviewPlan.length - 1);
      } else {
        renderModalInterviewPlan();
      }
    }

    function removeInterviewPlanStep(idx) {
      modalInterviewPlan.splice(idx, 1);
      renderModalInterviewPlan();
    }

    function moveInterviewPlanStep(idx, delta) {
      const target = idx + delta;
      if (target < 0 || target >= modalInterviewPlan.length) return;
      const tmp = modalInterviewPlan[idx];
      modalInterviewPlan[idx] = modalInterviewPlan[target];
      modalInterviewPlan[target] = tmp;
      renderModalInterviewPlan();
    }

    function updateInterviewPlanField(idx, field, value) {
      if (!modalInterviewPlan[idx]) return;
      modalInterviewPlan[idx][field] = value;
      if (field === 'status') {
        syncTopStageFromPlan(idx);
      }
    }

    function syncTopStageFromPlan(changedIdx = null) {
      if (!Array.isArray(modalInterviewPlan) || modalInterviewPlan.length === 0) {
        renderModalInterviewPlan();
        return;
      }

      // Если пользователь отметил этап как "Пройден", автоматически переводим следующий "Предстоит" в "Назначено"
      if (changedIdx !== null && modalInterviewPlan[changedIdx]?.status === 'passed') {
        const nextStep = modalInterviewPlan[changedIdx + 1];
        if (nextStep && nextStep.status === 'planned') {
          nextStep.status = 'scheduled';
        }
      }

      // 1. Если есть проваленный этап -> верхний статус = Отказ + заполняем "После какого этапа"
      const failedSteps = modalInterviewPlan.filter(s => s.status === 'failed');
      if (failedSteps.length > 0) {
        const lastFailed = failedSteps[failedSteps.length - 1];
        selectCompanyStageInModal('rejected_by_company', false);
        const rejAfterEl = document.getElementById('modalCompanyStageRejectedAfterInput');
        if (rejAfterEl) {
          if (SYNCABLE_INTERVIEW_STAGES.has(lastFailed.stage)) {
            rejAfterEl.value = lastFailed.stage;
          } else {
            // Для кастомного этапа ищем ближайший предыдущий стандартный или tech_interview
            const prevStd = [...modalInterviewPlan].reverse().find(s => SYNCABLE_INTERVIEW_STAGES.has(s.stage) && (s.status === 'passed' || s.status === 'scheduled'));
            rejAfterEl.value = prevStd ? prevStd.stage : 'tech_interview';
          }
        }
        renderModalInterviewPlan();
        return;
      }

      // 2. Ищем активный этап: последний "Назначено", иначе последний "Пройден"
      const scheduledSteps = modalInterviewPlan.filter(s => s.status === 'scheduled');
      const passedSteps = modalInterviewPlan.filter(s => s.status === 'passed');
      const activeStep = scheduledSteps.length > 0
        ? scheduledSteps[scheduledSteps.length - 1]
        : (passedSteps.length > 0 ? passedSteps[passedSteps.length - 1] : null);

      if (activeStep) {
        if (SYNCABLE_INTERVIEW_STAGES.has(activeStep.stage)) {
          selectCompanyStageInModal(activeStep.stage, false);
        } else {
          // Кастомный этап: сохраняем текущий этап интервью или переводим в tech_interview
          const cur = companyStageTarget.stage;
          if (!SYNCABLE_INTERVIEW_STAGES.has(cur)) {
            selectCompanyStageInModal('tech_interview', false);
          }
        }
      }

      renderModalInterviewPlan();
    }

    function renderModalInterviewPlan() {
      const container = document.getElementById('modalInterviewPlanList');
      updateModalSyncBadge();
      if (!container) return;
      const ru = currentLang === 'ru';
      if (!modalInterviewPlan.length) {
        const curStage = companyStageTarget?.stage;
        const quickSeedBtn = SYNCABLE_INTERVIEW_STAGES.has(curStage)
          ? `<button type="button" onclick="addInterviewPlanStep('${curStage}', '${escapeJsArg(getDefaultPlanTitle(curStage))}', 'scheduled')" class="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-950/90 hover:bg-indigo-900 text-indigo-200 border border-indigo-700/70 text-[11px] font-medium transition">➕ ${ru ? 'Добавить текущий этап' : 'Add current stage'} (${escapeHtml(getDefaultPlanTitle(curStage))})</button>`
          : '';
        container.innerHTML = `<div class="text-[11px] text-slate-500 italic py-1">${ru ? 'Этапы ещё не добавлены. Нажмите на кнопки выше (например, после HR-интервью), чтобы составить план.' : 'No stages added yet. Click the buttons above to lay out passed & upcoming interview stages.'}${quickSeedBtn ? `<div>${quickSeedBtn}</div>` : ''}</div>`;
        return;
      }

      container.innerHTML = modalInterviewPlan.map((step, idx) => `
        <div class="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-[10px] font-mono text-slate-500 w-4">${idx + 1}.</span>
            <input type="text" value="${escapeHtml(step.title || '')}"
              oninput="updateInterviewPlanField(${idx}, 'title', this.value)"
              placeholder="${ru ? 'Название этапа' : 'Stage title'}"
              class="flex-1 min-w-[130px] px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500" />
            <select onchange="updateInterviewPlanField(${idx}, 'status', this.value)"
              class="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-indigo-500">
              <option value="planned" ${step.status === 'planned' ? 'selected' : ''}>⬜ ${ru ? 'Предстоит' : 'Planned'}</option>
              <option value="scheduled" ${step.status === 'scheduled' ? 'selected' : ''}>📅 ${ru ? 'Назначено' : 'Scheduled'}</option>
              <option value="passed" ${step.status === 'passed' ? 'selected' : ''}>✅ ${ru ? 'Пройден' : 'Passed'}</option>
              <option value="failed" ${step.status === 'failed' ? 'selected' : ''}>❌ ${ru ? 'Отказ' : 'Failed'}</option>
              <option value="skipped" ${step.status === 'skipped' ? 'selected' : ''}>⏭ ${ru ? 'Пропущен' : 'Skipped'}</option>
            </select>
            <button type="button" onclick="moveInterviewPlanStep(${idx}, -1)" class="px-1.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px]" title="Up">↑</button>
            <button type="button" onclick="moveInterviewPlanStep(${idx}, 1)" class="px-1.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px]" title="Down">↓</button>
            <button type="button" onclick="removeInterviewPlanStep(${idx})" class="px-1.5 py-1 rounded bg-rose-950/60 hover:bg-rose-900 text-rose-300 text-[10px]" title="Delete">✕</button>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
            <div>
              <label class="block text-[10px] text-slate-500 mb-0.5">${ru ? 'Дата этапа' : 'Stage date'}</label>
              <input type="date" value="${escapeHtml((step.date || '').slice(0, 10))}"
                onchange="updateInterviewPlanField(${idx}, 'date', this.value)"
                class="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] text-white focus:outline-none focus:border-indigo-500" />
            </div>
            <div>
              <label class="block text-[10px] text-amber-300/80 mb-0.5">${ru ? '⏰ Ждать ответ до' : '⏰ Follow-up date'}</label>
              <input type="date" value="${escapeHtml((step.follow_up_date || '').slice(0, 10))}"
                onchange="updateInterviewPlanField(${idx}, 'follow_up_date', this.value)"
                class="w-full px-2 py-1 rounded bg-slate-900 border border-amber-800/60 text-[11px] text-white focus:outline-none focus:border-amber-500" />
            </div>
            <div>
              <label class="block text-[10px] text-slate-500 mb-0.5">${ru ? '📞 Кому писать / интервьюер' : '📞 Contact / Interviewer'}</label>
              <input type="text" value="${escapeHtml(step.contact || '')}"
                oninput="updateInterviewPlanField(${idx}, 'contact', this.value)"
                placeholder="${ru ? 'Имя, @tg, email...' : 'Name, @tg, email...'}"
                class="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] text-white focus:outline-none focus:border-indigo-500" />
            </div>
          </div>
          <input type="text" value="${escapeHtml(step.notes || '')}"
            oninput="updateInterviewPlanField(${idx}, 'notes', this.value)"
            placeholder="${ru ? 'Комментарий по этапу (формат, темы, впечатления, вопросы...)' : 'Stage comment (format, topics, impressions...)'}"
            class="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] text-slate-200 focus:outline-none focus:border-indigo-500" />
        </div>
      `).join('');
    }

    function openCompanyStageModal(jobId, overrideStage = null) {
      const job = (cachedJobs || []).find(j => j.job_id === jobId) || {};
      const company = job.company || 'Unknown';
      const title = job.title || jobId;
      let stage = overrideStage || job.application_stage || 'applied';
      if (stage === 'interview') stage = 'hr_interview';

      companyStageTarget = {
        job_id: jobId,
        company,
        title,
        stage,
        prev_stage: job.application_stage || 'applied',
        rejected_after_stage: job.rejected_after_stage || '',
      };

      const subEl = document.getElementById('modalCompanyStageSubtitle');
      if (subEl) subEl.textContent = `${title} @ ${company}`;

      const appliedAtEl = document.getElementById('modalCompanyStageAppliedAtInput');
      if (appliedAtEl) {
        const rawDate = job.applied_at || job.application_updated_at || '';
        appliedAtEl.value = rawDate ? String(rawDate).slice(0, 10) : new Date().toISOString().slice(0, 10);
      }
      const salaryEl = document.getElementById('modalCompanyStageSalaryInput');
      if (salaryEl) salaryEl.value = job.expected_salary || '';

      const workTypeEl = document.getElementById('modalCompanyStageWorkTypeInput');
      if (workTypeEl) {
        workTypeEl.value = job.work_type || (job.is_remote === 1 ? 'remote' : (job.is_remote === 0 ? 'onsite' : ''));
      }

      const applyUrlEl = document.getElementById('modalCompanyStageApplyUrlInput');
      if (applyUrlEl) applyUrlEl.value = job.apply_url || '';

      const rsnEl = document.getElementById('modalCompanyStageReasonInput');
      if (rsnEl) rsnEl.value = job.company_reject_reason || '';

      const notesEl = document.getElementById('modalCompanyStageNotesInput');
      if (notesEl) notesEl.value = job.personal_notes || '';

      const recruiterEl = document.getElementById('modalCompanyStageRecruiterInput');
      if (recruiterEl) recruiterEl.value = job.recruiter_contact || '';

      const followUpDateEl = document.getElementById('modalCompanyStageFollowUpDateInput');
      if (followUpDateEl) followUpDateEl.value = job.follow_up_date ? String(job.follow_up_date).slice(0, 10) : '';

      const followUpContactEl = document.getElementById('modalCompanyStageFollowUpContactInput');
      if (followUpContactEl) followUpContactEl.value = job.follow_up_contact || '';

      const rejAfterEl = document.getElementById('modalCompanyStageRejectedAfterInput');
      if (rejAfterEl) {
        const defaultRas = job.rejected_after_stage
          || (job.application_stage && job.application_stage !== 'rejected_by_company' && job.application_stage !== 'no_response' ? job.application_stage : 'applied');
        rejAfterEl.value = defaultRas === 'interview' ? 'hr_interview' : defaultRas;
      }

      modalInterviewPlan = Array.isArray(job.interview_plan)
        ? job.interview_plan.map(s => ({ ...s }))
        : [];
      renderModalInterviewPlan();

      const urlEl = document.getElementById('modalCompanyStageEmailUrlInput');
      if (urlEl) {
        if (job.application_email_url) {
          urlEl.value = job.application_email_url;
        } else if (ACTIVE_INTERVIEW_STAGE_SET.has(stage) && company && company !== 'Unknown') {
          urlEl.value = `https://mail.google.com/mail/u/0/#search/${encodeURIComponent('"' + company + '"')}`;
        } else {
          urlEl.value = '';
        }
      }

      // Рендер истории переходов по стадиям
      const histWrap = document.getElementById('modalCompanyStageHistoryWrap');
      const histList = document.getElementById('modalCompanyStageHistoryList');
      const history = Array.isArray(job.application_stage_history) ? job.application_stage_history : [];
      if (histWrap && histList) {
        if (history.length > 0) {
          histWrap.classList.remove('hidden');
          histList.innerHTML = history.map(h => {
            const hm = getAppStageMeta(h.stage);
            const dt = formatShortDate(h.at);
            return `
              <div class="flex items-start gap-2 text-[11px] bg-slate-950/60 px-2.5 py-1.5 rounded border border-slate-800/70">
                <span class="font-mono text-slate-400 whitespace-nowrap">${escapeHtml(dt || '—')}</span>
                <span class="font-semibold text-slate-200 whitespace-nowrap">${hm.icon} ${escapeHtml(hm.label)}</span>
                ${h.note ? `<span class="text-slate-400 truncate">— ${escapeHtml(h.note)}</span>` : ''}
              </div>
            `;
          }).join('');
        } else {
          histWrap.classList.add('hidden');
        }
      }

      selectCompanyStageInModal(stage, false);
      renderModalInterviewPlan();

      const modal = document.getElementById('companyStageModal');
      if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
      }
    }

    function closeCompanyStageModal() {
      const modal = document.getElementById('companyStageModal');
      if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }
    }

    function selectCompanyStageInModal(stage, syncPlan = true) {
      companyStageTarget.stage = stage;
      const inactiveCls = 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500';
      APP_STAGE_ORDER.forEach(key => {
        const btn = document.getElementById('stageBtn_' + key);
        if (btn) {
          const meta = getAppStageMeta(key);
          btn.className = `px-2.5 py-2 rounded-lg border text-xs text-left transition ${stage === key ? meta.modalActive : inactiveCls}`;
        }
      });
      const rejAfterWrap = document.getElementById('modalRejectedAfterStageWrap');
      if (rejAfterWrap) {
        if (stage === 'rejected_by_company') {
          rejAfterWrap.classList.remove('hidden');
          if (syncPlan) {
            const rejAfterEl = document.getElementById('modalCompanyStageRejectedAfterInput');
            if (rejAfterEl) {
              const failedStep = [...modalInterviewPlan].reverse().find(s => s.status === 'failed' && SYNCABLE_INTERVIEW_STAGES.has(s.stage));
              const schedStep = [...modalInterviewPlan].reverse().find(s => s.status === 'scheduled' && SYNCABLE_INTERVIEW_STAGES.has(s.stage));
              const passedStep = [...modalInterviewPlan].reverse().find(s => s.status === 'passed' && SYNCABLE_INTERVIEW_STAGES.has(s.stage));
              const inferred = failedStep?.stage || schedStep?.stage || passedStep?.stage
                || (companyStageTarget.prev_stage && companyStageTarget.prev_stage !== 'rejected_by_company' && companyStageTarget.prev_stage !== 'no_response' ? companyStageTarget.prev_stage : 'applied');
              rejAfterEl.value = inferred === 'interview' ? 'hr_interview' : inferred;
            }
          }
        } else {
          rejAfterWrap.classList.add('hidden');
        }
      }

      // Сверху -> вниз: при клике по этапу интервью вверху синхронизируем с планом (не создавая дублей)
      if (syncPlan && SYNCABLE_INTERVIEW_STAGES.has(stage)) {
        const existing = modalInterviewPlan.find(s => s.stage === stage);
        if (existing) {
          if (existing.status === 'planned') {
            existing.status = 'scheduled';
          }
        } else {
          const recDefault = (document.getElementById('modalCompanyStageFollowUpContactInput')?.value || '').trim();
          modalInterviewPlan.push({
            stage,
            title: getDefaultPlanTitle(stage),
            status: 'scheduled',
            date: '',
            follow_up_date: '',
            contact: recDefault,
            notes: '',
          });
        }
        renderModalInterviewPlan();
      } else if (syncPlan) {
        renderModalInterviewPlan();
      }
    }

    function setCompanyStageReasonPreset(text) {
      const rsnEl = document.getElementById('modalCompanyStageReasonInput');
      if (rsnEl) rsnEl.value = text;
    }

    async function confirmCompanyStageModal() {
      if (!companyStageTarget.job_id) return;
      const val = id => (document.getElementById(id)?.value || '').trim();
      const cleanedPlan = (modalInterviewPlan || []).map(s => ({
        stage: s.stage || 'custom',
        title: (s.title || '').trim(),
        status: s.status || 'planned',
        date: (s.date || '').trim() || null,
        follow_up_date: (s.follow_up_date || '').trim() || null,
        contact: (s.contact || '').trim() || null,
        notes: (s.notes || '').trim() || null,
      }));
      const extraFields = {
        company_reject_reason: val('modalCompanyStageReasonInput') || null,
        application_email_url: val('modalCompanyStageEmailUrlInput') || null,
        applied_at: val('modalCompanyStageAppliedAtInput') || null,
        expected_salary: val('modalCompanyStageSalaryInput') || null,
        personal_notes: val('modalCompanyStageNotesInput') || null,
        recruiter_contact: val('modalCompanyStageRecruiterInput') || null,
        apply_url: val('modalCompanyStageApplyUrlInput') || null,
        work_type: val('modalCompanyStageWorkTypeInput') || null,
        follow_up_date: val('modalCompanyStageFollowUpDateInput') || null,
        follow_up_contact: val('modalCompanyStageFollowUpContactInput') || null,
        rejected_after_stage: companyStageTarget.stage === 'rejected_by_company'
          ? (val('modalCompanyStageRejectedAfterInput') || null)
          : null,
        interview_plan: cleanedPlan,
      };
      await quickSetCompanyStage(companyStageTarget.job_id, companyStageTarget.stage, extraFields);
      closeCompanyStageModal();
    }

    function openManualApplicationModal() {
      const ids = [
        'manualAppTitleInput', 'manualAppCompanyInput', 'manualAppUrlInput',
        'manualAppApplyUrlInput', 'manualAppSalaryInput', 'manualAppFeedbackInput',
        'manualAppNotesInput', 'manualAppRecruiterInput'
      ];
      ids.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      const dtEl = document.getElementById('manualAppDateInput');
      if (dtEl) dtEl.value = new Date().toISOString().slice(0, 10);
      const stEl = document.getElementById('manualAppStageInput');
      if (stEl) stEl.value = 'applied';
      const wtEl = document.getElementById('manualAppWorkTypeInput');
      if (wtEl) wtEl.value = '';
      const srcEl = document.getElementById('manualAppSourceInput');
      if (srcEl) srcEl.value = 'linkedin';

      const modal = document.getElementById('manualApplicationModal');
      if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
      }
      const titleEl = document.getElementById('manualAppTitleInput');
      if (titleEl) setTimeout(() => titleEl.focus(), 50);
    }

    function closeManualApplicationModal() {
      const modal = document.getElementById('manualApplicationModal');
      if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }
    }

    async function submitManualApplication() {
      const val = id => (document.getElementById(id)?.value || '').trim();
      const title = val('manualAppTitleInput');
      if (!title) {
        showToast(currentLang === 'ru' ? 'Укажите должность (Job Title)' : 'Please enter Job Title');
        return;
      }
      const btn = document.getElementById('btnSubmitManualApplication');
      if (btn) btn.disabled = true;
      try {
        const res = await fetch('/api/jobs/manual-application', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title,
            company: val('manualAppCompanyInput'),
            applied_at: val('manualAppDateInput') || null,
            application_stage: val('manualAppStageInput') || 'applied',
            url: val('manualAppUrlInput') || null,
            apply_url: val('manualAppApplyUrlInput') || null,
            expected_salary: val('manualAppSalaryInput') || null,
            work_type: val('manualAppWorkTypeInput') || null,
            site: val('manualAppSourceInput') || 'manual',
            company_reject_reason: val('manualAppFeedbackInput') || null,
            personal_notes: val('manualAppNotesInput') || null,
            recruiter_contact: val('manualAppRecruiterInput') || null,
          }),
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        closeManualApplicationModal();
        showToast(currentLang === 'ru' ? 'Отклик добавлен в Applied ✅' : 'Manual application added ✅');
        loadJobs();
      } catch (err) {
        showToast('Ошибка добавления отклика: ' + err.message);
      } finally {
        if (btn) btn.disabled = false;
      }
    }

    async function fetchTrackerPromptText() {
      const res = await fetch('/api/jobs/applied-tracker/prompt');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      return data.prompt || '';
    }

    async function copyTrackerPromptQuick() {
      try {
        const promptText = await fetchTrackerPromptText();
        await navigator.clipboard.writeText(promptText);
        showToast(currentLang === 'ru'
          ? '📋 Промпт для @job-application-tracker со списком компаний скопирован!'
          : '📋 @job-application-tracker prompt with your applied companies copied!');
      } catch (err) {
        showToast('Ошибка копирования промпта: ' + err.message);
      }
    }

    async function openTrackerSyncModal() {
      const modal = document.getElementById('trackerSyncModal');
      if (!modal) return;
      modal.classList.remove('hidden');
      modal.classList.add('flex');

      const hintEl = document.getElementById('trackerSyncStatusHint');
      if (hintEl) hintEl.textContent = '';

      try {
        const promptText = await fetchTrackerPromptText();
        const previewEl = document.getElementById('trackerPromptPreview');
        if (previewEl) previewEl.value = promptText;
      } catch (err) {
        console.error('Failed to load tracker prompt:', err);
      }
    }

    function closeTrackerSyncModal() {
      const modal = document.getElementById('trackerSyncModal');
      if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }
    }

    async function copyModalTrackerPrompt(openGemini = false) {
      const previewEl = document.getElementById('trackerPromptPreview');
      const text = previewEl && previewEl.value ? previewEl.value : await fetchTrackerPromptText();
      try {
        await navigator.clipboard.writeText(text);
        showToast(currentLang === 'ru'
          ? '📋 Запрос скопирован! Вставьте его в чат со скиллом в Gemini'
          : '📋 Query copied! Paste it into your Gemini chat');
        if (openGemini) {
          window.open('https://gemini.google.com/app', '_blank', 'noopener');
        }
      } catch (err) {
        showToast('Не удалось скопировать: ' + err.message);
      }
    }

    function renderTrackerSyncResults(data) {
      const box = document.getElementById('trackerSyncResultBox');
      const sumEl = document.getElementById('trackerSyncSummaryText');
      const cntEl = document.getElementById('trackerSyncCounters');
      const listEl = document.getElementById('trackerSyncUpdatesList');
      if (!box || !sumEl || !cntEl || !listEl) return;

      box.classList.remove('hidden');
      sumEl.textContent = data.summary || `Обновлено вакансий: ${data.updated_count || 0}`;
      const sc = data.stage_counts || {};
      cntEl.innerHTML = `
        <span class="px-2 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-800">📩 Подтверждено: <strong>${sc.confirmed || 0}</strong></span>
        <span class="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">🚀 Интервью: <strong>${sc.interview || 0}</strong></span>
        ${sc.offer ? `<span class="px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-700">🎉 Оффер: <strong>${sc.offer}</strong></span>` : ''}
        <span class="px-2 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800">❌ Отказов: <strong>${sc.rejected_by_company || 0}</strong></span>
      `;

      const updates = data.updates || [];
      if (updates.length === 0) {
        listEl.innerHTML = `<div class="text-slate-400 italic py-1">${currentLang === 'ru' ? 'Совпадений с компаниями из раздела Applied не найдено.' : 'No matching companies found in Applied.'}</div>`;
        return;
      }

      listEl.innerHTML = updates.map(u => {
        const meta = getAppStageMeta(u.stage || 'applied');
        const badge = `<span class="px-1.5 py-0.5 rounded border text-[11px] ${meta.badgeClass}">${meta.icon} ${escapeHtml(meta.shortLabel)}</span>`;
        return `
          <div class="p-2 rounded-lg bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <strong class="text-white">${escapeHtml(u.company || '')}</strong>
              <span class="text-slate-400"> • ${escapeHtml(u.title || u.job_id || '')}</span>
              ${u.reason ? `<div class="text-slate-300 mt-0.5">${escapeHtml(u.reason)}</div>` : ''}
            </div>
            <div class="flex items-center gap-2">
              ${u.email_url ? `<a href="${escapeHtml(u.email_url)}" target="_blank" rel="noopener" class="px-2 py-0.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-semibold">✉️ Письмо ↗</a>` : ''}
              ${badge}
            </div>
          </div>
        `;
      }).join('');
    }

    async function executeTrackerSync(reportText) {
      const btnParse = document.getElementById('btnParseTrackerReport');
      const btnDirect = document.getElementById('btnTrackerDirectAgy');
      const hintEl = document.getElementById('trackerSyncStatusHint');
      if (btnParse) btnParse.disabled = true;
      if (btnDirect) btnDirect.disabled = true;
      if (hintEl) {
        hintEl.textContent = currentLang === 'ru'
          ? '⏳ ИИ сопоставляет компании и обновляет статусы в Applied...'
          : '⏳ AI is matching companies and updating Applied statuses...';
      }

      try {
        const res = await fetch('/api/jobs/applied-tracker/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            report_text: reportText || null,
            skill_name: '@job-application-tracker',
            apply_updates: true
          })
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.detail || ('HTTP ' + res.status));
        }
        renderTrackerSyncResults(data);
        if (hintEl) {
          hintEl.textContent = `✅ Обновлено вакансий в базе: ${data.updated_count || 0}`;
        }
        showToast(`✅ Отмечено вакансий: ${data.updated_count || 0}`);
        loadJobs();
        fetchTrackerPromptText().then(newPrompt => {
          const previewEl = document.getElementById('trackerPromptPreview');
          if (previewEl) previewEl.value = newPrompt;
        }).catch(() => {});
      } catch (err) {
        if (hintEl) hintEl.textContent = '⚠️ ' + err.message;
        showToast('⚠️ ' + err.message, 5000);
      } finally {
        if (btnParse) btnParse.disabled = false;
        if (btnDirect) btnDirect.disabled = false;
      }
    }

    async function runTrackerSyncDirectAgy() {
      await executeTrackerSync(null);
    }

    async function runTrackerSyncFromModal() {
      const reportEl = document.getElementById('trackerReportInput');
      const reportText = reportEl ? reportEl.value.trim() : '';
      if (!reportText) {
        const hintEl = document.getElementById('trackerSyncStatusHint');
        const msg = currentLang === 'ru'
          ? '⚠️ Сначала вставьте в поле выше ответ от вашего скилла @job-application-tracker из веб-Gemini!'
          : '⚠️ Please paste the response from your @job-application-tracker skill in Web Gemini first!';
        if (hintEl) hintEl.textContent = msg;
        showToast(msg, 4500);
        if (reportEl) reportEl.focus();
        return;
      }
      await executeTrackerSync(reportText);
    }

    // --- Авто-обход всех систем (Макрос) и статусы времени последней проверки ---
    let cachedProviderChecks = {};
    let cachedMacroSettings = null;
    let draftMacroSteps = [];

    function formatHoursAgoBadge(info) {
      if (!info || !info.last_checked_at || info.hours_since === null || info.hours_since === undefined) {
        return {
          shortText: currentLang === 'ru' ? '🕒 не пров.' : '🕒 never',
          cls: 'text-[10px] px-1.5 py-0.5 rounded bg-slate-800/80 text-slate-500 border border-slate-700/60 font-mono',
          tooltip: currentLang === 'ru' ? 'Ещё не проверялся' : 'Never checked yet'
        };
      }
      const hrs = Number(info.hours_since);
      let rel = '';
      if (hrs < 0.15) {
        rel = currentLang === 'ru' ? 'только что' : 'just now';
      } else if (hrs < 1) {
        const mins = Math.max(1, Math.round(hrs * 60));
        rel = currentLang === 'ru' ? `${mins}м назад` : `${mins}m ago`;
      } else if (hrs < 48) {
        rel = currentLang === 'ru' ? `${Math.round(hrs)}ч назад` : `${Math.round(hrs)}h ago`;
      } else {
        const days = Math.round(hrs / 24);
        rel = currentLang === 'ru' ? `${days}д назад` : `${days}d ago`;
      }

      let cls = 'text-[10px] px-1.5 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-800/70 font-mono';
      if (hrs > 24) {
        cls = 'text-[10px] px-1.5 py-0.5 rounded bg-amber-950/80 text-amber-300 border border-amber-800/70 font-mono';
      } else if (hrs > 8) {
        cls = 'text-[10px] px-1.5 py-0.5 rounded bg-indigo-950/80 text-indigo-300 border border-indigo-800/70 font-mono';
      }

      const tsClean = String(info.last_checked_at).replace('T', ' ').slice(0, 16) + ' UTC';
      const recH = info.recommended_hours_old || 8;
      const fetchedInfo = (info.fetched_count !== undefined && info.fetched_count !== null)
        ? (currentLang === 'ru' ? ` • Собрано: ${info.fetched_count}, прошло фильтр: ${info.matched_count || 0}` : ` • Fetched: ${info.fetched_count}, matched: ${info.matched_count || 0}`)
        : '';
      const tooltip = currentLang === 'ru'
        ? `Последняя проверка: ${tsClean} (${hrs}ч назад)${fetchedInfo} • Рекомендуемый Hours Old: ${recH}ч`
        : `Last checked: ${tsClean} (${hrs}h ago)${fetchedInfo} • Recommended Hours Old: ${recH}h`;

      return {
        shortText: `🕒 ${rel}`,
        cls,
        tooltip
      };
    }

    function renderProviderCheckBadges() {
      ['linkedin', 'hirify', 'upwork', 'freehire'].forEach(site => {
        const el = document.getElementById('lastCheck_' + site);
        if (!el) return;
        const info = cachedProviderChecks ? cachedProviderChecks[site] : null;
        const fmt = formatHoursAgoBadge(info);
        el.textContent = fmt.shortText;
        el.className = fmt.cls;
        el.title = fmt.tooltip;
      });
    }

    async function loadMacroAndProvidersStatus() {
      try {
        const res = await fetch('/api/pipeline/providers-status');
        if (!res.ok) return;
        const data = await res.json();
        if (data.provider_checks) {
          cachedProviderChecks = data.provider_checks;
          renderProviderCheckBadges();
          const curProvider = getSelectedProvider();
          const pInfo = cachedProviderChecks[curProvider];
          const hoursEl = document.getElementById('hoursOld');
          if (hoursEl && pInfo && pInfo.recommended_hours_old) {
            hoursEl.value = pInfo.recommended_hours_old;
          }
        }
        if (data.macro_settings) {
          cachedMacroSettings = data.macro_settings;
        }
      } catch (err) {
        console.error('Failed to load providers status:', err);
      }
    }

    async function startMacroPipeline(customSettings = null) {
      const termsRaw = document.getElementById('searchTerms').value;
      const searchTerms = termsRaw.split(',').map(s => s.trim()).filter(Boolean);

      const logContainer = document.getElementById('logContainer');
      if (logContainer) logContainer.classList.remove('hidden');
      const logOutput = document.getElementById('logOutput');
      if (logOutput) logOutput.textContent = '';
      logCursor = 0;
      updateLogButtonState(true);

      await fetch('/api/pipeline/start-macro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          search_terms: searchTerms,
          macro_settings: customSettings
        })
      });

      if (pollTimer) clearInterval(pollTimer);
      pollTimer = setInterval(pollPipelineStatus, 1500);
      pollPipelineStatus();
    }

    const MACRO_SITE_LABELS = {
      hirify: { title: 'Hirify (IT & Digital Agent API)', icon: '🌐', badge: 'Единая база • Worldwide Remote' },
      freehire: { title: 'FreeHire (ATS Facets API)', icon: '⚡', badge: '5M+ ATS-вакансий • Фасетный поиск' },
      upwork: { title: 'Upwork (Apify Actor API)', icon: '🟢', badge: 'Глобальный фриланс и контракты • Worldwide' },
      linkedin: { title: 'LinkedIn', icon: '💼', badge: 'Единая база • Макрорегионы EMEA + Worldwide' }
    };

    async function openMacroSettingsModal() {
      const modal = document.getElementById('macroSettingsModal');
      if (!modal) return;

      try {
        const res = await fetch('/api/pipeline/macro-settings');
        if (res.ok) {
          const data = await res.json();
          if (data.provider_checks) {
            cachedProviderChecks = data.provider_checks;
            renderProviderCheckBadges();
          }
          if (data.macro_settings) {
            cachedMacroSettings = data.macro_settings;
          }
        }
      } catch (_) {}

      const ms = cachedMacroSettings || {
        execution_mode: 'per_provider',
        hours_mode: 'auto_from_last_run',
        default_hours_old: 8,
        max_auto_hours_old: 72,
        results_wanted: 50,
        llm_limit: 50,
        steps: [
          { site: 'hirify', enabled: true, hirify_mode: 'feeds', hirify_feed_id: 'all_active', locations: ['Worldwide'], countries: [] },
          { site: 'freehire', enabled: true, locations: ['Worldwide'], countries: [], easy_apply: false, freehire_facets: null },
          { site: 'upwork', enabled: true, locations: ['Worldwide'], countries: [], easy_apply: false },
          { site: 'linkedin', enabled: true, locations: ['EMEA', 'Worldwide'], countries: [], easy_apply: false }
        ]
      };

      const execRadio = document.querySelector(`input[name="macroExecMode"][value="${ms.execution_mode || 'per_provider'}"]`);
      if (execRadio) execRadio.checked = true;

      const hoursRadio = document.querySelector(`input[name="macroHoursMode"][value="${ms.hours_mode || 'auto_from_last_run'}"]`);
      if (hoursRadio) hoursRadio.checked = true;

      const defH = document.getElementById('macroDefaultHoursOld');
      if (defH) defH.value = ms.default_hours_old || 8;
      const maxH = document.getElementById('macroMaxAutoHoursOld');
      if (maxH) maxH.value = ms.max_auto_hours_old || 72;
      const rw = document.getElementById('macroResultsWanted');
      if (rw) rw.value = ms.results_wanted || 50;
      const ll = document.getElementById('macroLlmLimit');
      if (ll) ll.value = ms.llm_limit || 50;

      draftMacroSteps = JSON.parse(JSON.stringify(ms.steps || []));
      renderMacroStepsInModal();

      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }

    function closeMacroSettingsModal() {
      const modal = document.getElementById('macroSettingsModal');
      if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }
    }

    function toggleMacroStepEnabled(idx) {
      if (!draftMacroSteps[idx]) return;
      draftMacroSteps[idx].enabled = !draftMacroSteps[idx].enabled;
      renderMacroStepsInModal();
    }

    function setMacroHirifyMode(idx, mode) {
      if (!draftMacroSteps[idx]) return;
      draftMacroSteps[idx].hirify_mode = mode;
      renderMacroStepsInModal();
    }

    function toggleMacroStepEasyApply(idx) {
      if (!draftMacroSteps[idx]) return;
      draftMacroSteps[idx].easy_apply = !draftMacroSteps[idx].easy_apply;
      renderMacroStepsInModal();
    }

    function toggleMacroStepLocation(idx, val, isCountry) {
      const step = draftMacroSteps[idx];
      if (!step) return;
      const field = isCountry ? 'countries' : 'locations';
      const arr = Array.isArray(step[field]) ? step[field] : [];
      const pos = arr.indexOf(val);
      if (pos >= 0) {
        if (arr.length > 1) {
          arr.splice(pos, 1);
        } else {
          showToast(currentLang === 'ru' ? 'Оставьте хотя бы одну локацию для системы' : 'Keep at least one location selected');
          return;
        }
      } else {
        arr.push(val);
      }
      step[field] = arr;
      renderMacroStepsInModal();
    }

    function renderMacroStepsInModal() {
      const container = document.getElementById('macroStepsContainer');
      if (!container) return;

      container.innerHTML = draftMacroSteps.map((step, idx) => {
        const site = step.site;
        const meta = MACRO_SITE_LABELS[site] || { title: site, icon: '🌐', badge: '' };
        const pCfg = PROVIDER_CONFIG[site] || PROVIDER_CONFIG.linkedin;
        const checkInfo = cachedProviderChecks ? cachedProviderChecks[site] : null;
        const fmt = formatHoursAgoBadge(checkInfo);
        const recHours = (checkInfo && checkInfo.recommended_hours_old) ? checkInfo.recommended_hours_old : (document.getElementById('macroDefaultHoursOld')?.value || 8);

        const selectedValues = (Array.isArray(step.locations) && step.locations.length ? step.locations : ['EMEA']);

        const showLocations = !(site === 'hirify' && (step.hirify_mode || 'feeds') === 'feeds') && site !== 'freehire';

        const chipsHtml = (pCfg.options || []).map(opt => {
          const isSel = selectedValues.includes(opt.value);
          const chipCls = isSel
            ? 'px-2.5 py-1 rounded-md text-xs font-semibold bg-violet-600 text-white border border-violet-400 shadow cursor-pointer transition'
            : 'px-2.5 py-1 rounded-md text-xs font-medium bg-slate-900 text-slate-400 border border-slate-700 hover:border-slate-500 hover:text-slate-200 cursor-pointer transition';
          return `<button type="button" onclick="toggleMacroStepLocation(${idx}, '${escapeJsArg(opt.value)}', false)" class="${chipCls}">${escapeHtml(opt.label)}</button>`;
        }).join('');

        return `
          <div class="p-3.5 rounded-xl border transition ${step.enabled ? 'bg-slate-900/95 border-violet-700/60' : 'bg-slate-950/60 border-slate-800 opacity-60'} space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2.5">
                <label class="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input type="checkbox" ${step.enabled ? 'checked' : ''} onchange="toggleMacroStepEnabled(${idx})"
                    class="rounded bg-slate-950 border-slate-600 text-violet-600 focus:ring-0 w-4 h-4 cursor-pointer" />
                  <span class="text-sm font-bold text-white">${meta.icon} ${escapeHtml(meta.title)}</span>
                </label>
                <span class="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">${escapeHtml(meta.badge)}</span>
                <span class="${fmt.cls}" title="${escapeHtml(fmt.tooltip)}">${escapeHtml(fmt.shortText)}</span>
                <span class="text-[11px] text-violet-300 font-mono">→ авто: <strong>${recHours}ч</strong></span>
              </div>

              <div class="flex items-center gap-2">
                ${pCfg.supportsEasyApply ? `
                  <label class="inline-flex items-center gap-1.5 text-xs text-slate-300 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-700 cursor-pointer select-none">
                    <input type="checkbox" ${step.easy_apply ? 'checked' : ''} onchange="toggleMacroStepEasyApply(${idx})" class="rounded bg-slate-900 border-slate-600 text-indigo-600" />
                    <span>⚡ Easy Apply</span>
                  </label>
                ` : ''}
              </div>
            </div>

            ${site === 'hirify' ? `
              <div class="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span class="text-slate-400">Режим Hirify:</span>
                <button type="button" onclick="setMacroHirifyMode(${idx}, 'feeds')"
                  class="px-2.5 py-1 rounded-md text-xs font-medium border transition ${(step.hirify_mode || 'feeds') === 'feeds' ? 'bg-indigo-600 text-white border-indigo-400' : 'bg-slate-950 text-slate-400 border-slate-700'}">
                  🎯 Все активные фильтры (Feeds)
                </button>
                <button type="button" onclick="setMacroHirifyMode(${idx}, 'custom')"
                  class="px-2.5 py-1 rounded-md text-xs font-medium border transition ${step.hirify_mode === 'custom' ? 'bg-indigo-600 text-white border-indigo-400' : 'bg-slate-950 text-slate-400 border-slate-700'}">
                  🔍 По строке поиска и локациям
                </button>
              </div>
            ` : ''}

            ${showLocations ? `
              <div class="space-y-1.5 pt-1">
                <div class="text-[11px] text-slate-300">
                  🌍 <strong>Охват поиска</strong> <span class="text-slate-400">(достаточно отметить <code>Worldwide</code> и <code>EMEA</code>, чтобы захватить всю глобальную удалёнку):</span>
                </div>
                <div class="flex flex-wrap gap-1.5">
                  ${chipsHtml}
                </div>
              </div>
            ` : site === 'freehire' ? `
              <div class="text-[11px] text-cyan-300/90 pt-0.5">
                ⚡ <strong>FreeHire</strong> использует текущие настроенные фасеты из панели FreeHire (AI Archetype, Category, Seniority, Remote Geo, Skills и гигиену).
              </div>
            ` : `
              <div class="text-[11px] text-emerald-300/90 pt-0.5">
                🌍 В режиме <strong>Feeds</strong> Hirify сразу ищет глобальную удалёнку по всем вашим сохранённым фильтрам (дополнительные локации выбирать не нужно).
              </div>
            `}
          </div>
        `;
      }).join('');
    }

    function collectMacroSettingsFromModal() {
      const execRadio = document.querySelector('input[name="macroExecMode"]:checked');
      const hoursRadio = document.querySelector('input[name="macroHoursMode"]:checked');
      const steps = draftMacroSteps.map(s => {
        if (s.site === 'freehire') {
          return { ...s, freehire_facets: getFreeHireFacetsConfig() };
        }
        return s;
      });
      return {
        execution_mode: execRadio ? execRadio.value : 'per_provider',
        hours_mode: hoursRadio ? hoursRadio.value : 'auto_from_last_run',
        default_hours_old: parseInt(document.getElementById('macroDefaultHoursOld')?.value || '8', 10),
        max_auto_hours_old: parseInt(document.getElementById('macroMaxAutoHoursOld')?.value || '72', 10),
        results_wanted: parseInt(document.getElementById('macroResultsWanted')?.value || '50', 10),
        llm_limit: parseInt(document.getElementById('macroLlmLimit')?.value || '50', 10),
        steps: steps
      };
    }

    async function saveMacroSettingsFromModal(andRun = false) {
      const payload = collectMacroSettingsFromModal();
      try {
        const res = await fetch('/api/pipeline/macro-settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        if (data.macro_settings) cachedMacroSettings = data.macro_settings;
        if (data.provider_checks) {
          cachedProviderChecks = data.provider_checks;
          renderProviderCheckBadges();
        }
        closeMacroSettingsModal();
        if (andRun) {
          showToast(currentLang === 'ru' ? '⚡ Настройки сохранены, запускаем авто-обход систем...' : '⚡ Settings saved, starting macro pipeline...');
          await startMacroPipeline(cachedMacroSettings);
        } else {
          showToast(currentLang === 'ru' ? '💾 Настройки авто-обхода сохранены!' : '💾 Macro settings saved!');
        }
      } catch (err) {
        showToast('Ошибка сохранения настроек макроса: ' + err.message);
      }
    }

    function bindSearchUiSettingsListeners() {
      const onFieldChange = () => scheduleSaveSearchUiSettings();
      const locEl = document.getElementById('location');
      if (locEl) {
        locEl.addEventListener('change', () => {
          const provider = getSelectedProvider();
          if (provider && provider !== 'freehire') {
            searchUiSettingsState.locations_by_provider = {
              ...(searchUiSettingsState.locations_by_provider || {}),
              [provider]: locEl.value,
            };
          }
          scheduleSaveSearchUiSettings();
        });
      }
      const termsEl = document.getElementById('searchTerms');
      if (termsEl) {
        termsEl.addEventListener('change', onFieldChange);
        termsEl.addEventListener('input', onFieldChange);
      }
      const llmLimitEl = document.getElementById('llmLimit');
      if (llmLimitEl) llmLimitEl.addEventListener('change', onFieldChange);
      const easyEl = document.getElementById('easyApply');
      if (easyEl) easyEl.addEventListener('change', onFieldChange);
      const feedEl = document.getElementById('hirifyFeedSelect');
      if (feedEl) feedEl.addEventListener('change', onFieldChange);
    }

    async function loadSearchUiSettings() {
      try {
        const res = await fetch('/api/pipeline/search-settings');
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        const s = data.search_settings || {};
        searchUiSettingsState = {
          ...searchUiSettingsState,
          ...s,
          locations_by_provider: {
            ...(searchUiSettingsState.locations_by_provider || {}),
            ...(s.locations_by_provider || {}),
          },
        };

        if (s.search_terms) {
          const termsEl = document.getElementById('searchTerms');
          if (termsEl) termsEl.value = s.search_terms;
        }
        if (s.llm_limit) {
          const llmLimitEl = document.getElementById('llmLimit');
          if (llmLimitEl) llmLimitEl.value = s.llm_limit;
        }
        if (typeof s.easy_apply === 'boolean') {
          const easyEl = document.getElementById('easyApply');
          if (easyEl) easyEl.checked = s.easy_apply;
        }
        if (s.hirify_mode) {
          const modeRadio = document.querySelector(`input[name="hirifyModeRadio"][value="${s.hirify_mode}"]`);
          if (modeRadio) modeRadio.checked = true;
        }
        if (s.provider) {
          const provRadio = document.querySelector(`input[name="siteProvider"][value="${s.provider}"]`);
          if (provRadio) provRadio.checked = true;
        }

        let needMigrateFreeHireToDb = false;
        if (s.freehire_facets && typeof s.freehire_facets === 'object') {
          freehireFacetsState = { ...getDefaultFreeHireFacets(), ...s.freehire_facets };
          try {
            localStorage.setItem(FREEHIRE_STORAGE_KEY, JSON.stringify(freehireFacetsState));
          } catch (_) {}
          if (freehireUiInitialized) {
            renderFreeHireFacetChips();
            syncFreeHireNonChipInputs();
            fetchFreeHireFacetsPreview();
          }
        } else {
          // Однократная миграция сохранённых фасетов FreeHire из localStorage в jobs.db
          try {
            if (localStorage.getItem(FREEHIRE_STORAGE_KEY)) {
              needMigrateFreeHireToDb = true;
            }
          } catch (_) {}
        }

        searchUiSettingsHydrated = true;
        onProviderChange(false);
        if (needMigrateFreeHireToDb) {
          scheduleSaveSearchUiSettings(true);
        }
      } catch (err) {
        console.warn('Не удалось загрузить настройки поиска из БД:', err);
        searchUiSettingsHydrated = true;
      }
    }

    // =========================================================================
    // Analytics Dashboard & Charts
    // =========================================================================
    let analyticsDays = 0; // 0 = all time, 7, 30, 90
    let analyticsTimelineMode = 'applied'; // 'applied' | 'processed'
    let analyticsCompanyRejectMode = 'all'; // 'all' | 'specific'
    let analyticsFilterRejectMode = 'auto'; // 'auto' | 'user'
    let expandedCompanyRejectCat = null;
    let cachedAnalyticsData = null;

    function setCompanyRejectMode(mode) {
      analyticsCompanyRejectMode = mode === 'specific' ? 'specific' : 'all';
      const btnAll = document.getElementById('btnCompanyRejectAll');
      const btnSpec = document.getElementById('btnCompanyRejectSpecific');
      if (btnAll && btnSpec) {
        if (analyticsCompanyRejectMode === 'all') {
          btnAll.className = 'px-2.5 py-1 rounded-md bg-indigo-600 text-white font-semibold transition';
          btnSpec.className = 'px-2.5 py-1 rounded-md text-slate-400 hover:text-white transition';
        } else {
          btnSpec.className = 'px-2.5 py-1 rounded-md bg-indigo-600 text-white font-semibold transition';
          btnAll.className = 'px-2.5 py-1 rounded-md text-slate-400 hover:text-white transition';
        }
      }
      if (cachedAnalyticsData) {
        renderAnalyticsCompanyRejects(cachedAnalyticsData);
      }
    }

    function toggleCompanyRejectCat(cat) {
      expandedCompanyRejectCat = (expandedCompanyRejectCat === cat) ? null : cat;
      if (cachedAnalyticsData) {
        renderAnalyticsCompanyRejects(cachedAnalyticsData);
      }
    }

    function setFilterRejectMode(mode) {
      analyticsFilterRejectMode = mode === 'user' ? 'user' : 'auto';
      const btnAuto = document.getElementById('btnFilterRejectAuto');
      const btnUser = document.getElementById('btnFilterRejectUser');
      if (btnAuto && btnUser) {
        if (analyticsFilterRejectMode === 'auto') {
          btnAuto.className = 'px-2 py-0.5 rounded bg-indigo-600 text-white font-semibold transition';
          btnUser.className = 'px-2 py-0.5 rounded text-slate-400 hover:text-white transition';
        } else {
          btnUser.className = 'px-2 py-0.5 rounded bg-indigo-600 text-white font-semibold transition';
          btnAuto.className = 'px-2 py-0.5 rounded text-slate-400 hover:text-white transition';
        }
      }
      if (cachedAnalyticsData) {
        renderAnalyticsRejectReasons(cachedAnalyticsData);
      }
    }

    function setAnalyticsPeriod(days) {
      analyticsDays = Number(days) || 0;
      document.querySelectorAll('.analytics-period-btn').forEach(btn => {
        const d = Number(btn.dataset.days || 0);
        if (d === analyticsDays) {
          btn.className = 'analytics-period-btn px-2.5 py-1 rounded-md bg-indigo-600 text-white font-semibold transition';
        } else {
          btn.className = 'analytics-period-btn px-2.5 py-1 rounded-md text-slate-400 hover:text-white transition';
        }
      });
      loadAnalytics();
    }

    function setAnalyticsTimelineMode(mode) {
      analyticsTimelineMode = mode === 'processed' ? 'processed' : 'applied';
      const btnApp = document.getElementById('btnTimelineApplied');
      const btnProc = document.getElementById('btnTimelineProcessed');
      if (btnApp && btnProc) {
        if (analyticsTimelineMode === 'applied') {
          btnApp.className = 'px-2.5 py-1 rounded-md bg-indigo-600 text-white font-semibold transition';
          btnProc.className = 'px-2.5 py-1 rounded-md text-slate-400 hover:text-white transition';
        } else {
          btnProc.className = 'px-2.5 py-1 rounded-md bg-indigo-600 text-white font-semibold transition';
          btnApp.className = 'px-2.5 py-1 rounded-md text-slate-400 hover:text-white transition';
        }
      }
      if (cachedAnalyticsData) {
        renderAnalyticsTimeline(cachedAnalyticsData);
      }
    }

    function jumpToAppliedStage(stage) {
      switchTab('applied');
      appliedStageFilter = stage || 'all';
    }

    async function loadAnalytics() {
      const kpiEl = document.getElementById('analyticsKpiGrid');
      if (kpiEl && !cachedAnalyticsData) {
        kpiEl.innerHTML = `<div class="col-span-full text-center py-8 text-xs text-slate-400">${currentLang === 'ru' ? 'Загрузка аналитики...' : 'Loading analytics...'}</div>`;
      }
      try {
        const res = await fetch(`/api/jobs/analytics?days=${encodeURIComponent(analyticsDays)}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        cachedAnalyticsData = data;
        renderAnalytics(data);
      } catch (err) {
        if (kpiEl) {
          kpiEl.innerHTML = `<div class="col-span-full text-center py-8 text-xs text-rose-400">${currentLang === 'ru' ? 'Ошибка загрузки аналитики:' : 'Failed to load analytics:'} ${escapeHtml(String(err))}</div>`;
        }
      }
    }

    function renderAnalytics(data) {
      if (!data) return;
      renderAnalyticsKpis(data);
      renderAnalyticsFunnel(data);
      renderAnalyticsDonut(data);
      renderAnalyticsTimeline(data);
      renderAnalyticsCompanyRejects(data);
      renderAnalyticsSources(data);
      renderAnalyticsRejectReasons(data);
    }

    function renderAnalyticsKpis(data) {
      const el = document.getElementById('analyticsKpiGrid');
      if (!el) return;
      const s = data.summary || {};
      const r = data.rates || {};
      const ru = currentLang === 'ru';

      const cards = [
        {
          icon: '📥',
          label: ru ? 'Обработано' : 'Processed',
          value: s.total_processed || 0,
          sub: ru
            ? `Подходящих: ${s.matched_actionable || 0} (${r.match_rate || 0}%)`
            : `Matched: ${s.matched_actionable || 0} (${r.match_rate || 0}%)`,
          border: 'border-slate-700/90',
          valColor: 'text-white',
          onClick: "switchTab('top')",
        },
        {
          icon: '🚀',
          label: ru ? 'Зааплаено' : 'Applied',
          value: s.applied_total || 0,
          sub: ru
            ? `Ждут ответа: ${s.applied_waiting || 0} • ${r.apply_rate || 0}%`
            : `Waiting: ${s.applied_waiting || 0} • ${r.apply_rate || 0}%`,
          border: 'border-indigo-700/60',
          valColor: 'text-indigo-300',
          onClick: "jumpToAppliedStage('all')",
        },
        {
          icon: '📩',
          label: ru ? 'Подтверждения' : 'Confirmed',
          value: s.applied_confirmed || 0,
          sub: ru
            ? `Всего ответов: ${s.applied_with_response || 0} (${r.response_rate || 0}%)`
            : `Any reply: ${s.applied_with_response || 0} (${r.response_rate || 0}%)`,
          border: 'border-cyan-700/60',
          valColor: 'text-cyan-300',
          onClick: "jumpToAppliedStage('confirmed')",
        },
        {
          icon: '💬',
          label: ru ? 'Интервью / Тест' : 'Interviews',
          value: s.applied_interview || 0,
          sub: ru
            ? `Конверсия: ${r.interview_rate || 0}% от откликов`
            : `Rate: ${r.interview_rate || 0}% of applied`,
          border: 'border-violet-700/60',
          valColor: 'text-violet-300',
          onClick: "jumpToAppliedStage('active_interviews')",
        },
        {
          icon: '🏆',
          label: ru ? 'Офферы' : 'Offers',
          value: s.applied_offer || 0,
          sub: ru
            ? `Конверсия: ${r.offer_rate || 0}%`
            : `Rate: ${r.offer_rate || 0}%`,
          border: 'border-emerald-700/60',
          valColor: 'text-emerald-300',
          onClick: "jumpToAppliedStage('offer')",
        },
        {
          icon: '❌',
          label: ru ? 'Отказы компаний' : 'Company Rejects',
          value: s.applied_rejected || 0,
          sub: ru
            ? `${r.rejection_rate || 0}% • Без ответа: ${s.applied_no_response || 0}`
            : `${r.rejection_rate || 0}% • Ghosted: ${s.applied_no_response || 0}`,
          border: 'border-rose-700/60',
          valColor: 'text-rose-300',
          onClick: "jumpToAppliedStage('rejected_by_company')",
        },
      ];

      el.innerHTML = cards.map(c => `
        <button type="button" onclick="${c.onClick}" class="text-left p-3.5 rounded-xl bg-slate-900/90 hover:bg-slate-800/90 border ${c.border} transition group cursor-pointer">
          <div class="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>${c.icon} ${c.label}</span>
            <span class="opacity-0 group-hover:opacity-100 text-[10px] text-slate-400 transition">→</span>
          </div>
          <div class="text-2xl font-bold ${c.valColor} tracking-tight">${Number(c.value).toLocaleString()}</div>
          <div class="text-[11px] text-slate-400 mt-1 truncate" title="${escapeHtml(c.sub)}">${escapeHtml(c.sub)}</div>
        </button>
      `).join('');
    }

    function renderAnalyticsFunnel(data) {
      const el = document.getElementById('analyticsFunnel');
      const subEl = document.getElementById('analyticsFunnelSubtitle');
      if (!el) return;
      const ru = currentLang === 'ru';
      const funnel = data.funnel || [];
      const s = data.summary || {};

      if (subEl) {
        subEl.textContent = ru
          ? `Отклик → Ответ: ${data.rates?.response_rate || 0}%`
          : `Apply → Reply: ${data.rates?.response_rate || 0}%`;
      }

      const labels = {
        processed: ru ? '📥 Обработано вакансий' : '📥 Processed Jobs',
        matched: ru ? '✨ Прошли фильтр / Подошли' : '✨ Matched / Actionable',
        applied: ru ? '🚀 Отправлено откликов' : '🚀 Applied',
        any_response: ru ? '📬 Получен любой ответ' : '📬 Any Company Reply',
        confirmed_plus: ru ? '📩 Подтверждено и выше' : '📩 Confirmed+',
        interview_plus: ru ? '💬 Интервью / Тестовое+' : '💬 Interview / Test+',
        offer: ru ? '🏆 Оффер' : '🏆 Offer',
      };
      const colors = {
        processed: 'bg-slate-500',
        matched: 'bg-emerald-500',
        applied: 'bg-indigo-500',
        any_response: 'bg-sky-500',
        confirmed_plus: 'bg-cyan-500',
        interview_plus: 'bg-violet-500',
        offer: 'bg-amber-400',
      };

      const maxVal = Math.max(1, ...funnel.map(f => f.count || 0));
      const appliedBase = Math.max(1, s.applied_total || 0);

      el.innerHTML = funnel.map(step => {
        const isPostApply = step.pct_of_applied !== undefined;
        // Для пост-откликовых этапов показываем ширину относительно applied (если applied > 0),
        // чтобы нижние этапы воронки не схлопывались в 1px на фоне тысяч обработанных вакансий
        const relPct = isPostApply
          ? (s.applied_total > 0 ? Math.min(100, (step.count / appliedBase) * 100) : 0)
          : Math.min(100, (step.count / maxVal) * 100);
        const barWidth = step.count > 0 ? Math.max(2, relPct) : 0;
        const pctLabel = isPostApply
          ? `${step.pct_of_applied}% ${ru ? 'от откл.' : 'of applied'}`
          : `${step.pct_of_processed}%`;
        return `
          <div class="space-y-1">
            <div class="flex items-center justify-between text-xs">
              <span class="text-slate-200 font-medium">${labels[step.key] || step.key}</span>
              <span class="font-mono text-slate-300">
                <strong class="text-white">${Number(step.count).toLocaleString()}</strong>
                <span class="text-slate-400 text-[11px] ml-1">(${pctLabel})</span>
              </span>
            </div>
            <div class="w-full h-2.5 rounded-full bg-slate-950 overflow-hidden border border-slate-800/80">
              <div class="h-full rounded-full ${colors[step.key] || 'bg-indigo-500'} transition-all duration-300" style="width: ${barWidth.toFixed(1)}%"></div>
            </div>
          </div>
        `;
      }).join('');
    }

    function renderAnalyticsDonut(data) {
      const el = document.getElementById('analyticsDonutWrap');
      if (!el) return;
      const ru = currentLang === 'ru';
      const s = data.summary || {};
      const st = data.application_stages || {};
      const total = s.applied_total || 0;

      const slices = [
        { key: 'applied', label: ru ? 'Ожидают ответа' : 'Waiting Reply', count: s.applied_waiting || 0, color: '#64748b' },
        { key: 'confirmed', label: ru ? 'Подтверждение получено' : 'Confirmed', count: s.applied_confirmed || 0, color: '#06b6d4' },
        { key: 'active_interviews', label: ru ? 'Интервью / Тестовое' : 'Interview / Test', count: s.applied_interview || 0, color: '#8b5cf6' },
        { key: 'offer', label: ru ? 'Оффер' : 'Offer', count: s.applied_offer || 0, color: '#10b981' },
        { key: 'rejected_by_company', label: ru ? 'Отказ компании' : 'Rejected', count: s.applied_rejected || 0, color: '#f43f5e' },
        { key: 'no_response', label: ru ? 'Нет ответа (ghost)' : 'No Response', count: s.applied_no_response || 0, color: '#f59e0b' },
      ];

      const radius = 56;
      const strokeWidth = 20;
      const circumference = 2 * Math.PI * radius;
      let offset = 0;

      const segmentsSvg = total > 0
        ? slices.filter(sl => sl.count > 0).map(sl => {
            const frac = sl.count / total;
            const dash = frac * circumference;
            const seg = `
              <circle cx="76" cy="76" r="${radius}" fill="transparent"
                stroke="${sl.color}" stroke-width="${strokeWidth}"
                stroke-dasharray="${dash.toFixed(2)} ${(circumference - dash).toFixed(2)}"
                stroke-dashoffset="${(-offset).toFixed(2)}"
                class="cursor-pointer transition-opacity hover:opacity-80"
                onclick="jumpToAppliedStage('${sl.key}')">
                <title>${escapeHtml(sl.label)}: ${sl.count} (${((sl.count / total) * 100).toFixed(1)}%)</title>
              </circle>
            `;
            offset += dash;
            return seg;
          }).join('')
        : `<circle cx="76" cy="76" r="${radius}" fill="transparent" stroke="#1e293b" stroke-width="${strokeWidth}" />`;

      const detailedInterviewBadges = [
        { k: 'ai_interview', label: 'AI', cnt: st.ai_interview || 0 },
        { k: 'hr_interview', label: 'HR', cnt: (st.hr_interview || 0) + (st.interview || 0) },
        { k: 'test_task', label: ru ? 'Тест' : 'Test', cnt: st.test_task || 0 },
        { k: 'tech_interview', label: 'Tech', cnt: st.tech_interview || 0 },
        { k: 'final_interview', label: 'Final', cnt: st.final_interview || 0 },
      ].filter(x => x.cnt > 0);

      const legendHtml = slices.map(sl => {
        const pct = total > 0 ? ((sl.count / total) * 100).toFixed(1) : '0.0';
        return `
          <button type="button" onclick="jumpToAppliedStage('${sl.key}')"
            class="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-950/70 hover:bg-slate-800 border border-slate-800/80 text-xs transition cursor-pointer">
            <span class="flex items-center gap-2 text-slate-200 truncate">
              <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${sl.color}"></span>
              <span class="truncate">${escapeHtml(sl.label)}</span>
            </span>
            <span class="font-mono text-slate-300 shrink-0">
              <strong class="text-white">${sl.count}</strong>
              <span class="text-slate-500 text-[11px] ml-1">${pct}%</span>
            </span>
          </button>
        `;
      }).join('');

      const subBadgesHtml = detailedInterviewBadges.length > 0
        ? `<div class="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800/80">
             <span class="text-[11px] text-slate-400">${ru ? 'Этапы интервью:' : 'Interview stages:'}</span>
             ${detailedInterviewBadges.map(b => `
               <button type="button" onclick="jumpToAppliedStage('${b.k}')"
                 class="px-2 py-0.5 rounded bg-violet-950/70 hover:bg-violet-900 text-violet-200 border border-violet-700/60 text-[11px] font-mono cursor-pointer">
                 ${b.label}: ${b.cnt}
               </button>
             `).join('')}
           </div>`
        : '';

      el.innerHTML = `
        <div class="relative shrink-0">
          <svg width="152" height="152" viewBox="0 0 152 152" class="-rotate-90">
            ${segmentsSvg}
          </svg>
          <div class="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <div class="text-2xl font-bold text-white">${total}</div>
            <div class="text-[10px] text-slate-400 uppercase tracking-wider">${ru ? 'откликов' : 'applied'}</div>
          </div>
        </div>
        <div class="flex-1 w-full space-y-1.5">
          ${legendHtml}
          ${subBadgesHtml}
        </div>
      `;
    }

    function renderAnalyticsTimeline(data) {
      const wrap = document.getElementById('analyticsTimelineWrap');
      const legendEl = document.getElementById('analyticsTimelineLegend');
      if (!wrap) return;
      const ru = currentLang === 'ru';
      const rawTimeline = data.timeline || [];

      if (rawTimeline.length === 0) {
        if (legendEl) legendEl.innerHTML = '';
        wrap.innerHTML = `<div class="text-center py-8 text-xs text-slate-500">${ru ? 'Нет данных за выбранный период' : 'No activity data for this period'}</div>`;
        return;
      }

      // Если "Всё время" и дней очень много (>45), показываем последние 45 активных дней
      const timeline = rawTimeline.length > 45 ? rawTimeline.slice(-45) : rawTimeline;

      const series = analyticsTimelineMode === 'processed'
        ? [
            { key: 'processed', label: ru ? 'Обработано' : 'Processed', color: '#475569' },
            { key: 'matched', label: ru ? 'Подошли' : 'Matched', color: '#10b981' },
            { key: 'applied', label: ru ? 'Зааплаено' : 'Applied', color: '#6366f1' },
          ]
        : [
            { key: 'applied', label: ru ? 'Зааплаено' : 'Applied', color: '#6366f1' },
            { key: 'confirmed', label: ru ? 'Подтверждения' : 'Confirmed', color: '#06b6d4' },
            { key: 'interview', label: ru ? 'Интервью' : 'Interviews', color: '#a855f7' },
            { key: 'rejected_by_company', label: ru ? 'Отказы' : 'Rejected', color: '#f43f5e' },
          ];

      if (legendEl) {
        legendEl.innerHTML = series.map(sr => `
          <span class="inline-flex items-center gap-1.5">
            <span class="w-2.5 h-2.5 rounded-sm" style="background:${sr.color}"></span>
            <span>${escapeHtml(sr.label)}</span>
          </span>
        `).join('');
      }

      const maxVal = Math.max(
        1,
        ...timeline.flatMap(day => series.map(sr => day[sr.key] || 0))
      );

      const chartHeight = 190;
      const padTop = 14;
      const padBottom = 34;
      const padLeft = 38;
      const padRight = 14;
      const plotH = chartHeight - padTop - padBottom;
      const groupSlot = Math.max(18, Math.min(44, Math.floor(860 / Math.max(1, timeline.length))));
      const chartWidth = Math.max(520, padLeft + padRight + timeline.length * groupSlot);
      const plotW = chartWidth - padLeft - padRight;
      const innerSlot = groupSlot * 0.8;
      const barW = Math.max(3, Math.floor(innerSlot / series.length));

      // Горизонтальная сетка (4 уровня)
      const gridLines = [0, 0.25, 0.5, 0.75, 1].map(frac => {
        const y = padTop + plotH * (1 - frac);
        const val = Math.round(maxVal * frac);
        return `
          <line x1="${padLeft}" y1="${y.toFixed(1)}" x2="${chartWidth - padRight}" y2="${y.toFixed(1)}"
            stroke="#1e293b" stroke-width="1" stroke-dasharray="${frac === 0 ? '' : '3 3'}" />
          <text x="${padLeft - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" fill="#64748b" font-size="10" font-family="monospace">${val}</text>
        `;
      }).join('');

      const labelStep = Math.max(1, Math.ceil(timeline.length / 10));

      const barsSvg = timeline.map((day, idx) => {
        const groupX = padLeft + idx * groupSlot + (groupSlot - barW * series.length) / 2;
        const tooltipLines = [
          day.date,
          ...series.map(sr => `${sr.label}: ${day[sr.key] || 0}`),
        ].join('\n');

        const rects = series.map((sr, sIdx) => {
          const val = day[sr.key] || 0;
          if (val <= 0) return '';
          const h = Math.max(2, (val / maxVal) * plotH);
          const x = groupX + sIdx * barW;
          const y = padTop + plotH - h;
          return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(2, barW - 1)}" height="${h.toFixed(1)}" rx="1.5" fill="${sr.color}" />`;
        }).join('');

        const showLabel = idx % labelStep === 0 || idx === timeline.length - 1;
        const shortDate = (day.date || '').slice(5); // MM-DD
        const xLabel = showLabel
          ? `<text x="${(padLeft + idx * groupSlot + groupSlot / 2).toFixed(1)}" y="${chartHeight - 12}" text-anchor="middle" fill="#94a3b8" font-size="10" font-family="monospace">${escapeHtml(shortDate)}</text>`
          : '';

        return `
          <g class="group">
            <rect x="${(padLeft + idx * groupSlot).toFixed(1)}" y="${padTop}" width="${groupSlot}" height="${plotH}" fill="transparent" class="hover:fill-slate-800/40">
              <title>${escapeHtml(tooltipLines)}</title>
            </rect>
            ${rects}
            ${xLabel}
          </g>
        `;
      }).join('');

      wrap.innerHTML = `
        <svg viewBox="0 0 ${chartWidth} ${chartHeight}" class="w-full min-w-[520px] h-[200px] select-none">
          ${gridLines}
          ${barsSvg}
        </svg>
      `;
    }

    function renderAnalyticsSources(data) {
      const el = document.getElementById('analyticsSourcesWrap');
      if (!el) return;
      const ru = currentLang === 'ru';
      const sources = data.by_source || [];
      if (sources.length === 0) {
        el.innerHTML = `<div class="text-xs text-slate-500 py-4 text-center">${ru ? 'Нет данных' : 'No data'}</div>`;
        return;
      }
      el.innerHTML = `
        <table class="w-full text-xs text-left border-collapse">
          <thead>
            <tr class="text-slate-400 border-b border-slate-800">
              <th class="py-2 pr-2 font-medium">${ru ? 'Источник' : 'Source'}</th>
              <th class="py-2 px-2 text-right font-medium">${ru ? 'Обраб.' : 'Proc.'}</th>
              <th class="py-2 px-2 text-right font-medium">${ru ? 'Откл.' : 'Applied'}</th>
              <th class="py-2 px-2 text-right font-medium">${ru ? 'Подтв.' : 'Conf.'}</th>
              <th class="py-2 px-2 text-right font-medium">${ru ? 'Инт.' : 'Int.'}</th>
              <th class="py-2 px-2 text-right font-medium">${ru ? 'Отказ' : 'Rej.'}</th>
              <th class="py-2 pl-2 text-right font-medium">${ru ? 'Ответ %' : 'Reply %'}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-800/60">
            ${sources.map(src => `
              <tr class="hover:bg-slate-800/40 transition">
                <td class="py-2 pr-2 font-medium text-slate-200 capitalize">${escapeHtml(src.site)}</td>
                <td class="py-2 px-2 text-right font-mono text-slate-300">${src.processed}</td>
                <td class="py-2 px-2 text-right font-mono text-indigo-300 font-semibold">${src.applied}</td>
                <td class="py-2 px-2 text-right font-mono text-cyan-300">${src.confirmed}</td>
                <td class="py-2 px-2 text-right font-mono text-violet-300">${src.interview + src.offer}</td>
                <td class="py-2 px-2 text-right font-mono text-rose-300">${src.rejected_by_company}</td>
                <td class="py-2 pl-2 text-right font-mono text-slate-200">${src.applied > 0 ? src.response_rate + '%' : '—'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    }

    function renderAnalyticsCompanyRejects(data) {
      const wrap = document.getElementById('analyticsCompanyRejectsWrap');
      const badgesEl = document.getElementById('analyticsCompanyRejectBadges');
      if (!wrap) return;
      const ru = currentLang === 'ru';
      const allGroups = data.company_reject_reasons || [];
      const cSum = data.company_reject_summary || {};

      if (badgesEl) {
        if ((cSum.total || 0) > 0) {
          badgesEl.innerHTML = `
            <span class="px-2 py-0.5 rounded-md bg-rose-950/70 text-rose-200 border border-rose-800/60 font-mono">
              ${ru ? 'Конкретных:' : 'Specific:'} <strong>${cSum.specific_count || 0}</strong> (${cSum.specific_pct || 0}%)
            </span>
            <span class="px-2 py-0.5 rounded-md bg-slate-800/90 text-slate-300 border border-slate-700 font-mono">
              ${ru ? 'Шаблонных:' : 'Generic:'} <strong>${cSum.generic_count || 0}</strong> (${cSum.generic_pct || 0}%)
            </span>
          `;
        } else {
          badgesEl.innerHTML = '';
        }
      }

      const groups = analyticsCompanyRejectMode === 'specific'
        ? allGroups.filter(g => g.category !== 'generic_template')
        : allGroups;

      if (groups.length === 0) {
        wrap.innerHTML = `<div class="col-span-full text-xs text-slate-500 py-6 text-center">${ru ? 'Нет отказов компаний за выбранный период' : 'No company rejections for this period'}</div>`;
        return;
      }

      const meta = {
        generic_template: { label: ru ? '📄 Шаблонный отказ / Без причины' : '📄 Generic Template / No Reason', bar: 'bg-slate-500' },
        skills_mismatch: { label: ru ? '🛠️ Стек / Опыт / Профиль' : '🛠️ Skills / Stack / Experience', bar: 'bg-rose-500' },
        competition: { label: ru ? '⚔️ Высокая конкуренция / Другие' : '⚔️ High Competition / Others Chosen', bar: 'bg-orange-500' },
        location_geo: { label: ru ? '🌍 Локация / Гео / Релокация' : '🌍 Location / Geo / Relocation', bar: 'bg-amber-500' },
        role_closed: { label: ru ? '🔒 Вакансия закрыта / Заморозка' : '🔒 Role Closed / Hiring Frozen', bar: 'bg-sky-500' },
        salary_terms: { label: ru ? '💰 Зарплата / Условия' : '💰 Salary / Terms', bar: 'bg-emerald-500' },
        ghosted_after_stage: { label: ru ? '👻 Пропали после этапа' : '👻 Ghosted After Stage', bar: 'bg-purple-500' },
        language: { label: ru ? '🗣️ Язык / Английский' : '🗣️ Language / English', bar: 'bg-cyan-500' },
        self_withdrew: { label: ru ? '🙋 Отказался сам' : '🙋 Candidate Withdrew', bar: 'bg-indigo-500' },
        other: { label: ru ? '💬 Прочие / Заметки' : '💬 Other / Notes', bar: 'bg-slate-400' },
      };

      const denom = analyticsCompanyRejectMode === 'specific'
        ? Math.max(1, groups.reduce((acc, g) => acc + (g.count || 0), 0))
        : Math.max(1, cSum.total || 1);
      const maxCnt = Math.max(1, ...groups.map(g => g.count || 0));

      wrap.innerHTML = groups.map(g => {
        const info = meta[g.category] || { label: g.category, bar: 'bg-rose-500' };
        const pct = ((g.count / denom) * 100).toFixed(1);
        const barW = Math.max(3, (g.count / maxCnt) * 100);
        const isOpen = expandedCompanyRejectCat === g.category;
        const examples = g.examples || [];

        const examplesHtml = isOpen && examples.length > 0
          ? `<div class="mt-2.5 pt-2 border-t border-slate-800/90 space-y-1.5 max-h-48 overflow-y-auto pr-1">
              ${examples.map(ex => `
                <div class="text-[11px] bg-slate-950/80 border border-slate-800/70 rounded-lg px-2.5 py-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-semibold text-slate-200 truncate">${escapeHtml(ex.company)}</span>
                    <span class="text-slate-500 truncate max-w-[55%]">${escapeHtml(ex.title || '')}</span>
                  </div>
                  ${ex.reason ? `<div class="text-slate-400 mt-0.5 leading-snug">${escapeHtml(ex.reason)}</div>` : ''}
                </div>
              `).join('')}
              ${g.count > examples.length ? `<div class="text-[10px] text-slate-500 text-right">${ru ? `Показано ${examples.length} из ${g.count}` : `Showing ${examples.length} of ${g.count}`}</div>` : ''}
            </div>`
          : '';

        return `
          <div class="p-3 rounded-xl bg-slate-950/60 border ${isOpen ? 'border-rose-600/70' : 'border-slate-800/80 hover:border-slate-700'} transition">
            <button type="button" onclick="toggleCompanyRejectCat('${g.category}')" class="w-full text-left space-y-1.5 cursor-pointer">
              <div class="flex items-center justify-between gap-2 text-xs">
                <span class="text-slate-200 font-medium truncate">${info.label}</span>
                <span class="font-mono text-slate-300 shrink-0 flex items-center gap-1.5">
                  <strong class="text-white">${g.count}</strong>
                  <span class="text-slate-400 text-[11px]">(${pct}%)</span>
                  <span class="text-[10px] text-slate-500">${isOpen ? '▲' : '▼'}</span>
                </span>
              </div>
              <div class="w-full h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-800/80">
                <div class="h-full rounded-full ${info.bar}" style="width:${barW.toFixed(1)}%"></div>
              </div>
            </button>
            ${examplesHtml}
          </div>
        `;
      }).join('');

      // Отображаем разбивку "После какого этапа приходят отказы"
      const rasWrap = document.getElementById('analyticsRejectedAfterWrap');
      const rasList = data.rejected_after_stages || [];
      if (rasWrap) {
        if (rasList.length > 0) {
          rasWrap.classList.remove('hidden');
          const stageLabel = st => {
            if (st === 'applied') return ru ? '📄 Скрининг CV (до интервью)' : '📄 CV Screen';
            if (st === 'confirmed') return ru ? '📩 После подтверждения' : '📩 After Confirmation';
            const m = getAppStageMeta(st);
            return `${m.icon} ${m.label}`;
          };
          rasWrap.innerHTML = `
            <div class="text-xs font-semibold text-slate-300">📍 ${ru ? 'После какого этапа приходят отказы:' : 'Rejections by stage reached:'}</div>
            <div class="flex flex-wrap gap-1.5">
              ${rasList.map(item => `
                <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-slate-200">
                  <span>${escapeHtml(stageLabel(item.stage))}</span>
                  <strong class="font-mono text-rose-300">${item.count}</strong>
                  <span class="font-mono text-[10px] text-slate-500">(${item.pct}%)</span>
                </span>
              `).join('')}
            </div>
          `;
        } else {
          rasWrap.classList.add('hidden');
        }
      }
    }

    function renderAnalyticsRejectReasons(data) {
      const el = document.getElementById('analyticsRejectReasonsWrap');
      if (!el) return;
      const ru = currentLang === 'ru';
      const isUser = analyticsFilterRejectMode === 'user';
      const reasons = isUser ? (data.user_reject_reasons || []) : (data.auto_reject_reasons || []);
      if (reasons.length === 0) {
        el.innerHTML = `<div class="text-xs text-slate-500 py-4 text-center">${
          isUser
            ? (ru ? 'Нет пользовательских отклонений за этот период' : 'No manual Not-a-fit rejections in this period')
            : (ru ? 'Нет авто-отсевов за этот период' : 'No auto-rejections in this period')
        }</div>`;
        return;
      }

      const catLabels = isUser
        ? {
            location: ru ? '🌍 Локация / Гражданство / Командировки' : '🌍 Location / Visa / Travel',
            stack: ru ? '🛠️ Не подходит стек / опыт' : '🛠️ Stack / Experience Mismatch',
            seniority: ru ? '🎖️ Не подходит грейд / менеджмент' : '🎖️ Seniority / Management Mismatch',
            language: ru ? '🗣️ Уровень языка / Английский' : '🗣️ Language / English Level',
            compensation_terms: ru ? '💰 Компенсация / Условия / Гибрид' : '💰 Compensation / Terms / Hybrid',
            domain_company: ru ? '🏭 Неинтересная сфера / компания' : '🏭 Uninteresting Domain / Company',
            unavailable: ru ? '🔒 Вакансия больше недоступна' : '🔒 No Longer Available',
            no_reason: ru ? '📄 Без указания причины' : '📄 No Details Given',
            other: ru ? '💬 Прочее' : '💬 Other',
          }
        : {
            location: ru ? '🌍 Локация / Geo-lock' : '🌍 Location / Geo-lock',
            low_score: ru ? '📉 Низкий скор ИИ' : '📉 Low AI Score',
            missing_keywords: ru ? '🔑 Нет ключевых слов' : '🔑 Missing Keywords',
            excluded_title: ru ? '🏷️ Неподходящая роль' : '🏷️ Excluded Title',
            seniority: ru ? '🎖️ Неподходящий грейд' : '🎖️ Seniority Mismatch',
            language: ru ? '🗣️ Требуется язык' : '🗣️ Language Requirement',
            industry: ru ? '🏭 Исключённая отрасль' : '🏭 Excluded Industry',
            bad_board: ru ? '⛔ Чёрный список ATS' : '⛔ Blacklisted ATS',
            contract: ru ? '📄 Формат контракта' : '📄 Contract Format',
            other: ru ? '⚙️ Прочие фильтры' : '⚙️ Other Filters',
            unmatched: ru ? '❓ Не соответствует' : '❓ Unmatched',
          };

      const barClass = isUser ? 'bg-amber-500/80' : 'bg-rose-500/80';
      const maxCnt = Math.max(1, ...reasons.map(r => r.count));
      el.innerHTML = reasons.map(item => {
        const w = Math.max(3, (item.count / maxCnt) * 100);
        return `
          <div class="space-y-1">
            <div class="flex items-center justify-between text-xs">
              <span class="text-slate-200">${escapeHtml(catLabels[item.category] || item.category)}</span>
              <span class="font-mono text-slate-300">
                <strong class="text-white">${item.count}</strong>
                <span class="text-slate-500 text-[11px] ml-1">(${item.pct}%)</span>
              </span>
            </div>
            <div class="w-full h-2 rounded-full bg-slate-950 overflow-hidden border border-slate-800/80">
              <div class="h-full rounded-full ${barClass}" style="width:${w.toFixed(1)}%"></div>
            </div>
          </div>
        `;
      }).join('');
    }

    applyLanguage();
    bindSearchUiSettingsListeners();
    onProviderChange(false);
    loadSearchUiSettings();
    loadMacroAndProvidersStatus();
    loadJobs();
    loadSkillsMatrix();
    pollPipelineStatus();
    updateLogButtonState();
