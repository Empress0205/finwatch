from fastapi import APIRouter
from ai.risk_scoring.scorer import api_get_risk_scores

router = APIRouter()


@router.get("/risk-scores")
def get_risk_scores():
    return api_get_risk_scores()
