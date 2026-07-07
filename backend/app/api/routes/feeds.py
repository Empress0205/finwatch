from fastapi import APIRouter, HTTPException, Query, Depends
from pydantic import BaseModel

from app.db.feeds import (
    get_feeds, toggle_feed, get_source_scorecard, add_feed, delete_feed,
)
from app.api.deps import require_admin
from collectors.rss.fetcher import fetch_feed, parse_feed

router = APIRouter()


class AddFeedIn(BaseModel):
    url: str
    label: str
    group: str = "Custom"


# ── Scorecard: readable by any authenticated user (analysts & policymakers) ──
@router.get("/feeds/scorecard")
def source_scorecard(days: int = Query(90, ge=7, le=365)):
    return get_source_scorecard(days)


# ── Feed management: administrators only ─────────────────────────────────────
@router.get("/feeds")
def list_feeds(_admin: dict = Depends(require_admin)):
    return {"feeds": get_feeds()}


@router.post("/feeds")
def create_feed(body: AddFeedIn, _admin: dict = Depends(require_admin)):
    url = body.url.strip()
    label = body.label.strip()
    if not url.startswith(("http://", "https://")):
        raise HTTPException(status_code=400, detail="Enter a valid http(s) feed URL.")
    if not label:
        raise HTTPException(status_code=400, detail="Give the source a name.")

    # Validate it's a real, parseable feed before saving it.
    content, error = fetch_feed(url)
    if not content:
        raise HTTPException(status_code=400, detail=f"Couldn't fetch that URL ({error}).")
    if not parse_feed(content):
        raise HTTPException(status_code=400, detail="That URL isn't a readable RSS/Atom feed (no items found).")

    try:
        return add_feed(url, label, body.group)
    except ValueError as e:
        raise HTTPException(status_code=409, detail=str(e))


@router.delete("/feeds/{feed_id}")
def remove_feed(feed_id: int, _admin: dict = Depends(require_admin)):
    if not delete_feed(feed_id):
        raise HTTPException(status_code=404, detail="Custom feed not found (built-in feeds can't be deleted).")
    return {"ok": True, "id": feed_id}


@router.patch("/feeds/{feed_id}/toggle")
def toggle_feed_route(feed_id: int, _admin: dict = Depends(require_admin)):
    result = toggle_feed(feed_id)
    if result is None:
        raise HTTPException(status_code=404, detail="Feed not found")
    return result
