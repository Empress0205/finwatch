from app.db.connection import connect_db, IS_POSTGRES
from app.config.settings import FEEDS

# Explicit per-URL label/group so feeds sharing a publisher (e.g. IMF News vs
# IMF Blogs) show up as distinct, identifiable rows instead of colliding.
_FEED_INFO = {
    "https://feeds.bbci.co.uk/news/business/rss.xml":                                                                          ("BBC News — Business", "Global Wire"),
    "https://feeds.bbci.co.uk/news/world/africa/rss.xml":                                                                      ("BBC News — Africa", "Global Wire"),
    "https://rss.nytimes.com/services/xml/rss/nyt/Economy.xml":                                                                 ("New York Times — Economy", "Global Wire"),
    "https://news.google.com/rss/search?q=site:reuters.com+africa+economy&hl=en-US&gl=US&ceid=US:en":                          ("Reuters — Africa Economy", "Global Wire"),
    "https://news.google.com/rss/search?q=site:reuters.com+Tanzania&hl=en-US&gl=US&ceid=US:en":                                ("Reuters — Tanzania", "Global Wire"),

    "https://news.google.com/rss/search?q=site:imf.org&hl=en-US&gl=US&ceid=US:en":                                             ("IMF", "Multilateral"),
    "https://news.google.com/rss/search?q=site:worldbank.org&hl=en-US&gl=US&ceid=US:en":                                       ("World Bank", "Multilateral"),
    "https://news.google.com/rss/search?q=site:afdb.org&hl=en-US&gl=US&ceid=US:en":                                            ("African Development Bank", "Multilateral"),

    "https://allafrica.com/tools/headlines/rdf/tanzania/headlines.rdf":                                                        ("AllAfrica — Tanzania", "Africa Aggregator"),
    "https://allafrica.com/tools/headlines/rdf/eastafrica/headlines.rdf":                                                      ("AllAfrica — East Africa", "Africa Aggregator"),

    "https://www.thecitizen.co.tz/rss.xml":                                                                                    ("The Citizen Tanzania", "Tanzania Local"),
    "https://dailynews.co.tz/rss/":                                                                                            ("Daily News Tanzania", "Tanzania Local"),
    "https://news.google.com/rss/search?q=site:ippmedia.com&hl=en-US&gl=US&ceid=US:en":                                        ("IPP Media Tanzania", "Tanzania Local"),

    "https://news.google.com/rss/search?q=site:theeastafrican.co.ke&hl=en-US&gl=US&ceid=US:en":                                ("The East African", "East Africa Regional"),
    "https://news.google.com/rss/search?q=site:businessdailyafrica.com&hl=en-US&gl=US&ceid=US:en":                             ("Business Daily Africa", "East Africa Regional"),
    "https://news.google.com/rss/search?q=site:nation.africa+business&hl=en-US&gl=US&ceid=US:en":                              ("Nation Africa", "East Africa Regional"),

    "https://news.google.com/rss/search?q=Tanzania+economy+shilling&hl=en-US&gl=US&ceid=US:en":                                ("Tanzania Monitor — Economy & Shilling", "Tanzania Monitor"),
    "https://news.google.com/rss/search?q=Tanzania+inflation+%22Bank+of+Tanzania%22&hl=en-US&gl=US&ceid=US:en":                ("Tanzania Monitor — Inflation & BOT", "Tanzania Monitor"),
    "https://news.google.com/rss/search?q=Tanzania+%22natural+gas%22+gold&hl=en-US&gl=US&ceid=US:en":                          ("Tanzania Monitor — Gas & Gold", "Tanzania Monitor"),

    "https://news.google.com/rss/search?q=%22East+Africa%22+banking+EAC&hl=en-US&gl=US&ceid=US:en":                            ("EAC Monitor — Banking", "EAC Monitor"),
    "https://news.google.com/rss/search?q=Kenya+%22central+bank%22+%22interest+rate%22&hl=en-US&gl=US&ceid=US:en":             ("EAC Central Banks — Kenya", "EAC Monitor"),
    "https://news.google.com/rss/search?q=Uganda+%22central+bank%22+%22interest+rate%22&hl=en-US&gl=US&ceid=US:en":            ("EAC Central Banks — Uganda", "EAC Monitor"),

    "https://news.google.com/rss/search?q=site:ft.com+africa+economy&hl=en-US&gl=US&ceid=US:en":                               ("Financial Times", "Financial Media"),
    "https://news.google.com/rss/search?q=site:bloomberg.com+africa+economy&hl=en-US&gl=US&ceid=US:en":                        ("Bloomberg", "Financial Media"),

    "https://www.centralbank.go.ke/feed/":                                                                                     ("Central Bank of Kenya", "Official Sources"),
    "https://news.google.com/rss/search?q=site:bot.go.tz&hl=en-US&gl=US&ceid=US:en":                                           ("Bank of Tanzania — Announcements", "Official Sources"),

    "https://www.mining.com/feed/":                                                                                            ("Mining.com", "Commodities"),
    "https://news.google.com/rss/search?q=%22gold+price%22&hl=en-US&gl=US&ceid=US:en":                                         ("Commodities Monitor — Gold", "Commodities"),

    "https://www.aljazeera.com/xml/rss/all.xml":                                                                               ("Al Jazeera", "Global Wire"),
    "https://reliefweb.int/updates/rss.xml?advanced-search=%28PC244%29":                                                       ("ReliefWeb — Tanzania Crises", "Multilateral"),

    "https://news.google.com/rss/search?q=%22Dar+es+Salaam+Stock+Exchange%22&hl=en-US&gl=US&ceid=US:en":                       ("Tanzania Monitor — Stock Exchange", "Tanzania Monitor"),
    "https://news.google.com/rss/search?q=Tanzania+eurobond+OR+%22public+debt%22&hl=en-US&gl=US&ceid=US:en":                   ("Tanzania Monitor — Debt & Eurobond", "Tanzania Monitor"),
    "https://news.google.com/rss/search?q=Tanzania+%22mobile+money%22&hl=en-US&gl=US&ceid=US:en":                              ("Tanzania Monitor — Mobile Money", "Tanzania Monitor"),
    "https://news.google.com/rss/search?q=IMF+Tanzania+loan+OR+program&hl=en-US&gl=US&ceid=US:en":                             ("IMF — Tanzania Program", "Multilateral"),

    "https://allafrica.com/tools/headlines/rdf/business/headlines.rdf":                                                        ("AllAfrica — Business", "Africa Aggregator"),
    "https://allafrica.com/tools/headlines/rdf/kenya/headlines.rdf":                                                           ("AllAfrica — Kenya", "Africa Aggregator"),
}


def _get_label(url: str) -> str:
    if url in _FEED_INFO:
        return _FEED_INFO[url][0]
    return url.split("/")[2]


def _get_group(url: str) -> str:
    if url in _FEED_INFO:
        return _FEED_INFO[url][1]
    return "Other"


def init_feeds() -> None:
    """Reconcile feed_config with settings.FEEDS: insert new URLs, refresh the
    label/group of existing ones, and drop rows for URLs no longer configured.
    Safe to call on every startup — never touches the enabled flag of existing rows."""
    conn = connect_db()
    cur = conn.cursor()
    for url in FEEDS:
        label = _get_label(url)
        group = _get_group(url)
        if IS_POSTGRES:
            cur.execute(
                "INSERT INTO feed_config (url, label, group_name, enabled) VALUES (%s, %s, %s, 1)"
                " ON CONFLICT (url) DO UPDATE SET label = EXCLUDED.label, group_name = EXCLUDED.group_name",
                (url, label, group),
            )
        else:
            cur.execute("SELECT id FROM feed_config WHERE url = %s", (url,))
            if cur.fetchone():
                cur.execute(
                    "UPDATE feed_config SET label = %s, group_name = %s WHERE url = %s",
                    (label, group, url),
                )
            else:
                cur.execute(
                    "INSERT INTO feed_config (url, label, group_name, enabled) VALUES (%s, %s, %s, 1)",
                    (url, label, group),
                )

    # Drop built-in feeds no longer configured, but never touch admin-added
    # (is_custom) feeds — those are managed from the UI, not settings.FEEDS.
    placeholders = ", ".join(["%s"] * len(FEEDS))
    cur.execute(
        f"DELETE FROM feed_config WHERE is_custom = 0 AND url NOT IN ({placeholders})",
        FEEDS,
    )

    conn.commit()
    conn.close()


def add_feed(url: str, label: str, group: str = "Custom") -> dict:
    """Insert an admin-added feed (is_custom=1). Returns the new row; raises
    ValueError if the URL already exists."""
    conn = connect_db()
    cur = conn.cursor()
    cur.execute("SELECT id FROM feed_config WHERE url = %s", (url,))
    if cur.fetchone():
        conn.close()
        raise ValueError("This feed URL is already configured.")
    cur.execute(
        "INSERT INTO feed_config (url, label, group_name, enabled, is_custom)"
        " VALUES (%s, %s, %s, 1, 1)",
        (url, label, group or "Custom"),
    )
    conn.commit()
    cur.execute(
        "SELECT id, url, label, group_name, enabled, last_success_at, last_error, last_error_at, is_custom"
        " FROM feed_config WHERE url = %s",
        (url,),
    )
    r = cur.fetchone()
    conn.close()
    return {"id": r[0], "url": r[1], "label": r[2], "group": r[3], "enabled": bool(r[4]),
            "last_success_at": r[5], "last_error": r[6], "last_error_at": r[7], "is_custom": bool(r[8])}


def delete_feed(feed_id: int) -> bool:
    """Delete a custom feed. Returns False if it doesn't exist or is built-in
    (built-in feeds are managed via settings.FEEDS, not deletable from the UI)."""
    conn = connect_db()
    cur = conn.cursor()
    cur.execute("SELECT is_custom FROM feed_config WHERE id = %s", (feed_id,))
    row = cur.fetchone()
    if not row or not row[0]:
        conn.close()
        return False
    cur.execute("DELETE FROM feed_config WHERE id = %s", (feed_id,))
    conn.commit()
    conn.close()
    return True


def record_feed_result(url: str, ok: bool, error: str | None = None) -> None:
    """Track feed health so a dead feed is visible instead of silently ignored."""
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
    conn = connect_db()
    cur = conn.cursor()
    if ok:
        cur.execute(
            "UPDATE feed_config SET last_success_at = %s, last_error = NULL, last_error_at = NULL WHERE url = %s",
            (now, url),
        )
    else:
        cur.execute(
            "UPDATE feed_config SET last_error = %s, last_error_at = %s WHERE url = %s",
            (error or "unknown error", now, url),
        )
    conn.commit()
    conn.close()


def get_feeds() -> list[dict]:
    conn = connect_db()
    cur = conn.cursor()
    cur.execute(
        "SELECT id, url, label, group_name, enabled, last_success_at, last_error, last_error_at, is_custom"
        " FROM feed_config ORDER BY group_name, label"
    )
    rows = cur.fetchall()
    conn.close()
    return [
        {
            "id": r[0], "url": r[1], "label": r[2], "group": r[3], "enabled": bool(r[4]),
            "last_success_at": r[5], "last_error": r[6], "last_error_at": r[7],
            "is_custom": bool(r[8]),
        }
        for r in rows
    ]


def get_source_scorecard(days: int = 90) -> dict:
    """
    Per-source collection quality over the trailing window: how much we
    collect, how often full text scrapes, and how much of it is severe.
    Denominator counts only articles the AI pipeline has attempted
    (summarized or explicitly failed extraction) so queued items don't
    inflate the success rate.
    """
    from datetime import datetime, timedelta, timezone
    cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y-%m-%d %H:%M:%S")
    conn = connect_db()
    cur = conn.cursor()
    cur.execute("""
        SELECT source,
               COUNT(*) AS articles,
               SUM(CASE WHEN (summary IS NOT NULL AND summary != '') OR extraction_failed = 1
                        THEN 1 ELSE 0 END) AS attempted,
               SUM(CASE WHEN extraction_failed = 1 THEN 1 ELSE 0 END) AS failed,
               SUM(CASE WHEN severity_level IN ('critical', 'high') THEN 1 ELSE 0 END) AS high_critical
        FROM articles
        WHERE collected_time >= %s AND source IS NOT NULL AND source != ''
        GROUP BY source
        ORDER BY COUNT(*) DESC
    """, (cutoff,))
    rows = cur.fetchall()
    conn.close()

    sources = []
    for source, articles, attempted, failed, high_critical in rows:
        attempted = attempted or 0
        failed = failed or 0
        scrape_pct = round((attempted - failed) / attempted * 100) if attempted > 0 else None
        if scrape_pct is not None and scrape_pct < 50 and (high_critical or 0) >= 5:
            verdict = "subscription_candidate"
        elif scrape_pct is not None and scrape_pct < 50:
            verdict = "headlines_only"
        elif scrape_pct is None:
            verdict = "pending"
        else:
            verdict = "ok"
        sources.append({
            "source": source,
            "articles": articles,
            "attempted": attempted,
            "scrape_success_pct": scrape_pct,
            "high_critical": high_critical or 0,
            "verdict": verdict,
        })
    return {"days": days, "sources": sources}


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
