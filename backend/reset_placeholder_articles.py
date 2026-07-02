"""
One-shot cleanup: clear the summary for articles whose stored summary/channel
is an LLM-echoed prompt placeholder, whose title is academic front-matter
boilerplate, or whose summary is raw failed-scrape text (e.g. "Title: ...
URL Source: https://...") — so the fixed summarization pipeline reprocesses
them from scratch.

Usage (run against whichever DB DATABASE_URL points at, or local SQLite if unset):
    python reset_placeholder_articles.py
"""
from app.db.connection import connect_db
from ai.summarization.prompts import PLACEHOLDER_SUMMARY
from ai.summarization.pipeline import _BOILERPLATE_TITLES, _GARBAGE


def reset_bad_articles():
    conn = connect_db()
    cur = conn.cursor()

    cur.execute(
        "UPDATE articles SET summary = NULL WHERE summary LIKE %s OR LOWER(transmission_channel) LIKE %s",
        (f"{PLACEHOLDER_SUMMARY}%", "e.g.%"),
    )
    placeholder_count = cur.rowcount
    conn.commit()

    boilerplate_count = 0
    for prefix in _BOILERPLATE_TITLES:
        cur.execute(
            "UPDATE articles SET summary = NULL WHERE summary IS NOT NULL AND LOWER(title) LIKE %s",
            (f"{prefix}%",),
        )
        boilerplate_count += cur.rowcount
    conn.commit()

    garbage_count = 0
    for marker in _GARBAGE:
        cur.execute(
            "UPDATE articles SET summary = NULL, extraction_failed = 0 "
            "WHERE summary IS NOT NULL AND LOWER(summary) LIKE %s",
            (f"%{marker.lower()}%",),
        )
        garbage_count += cur.rowcount
    conn.commit()
    conn.close()

    print(f"Reset {placeholder_count} placeholder-echo rows, {boilerplate_count} boilerplate-title rows, "
          f"and {garbage_count} failed-scrape rows for reprocessing.")


if __name__ == "__main__":
    reset_bad_articles()
