"""
One-shot cleanup: find articles that were classified by the crude keyword
fallback before the used_fallback_classifier flag existed, and mark/reset
them so they get a proper AI reprocessing pass.

The keyword classifier (ai/classification/classifier.py) can only ever
produce a confidence_score of 30, 42, 50, or 62, and always leaves
transmission_channel empty -- a real AI call almost never matches both of
those at once, so this is a reliable fingerprint for retroactively finding
these rows without needing the new column to have existed at the time.

Usage (run against whichever DB DATABASE_URL points at, or local SQLite if unset):
    python reclassify_fallback_articles.py
"""
from app.db.connection import connect_db

_FINGERPRINT_CONFIDENCE_SCORES = (30, 42, 50, 62)


def reclassify_fallback_articles():
    conn = connect_db()
    cur = conn.cursor()

    placeholders = ", ".join(["%s"] * len(_FINGERPRINT_CONFIDENCE_SCORES))
    cur.execute(
        f"UPDATE articles SET summary = NULL, used_fallback_classifier = 1 "
        f"WHERE summary IS NOT NULL AND transmission_channel = '' "
        f"AND confidence_score IN ({placeholders})",
        _FINGERPRINT_CONFIDENCE_SCORES,
    )
    reset_count = cur.rowcount
    conn.commit()
    conn.close()

    print(f"Reset {reset_count} historically fallback-classified articles for reprocessing.")


if __name__ == "__main__":
    reclassify_fallback_articles()
