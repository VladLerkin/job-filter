#!/bin/zsh
cd "$(dirname "$0")" || exit 1

# Автоматически загружаем переменные из .env, если файл существует
if [ -f .env ]; then
  set -a
  source .env
  set +a
fi

PORT=8000
URL="http://localhost:${PORT}"

# Автоматическая сборка UI v2 при первом запуске, если dist отсутствует
if [ -d "frontend" ] && [ ! -f "frontend/dist/index.html" ] && command -v npm >/dev/null 2>&1; then
  echo "📦 Сборка фронтенда UI v2 (frontend/dist)..."
  (cd frontend && ([ -d node_modules ] || npm install) && npm run build)
fi

echo "🚀 Запуск Job Filter на ${URL} ..."

# Автоматически открываем Job Filter в выделенном окне Chrome для авто-откликов (порт 9222),
# чтобы сам Job Filter и вкладки авто-аплая жили рядом в одном окне браузера.
open_in_job_browser() {
  local target_url="$1"
  local profile_dir="${HOME}/.ai-job-profile"
  local applier_dir="${JOB_AUTO_APPLIER_DIR:-${HOME}/IdeaProjects/job-auto-applier}"
  local ext_dir="${applier_dir}/chrome-extension"

  # Если выделенный Chrome на порту 9222 уже запущен — открываем в нём новую вкладку
  if curl -sf --max-time 1 "http://127.0.0.1:9222/json/version" >/dev/null 2>&1; then
    if curl -sf --max-time 2 -X PUT "http://127.0.0.1:9222/json/new?${target_url}" >/dev/null 2>&1; then
      return 0
    fi
  fi

  # Иначе запускаем выделенный Chrome сразу с URL Job Filter
  if [ -d "/Applications/Google Chrome.app" ]; then
    local chrome_args=(
      --remote-debugging-port=9222
      "--user-data-dir=${profile_dir}"
    )
    if [ -d "${ext_dir}" ]; then
      chrome_args+=("--load-extension=${ext_dir}")
    fi
    chrome_args+=("${target_url}")
    open -n -a "Google Chrome" --args "${chrome_args[@]}"
  else
    open "${target_url}"
  fi
}

(sleep 1.5 && open_in_job_browser "${URL}") &

exec .venv/bin/python -m uvicorn app:app --reload --port "${PORT}"

