"""
One-shot migration: copy all articles from a local SQLite news.db into
the production PostgreSQL database.

Usage (run inside the finwatch-api container):
    python migrate_sqlite_to_postgres.py /path/to/news.db
"""

import json
import sqlite3
import sys
import os

import psycopg2
from urllib.parse import urlparse

COLS = [
    "title", "link", "source", "published_time", "collected_time",
    "content", "summary", "severity_level", "risk_category",
    "confidence_score", "tags", "tanzania_relevance", "africa_relevance",
    "transmission_channel", "reviewed", "sentiment",
]


def connect_postgres():
    url = os.environ["DATABASE_URL"]
    u = urlparse(url)
    return psycopg2.connect(
        host=u.hostname,
        port=u.port or 5432,
        dbname=(u.path or "/finwatch").lstrip("/"),
        user=u.username,
        password=u.password or "",
    )


def migrate(sqlite_path: str):
    print(f"Reading from SQLite: {sqlite_path}")
    sq = sqlite3.connect(sqlite_path)
    sq.row_factory = sqlite3.Row
    rows = sq.execute(f"SELECT {', '.join(COLS)} FROM articles").fetchall()
    sq.close()
    print(f"  Found {len(rows):,} articles in SQLite")

    pg = connect_postgres()
    cur = pg.cursor()

    inserted = 0
    skipped = 0

    for row in rows:
        values = []
        for col in COLS:
            v = row[col]
            # tags may be stored as JSON string or plain text
            if col == "tags" and v and not v.startswith("["):
                v = json.dumps([v])
            values.append(v)

        cur.execute(
            f"""
            INSERT INTO articles ({', '.join(COLS)})
            VALUES ({', '.join(['%s'] * len(COLS))})
            ON CONFLICT (link) DO NOTHING
            """,
            values,
        )
        if cur.rowcount:
            inserted += 1
        else:
            skipped += 1

    pg.commit()
    cur.close()
    pg.close()

    print(f"  Inserted: {inserted:,}  |  Skipped (already exist): {skipped:,}")
    print("Done.")


if __name__ == "__main__":
    path = sys.argv[1] if len(sys.argv) > 1 else "news.db"
    migrate(path)
