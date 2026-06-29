from fastapi import APIRouter, Query
from app.db.articles import api_get_live_news

router = APIRouter()


@router.get("/news/live")
def get_live_news(limit: int = Query(10, ge=1, le=50)):
    return api_get_live_news(limit=limit)
