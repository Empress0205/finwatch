from app.db.connection import connect_db, IS_POSTGRES
from app.config.settings import FEEDS


def _get_label(url: str) -> str:
    if "bbc"                 in url: return "BBC News"
    if "nytimes"             in url: return "New York Times"
    if "reuters"             in url: return "Reuters"
    if "worldbank"           in url: return "World Bank"
    if "imf.org"             in url: return "IMF"
    if "afdb.org"            in url: return "African Development Bank"
    if "allafrica.com"       in url: return "AllAfrica"
    if "thecitizen"          in url: return "The Citizen Tanzania"
    if "dailynews.co.tz"     in url: return "Daily News Tanzania"
    if "ippmedia"            in url: return "IPP Media Tanzania"
    if "theeastafrican"      in url: return "The East African"
    if "businessdailyafrica" in url: return "Business Daily Africa"
    if "nation.africa"       in url: return "Nation Africa"
    if "bloomberg"           in url: return "Bloomberg"
    if "ft.com"              in url: return "Financial Times"
    if "Tanzania" in url and "news.google.com" in url: return "Tanzania News Monitor"
    if ("East+Africa" in url or "EAC" in url) and "news.google.com" in url: return "EAC Monitor"
    if ("Kenya" in url or "Uganda" in url) and "news.google.com" in url: return "EAC Central Banks"
    return url.split("/")[2]


def _get_group(url: str) -> str:
    if "bbc" in url or "nytimes" in url or "reuters" in url:
        return "Global Wire"
    if "worldbank" in url or "imf.org" in url or "afdb.org" in url:
        return "Multilateral"
    if "allafrica.com" in url:
        return "Africa Aggregator"
    if "thecitizen" in url or "dailynews.co.tz" in url or "ippmedia" in url:
        return "Tanzania Local"
    if "theeastafrican" in url or "businessdailyafrica" in url or "nation.africa" in url:
        return "East Africa Regional"
    if "bloomberg" in url or "ft.com" in url:
        return "Financial Media"
    if "Tanzania" in url:
        return "Tanzania Monitor"
    if "East+Africa" in url or "EAC" in url:
        return "EAC Monitor"
    if "Kenya" in url or "Uganda" in url:
        return "EAC Central Banks"
    return "Other"


def init_feeds() -> None:
    """Seed feed_config from FEEDS list. Safe to call on every startup — skips existing rows."""
    conn = connect_db()
    cur = conn.cursor()
    for url in FEEDS:
        if IS_POSTGRES:
            cur.execute(
                "INSERT INTO feed_config (url, label, group_name, enabled) VALUES (%s, %s, %s, 1)"
                " ON CONFLICT (url) DO NOTHING",
                (url, _get_label(url), _get_group(url)),
            )
        else:
            cur.execute(
                "INSERT OR IGNORE INTO feed_config (url, label, group_name, enabled) VALUES (%s, %s, %s, 1)",
                (url, _get_label(url), _get_group(url)),
            )
    conn.commit()
    conn.close()


def get_feeds() -> list[dict]:
    conn = connect_db()
    cur = conn.cursor()
    cur.execute(
        "SELECT id, url, label, group_name, enabled FROM feed_config ORDER BY group_name, label"
    )
    rows = cur.fetchall()
    conn.close()
    return [
        {"id": r[0], "url": r[1], "label": r[2], "group": r[3], "enabled": bool(r[4])}
        for r in rows
    ]


def toggle_feed(feed_id: int) -> dict | None:
    conn = connect_db()
    cur = conn.cursor()
    cur.execute("UPDATE feed_config SET enabled = 1 - enabled WHERE id = %s", (feed_id,))
    conn.commit()
    cur.execute(
        "SELECT id, url, label, group_name, enabled FROM feed_config WHERE id = %s",
        (feed_id,),
    )
    row = cur.fetchone()
    conn.close()
    if not row:
        return None
    return {"id": row[0], "url": row[1], "label": row[2], "group": row[3], "enabled": bool(row[4])}
