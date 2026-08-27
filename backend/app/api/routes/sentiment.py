from fastapi import APIRouter, Query

from ai.sentiment.aggregate import api_get_sentiment_summary, api_get_sentiment_drivers

router = APIRouter()


@router.get("/sentiment/summary")
def get_sentiment_summary(
    days: int = Query(180, ge=7, le=1095),
    scope: str = Query("tz", pattern="^(tz|africa|all)$"),
    exclude_fallback: bool = Query(True),
):
    """Weekly / sector / source / geography counts over the FULL window.

    Returns raw positive-neutral-negative counts only; net balance, shares and
    the minimum-sample rule are applied by the client so the methodology stays
    in one visible place.
    """
    return api_get_sentiment_summary(days=days, scope=scope, exclude_fallback=exclude_fallback)


@router.get("/sentiment/drivers")
def get_sentiment_drivers(
    days: int = Query(30, ge=1, le=365),
    scope: str = Query("tz", pattern="^(tz|africa|all)$"),
    exclude_fallback: bool = Query(True),
    limit: int = Query(6, ge=1, le=50),
):
    """The articles most responsible for the current reading, each side."""
    return api_get_sentiment_drivers(
        days=days, scope=scope, exclude_fallback=exclude_fallback, limit=limit
    )
