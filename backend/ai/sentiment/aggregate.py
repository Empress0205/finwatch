"""
Sentiment aggregation for the Sentiment Analysis page.

WHY THIS EXISTS: the page originally pulled up to 5,000 articles into the
browser and counted them there. Once a window matched more articles than that,
every figure was silently computed on a recency-truncated slice while the
control still said "180 days". Counting in SQL removes the cap entirely.

WHAT THIS MODULE DOES AND DOESN'T DO: it returns RAW COUNTS of
positive/neutral/negative per week, per sector, per source and per geography.
It deliberately does NOT compute net balance, shares, or apply the minimum
sample rule — that methodology lives in one place on the client, so it stays
visible and changeable without a backend deploy. Give the caller counts and a
denominator; let the caller decide what is reportable.

All SQL here is engine-portable (SQLite for local dev, Postgres in production):
dates are grouped with SUBSTR on the TEXT published_time column, and weeks are
bucketed in Python rather than with engine-specific date functions.
"""

from datetime import datetime, timedelta

from app.db.connection import connect_db

# published_time is TEXT 'YYYY-MM-DD HH:MM:SS'
_DAY = "SUBSTR(published_time, 1, 10)"
_SENT = "COALESCE(NULLIF(sentiment, ''), 'neutral')"
_SOURCE = "COALESCE(NULLIF(source, ''), 'Unknown')"
_CATEGORY = "COALESCE(NULLIF(risk_category, ''), 'Macro')"

# Thresholds that define geographic bearing. Kept here so the split shown on
# the page and the scope filter below can never drift apart.
TZ_RELEVANCE_MIN = 60
AFRICA_RELEVANCE_MIN = 50

_GEO_CASE = (
    f"CASE WHEN COALESCE(tanzania_relevance, 0) >= {TZ_RELEVANCE_MIN} THEN 'Tanzania' "
    f"WHEN COALESCE(africa_relevance, 0) >= {AFRICA_RELEVANCE_MIN} THEN 'Rest of Africa' "
    f"ELSE 'Global' END"
)

SCOPES = ("tz", "africa", "all")


def _since(days: int) -> str:
    return (datetime.utcnow() - timedelta(days=days)).strftime("%Y-%m-%d")


def _week_start(day: str) -> str:
    """Monday of the week containing 'YYYY-MM-DD'."""
    d = datetime.strptime(day, "%Y-%m-%d")
    return (d - timedelta(days=d.weekday())).strftime("%Y-%m-%d")


def _where(days: int, scope: str, exclude_fallback: bool, apply_scope: bool = True):
    """Build the shared WHERE clause. Returns (sql, params)."""
    where = "WHERE published_time IS NOT NULL AND " + _DAY + " >= %s"
    params: list = [_since(days)]

    if exclude_fallback:
        where += " AND COALESCE(used_fallback_classifier, 0) = 0"

    if apply_scope:
        if scope == "tz":
            where += " AND COALESCE(tanzania_relevance, 0) >= %s"
            params.append(TZ_RELEVANCE_MIN)
        elif scope == "africa":
            where += " AND COALESCE(africa_relevance, 0) >= %s"
            params.append(AFRICA_RELEVANCE_MIN)

    return where, params


def _blank() -> dict:
    return {"positive": 0, "neutral": 0, "negative": 0, "n": 0}


def _accumulate(bucket: dict, sentiment: str, count: int) -> None:
    key = sentiment if sentiment in ("positive", "neutral", "negative") else "neutral"
    bucket[key] += count
    bucket["n"] += count


def api_get_sentiment_summary(days: int = 180, scope: str = "tz",
                              exclude_fallback: bool = True) -> dict:
    """Every aggregate the Sentiment page needs, in one round trip."""
    if scope not in SCOPES:
        scope = "tz"

    conn = connect_db()
    cursor = conn.cursor()

    where, params = _where(days, scope, exclude_fallback)

    # ── weekly series (grouped by day, bucketed to weeks in Python) ──
    cursor.execute(
        f"SELECT {_DAY}, {_SENT}, COUNT(*) FROM articles {where} "
        f"GROUP BY {_DAY}, {_SENT}",
        params,
    )
    weeks: dict = {}
    for day, sentiment, count in cursor.fetchall():
        if not day:
            continue
        weeks.setdefault(_week_start(day), _blank())
        _accumulate(weeks[_week_start(day)], sentiment, count)

    weekly = [dict(week=w, **weeks[w]) for w in sorted(weeks)]

    # ── headline: last 30 days vs the 30 before it ──
    cut30 = _since(30)
    cut60 = _since(60)
    current, previous = _blank(), _blank()
    cursor.execute(
        f"SELECT {_DAY}, {_SENT}, COUNT(*) FROM articles {where} AND {_DAY} >= %s "
        f"GROUP BY {_DAY}, {_SENT}",
        params + [cut60],
    )
    for day, sentiment, count in cursor.fetchall():
        if not day:
            continue
        _accumulate(current if day >= cut30 else previous, sentiment, count)

    # ── by sector, per week ──
    cursor.execute(
        f"SELECT {_CATEGORY}, {_DAY}, {_SENT}, COUNT(*) FROM articles {where} "
        f"GROUP BY {_CATEGORY}, {_DAY}, {_SENT}",
        params,
    )
    sectors: dict = {}
    for category, day, sentiment, count in cursor.fetchall():
        if not day:
            continue
        entry = sectors.setdefault(category, {"total": _blank(), "weeks": {}})
        week = _week_start(day)
        entry["weeks"].setdefault(week, _blank())
        _accumulate(entry["weeks"][week], sentiment, count)
        _accumulate(entry["total"], sentiment, count)

    sector_list = [
        {"category": c, "total": v["total"],
         "weeks": [dict(week=w, **v["weeks"][w]) for w in sorted(v["weeks"])]}
        for c, v in sorted(sectors.items(), key=lambda kv: -kv[1]["total"]["n"])
    ]

    # ── by source ──
    cursor.execute(
        f"SELECT {_SOURCE}, {_SENT}, COUNT(*) FROM articles {where} "
        f"GROUP BY {_SOURCE}, {_SENT}",
        params,
    )
    sources: dict = {}
    for source, sentiment, count in cursor.fetchall():
        sources.setdefault(source, _blank())
        _accumulate(sources[source], sentiment, count)

    source_list = sorted(
        [dict(source=s, **v) for s, v in sources.items()],
        key=lambda r: -r["n"],
    )

    # ── geography: computed WITHOUT the scope filter, since the whole point
    #    is to show how much of the corpus is Tanzania vs elsewhere ──
    geo_where, geo_params = _where(days, scope, exclude_fallback, apply_scope=False)
    cursor.execute(
        f"SELECT {_GEO_CASE}, {_SENT}, COUNT(*) FROM articles {geo_where} "
        f"GROUP BY {_GEO_CASE}, {_SENT}",
        geo_params,
    )
    geo: dict = {}
    for bucket, sentiment, count in cursor.fetchall():
        geo.setdefault(bucket, _blank())
        _accumulate(geo[bucket], sentiment, count)

    geography = [
        dict(bucket=b, **geo.get(b, _blank()))
        for b in ("Tanzania", "Rest of Africa", "Global")
    ]

    # ── data quality ──
    cursor.execute(
        f"SELECT COUNT(*), COUNT(DISTINCT {_SOURCE}), "
        f"SUM(CASE WHEN COALESCE(extraction_failed, 0) = 1 THEN 1 ELSE 0 END) "
        f"FROM articles {where}",
        params,
    )
    in_scope, distinct_sources, headline_only = cursor.fetchone()

    # How many articles the date window matches before scope/quality filters —
    # this is what the scope selector is filtering down from.
    cursor.execute(
        f"SELECT COUNT(*), "
        f"SUM(CASE WHEN COALESCE(used_fallback_classifier, 0) = 1 THEN 1 ELSE 0 END) "
        f"FROM articles WHERE published_time IS NOT NULL AND {_DAY} >= %s",
        [_since(days)],
    )
    window_total, fallback_total = cursor.fetchone()

    conn.close()

    return {
        "window": {
            "days": days,
            "since": _since(days),
            "scope": scope,
            "exclude_fallback": exclude_fallback,
        },
        "headline": {"current": current, "previous": previous},
        "weekly": weekly,
        "sectors": sector_list,
        "sources": source_list,
        "geography": geography,
        "quality": {
            "in_scope": in_scope or 0,
            "distinct_sources": distinct_sources or 0,
            "headline_only": headline_only or 0,
            "window_total": window_total or 0,
            "fallback_total": fallback_total or 0,
        },
    }


def api_get_sentiment_drivers(days: int = 30, scope: str = "tz",
                              exclude_fallback: bool = True, limit: int = 6) -> dict:
    """The articles most responsible for the reading, each side."""
    if scope not in SCOPES:
        scope = "tz"

    conn = connect_db()
    cursor = conn.cursor()
    where, params = _where(days, scope, exclude_fallback)

    # Prominence: national relevance, plus a bump for articles the pipeline
    # already judged serious enough to alarm on.
    weight = (
        "(COALESCE(tanzania_relevance, 0) + "
        "CASE severity_level WHEN 'critical' THEN 60 WHEN 'high' THEN 40 ELSE 0 END)"
    )

    out: dict = {}
    for side in ("negative", "positive"):
        cursor.execute(
            f"SELECT id, title, link, {_SOURCE}, published_time, {_CATEGORY}, "
            f"       severity_level, COALESCE(tanzania_relevance, 0) "
            f"FROM articles {where} AND {_SENT} = %s "
            f"ORDER BY {weight} DESC, published_time DESC LIMIT %s",
            params + [side, limit],
        )
        out[side] = [
            {
                "id": r[0], "title": r[1], "link": r[2], "source": r[3],
                "published_time": r[4], "risk_category": r[5],
                "severity_level": r[6], "tanzania_relevance": r[7],
            }
            for r in cursor.fetchall()
        ]

    conn.close()
    return {"days": days, "scope": scope, **out}
