import json
from datetime import datetime, timedelta
from app.db.connection import connect_db, IS_POSTGRES
from app.config.settings import RISK_RELEVANCE_SQL

# The alerts queue is a risk surface, so it uses the same relevance +
# real-AI-only filter as the scores (see settings.RISK_RELEVANCE_SQL).
_RISK = f"AND {RISK_RELEVANCE_SQL}"

API_COLS = [
    "id", "title", "link", "source", "published_time", "collected_time",
    "summary", "severity_level", "risk_category", "confidence_score",
    "tags", "tanzania_relevance", "africa_relevance", "transmission_channel", "reviewed", "sentiment",
    "key_insights", "economic_impact", "extraction_failed", "used_fallback_classifier",
]

# Long AI-generated text fields left out of fields=compact list responses;
# clients fetch them per article for the cards actually on screen.
COMPACT_EXCLUDED = {"summary", "key_insights", "economic_impact"}


def _row_to_dict(row, cols):
    d = dict(zip(cols, row))
    try:
        d["tags"] = json.loads(d["tags"]) if d.get("tags") else []
    except Exception:
        d["tags"] = []
    if "key_insights" in d:
        try:
            d["key_insights"] = json.loads(d["key_insights"]) if d.get("key_insights") else []
        except Exception:
            d["key_insights"] = []
    return d


def save_article(title, link, source, published_time, collected_time):
    conn = connect_db()
    cursor = conn.cursor()
    if IS_POSTGRES:
        cursor.execute("""
            INSERT INTO articles (title, link, source, published_time, collected_time)
            VALUES (%s, %s, %s, %s, %s)
            ON CONFLICT (link) DO NOTHING
        """, (title, link, source, published_time, collected_time))
    else:
        cursor.execute("""
            INSERT OR IGNORE INTO articles (title, link, source, published_time, collected_time)
            VALUES (%s, %s, %s, %s, %s)
        """, (title, link, source, published_time, collected_time))
    conn.commit()
    if cursor.rowcount > 0:
        print("Saved:", title)
    else:
        print("Duplicate skipped:", title)
    conn.close()


def get_unsummarized_articles(limit=10):
    conn = connect_db()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT id, title, link FROM articles WHERE summary IS NULL LIMIT %s",
        (limit,)
    )
    results = cursor.fetchall()
    conn.close()
    return results


def get_fallback_classified_articles(limit=10):
    """Articles the crude keyword classifier had to handle because every AI
    service failed at the time — periodically retried since most such
    failures are transient (rate limit, brief outage)."""
    conn = connect_db()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT id, title, link FROM articles WHERE used_fallback_classifier = 1 "
        "ORDER BY collected_time ASC LIMIT %s",
        (limit,)
    )
    results = cursor.fetchall()
    conn.close()
    return results


def update_article_summary(article_id, summary, severity_level=None,
                           risk_category=None, confidence_score=None,
                           tags=None, tanzania_relevance=None, africa_relevance=None,
                           transmission_channel=None, sentiment=None,
                           key_insights=None, economic_impact=None,
                           extraction_failed=False, used_fallback_classifier=False):
    conn = connect_db()
    cursor = conn.cursor()
    tags_json = json.dumps(tags) if isinstance(tags, list) else (tags or "[]")
    key_insights_json = json.dumps(key_insights) if isinstance(key_insights, list) else (key_insights or "[]")
    cursor.execute("""
        UPDATE articles
        SET summary = %s,
            severity_level        = COALESCE(%s, severity_level),
            risk_category         = COALESCE(%s, risk_category),
            confidence_score      = COALESCE(%s, confidence_score),
            tags                  = COALESCE(%s, tags),
            tanzania_relevance    = COALESCE(%s, tanzania_relevance),
            africa_relevance      = COALESCE(%s, africa_relevance),
            transmission_channel  = COALESCE(%s, transmission_channel),
            sentiment             = COALESCE(%s, sentiment),
            key_insights          = COALESCE(%s, key_insights),
            economic_impact       = COALESCE(%s, economic_impact),
            extraction_failed     = %s,
            used_fallback_classifier = %s
        WHERE id = %s
    """, (summary, severity_level, risk_category, confidence_score,
          tags_json, tanzania_relevance, africa_relevance, transmission_channel, sentiment,
          key_insights_json, economic_impact, int(bool(extraction_failed)),
          int(bool(used_fallback_classifier)), article_id))
    conn.commit()
    conn.close()


def get_articles_for_reanalysis(days=30, limit=500, only_alerts=False):
    """Candidate rows for backlog re-scoring: real-summary articles published
    within `days`. `only_alerts` restricts to the current critical/high queue
    (the fastest way to clean what analysts actually see). Newest first, capped
    at `limit` so a run is always bounded."""
    cutoff = (datetime.utcnow() - timedelta(days=days)).strftime("%Y-%m-%d")
    conn = connect_db()
    cursor = conn.cursor()
    where = ("summary IS NOT NULL AND summary != '' "
             "AND published_time IS NOT NULL AND published_time >= %s")
    params = [cutoff]
    if only_alerts:
        where += " AND severity_level IN ('critical', 'high')"
    cursor.execute(f"""
        SELECT id, title, summary, severity_level, risk_category,
               tanzania_relevance, africa_relevance
        FROM articles
        WHERE {where}
        ORDER BY published_time DESC
        LIMIT %s
    """, params + [limit])
    cols = ["id", "title", "summary", "severity_level", "risk_category",
            "tanzania_relevance", "africa_relevance"]
    rows = [dict(zip(cols, r)) for r in cursor.fetchall()]
    conn.close()
    return rows


def update_article_classification(article_id, severity_level, risk_category,
                                  tanzania_relevance, africa_relevance,
                                  sentiment, confidence_score):
    """Overwrite only the risk LABELS from a re-analysis — the summary text and
    other AI fields are deliberately left as they were."""
    conn = connect_db()
    cursor = conn.cursor()
    cursor.execute("""
        UPDATE articles
        SET severity_level     = COALESCE(%s, severity_level),
            risk_category      = COALESCE(%s, risk_category),
            tanzania_relevance = COALESCE(%s, tanzania_relevance),
            africa_relevance   = COALESCE(%s, africa_relevance),
            sentiment          = COALESCE(%s, sentiment),
            confidence_score   = COALESCE(%s, confidence_score)
        WHERE id = %s
    """, (severity_level, risk_category, tanzania_relevance, africa_relevance,
          sentiment, confidence_score, article_id))
    conn.commit()
    conn.close()


def get_articles(limit=50):
    """Simple fetch for CLI utilities."""
    conn = connect_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT id, title, source, published_time, collected_time, summary
        FROM articles ORDER BY collected_time DESC LIMIT %s
    """, (limit,))
    results = cursor.fetchall()
    conn.close()
    return results


def get_articles_for_period(date_from: str, date_to: str, scope: str = "east_africa") -> list:
    conn = connect_db()
    cursor = conn.cursor()

    scope_filter = ""
    if scope == "tanzania":
        # Tightest scope: a purely national brief — only articles strongly
        # about Tanzania's economy, whoever published them.
        scope_filter = "AND tanzania_relevance >= 80"
    elif scope == "east_africa":
        scope_filter = "AND tanzania_relevance >= 60"
    elif scope == "africa":
        scope_filter = "AND (africa_relevance >= 40 OR tanzania_relevance >= 60)"

    # Reports are built only from real-AI-analysed articles, never the crude
    # keyword fallback (whose labels are unreliable guesses).
    scope_filter += " AND COALESCE(used_fallback_classifier, 0) = 0"

    # Date-diff expression differs between SQLite and PostgreSQL
    if IS_POSTGRES:
        date_diff = "(collected_time::date - published_time::date) <= 30"
    else:
        date_diff = "julianday(collected_time) - julianday(published_time) <= 30"

    cursor.execute(f"""
        SELECT id, title, link, source, collected_time, summary,
               severity_level, risk_category, confidence_score,
               tags, tanzania_relevance, africa_relevance, transmission_channel
        FROM articles
        WHERE published_time >= %s AND published_time <= %s
          AND published_time IS NOT NULL
          AND {date_diff}
          AND summary IS NOT NULL AND summary != ''
          {scope_filter}
        ORDER BY
            CASE severity_level
                WHEN 'critical' THEN 1 WHEN 'high' THEN 2
                WHEN 'medium'   THEN 3 WHEN 'low'  THEN 4 ELSE 5
            END,
            tanzania_relevance DESC
    """, (date_from, date_to))
    cols = ["id", "title", "link", "source", "collected_time", "summary",
            "severity_level", "risk_category", "confidence_score",
            "tags", "tanzania_relevance", "africa_relevance", "transmission_channel"]
    result = []
    for row in cursor.fetchall():
        d = dict(zip(cols, row))
        try:
            d["tags"] = json.loads(d["tags"] or "[]")
        except Exception:
            d["tags"] = []
        result.append(d)
    conn.close()
    return result


def api_get_articles(severity=None, category=None, date_from=None,
                     date_to=None, limit=20, offset=0, search=None,
                     tanzania_relevance_min=None, published_after=None,
                     fields=None, sort=None):
    conn = connect_db()
    cursor = conn.cursor()

    cols = [c for c in API_COLS if fields != "compact" or c not in COMPACT_EXCLUDED]
    query = f"SELECT {', '.join(cols)} FROM articles WHERE 1=1"
    params = []

    if severity:
        query += " AND severity_level = %s"
        params.append(severity)
    if category:
        query += " AND risk_category = %s"
        params.append(category)
    if date_from:
        query += " AND published_time IS NOT NULL AND published_time >= %s"
        params.append(date_from)
    if date_to:
        query += " AND published_time IS NOT NULL AND published_time <= %s"
        params.append(date_to)
    if search:
        query += " AND (title LIKE %s OR summary LIKE %s)"
        params.extend([f"%{search}%", f"%{search}%"])
    if tanzania_relevance_min is not None:
        query += " AND tanzania_relevance >= %s"
        params.append(tanzania_relevance_min)
    if published_after is not None:
        query += " AND published_time >= %s"
        params.append(published_after)

    count_query = query.replace(f"SELECT {', '.join(cols)}", "SELECT COUNT(*)")
    cursor.execute(count_query, params)
    total = cursor.fetchone()[0]

    if sort == "review_queue":
        # Unreviewed first, newest first within each group (same as /alerts)
        query += (" ORDER BY reviewed ASC,"
                  " COALESCE(published_time, collected_time) DESC LIMIT %s OFFSET %s")
    else:
        query += " ORDER BY published_time DESC LIMIT %s OFFSET %s"
    params.extend([limit, offset])
    cursor.execute(query, params)
    rows = cursor.fetchall()
    conn.close()

    return {
        "articles": [_row_to_dict(r, cols) for r in rows],
        "total": total,
        "limit": limit,
        "offset": offset,
    }


def api_get_article_stats(tanzania_relevance_min=None, date_from=None, search=None):
    """Aggregates for dashboard pages, computed in SQL so clients don't have
    to download every matching article. Mirrors api_get_articles filters."""
    conn = connect_db()
    cursor = conn.cursor()

    where = "WHERE 1=1"
    params: list = []
    if tanzania_relevance_min is not None:
        where += " AND tanzania_relevance >= %s"
        params.append(tanzania_relevance_min)
    if date_from:
        where += " AND published_time IS NOT NULL AND published_time >= %s"
        params.append(date_from)
    if search:
        where += " AND (title LIKE %s OR summary LIKE %s)"
        params.extend([f"%{search}%", f"%{search}%"])

    day = "SUBSTR(published_time, 1, 10)"  # published_time is TEXT 'YYYY-MM-DD HH:MM:SS'
    today = datetime.utcnow()
    week_ago = (today - timedelta(days=7)).strftime("%Y-%m-%d")
    two_weeks_ago = (today - timedelta(days=14)).strftime("%Y-%m-%d")
    month_ago = (today - timedelta(days=31)).strftime("%Y-%m-%d")

    cursor.execute(f"""
        SELECT COUNT(*),
               COUNT(DISTINCT source),
               SUM(CASE WHEN {day} >= %s THEN 1 ELSE 0 END),
               SUM(CASE WHEN {day} >= %s AND {day} < %s THEN 1 ELSE 0 END)
        FROM articles {where}
    """, [week_ago, two_weeks_ago, week_ago] + params)
    total, unique_sources, this_week, last_week = cursor.fetchone()

    cursor.execute(
        f"SELECT severity_level, COUNT(*) FROM articles {where} GROUP BY severity_level",
        params)
    severity_counts = {row[0] or "info": row[1] for row in cursor.fetchall()}

    cursor.execute(f"""
        SELECT risk_category, COUNT(*) AS n FROM articles {where}
        GROUP BY risk_category ORDER BY n DESC LIMIT 1
    """, params)
    top_row = cursor.fetchone()
    top_risk_category = (top_row[0] or "Macro") if top_row else None

    sev_rank = ("CASE severity_level WHEN 'critical' THEN 0 WHEN 'high' THEN 1 "
                "WHEN 'medium' THEN 2 WHEN 'low' THEN 3 ELSE 4 END")
    cursor.execute(f"""
        SELECT COALESCE(NULLIF(transmission_channel, ''), 'General') AS channel,
               COUNT(*) AS n, MIN({sev_rank}) AS top_rank
        FROM articles {where}
        GROUP BY COALESCE(NULLIF(transmission_channel, ''), 'General')
        ORDER BY n DESC LIMIT 6
    """, params)
    rank_to_sev = ["critical", "high", "medium", "low", "info"]
    channels = [
        {"channel": row[0], "count": row[1], "top_severity": rank_to_sev[row[2]]}
        for row in cursor.fetchall()
    ]

    cursor.execute(f"""
        SELECT {day} AS d, COUNT(*) FROM articles {where}
          AND published_time >= %s
        GROUP BY {day} ORDER BY d
    """, params + [month_ago])
    daily_counts = [{"date": row[0], "count": row[1]} for row in cursor.fetchall()]

    conn.close()
    return {
        "total": total or 0,
        "unique_sources": unique_sources or 0,
        "this_week": this_week or 0,
        "last_week": last_week or 0,
        "severity_counts": severity_counts,
        "top_risk_category": top_risk_category,
        "channels": channels,
        "daily_counts": daily_counts,
    }


def api_get_article_by_id(article_id: int):
    conn = connect_db()
    cursor = conn.cursor()
    cursor.execute(
        f"SELECT {', '.join(API_COLS)} FROM articles WHERE id = %s",
        (article_id,)
    )
    row = cursor.fetchone()
    conn.close()
    return _row_to_dict(row, API_COLS) if row else None


def api_get_alerts(limit=20, offset=0, search=None, reviewed=None, severity=None, date_from=None):
    conn = connect_db()
    cursor = conn.cursor()
    where = f"WHERE severity_level IN ('critical', 'high') {_RISK}"
    params: list = []
    if reviewed is not None:
        where += " AND reviewed = %s"
        params.append(reviewed)
    if severity:
        where += " AND severity_level = %s"
        params.append(severity)
    if date_from:
        where += " AND collected_time >= %s"
        params.append(date_from)
    if search:
        where += " AND (title LIKE %s OR summary LIKE %s)"
        params.extend([f"%{search}%", f"%{search}%"])

    cursor.execute(f"SELECT COUNT(*) FROM articles {where}", params)
    total = cursor.fetchone()[0]
    cursor.execute(f"""
        SELECT {', '.join(API_COLS)} FROM articles {where}
        ORDER BY reviewed ASC,
                 COALESCE(published_time, collected_time) DESC
        LIMIT %s OFFSET %s
    """, params + [limit, offset])
    rows = cursor.fetchall()
    conn.close()
    return {"alerts": [_row_to_dict(r, API_COLS) for r in rows],
            "total": total, "limit": limit, "offset": offset}


def api_get_alerts_counts():
    conn = connect_db()
    cursor = conn.cursor()
    cursor.execute(
        f"SELECT COUNT(*) FROM articles WHERE severity_level IN ('critical','high') AND reviewed = 0 {_RISK}"
    )
    pending = cursor.fetchone()[0]
    cursor.execute(
        f"SELECT COUNT(*) FROM articles WHERE severity_level IN ('critical','high') AND reviewed = 1 {_RISK}"
    )
    reviewed = cursor.fetchone()[0]
    conn.close()
    return {"pending": pending, "reviewed": reviewed, "all": pending + reviewed}


def bulk_mark_reviewed_before(hours: int) -> int:
    """
    Acknowledge the backlog: mark every alert currently in the queue
    (relevant, real-AI critical/high — same filter as the alerts list) that
    arrived more than `hours` ago as reviewed, leaving recent ones pending.
    Uses collected_time (when it arrived), matching how it was written.
    Returns the number of alerts marked. Nothing is deleted.
    """
    cutoff = (datetime.now() - timedelta(hours=hours)).strftime("%Y-%m-%d %H:%M:%S")
    conn = connect_db()
    cursor = conn.cursor()
    cursor.execute(
        f"""UPDATE articles SET reviewed = 1
            WHERE severity_level IN ('critical', 'high')
              AND reviewed = 0
              AND collected_time < %s
              {_RISK}""",
        (cutoff,),
    )
    updated = cursor.rowcount
    conn.commit()
    conn.close()
    return updated


def mark_article_reviewed(article_id: int) -> bool:
    conn = connect_db()
    cursor = conn.cursor()
    cursor.execute(
        "UPDATE articles SET reviewed = 1 WHERE id = %s",
        (article_id,)
    )
    updated = cursor.rowcount > 0
    conn.commit()
    conn.close()
    return updated


def api_get_live_news(limit=10):
    conn = connect_db()
    cursor = conn.cursor()
    cursor.execute(f"""
        SELECT {', '.join(API_COLS)} FROM articles
        WHERE summary IS NOT NULL
        ORDER BY collected_time DESC LIMIT %s
    """, (limit,))
    rows = cursor.fetchall()
    conn.close()
    return {"items": [_row_to_dict(r, API_COLS) for r in rows]}
