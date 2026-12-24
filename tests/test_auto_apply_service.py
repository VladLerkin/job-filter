"""Тесты сервиса интеграции с job-auto-applier и хранения PDF."""
from pathlib import Path
from unittest.mock import patch

import pytest

from job_filter import config
from job_filter.services import auto_apply_service


def test_stored_apply_pdf_lifecycle(tmp_path, monkeypatch):
    pdf_path = tmp_path / "apply_resume.pdf"
    meta_path = tmp_path / "apply_resume.meta.json"
    monkeypatch.setattr(config, "APPLY_RESUME_PDF_PATH", pdf_path)
    monkeypatch.setattr(config, "APPLY_RESUME_META_PATH", meta_path)

    assert auto_apply_service.get_stored_apply_pdf_info()["exists"] is False

    with pytest.raises(ValueError):
        auto_apply_service.save_stored_apply_pdf(b"not a pdf", "bad.txt")

    saved = auto_apply_service.save_stored_apply_pdf(b"%PDF-1.4\nhello", "Vlad CV 2026.pdf")
    assert saved["exists"] is True
    assert saved["filename"] == "Vlad_CV_2026.pdf"
    assert saved["size_bytes"] == len(b"%PDF-1.4\nhello")

    info = auto_apply_service.get_stored_apply_pdf_info()
    assert info["exists"] is True
    assert info["filename"] == "Vlad_CV_2026.pdf"

    deleted = auto_apply_service.delete_stored_apply_pdf()
    assert deleted["exists"] is False
    assert not pdf_path.exists()


def test_resolve_applier_dir_and_autostart(tmp_path, monkeypatch):
    agent_dir = tmp_path / "job-auto-applier" / "agent-server" / "src"
    agent_dir.mkdir(parents=True)
    (agent_dir / "server.js").write_text("// stub", encoding="utf-8")

    monkeypatch.setattr(config, "AUTO_APPLIER_DIR", tmp_path / "job-auto-applier")
    resolved = auto_apply_service._resolve_applier_agent_dir()
    assert resolved == tmp_path / "job-auto-applier" / "agent-server"

    health_calls = {"n": 0}

    def fake_health(timeout=1.5):
        health_calls["n"] += 1
        return {"ok": True} if health_calls["n"] >= 3 else None

    with (
        patch.object(auto_apply_service, "_is_applier_healthy", side_effect=fake_health),
        patch.object(auto_apply_service.subprocess, "Popen") as mock_popen,
        patch.object(auto_apply_service.time, "sleep"),
    ):
        res = auto_apply_service.ensure_applier_running(wait_timeout=5.0)
        assert res["started"] is True
        mock_popen.assert_called_once()
        cmd = mock_popen.call_args[0][0]
        assert cmd[1] == "src/server.js"


def test_shutdown_spawned_applier_kills_process_group(monkeypatch):
    import signal
    from unittest.mock import MagicMock

    fake_proc = MagicMock()
    fake_proc.pid = 42424
    fake_proc.poll.return_value = None
    monkeypatch.setattr(auto_apply_service, "_spawned_applier_proc", fake_proc)

    sent_signals = []

    def fake_killpg(pgid, sig):
        sent_signals.append((pgid, sig))

    if hasattr(auto_apply_service.os, "killpg"):
        monkeypatch.setattr(auto_apply_service.os, "killpg", fake_killpg)

    auto_apply_service.shutdown_spawned_applier()

    assert auto_apply_service._spawned_applier_proc is None
    if hasattr(auto_apply_service.os, "killpg"):
        assert sent_signals == [(42424, signal.SIGTERM)]
    fake_proc.wait.assert_called_once()
