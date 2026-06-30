from datetime import datetime, timedelta, timezone
from app.db.connection import connect_db, IS_POSTGRES

SEVERITY_PTS = {"critical": 3, "high": 2, "medium": 1}

# SQL fragments that differ between PostgreSQL and SQLite
if IS_POSTGRES:
    # Guard against legacy 'N/A' strings stored before date normalisation was added
    _DATE_SAFE = "published_time ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}'"
    _STALE     = "published_time ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}' AND (collected_time::date - published_time::date) <= 30"
    # Use TO_CHAR so both sides of >= are text — avoids implicit text→timestamp cast failures
    _7DAYS     = "TO_CHAR(NOW() - INTERVAL '7 days', 'YYYY-MM-DD HH24:MI:SS')"
    _1DAY      = "TO_CHAR(NOW() - INTERVAL '1 day',  'YYYY-MM-DD HH24:MI:SS')"
    _MONTH_FMT = "TO_CHAR(published_time::timestamp, 'YYYY-MM')"
    _DAYS_AGO  = "GREATEST(0, EXTRACT(EPOCH FROM (NOW() - published_time::timestamp)) / 86400)"
else:
    _DATE_SAFE = "published_time GLOB '????-??-??*'"
    _STALE     = "julianday(collected_time) - julianday(published_time) <= 30"
    _7DAYS     = "datetime('now', '-7 days')"
    _1DAY      = "datetime('now', '-1 day')"
    _MONTH_FMT = "strftime('%Y-%m', published_time)"
    _DAYS_AGO  = "MAX(0, CAST((julianday('now') - julianday(published_time)) AS REAL))"


def _recency_factor(days_ago: float) -> float:
    if days_ago <= 1:
        return 1.0
    elif days_ago <= 2:
        return 0.7
    elif days_ago <= 3:
        return 0.5
    return 0.3


def _conf_weight(avg_confidence: float) -> float:
    """
    Confidence as a dampener, not a full multiplier.
    Maps 0–100 confidence → 0.5–1.0 weight so that even low-confidence
    classifications count, but uncertain ones are modestly discounted.
    Below 30 confidence the weight drops more steeply (likely noise).
    """
    c = avg_confidence or 50
    if c < 30:
        return 0.5 + (c / 30) * 0.1   # 0.50 – 0.60
    return 0.6 + (c / 100) * 0.4       # 0.60 – 1.00


def _score_from_row(d: dict) -> int:
    """Weighted risk score from severity counts."""
    weighted = (
        d["critical_count"] * 3 +
        d["high_count"]     * 2 +
        d["medium_count"]   * 1
    ) / max(d["article_count"] * 3, 1)
    return min(100, round(weighted * _conf_weight(d["avg_confidence"] or 0) * 100))


def _fetch_period_scores(cursor, date_from: str, date_to: str = None) -> dict:
    """
    Per-category scores for articles published in [date_from, date_to).
    Uses published_time so the score reflects when events actually happened,
    not when the pipeline scraped them. Articles with null published_time or
    published more than 30 days before collection are excluded as stale feed noise.
    """
    where = f"""
        WHERE risk_category IS NOT NULL AND risk_category != ''
          AND published_time IS NOT NULL
          AND published_time >= %s
          AND {_STALE}
    """
    params = [date_from]
    if date_to:
        where += " AND published_time < %s"
        params.append(date_to)

    cursor.execute(f"""
        SELECT risk_category,
               COUNT(*) AS article_count,
               AVG(confidence_score) AS avg_confidence,
               SUM(CASE WHEN severity_level = 'critical' THEN 1 ELSE 0 END) AS critical_count,
               SUM(CASE WHEN severity_level = 'high'     THEN 1 ELSE 0 END) AS high_count,
               SUM(CASE WHEN severity_level = 'medium'   THEN 1 ELSE 0 END) AS medium_count
        FROM articles {where}
        GROUP BY risk_category
    """, params)

    cols = ["name", "article_count", "avg_confidence", "critical_count", "high_count", "medium_count"]
    result = {}
    for row in cursor.fetchall():
        d = dict(zip(cols, row))
        d["avg_confidence"] = round(float(d["avg_confidence"] or 0), 1)
        d["score"] = _score_from_row(d)
        d["high_risk_count"] = d["critical_count"] + d["high_count"]
        result[d["name"]] = d
    return result


def _compute_composite_risk(cursor) -> tuple[int, str, int]:
    """
    Composite 0-100 score from the last 7 days.
    Returns (score, level, affected_category_count).
    """
    cursor.execute(f"""
        SELECT COUNT(*) FROM articles
        WHERE published_time IS NOT NULL
          AND published_time >= {_7DAYS}
          AND {_STALE}
    """)
    total_count = cursor.fetchone()[0] or 0
    max_possible = max(total_count * 3, 1)

    cursor.execute(f"""
        SELECT severity_level, confidence_score,
               {_DAYS_AGO} AS days_ago,
               risk_category
        FROM articles
        WHERE published_time IS NOT NULL
          AND published_time >= {_7DAYS}
          AND {_STALE}
          AND severity_level IN ('critical', 'high', 'medium')
    """)
    rows = cursor.fetchall()

    raw = 0.0
    elevated_categories: set = set()

    for severity, confidence, days_ago, category in rows:
        raw += SEVERITY_PTS.get(severity, 0) * _recency_factor(float(days_ago or 0)) * _conf_weight(confidence or 0)
        if severity in ("critical", "high"):
            elevated_categories.add(category)

    breadth = len(elevated_categories)
    raw *= 1.0 + min(breadth * 0.06, 0.30)

    score = min(100, round(raw / max_possible * 100))

    if score >= 65:
        level = "CRITICAL"
    elif score >= 40:
        level = "HIGH"
    elif score >= 15:
        level = "ELEVATED"
    else:
        level = "NORMAL"

    return score, level, breadth


def api_get_risk_scores() -> dict:
    now = datetime.now(timezone.utc)
    cutoff_7  = (now - timedelta(days=7)).strftime("%Y-%m-%d %H:%M:%S")
    cutoff_14 = (now - timedelta(days=14)).strftime("%Y-%m-%d %H:%M:%S")

    conn = connect_db()
    cursor = conn.cursor()

    current  = _fetch_period_scores(cursor, cutoff_7)
    previous = _fetch_period_scores(cursor, cutoff_14, cutoff_7)

    if not current:
        cursor.execute("""
            SELECT risk_category,
                   COUNT(*) AS article_count,
                   AVG(confidence_score) AS avg_confidence,
                   SUM(CASE WHEN severity_level = 'critical' THEN 1 ELSE 0 END) AS critical_count,
                   SUM(CASE WHEN severity_level = 'high'     THEN 1 ELSE 0 END) AS high_count,
                   SUM(CASE WHEN severity_level = 'medium'   THEN 1 ELSE 0 END) AS medium_count
            FROM articles
            WHERE risk_category IS NOT NULL AND risk_category != ''
            GROUP BY risk_category
        """)
        cols = ["name", "article_count", "avg_confidence", "critical_count", "high_count", "medium_count"]
        for row in cursor.fetchall():
            d = dict(zip(cols, row))
            d["avg_confidence"] = round(float(d["avg_confidence"] or 0), 1)
            d["score"] = _score_from_row(d)
            d["high_risk_count"] = d["critical_count"] + d["high_count"]
            current[d["name"]] = d

    conn.close()

    categories = []
    for name, d in current.items():
        prev_score = previous[name]["score"] if name in previous else None
        d["delta"]      = (d["score"] - prev_score) if prev_score is not None else None
        d["prev_score"] = prev_score
        categories.append(d)

    categories.sort(key=lambda x: x["score"], reverse=True)
    return {"risk_scores": categories}


def api_get_dashboard_stats() -> dict:
    conn = connect_db()
    cursor = conn.cursor()

    cursor.execute("SELECT COUNT(*) FROM articles")
    total = cursor.fetchone()[0]

    cursor.execute(
        "SELECT COUNT(*) FROM articles WHERE severity_level = 'critical' AND reviewed = 0"
    )
    critical_count = cursor.fetchone()[0]

    cursor.execute(
        "SELECT COUNT(*) FROM articles WHERE severity_level IN ('critical','high') AND reviewed = 0"
    )
    high_risk_count = cursor.fetchone()[0]

    cursor.execute(f"""
        SELECT COUNT(*) FROM articles
        WHERE published_time IS NOT NULL AND {_DATE_SAFE} AND published_time >= {_1DAY}
    """)
    last_24h = cursor.fetchone()[0]

    cursor.execute(
        "SELECT COUNT(*) FROM articles WHERE summary IS NOT NULL AND summary != ''"
    )
    summarized = cursor.fetchone()[0]

    cursor.execute("""
        SELECT risk_category, COUNT(*) AS cnt
        FROM articles WHERE risk_category IS NOT NULL AND risk_category != ''
        GROUP BY risk_category ORDER BY cnt DESC LIMIT 1
    """)
    top_row = cursor.fetchone()
    top_risk = top_row[0] if top_row else "N/A"

    cursor.execute(f"""
        SELECT {_MONTH_FMT} AS month,
               SUM(CASE WHEN severity_level = 'critical'        THEN 1 ELSE 0 END) AS critical,
               SUM(CASE WHEN severity_level = 'high'            THEN 1 ELSE 0 END) AS high,
               SUM(CASE WHEN severity_level = 'medium'          THEN 1 ELSE 0 END) AS medium,
               SUM(CASE WHEN severity_level IN ('low','info')   THEN 1 ELSE 0 END) AS low,
               COUNT(*) AS total
        FROM articles
        WHERE published_time IS NOT NULL AND {_DATE_SAFE}
        GROUP BY 1 ORDER BY 1 DESC LIMIT 12
    """)
    trend_rows = cursor.fetchall()

    cursor.execute(f"""
        SELECT {_MONTH_FMT} AS month,
               SUM(CASE WHEN sentiment = 'positive' THEN 1 ELSE 0 END) AS positive,
               SUM(CASE WHEN sentiment = 'neutral'  THEN 1 ELSE 0 END) AS neutral,
               SUM(CASE WHEN sentiment = 'negative' THEN 1 ELSE 0 END) AS negative
        FROM articles
        WHERE published_time IS NOT NULL AND {_DATE_SAFE}
        GROUP BY 1 ORDER BY 1 DESC LIMIT 12
    """)
    sentiment_rows = cursor.fetchall()

    composite_score, composite_level, affected_categories = _compute_composite_risk(cursor)
    conn.close()

    return {
        "total_articles":      total,
        "critical_count":      critical_count,
        "high_risk_count":     high_risk_count,
        "last_24h_count":      last_24h,
        "summarized_count":    summarized,
        "top_risk_category":   top_risk,
        "risk_trend":          [
            {"month": r[0], "critical": r[1], "high": r[2],
             "medium": r[3], "low": r[4], "total": r[5]}
            for r in reversed(trend_rows)
        ],
        "sentiment_trend":     [
            {"month": r[0], "positive": r[1], "neutral": r[2], "negative": r[3]}
            for r in reversed(sentiment_rows)
        ],
        "composite_score":        composite_score,
        "composite_level":        composite_level,
        "affected_categories":    affected_categories,
    }
