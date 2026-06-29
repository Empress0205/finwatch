"""
One-time migration: normalize published_time from RFC 2822 to ISO 8601.

RFC 2822 (stored): 'Tue, 12 May 2026 08:30:52 GMT'
ISO target:        '2026-05-12 08:30:52'

SQLite's strftime() and datetime() only understand ISO, so the trend
queries and last_24h filter were silently returning wrong results.
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent.parent))

from email.utils import parsedate_to_datetime
from app.db.connection import connect_db


def is_rfc2822(value: str) -> bool:
    return bool(value) and not value[0].isdigit()


def migrate():
    conn   = connect_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id, published_time FROM articles WHERE published_time IS NOT NULL")
    rows = cursor.fetchall()

    converted = 0
    failed    = 0

    for article_id, pt in rows:
        if not is_rfc2822(pt):
            continue
        try:
            dt  = parsedate_to_datetime(pt)
            iso = dt.strftime("%Y-%m-%d %H:%M:%S")
            cursor.execute("UPDATE articles SET published_time = ? WHERE id = ?", (iso, article_id))
            converted += 1
        except Exception:
            failed += 1

    conn.commit()
    conn.close()

    print(f"Converted: {converted}")
    print(f"Failed:    {failed}")
    print(f"Skipped:   {len(rows) - converted - failed} (already ISO)")


if __name__ == "__main__":
    migrate()
