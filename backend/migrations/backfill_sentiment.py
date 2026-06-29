"""One-time script: backfill sentiment for articles where it is null or 'neutral'."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent.parent))

from app.db.connection import connect_db
from ai.classification.classifier import classify_by_keywords


def backfill():
    conn   = connect_db()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT id, title, summary FROM articles
        WHERE sentiment IS NULL OR sentiment = 'neutral'
    """)
    rows = cursor.fetchall()
    print(f"Backfilling sentiment for {len(rows)} articles...")
    for article_id, title, summary in rows:
        result = classify_by_keywords(title or "", summary or "")
        cursor.execute(
            "UPDATE articles SET sentiment = ? WHERE id = ?",
            (result["sentiment"], article_id),
        )
    conn.commit()
    conn.close()
    print("Done.")


if __name__ == "__main__":
    backfill()
