#!/bin/bash

# release_app.sh
# Automates the release process for Job Filter:
# 1. Builds React frontend (tsc + vite) to catch UI build errors early
# 2. Verifies pytest test suite passes
# 3. Verifies Python wheel builds cleanly with bundled UI (via uv)
# 4. Commits all changes with "Release vX.Y.Z"
# 5. Tags the release with annotated release notes from RELEASE_NOTES.md
# 6. Pushes commit and tag to origin (triggers GitHub Actions wheel release)
# 7. Updates local `uv tool` installation if `uv` is available

set -e

INIT_FILE="job_filter/__init__.py"
NOTES_FILE="RELEASE_NOTES.md"

if [ ! -f "$INIT_FILE" ]; then
    echo "Error: Could not find $INIT_FILE"
    exit 1
fi

CURRENT_VERSION=$(grep -E '^__version__\s*=' "$INIT_FILE" | awk -F '"' '{print $2}')

if [ -z "$CURRENT_VERSION" ]; then
    echo "Error: Could not read version from $INIT_FILE"
    exit 1
fi

TAG_NAME="v$CURRENT_VERSION"
echo "🚀 Preparing release for: $TAG_NAME"

# 1. Build React frontend (typecheck + bundle) before releasing
if [ -d "frontend" ] && command -v npm >/dev/null 2>&1; then
    echo "⚛️  Building React frontend..."
    (cd frontend && npm run build)
fi

# 2. Run test suite before releasing
if [ -f ".venv/bin/pytest" ]; then
    echo "🧪 Running pytest suite..."
    .venv/bin/pytest tests/ -q
elif command -v pytest >/dev/null 2>&1; then
    echo "🧪 Running pytest suite..."
    pytest tests/ -q
fi

# 3. Verify wheel build locally with bundled UI (dist/ is gitignored)
WHEEL_PATH=""
if command -v uv >/dev/null 2>&1; then
    echo "📦 Building and verifying Python wheel..."
    rm -rf dist
    uv build --wheel
    WHEEL_PATH="dist/job_filter-${CURRENT_VERSION}-py3-none-any.whl"
    python3 -c "
import zipfile, sys
whl = sys.argv[1]
with zipfile.ZipFile(whl) as zf:
    assert 'job_filter/_web/v2/index.html' in zf.namelist(), f'Missing bundled UI in {whl}'
print('✅ Verified wheel:', whl)
" "$WHEEL_PATH"
fi

# 4. Stage and commit
git add .
git commit -m "Release $TAG_NAME" || echo "Nothing new to commit before tagging"

# Extract release notes for this version from RELEASE_NOTES.md
# Looks for "## vCURRENT_VERSION" up to next "## v"
RELEASE_NOTES=""
if [ -f "$NOTES_FILE" ]; then
    RELEASE_NOTES=$(awk "/^## v$CURRENT_VERSION/ {flag=1; next} /^## v/ {flag=0} flag" "$NOTES_FILE" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')
fi

# Tag release
if [ -n "$RELEASE_NOTES" ]; then
    git tag -a "$TAG_NAME" -m "Release $TAG_NAME" -m "$RELEASE_NOTES"
    echo "🏷️ Committed and created annotated tag: $TAG_NAME with release notes."
else
    git tag "$TAG_NAME"
    echo "🏷️ Committed and tagged: $TAG_NAME (no release notes found in $NOTES_FILE)."
fi

# Push to origin
CURRENT_BRANCH=$(git rev-parse --abbrev-ref HEAD)
echo "📤 Pushing branch '$CURRENT_BRANCH' and tag '$TAG_NAME' to origin..."
git push origin "$CURRENT_BRANCH"
git push origin "$TAG_NAME"

# 7. Update local uv tool installation if wheel was built
if [ -n "$WHEEL_PATH" ] && [ -f "$WHEEL_PATH" ] && command -v uv >/dev/null 2>&1; then
    echo "🔄 Updating local job-filter CLI installation..."
    uv tool install --force "$WHEEL_PATH"
fi

echo "🎉 Release $TAG_NAME completed and pushed! GitHub Actions will publish the .whl to GitHub Releases."
