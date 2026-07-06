from fastapi import APIRouter, HTTPException, Query

from app.db.feeds import get_feeds, toggle_feed, get_source_scorecard

router = APIRouter()


@router.get("/feeds")
def list_feeds():
    return {"feeds": get_feeds()}


@router.get("/feeds/scorecard")
def source_scorecard(days: int = Query(90, ge=7, le=365)):
    return get_source_scorecard(days)


@router.patch("/feeds/{feed_id}/toggle")
def toggle_feed_route(feed_id: int):
    result = toggle_feed(feed_id)
    if result is None:
        raise HTTPException(status_code=404, detail="Feed not found")
    return result
