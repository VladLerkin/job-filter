"""Роут отдачи главной страницы веб-интерфейса."""
from fastapi import APIRouter
from fastapi.responses import HTMLResponse

from job_filter import config

router = APIRouter(tags=["ui"])

INDEX_HTML_PATH = config.STATIC_DIR / "index.html"
V2_INDEX_HTML_PATH = config.FRONTEND_DIST_DIR / "index.html"


@router.get("/", response_class=HTMLResponse)
def index():
    if V2_INDEX_HTML_PATH.is_file():
        return V2_INDEX_HTML_PATH.read_text(encoding="utf-8")
    if INDEX_HTML_PATH.is_file():
        return INDEX_HTML_PATH.read_text(encoding="utf-8")
    return "<h1>UI file not found</h1>"


@router.get("/v1", response_class=HTMLResponse)
def index_v1():
    if INDEX_HTML_PATH.is_file():
        return INDEX_HTML_PATH.read_text(encoding="utf-8")
    return "<h1>Classic UI v1 file not found</h1>"


@router.get("/v2", response_class=HTMLResponse)
@router.get("/v2/{full_path:path}", response_class=HTMLResponse)
def index_v2(full_path: str = ""):
    if V2_INDEX_HTML_PATH.is_file():
        return V2_INDEX_HTML_PATH.read_text(encoding="utf-8")
    return (
        "<h1>UI v2 not built yet</h1>"
        "<p>Run <code>cd frontend &amp;&amp; npm install &amp;&amp; npm run build</code>.</p>"
    )
