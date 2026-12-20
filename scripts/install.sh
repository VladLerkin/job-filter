#!/usr/bin/env sh
set -eu

REPO="${JOB_FILTER_GITHUB_REPO:-VladLerkin/job-filter}"
API_URL="https://api.github.com/repos/${REPO}/releases/latest"

echo "🎯 Installing Job Filter from ${REPO}..."

# 1. Ensure uv is installed
if ! command -v uv >/dev/null 2>&1; then
  if [ -x "${HOME}/.local/bin/uv" ]; then
    export PATH="${HOME}/.local/bin:${PATH}"
  else
    echo "📦 Installing uv (Python package & runtime manager)..."
    curl -LsSf https://astral.sh/uv/install.sh | sh
    export PATH="${HOME}/.local/bin:${HOME}/.cargo/bin:${PATH}"
  fi
fi

# 2. Fetch latest wheel URL from GitHub Releases
echo "🔍 Fetching latest release metadata..."
WHEEL_URL="$(curl -fsSL -H "Accept: application/vnd.github+json" "${API_URL}" \
  | grep -oE '"browser_download_url"[[:space:]]*:[[:space:]]*"[^"]+\.whl"' \
  | head -n 1 \
  | sed -E 's/.*"([^"]+)"$/\1/')"

if [ -z "${WHEEL_URL}" ]; then
  echo "❌ Could not find a .whl asset in the latest GitHub Release of ${REPO}." >&2
  exit 1
fi

echo "⬇️  Installing ${WHEEL_URL}..."
uv tool install --force "${WHEEL_URL}"
uv tool update-shell >/dev/null 2>&1 || true

# 3. Create double-clickable Desktop shortcut
JOB_FILTER_BIN="${HOME}/.local/bin/job-filter"
if [ -x "${JOB_FILTER_BIN}" ]; then
  PATH="${HOME}/.local/bin:${PATH}" "${JOB_FILTER_BIN}" install-shortcut || true
elif command -v job-filter >/dev/null 2>&1; then
  job-filter install-shortcut || true
fi

echo ""
echo "✅ Job Filter installed!"
echo "   Desktop: Double-click 'Job Filter' on your Desktop"
echo "   CLI:     job-filter"
echo "   Upgrade: job-filter upgrade (also runs automatically on startup)"
echo "   Info:    job-filter info"
echo ""
echo "   (If 'job-filter' is not found yet, restart your terminal or add ~/.local/bin to PATH.)"
