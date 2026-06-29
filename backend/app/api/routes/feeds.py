from fastapi import APIRouter, HTTPException

from app.db.feeds import get_feeds, toggle_feed

router = APIRouter()


@router.get("/feeds")
def list_feeds():
    return {"feeds": get_feeds()}


@router.patch("/feeds/{feed_id}/toggle")
def toggle_feed_route(feed_id: int):
    result = toggle_feed(feed_id)
    if result is None:
        raise HTTPException(status_code=404, detail="Feed not found")
    return result
