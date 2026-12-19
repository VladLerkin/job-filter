"""Роут отдачи главной страницы веб-интерфейса (React UI)."""
from fastapi import APIRouter
from fastapi.responses import FileResponse, HTMLResponse

from job_filter import config

router = APIRouter(tags=["ui"])

V2_INDEX_HTML_PATH = config.FRONTEND_DIST_DIR / "index.html"

_NOT_BUILT_HTML = (
    "<h1>Job Filter UI not built yet</h1>"
    "<p>Run <code>cd frontend &amp;&amp; npm install &amp;&amp; npm run build</code>.</p>"
)


def _resolve_dist_file(rel_path: str):
    if not rel_path or rel_path.startswith("/") or ".." in rel_path.split("/"):
        return None
    base = config.FRONTEND_DIST_DIR.resolve()
    candidate = (base / rel_path).resolve()
    try:
        candidate.relative_to(base)
    except ValueError:
        return None
    return candidate if candidate.is_file() else None


@router.get("/", response_class=HTMLResponse)
def index():
    if V2_INDEX_HTML_PATH.is_file():
        return V2_INDEX_HTML_PATH.read_text(encoding="utf-8")
    return _NOT_BUILT_HTML


@router.get("/v2", response_class=HTMLResponse)
@router.get("/v2/{full_path:path}")
def index_v2(full_path: str = ""):
    static_file = _resolve_dist_file(full_path)
    if static_file is not None:
        return FileResponse(static_file)
    if V2_INDEX_HTML_PATH.is_file():
        return HTMLResponse(V2_INDEX_HTML_PATH.read_text(encoding="utf-8"))
    return HTMLResponse(_NOT_BUILT_HTML)
