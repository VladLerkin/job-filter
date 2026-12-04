"""Роут отдачи главной страницы веб-интерфейса (React UI)."""
from fastapi import APIRouter
from fastapi.responses import HTMLResponse

from job_filter import config

router = APIRouter(tags=["ui"])

V2_INDEX_HTML_PATH = config.FRONTEND_DIST_DIR / "index.html"

_NOT_BUILT_HTML = (
    "<h1>Job Filter UI not built yet</h1>"
    "<p>Run <code>cd frontend &amp;&amp; npm install &amp;&amp; npm run build</code>.</p>"
)


@router.get("/", response_class=HTMLResponse)
def index():
    if V2_INDEX_HTML_PATH.is_file():
        return V2_INDEX_HTML_PATH.read_text(encoding="utf-8")
    return _NOT_BUILT_HTML


@router.get("/v2", response_class=HTMLResponse)
@router.get("/v2/{full_path:path}", response_class=HTMLResponse)
def index_v2(full_path: str = ""):
    if V2_INDEX_HTML_PATH.is_file():
        return V2_INDEX_HTML_PATH.read_text(encoding="utf-8")
    return _NOT_BUILT_HTML
