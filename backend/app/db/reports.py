import json
from app.db.connection import connect_db, IS_POSTGRES

_LIST_COLS = [
    "id", "title", "report_type", "report_scope", "date_covered",
    "generated_at", "article_count", "pdf_path", "docx_path",
]
_FULL_COLS = _LIST_COLS + ["executive_summary", "recommendations", "predictions", "stats_json"]


def report_exists_for_period(date_covered: str, report_scope: str, report_type: str) -> bool:
    conn = connect_db()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT id FROM reports WHERE date_covered = %s AND report_scope = %s AND report_type = %s LIMIT 1",
        (date_covered, report_scope, report_type),
    )
    exists = cursor.fetchone() is not None
    conn.close()
    return exists


def save_report(title, report_type, report_scope, date_covered, generated_at, article_count,
                executive_summary, recommendations, predictions, stats,
                pdf_path=None, docx_path=None):
    conn = connect_db()
    cursor = conn.cursor()
    params = (title, report_type, report_scope, date_covered, generated_at, article_count,
              executive_summary, recommendations, predictions,
              json.dumps(stats) if isinstance(stats, dict) else stats,
              pdf_path, docx_path)
    if IS_POSTGRES:
        cursor.execute("""
            INSERT INTO reports (title, report_type, report_scope, date_covered, generated_at,
                                 article_count, executive_summary, recommendations,
                                 predictions, stats_json, pdf_path, docx_path)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING id
        """, params)
        report_id = cursor.fetchone()[0]
    else:
        cursor.execute("""
            INSERT INTO reports (title, report_type, report_scope, date_covered, generated_at,
                                 article_count, executive_summary, recommendations,
                                 predictions, stats_json, pdf_path, docx_path)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """, params)
        report_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return report_id


def api_get_reports(limit=20, offset=0, scope=None, period_type=None):
    conn = connect_db()
    cursor = conn.cursor()

    where  = "WHERE 1=1"
    params = []
    if scope:
        where += " AND report_scope = %s"
        params.append(scope)
    if period_type:
        where += " AND report_type = %s"
        params.append(period_type)

    cursor.execute(f"SELECT COUNT(*) FROM reports {where}", params)
    total = cursor.fetchone()[0]
    cursor.execute(
        f"SELECT {', '.join(_LIST_COLS)} FROM reports {where} "
        f"ORDER BY generated_at DESC LIMIT %s OFFSET %s",
        params + [limit, offset],
    )
    rows = cursor.fetchall()
    conn.close()
    return {"reports": [dict(zip(_LIST_COLS, r)) for r in rows], "total": total}


def api_get_report_by_id(report_id: int):
    conn = connect_db()
    cursor = conn.cursor()
    cursor.execute(
        f"SELECT {', '.join(_FULL_COLS)} FROM reports WHERE id = %s",
        (report_id,),
    )
    row = cursor.fetchone()
    conn.close()
    if not row:
        return None
    d = dict(zip(_FULL_COLS, row))
    if d.get("stats_json"):
        try:
            d["stats_json"] = json.loads(d["stats_json"])
        except Exception:
            pass
    return d
