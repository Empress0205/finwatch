from datetime import datetime, timezone
from email.utils import parsedate_to_datetime

from app.config.settings import KEYWORDS
from app.db.articles import save_article
from app.db.feeds import get_feeds, record_feed_result
from collectors.rss.fetcher import fetch_feed, parse_feed, get_source


def _normalise_date(raw: str) -> str | None:
    """Return published date as UTC 'YYYY-MM-DD HH:MM:SS' regardless of input format."""
    if not raw or raw == "N/A":
        return None
    # RFC 2822 (RSS pubDate): "Thu, 04 Jun 2026 14:02:59 GMT" / "-0500"
    try:
        dt = parsedate_to_datetime(raw)
        return dt.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
    except Exception:
        pass
    # ISO 8601 (Atom): "2026-06-17T03:03:00Z" / "+03:00" / no offset
    try:
        cleaned = raw.strip().replace(" ", "T")
        if len(cleaned) > 19 and cleaned[19] in ("+", "-", "Z"):
            dt = datetime.fromisoformat(cleaned.replace("Z", "+00:00"))
            return dt.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
        return cleaned[:19].replace("T", " ")
    except Exception:
        return None


def collect_news():
    print(f"\n[{datetime.now().strftime('%H:%M:%S')}] Checking for new articles...")

    enabled_feeds = [f["url"] for f in get_feeds() if f["enabled"]]
    for rss_url in enabled_feeds:
        content, error = fetch_feed(rss_url)
        if not content:
            record_feed_result(rss_url, ok=False, error=error or "fetch failed")
            continue

        entries = parse_feed(content)
        if not entries:
            print(f"  No entries from: {rss_url[:60]}")
            record_feed_result(rss_url, ok=False, error="no entries (parse error or empty feed)")
            continue

        record_feed_result(rss_url, ok=True)

        source = get_source(rss_url)
        print(f"  {source}: {len(entries)} entries")

        for entry in entries:
            title     = entry["title"]
            link      = entry["link"]
            published = _normalise_date(entry.get("published", ""))
            collected = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

            full_text = (title + " " + entry.get("summary", "")).lower()
            if any(kw.lower() in full_text for kw in KEYWORDS):
                save_article(title, link, source, published, collected)

    print("Done.\n")
