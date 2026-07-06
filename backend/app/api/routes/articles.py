from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from app.db.articles import api_get_articles, api_get_article_by_id, api_get_article_stats

router = APIRouter()


@router.get("/articles")
def get_articles(
    severity: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    limit: int = Query(20, ge=1, le=5000),
    offset: int = Query(0, ge=0),
    tanzania_relevance_min: Optional[int] = Query(None, ge=0, le=100),
    published_after: Optional[str] = Query(None),
    fields: Optional[str] = Query(None, pattern="^compact$"),
    sort: Optional[str] = Query(None, pattern="^review_queue$"),
):
    return api_get_articles(
        severity=severity, category=category,
        date_from=date_from, date_to=date_to,
        search=search, limit=limit, offset=offset,
        tanzania_relevance_min=tanzania_relevance_min,
        published_after=published_after,
        fields=fields, sort=sort,
    )


# NOTE: must be declared before /articles/{article_id} so "stats" isn't
# swallowed by the dynamic int path.
@router.get("/articles/stats")
def get_article_stats(
    tanzania_relevance_min: Optional[int] = Query(None, ge=0, le=100),
    date_from: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
):
    return api_get_article_stats(
        tanzania_relevance_min=tanzania_relevance_min,
        date_from=date_from, search=search,
    )


@router.get("/articles/{article_id}")
def get_article(article_id: int):
    result = api_get_article_by_id(article_id)
    if not result:
        raise HTTPException(status_code=404, detail="Article not found")
    return result
