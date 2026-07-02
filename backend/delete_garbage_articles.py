"""
One-shot cleanup: permanently delete articles whose summary is raw
failed-scrape text (e.g. "Title: ... URL Source: https://...") instead of a
real summary. These are legacy rows from before the pipeline fix that stops
this text from being saved -- new articles won't have this problem, and if a
deleted link is ever re-collected, it goes through the fixed pipeline and
gets a clean title-only fallback instead of the same garbage.

Usage (run against whichever DB DATABASE_URL points at, or local SQLite if unset):
    python delete_garbage_articles.py
"""
from app.db.connection import connect_db
from ai.summarization.pipeline import _GARBAGE


def delete_garbage_articles():
    conn = connect_db()
    cur = conn.cursor()

    total_deleted = 0
    for marker in _GARBAGE:
        cur.execute(
            "DELETE FROM articles WHERE summary IS NOT NULL AND LOWER(summary) LIKE %s",
            (f"%{marker.lower()}%",),
        )
        deleted = cur.rowcount
        conn.commit()
        print(f"  marker {marker!r}: deleted {deleted}")
        total_deleted += deleted

    conn.close()
    print(f"Total deleted: {total_deleted}")


if __name__ == "__main__":
    delete_garbage_articles()
