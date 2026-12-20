"""CLI entrypoint for `job-filter` (installed via uv tool / pip)."""
from __future__ import annotations

import argparse
import os
import shutil
import socket
import sqlite3
import subprocess
import sys
import threading
import time
import webbrowser
from datetime import datetime
from pathlib import Path

import requests

from job_filter import config


def _parse_version(raw: str) -> tuple[int, ...]:
    cleaned = raw.strip().lstrip("vV")
    parts: list[int] = []
    for token in cleaned.split("."):
        digits = "".join(ch for ch in token if ch.isdigit())
        parts.append(int(digits) if digits else 0)
    return tuple(parts)


def _open_url_in_browser(url: str) -> bool:
    """Opens a URL in the system default browser reliably across macOS, Windows, and Linux.

    On macOS, Python's `webbrowser.open()` invokes `osascript`, which can fail silently
    without Automation permissions; calling `open <url>` directly avoids that issue.
    """
    try:
        if sys.platform == "darwin":
            res = subprocess.run(
                ["open", url],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                check=False,
            )
            if res.returncode == 0:
                return True
        elif sys.platform == "win32":
            os.startfile(url)  # type: ignore[attr-defined]
            return True
        else:
            xdg = shutil.which("xdg-open")
            if xdg:
                res = subprocess.run(
                    [xdg, url],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    check=False,
                )
                if res.returncode == 0:
                    return True
    except Exception:
        pass
    return bool(webbrowser.open(url))


def _open_browser_when_ready(host: str, port: int, timeout_sec: float = 15.0) -> None:
    browse_host = "127.0.0.1" if host in ("0.0.0.0", "::", "") else host
    url = f"http://{browse_host}:{port}"
    deadline = time.monotonic() + timeout_sec
    while time.monotonic() < deadline:
        try:
            with socket.create_connection((browse_host, port), timeout=0.3):
                time.sleep(0.25)
                opened = _open_url_in_browser(url)
                if opened:
                    print(
                        f"\n🚀 Opening {url} in your browser...\n"
                        f"👉 Если браузер не открылся автоматически, откройте вручную: {url}\n",
                        flush=True,
                    )
                else:
                    print(
                        f"\n👉 Не удалось открыть браузер автоматически — откройте эту ссылку вручную: {url}\n",
                        flush=True,
                    )
                return
        except OSError:
            time.sleep(0.2)


def _maybe_auto_update(args: argparse.Namespace) -> None:
    """Checks GitHub Releases on startup in installed mode and self-upgrades if newer.

    Fails open on any network/upgrade error so startup is never blocked.
    """
    if config.IS_SOURCE_CHECKOUT:
        return
    if getattr(args, "no_update", False):
        return
    if os.getenv("JOB_FILTER_NO_AUTO_UPDATE", "").strip().lower() in ("1", "true", "yes"):
        return
    if os.getenv("JOB_FILTER_SKIP_AUTO_UPDATE") == "1":
        return

    uv_bin = _find_uv()
    if not uv_bin:
        return

    try:
        release = _fetch_latest_release(config.GITHUB_REPO, timeout=2.5)
    except Exception:
        return

    latest_tag = str(release.get("tag_name") or "").strip()
    latest_ver = latest_tag.lstrip("vV")
    if not latest_ver or _parse_version(latest_ver) <= _parse_version(config.APP_VERSION):
        return

    assets = release.get("assets") or []
    wheel_asset = next(
        (a for a in assets if str(a.get("name", "")).endswith(".whl")),
        None,
    )
    if not wheel_asset or not wheel_asset.get("browser_download_url"):
        return

    wheel_url = str(wheel_asset["browser_download_url"])
    print(f"⬆️  Updating Job Filter: v{config.APP_VERSION} -> v{latest_ver}...")
    try:
        proc = subprocess.run([uv_bin, "tool", "install", "--force", wheel_url])
    except Exception as exc:
        print(f"⚠️  Auto-update failed ({exc}); continuing with v{config.APP_VERSION}.", file=sys.stderr)
        return

    if proc.returncode != 0:
        print(f"⚠️  Auto-update failed; continuing with v{config.APP_VERSION}.", file=sys.stderr)
        return

    print(f"✅ Updated to v{latest_ver}! Restarting...")
    env = os.environ.copy()
    env["JOB_FILTER_SKIP_AUTO_UPDATE"] = "1"
    exe = shutil.which("job-filter") or sys.argv[0]
    argv = [exe, *sys.argv[1:]]
    if sys.platform == "win32":
        raise SystemExit(subprocess.run(argv, env=env).returncode)
    os.execve(exe, argv, env)


def _cmd_serve(args: argparse.Namespace) -> int:
    _maybe_auto_update(args)

    import uvicorn

    host: str = args.host
    port: int = args.port
    browse_host = "127.0.0.1" if host in ("0.0.0.0", "::", "") else host
    url = f"http://{browse_host}:{port}"

    print(f"🎯 Job Filter v{config.APP_VERSION}")
    print(f"🌐 UI:   {url}")
    print(f"💾 Data: {config.DB_PATH}")
    if not args.no_browser:
        threading.Thread(
            target=_open_browser_when_ready,
            args=(host, port),
            daemon=True,
        ).start()

    uvicorn.run(
        "job_filter.api.app:app",
        host=host,
        port=port,
        reload=args.reload,
    )
    return 0


def _find_uv() -> str | None:
    found = shutil.which("uv")
    if found:
        return found
    candidates = [
        Path.home() / ".local" / "bin" / ("uv.exe" if sys.platform == "win32" else "uv"),
        Path.home() / ".cargo" / "bin" / ("uv.exe" if sys.platform == "win32" else "uv"),
    ]
    for path in candidates:
        if path.is_file():
            return str(path)
    return None


def _fetch_latest_release(repo: str, timeout: float = 15.0) -> dict:
    api_url = f"https://api.github.com/repos/{repo}/releases/latest"
    resp = requests.get(
        api_url,
        headers={
            "Accept": "application/vnd.github+json",
            "User-Agent": f"job-filter/{config.APP_VERSION}",
        },
        timeout=timeout,
    )
    resp.raise_for_status()
    return resp.json()


def _cmd_upgrade(args: argparse.Namespace) -> int:
    repo = config.GITHUB_REPO
    print(f"🔍 Checking latest release for {repo} (current: v{config.APP_VERSION})...")
    try:
        release = _fetch_latest_release(repo)
    except requests.HTTPError as exc:
        status = exc.response.status_code if exc.response is not None else "?"
        print(f"❌ Failed to fetch latest release (HTTP {status}): {exc}", file=sys.stderr)
        return 1
    except Exception as exc:
        print(f"❌ Failed to reach GitHub Releases: {exc}", file=sys.stderr)
        return 1

    latest_tag = str(release.get("tag_name") or "").strip()
    latest_ver = latest_tag.lstrip("vV")
    assets = release.get("assets") or []
    wheel_asset = next(
        (a for a in assets if str(a.get("name", "")).endswith(".whl")),
        None,
    )

    if not latest_ver:
        print("❌ Release metadata did not include a version tag.", file=sys.stderr)
        return 1

    is_newer = _parse_version(latest_ver) > _parse_version(config.APP_VERSION)
    if args.check:
        if is_newer:
            print(f"⬆️ Update available: v{config.APP_VERSION} -> v{latest_ver}")
            print("   Run `job-filter upgrade` to install.")
        else:
            print(f"✅ Already up to date (v{config.APP_VERSION}).")
        return 0

    if not is_newer and not args.force:
        print(f"✅ Already up to date (v{config.APP_VERSION}). Use --force to reinstall.")
        return 0

    if not wheel_asset or not wheel_asset.get("browser_download_url"):
        print(
            f"❌ Release {latest_tag} does not contain a .whl asset yet.",
            file=sys.stderr,
        )
        return 1

    uv_bin = _find_uv()
    if not uv_bin:
        print(
            "❌ `uv` was not found in PATH. Install uv first: https://docs.astral.sh/uv/",
            file=sys.stderr,
        )
        return 1

    wheel_url = str(wheel_asset["browser_download_url"])
    print(f"⬇️ Installing v{latest_ver} from {wheel_asset['name']}...")
    proc = subprocess.run([uv_bin, "tool", "install", "--force", wheel_url])
    if proc.returncode != 0:
        print("❌ Upgrade failed.", file=sys.stderr)
        return proc.returncode

    print(f"✅ Upgraded Job Filter to v{latest_ver}! Your data at {config.DB_PATH} was preserved.")
    return 0


def _cmd_info(args: argparse.Namespace) -> int:
    mode = "dev (source checkout)" if config.IS_SOURCE_CHECKOUT else "installed"
    print(f"Version:      {config.APP_VERSION}")
    print(f"Mode:         {mode}")
    print(f"Data dir:     {config.DATA_DIR}")
    print(f"Database:     {config.DB_PATH}")
    print(f"UI dir:       {config.FRONTEND_DIST_DIR} ({'ok' if config.FRONTEND_DIST_DIR.is_dir() else 'missing'})")
    print(f"GitHub repo:  {config.GITHUB_REPO}")

    if args.open:
        config.DATA_DIR.mkdir(parents=True, exist_ok=True)
        if sys.platform == "darwin":
            subprocess.run(["open", str(config.DATA_DIR)], check=False)
        elif sys.platform == "win32":
            os.startfile(str(config.DATA_DIR))  # type: ignore[attr-defined]
        else:
            subprocess.run(["xdg-open", str(config.DATA_DIR)], check=False)
    return 0


def _cmd_scrape(_args: argparse.Namespace) -> int:
    from job_filter.services.pipeline import fetch_and_filter_jobs

    matched = fetch_and_filter_jobs()
    print(f"\n🎯 Итого вакансий в сухом остатке (Score >= {config.FAIR_SCORE_THRESHOLD}): {len(matched)}\n")
    for job in matched:
        print(f"🔥 [{job.get('score')}/100 | {job.get('tier')}] {job['title']} @ {job['company']} ({job['date_posted']})")
        print(f"🔗 {job['url']}\n")
    return 0


def _cmd_rescore(args: argparse.Namespace) -> int:
    from job_filter.__main__ import _run_rescore_cli

    _run_rescore_cli(dry_run=bool(args.diff or args.dry_run))
    return 0


def _cmd_import_db(args: argparse.Namespace) -> int:
    source = Path(args.source).expanduser().resolve()
    if source.is_dir():
        source = source / "jobs.db"

    if not source.is_file():
        print(f"❌ Source database not found: {source}", file=sys.stderr)
        return 1

    target = config.DB_PATH.expanduser().resolve()
    if source == target:
        print(f"ℹ️ Source and target database are the same file ({target}). Nothing to do.")
        return 0

    target.parent.mkdir(parents=True, exist_ok=True)
    tmp_target = target.with_name(f".{target.name}.importing")

    try:
        src_conn = sqlite3.connect(f"file:{source}?mode=ro", uri=True, timeout=15.0)
        try:
            # Quick integrity/validity check that source is a real SQLite DB
            src_conn.execute("SELECT name FROM sqlite_master LIMIT 1;").fetchall()
            dst_conn = sqlite3.connect(tmp_target, timeout=15.0)
            try:
                src_conn.backup(dst_conn)
            finally:
                dst_conn.close()
        finally:
            src_conn.close()
    except sqlite3.DatabaseError as exc:
        if tmp_target.exists():
            tmp_target.unlink()
        print(f"❌ '{source}' is not a valid SQLite database: {exc}", file=sys.stderr)
        return 1

    if target.exists():
        ts = datetime.now().strftime("%Y%m%d-%H%M%S")
        backup_path = target.with_name(f"{target.name}.bak-{ts}")
        shutil.copy2(target, backup_path)
        print(f"🛟 Backed up existing database to: {backup_path}")
        for suffix in ("-wal", "-shm"):
            sidecar = Path(f"{target}{suffix}")
            if sidecar.exists():
                sidecar.unlink()

    os.replace(tmp_target, target)
    print(f"✅ Imported database: {source} -> {target}")

    if not args.no_env:
        src_env = source.parent / ".env"
        dst_env = target.parent / ".env"
        if src_env.is_file() and src_env.resolve() != dst_env.resolve():
            if not dst_env.exists() or args.overwrite_env:
                shutil.copy2(src_env, dst_env)
                print(f"✅ Copied .env: {src_env} -> {dst_env}")
            else:
                print(f"ℹ️ Existing .env preserved at {dst_env} (use --overwrite-env to replace).")

    return 0


def _get_default_desktop_dir() -> Path:
    """Returns the user's real Desktop directory (including OneDrive-redirected Desktop on Windows)."""
    if sys.platform == "win32":
        try:
            import ctypes

            buf = ctypes.create_unicode_buffer(260)
            # CSIDL_DESKTOPDIRECTORY = 0x0010
            if ctypes.windll.shell32.SHGetFolderPathW(0, 0x0010, 0, 0, buf) == 0 and buf.value:  # type: ignore[attr-defined]
                return Path(buf.value)
        except Exception:
            pass
    return Path.home() / "Desktop"


def _resolve_current_executable() -> str:
    """Resolves the path to this installed `job-filter` executable.

    Prefers the currently running `job-filter` entrypoint or `~/.local/bin/job-filter(.exe)`
    over `shutil.which("job-filter")` so an older copy earlier in PATH does not hijack
    the Desktop shortcut.
    """
    exe_name = "job-filter.exe" if sys.platform == "win32" else "job-filter"
    if sys.argv and sys.argv[0]:
        candidate = Path(sys.argv[0])
        if candidate.name.lower() in ("job-filter", "job-filter.exe") and candidate.is_file():
            return str(candidate.resolve())
    uv_bin = Path.home() / ".local" / "bin" / exe_name
    if uv_bin.is_file():
        return str(uv_bin)
    return shutil.which("job-filter") or str(uv_bin)


def _create_desktop_shortcut(desktop_dir: Path | None = None) -> Path:
    """Creates a double-clickable desktop launcher for Job Filter on macOS, Windows, or Linux."""
    desktop = desktop_dir or _get_default_desktop_dir()
    desktop.mkdir(parents=True, exist_ok=True)
    exe = _resolve_current_executable()

    if sys.platform == "darwin":
        shortcut = desktop / "Job Filter.command"
        shortcut.write_text(
            "#!/bin/zsh\n"
            'export PATH="$HOME/.local/bin:$HOME/.cargo/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"\n'
            f'"{exe}"\n'
            "EXIT_CODE=$?\n"
            'if [ "$EXIT_CODE" -ne 0 ]; then\n'
            '  echo ""\n'
            '  echo "Job Filter exited with code $EXIT_CODE. Press any key to close..."\n'
            "  read -k 1\n"
            "fi\n",
            encoding="utf-8",
        )
        shortcut.chmod(0o755)
        return shortcut

    if sys.platform == "win32":
        lnk_path = desktop / "Job Filter.lnk"
        ps_script = (
            "$ws = New-Object -ComObject WScript.Shell; "
            f'$sc = $ws.CreateShortcut("{lnk_path}"); '
            f'$sc.TargetPath = "{exe}"; '
            f'$sc.WorkingDirectory = "{Path.home()}"; '
            '$sc.Description = "Launch Job Filter"; '
            "$sc.Save()"
        )
        res = subprocess.run(
            ["powershell", "-NoProfile", "-Command", ps_script],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=False,
        )
        if res.returncode == 0 and lnk_path.is_file():
            return lnk_path
        bat_path = desktop / "Job Filter.bat"
        bat_path.write_text(
            "@echo off\r\n"
            'set "PATH=%USERPROFILE%\\.local\\bin;%USERPROFILE%\\.cargo\\bin;%PATH%"\r\n'
            f'"{exe}"\r\n'
            "if errorlevel 1 pause\r\n",
            encoding="utf-8",
        )
        return bat_path

    desktop_file = desktop / "Job Filter.desktop"
    desktop_file.write_text(
        "[Desktop Entry]\n"
        "Type=Application\n"
        "Name=Job Filter\n"
        "Comment=Personal AI-powered job search workspace\n"
        f"Exec={exe}\n"
        "Terminal=true\n"
        "Categories=Utility;\n",
        encoding="utf-8",
    )
    desktop_file.chmod(0o755)
    return desktop_file


def _cmd_install_shortcut(args: argparse.Namespace) -> int:
    target_dir = Path(args.dir).expanduser() if args.dir else None
    try:
        shortcut = _create_desktop_shortcut(desktop_dir=target_dir)
    except Exception as exc:
        print(f"❌ Failed to create desktop shortcut: {exc}", file=sys.stderr)
        return 1
    print(f"🖥️  Created desktop shortcut: {shortcut}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="job-filter",
        description="Job Filter — personal AI-powered job search workspace and CRM.",
    )
    parser.add_argument(
        "-V",
        "--version",
        action="version",
        version=f"job-filter {config.APP_VERSION}",
    )
    parser.add_argument("--host", default="127.0.0.1", help="Host to bind web server (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8000, help="Port to bind web server (default: 8000)")
    parser.add_argument("--no-browser", action="store_true", help="Do not open browser automatically")
    parser.add_argument("--no-update", action="store_true", help="Skip automatic update check on startup")
    parser.add_argument("--reload", action="store_true", help="Enable uvicorn auto-reload (dev mode)")

    sub = parser.add_subparsers(dest="command")

    p_serve = sub.add_parser("serve", help="Start the Job Filter web UI (default)")
    p_serve.add_argument("--host", default="127.0.0.1", help="Host to bind (default: 127.0.0.1)")
    p_serve.add_argument("--port", type=int, default=8000, help="Port to bind (default: 8000)")
    p_serve.add_argument("--no-browser", action="store_true", help="Do not open browser automatically")
    p_serve.add_argument("--no-update", action="store_true", help="Skip automatic update check on startup")
    p_serve.add_argument("--reload", action="store_true", help="Enable uvicorn auto-reload")
    p_serve.set_defaults(func=_cmd_serve)

    p_upgrade = sub.add_parser("upgrade", help="Upgrade Job Filter to the latest GitHub Release")
    p_upgrade.add_argument("--check", action="store_true", help="Only check if a newer version is available")
    p_upgrade.add_argument("--force", action="store_true", help="Reinstall even if already on the latest version")
    p_upgrade.set_defaults(func=_cmd_upgrade)

    p_info = sub.add_parser("info", help="Show version, data directory, and configuration paths")
    p_info.add_argument("--open", action="store_true", help="Open the data directory in Finder/Explorer")
    p_info.set_defaults(func=_cmd_info)

    p_scrape = sub.add_parser("scrape", help="Run the scraping + AI scoring pipeline in CLI mode")
    p_scrape.set_defaults(func=_cmd_scrape)

    p_rescore = sub.add_parser("rescore", help="Recalculate scores for all evaluated vacancies")
    p_rescore.add_argument("--diff", action="store_true", help="Preview score changes without saving")
    p_rescore.add_argument("--dry-run", action="store_true", help="Alias for --diff")
    p_rescore.set_defaults(func=_cmd_rescore)

    p_import = sub.add_parser(
        "import-db",
        help="Migrate an existing jobs.db (and optional .env) into the Job Filter data directory",
    )
    p_import.add_argument("source", help="Path to existing jobs.db file or folder containing it")
    p_import.add_argument("--no-env", action="store_true", help="Do not copy adjacent .env file")
    p_import.add_argument(
        "--overwrite-env",
        action="store_true",
        help="Overwrite existing .env in the data directory if one is already present",
    )
    p_import.set_defaults(func=_cmd_import_db)

    p_shortcut = sub.add_parser(
        "install-shortcut",
        help="Create a double-clickable 'Job Filter' launcher on the Desktop",
    )
    p_shortcut.add_argument(
        "--dir",
        default=None,
        help="Custom directory for the shortcut (defaults to ~/Desktop)",
    )
    p_shortcut.set_defaults(func=_cmd_install_shortcut)

    return parser


def main(argv: list[str] | None = None) -> None:
    for stream in (sys.stdout, sys.stderr):
        reconfigure = getattr(stream, "reconfigure", None)
        if callable(reconfigure):
            try:
                reconfigure(errors="replace")
            except Exception:
                pass
    parser = build_parser()
    args = parser.parse_args(argv)
    func = getattr(args, "func", _cmd_serve)
    raise SystemExit(func(args))


if __name__ == "__main__":
    main()
