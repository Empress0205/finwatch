import os
from fastapi import APIRouter, HTTPException, Query, BackgroundTasks, Depends
from fastapi.responses import FileResponse
from pydantic import BaseModel
from app.db.reports import api_get_reports, api_get_report_by_id
from app.api.deps import get_current_user, get_user_header_or_query

router = APIRouter()

VALID_SCOPES       = {"tanzania", "east_africa", "africa", "global"}
VALID_PERIOD_TYPES = {"daily", "weekly", "monthly"}


class GenerateRequest(BaseModel):
    scope:       str = "east_africa"
    period_type: str = "daily"


@router.get("/reports")
def list_reports(
    limit:       int = Query(20, ge=1, le=100),
    offset:      int = Query(0, ge=0),
    scope:       str = Query(None),
    period_type: str = Query(None),
    _user:       dict = Depends(get_current_user),
):
    if scope and scope not in VALID_SCOPES:
        raise HTTPException(status_code=400, detail=f"Invalid scope. Must be one of: {VALID_SCOPES}")
    if period_type and period_type not in VALID_PERIOD_TYPES:
        raise HTTPException(status_code=400, detail=f"Invalid period_type. Must be one of: {VALID_PERIOD_TYPES}")
    return api_get_reports(limit=limit, offset=offset, scope=scope, period_type=period_type)


@router.get("/reports/{report_id}")
def get_report(report_id: int, _user: dict = Depends(get_current_user)):
    report = api_get_report_by_id(report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    return report


@router.get("/reports/{report_id}/pdf")
def download_report_pdf(report_id: int, _: dict = Depends(get_user_header_or_query)):
    report = api_get_report_by_id(report_id)
    if not report or not report.get("pdf_path"):
        raise HTTPException(status_code=404, detail="PDF not available for this report")
    if not os.path.exists(report["pdf_path"]):
        raise HTTPException(status_code=404, detail="PDF file not found on disk")
    date_slug  = report.get("date_covered", "report").replace(" ", "_")
    scope_slug = report.get("report_scope", "report").replace("_", "-")
    return FileResponse(
        report["pdf_path"],
        media_type="application/pdf",
        filename=f"BoT_{scope_slug}_{report.get('report_type','daily')}_{date_slug}.pdf",
    )


@router.get("/reports/{report_id}/docx")
def download_report_docx(report_id: int, _: dict = Depends(get_user_header_or_query)):
    report = api_get_report_by_id(report_id)
    if not report or not report.get("docx_path"):
        raise HTTPException(status_code=404, detail="DOCX not available for this report")
    if not os.path.exists(report["docx_path"]):
        raise HTTPException(status_code=404, detail="DOCX file not found on disk")
    date_slug  = report.get("date_covered", "report").replace(" ", "_")
    scope_slug = report.get("report_scope", "report").replace("_", "-")
    return FileResponse(
        report["docx_path"],
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        filename=f"BoT_{scope_slug}_{report.get('report_type','daily')}_{date_slug}.docx",
    )


@router.post("/reports/generate")
def trigger_report(req: GenerateRequest, background_tasks: BackgroundTasks,
                   _user: dict = Depends(get_current_user)):
    if req.scope not in VALID_SCOPES:
        raise HTTPException(status_code=400, detail=f"Invalid scope: {req.scope!r}")
    if req.period_type not in VALID_PERIOD_TYPES:
        raise HTTPException(status_code=400, detail=f"Invalid period_type: {req.period_type!r}")
    try:
        from reports.generator import generate_report
        background_tasks.add_task(generate_report, req.scope, req.period_type)
        return {
            "status":  "started",
            "message": f"Generating {req.period_type} report for {req.scope} scope in background",
            "scope":       req.scope,
            "period_type": req.period_type,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
