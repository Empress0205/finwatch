from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from app.db.articles import api_get_alerts, api_get_alerts_counts, mark_article_reviewed

router = APIRouter()


@router.get("/alerts/counts")
def get_alerts_counts():
    return api_get_alerts_counts()


@router.get("/alerts")
def get_alerts(
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    search: Optional[str] = Query(None),
    reviewed: Optional[int] = Query(None, ge=0, le=1),
    severity: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
):
    return api_get_alerts(limit=limit, offset=offset, search=search, reviewed=reviewed,
                           severity=severity, date_from=date_from)


@router.patch("/alerts/{alert_id}/review")
def review_alert(alert_id: int):
    ok = mark_article_reviewed(alert_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Article not found")
    return {"id": alert_id, "reviewed": True}
