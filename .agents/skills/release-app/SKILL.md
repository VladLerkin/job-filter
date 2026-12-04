---
name: release-app
description: Release a new version of Job Filter (Bump version, Update Release Notes, Run Tests, Commit, Tag, Push)
---

# Release App Skill

When the user asks to release a new version of Job Filter, follow these steps strictly:

## 1. Pre-flight & Test Verification
Build the React frontend and run pytest to ensure both UI and backend pass before releasing:
```bash
(cd frontend && npm run build)
./.venv/bin/pytest tests/
```
If any build step or test fails, resolve the issue before proceeding with the release.

## 2. Bump Version
Run the version increment script from the project root:
```bash
.agents/skills/release-app/scripts/up_version.sh [patch|minor|major]
```
*(Default is `patch` if no argument is passed. Use `minor` for new features or `major` for breaking architectural changes)*.
This script automatically synchronizes the version across:
- `job_filter/__init__.py` (`__version__ = "X.Y.Z"`, also read dynamically by `pyproject.toml`)
- `job_filter/config.py` (`APP_VERSION = "X.Y.Z"`, also displayed automatically in the React sidebar)

Note the new version output by the script (e.g. `2.1.0`).

## 3. Draft Release Notes
Review recent git commits to generate a structured summary of changes:
```bash
git log --oneline -n 25
```
Group changes into clear sections:
- **Features & Architecture**
- **Integrations & Scraping**
- **UI & Usability**
- **Bug Fixes & Maintenance**

## 4. Update `RELEASE_NOTES.md`
Update `RELEASE_NOTES.md` in the project root by prepending a new section right below the `# Release Notes` heading:
```markdown
## vX.Y.Z
**Release Date:** Month Day, Year

### Features & Improvements
- Description of feature 1
- Description of feature 2

### Bug Fixes
- Description of bug fix
```

## 5. Publish Release
Run the automated release script from the project root:
```bash
.agents/skills/release-app/scripts/release_app.sh
```
This script will:
1. Build the React frontend (`frontend/dist`) to verify TypeScript & Vite.
2. Re-verify the `pytest` suite.
3. Build and verify the Python wheel (`uv build --wheel`) with bundled React UI.
4. Commit all updated files with `Release vX.Y.Z`.
5. Extract the release notes for `## vX.Y.Z` from `RELEASE_NOTES.md`.
6. Create an annotated git tag: `git tag -a vX.Y.Z -m "Release vX.Y.Z" -m "<release-notes>"`.
7. Push both the branch commit and the annotated tag to `origin` — which automatically triggers `.github/workflows/release.yml` to build and publish `job_filter-X.Y.Z-py3-none-any.whl` to GitHub Releases (enabling `job-filter upgrade` for users).
8. Update the local `uv tool` installation of `job-filter`.

