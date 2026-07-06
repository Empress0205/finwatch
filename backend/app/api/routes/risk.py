from fastapi import APIRouter, Query
from ai.risk_scoring.scorer import api_get_risk_scores, api_get_risk_history

router = APIRouter()


@router.get("/risk-scores")
def get_risk_scores():
    return api_get_risk_scores()


@router.get("/risk-history")
def get_risk_history(weeks: int = Query(12, ge=4, le=52)):
    return api_get_risk_history(weeks)
