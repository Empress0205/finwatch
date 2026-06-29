from fastapi import APIRouter
from ai.risk_scoring.scorer import api_get_dashboard_stats

router = APIRouter()


@router.get("/dashboard/stats")
def get_dashboard_stats():
    return api_get_dashboard_stats()
