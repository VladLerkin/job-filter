---
name: check-updates
description: Check for Python (PyPI) and Frontend (npm) dependency updates, update requirements/package.json, and verify builds and tests
---

# Check Updates Skill for Job Filter

## 1. Python Backend Dependencies (PyPI)
1. Run the Python update check script using the project's virtual environment:
   ```bash
   ./.venv/bin/python .agents/skills/check-updates/scripts/check_updates.py
   ```
2. Review the summary table for packages marked as `Update Avail`.
3. Check for **stable releases only** (ignoring alphas, betas, pre-releases).
4. Update selected packages in the virtual environment:
   ```bash
   ./.venv/bin/pip install --upgrade <package_name>
   ```
5. Keep dependency files in sync:
   - Update pinned versions in `requirements.txt` and `requirements-dev.txt`.
   - Review version bounds/workarounds in `pyproject.toml` (for example, temporary upper bounds like `opentelemetry-api<1.46.0` once upstream fixes compatibility).

## 2. Frontend Dependencies (`frontend/`, npm)
1. Check for outdated npm packages in `frontend/`:
   ```bash
   cd frontend && npm outdated
   ```
2. Review **Current**, **Wanted** (semver-compatible), and **Latest** versions:
   - Apply safe minor/patch updates with `npm update`.
   - For major upgrades (e.g. React, Vite, Tailwind CSS, TypeScript, Recharts), review breaking changes before bumping `frontend/package.json` and running `npm install`.
3. Verify TypeScript compilation and the production Vite bundle:
   ```bash
   cd frontend && npm run build
   ```

## 3. Final Verification
1. Run the full Python test suite to ensure no regressions:
   ```bash
   ./.venv/bin/pytest tests/
   ```
2. Verify the distributable wheel still builds cleanly with the updated frontend bundle:
   ```bash
   uv build --wheel
   ```
3. Review `README.md` and update any mentioned Python/Node.js prerequisites, stack details, or dependency versions if they changed.
