import pytest
from fastapi.testclient import TestClient

from app import app
from job_filter import config
from job_filter.db.connection import init_db
from job_filter.scoring.matrix import invalidate_matrix_cache


@pytest.fixture(autouse=True)
def isolated_test_db(tmp_path, monkeypatch):
    test_db = tmp_path / "test_api_jobs.db"
    monkeypatch.setattr(config, "DB_PATH", test_db)
    invalidate_matrix_cache()
    init_db(test_db)
    yield test_db
    invalidate_matrix_cache()



@pytest.fixture
def client():
    return TestClient(app)

