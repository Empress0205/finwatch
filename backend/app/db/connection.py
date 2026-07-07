import os

DATABASE_URL = os.environ.get("DATABASE_URL", "")
IS_POSTGRES = bool(DATABASE_URL)

if IS_POSTGRES:
    import psycopg2
    from urllib.parse import urlparse

    # Parse URL with Python (avoids libpq URL-parsing quirks on ARM)
    _u = urlparse(DATABASE_URL)

    def connect_db():
        return psycopg2.connect(
            host=_u.hostname,
            port=_u.port or 5432,
            dbname=(_u.path or "/finwatch").lstrip("/"),
            user=_u.username,
            password=_u.password or "",
        )

else:
    import sqlite3
    from app.config.settings import DB_PATH

    class _PgStyleCursor:
        """sqlite3 cursor that accepts %s placeholders so all SQL can be written in psycopg2 style."""
        def __init__(self, c):
            self._c = c

        def execute(self, sql, params=()):
            self._c.execute(sql.replace("%s", "?"), params)
            return self  # allow chaining .fetchall() / .fetchone()

        def fetchone(self):
            return self._c.fetchone()

        def fetchall(self):
            return self._c.fetchall()

        @property
        def rowcount(self):
            return self._c.rowcount

        @property
        def lastrowid(self):
            return self._c.lastrowid

    class _SqliteConn:
        def __init__(self, conn):
            self._conn = conn

        def cursor(self):
            return _PgStyleCursor(self._conn.cursor())

        def commit(self):
            self._conn.commit()

        def close(self):
            self._conn.close()

    def connect_db():
        return _SqliteConn(sqlite3.connect(DB_PATH))


def create_table():
    conn = connect_db()
    cursor = conn.cursor()
    pk = "SERIAL PRIMARY KEY" if IS_POSTGRES else "INTEGER PRIMARY KEY AUTOINCREMENT"
    cursor.execute(f"""
        CREATE TABLE IF NOT EXISTS articles (
            id {pk},
            title TEXT NOT NULL,
            link TEXT NOT NULL UNIQUE,
            source TEXT,
            published_time TEXT,
            collected_time TEXT,
            summary TEXT,
            severity_level TEXT DEFAULT 'info',
            risk_category TEXT DEFAULT 'Macro',
            confidence_score INTEGER DEFAULT 0,
            tags TEXT DEFAULT '[]',
            tanzania_relevance INTEGER DEFAULT 0,
            transmission_channel TEXT DEFAULT '',
            sentiment TEXT DEFAULT 'neutral'
        )
    """)
    conn.commit()
    conn.close()


def migrate_db():
    """Add columns introduced after initial schema — safe to re-run."""
    conn = connect_db()
    cursor = conn.cursor()
    new_columns = [
        ("severity_level",       "TEXT DEFAULT 'info'"),
        ("risk_category",        "TEXT DEFAULT 'Macro'"),
        ("confidence_score",     "INTEGER DEFAULT 0"),
        ("tags",                 "TEXT DEFAULT '[]'"),
        ("tanzania_relevance",   "INTEGER DEFAULT 0"),
        ("africa_relevance",     "INTEGER DEFAULT 0"),
        ("transmission_channel", "TEXT DEFAULT ''"),
        ("reviewed",             "INTEGER DEFAULT 0"),
        ("sentiment",            "TEXT DEFAULT 'neutral'"),
        ("key_insights",         "TEXT DEFAULT '[]'"),
        ("economic_impact",      "TEXT DEFAULT ''"),
        ("extraction_failed",    "INTEGER DEFAULT 0"),
        ("used_fallback_classifier", "INTEGER DEFAULT 0"),
    ]
    for col_name, col_def in new_columns:
        if IS_POSTGRES:
            cursor.execute(
                f"ALTER TABLE articles ADD COLUMN IF NOT EXISTS {col_name} {col_def}"
            )
            conn.commit()
        else:
            try:
                cursor.execute(f"ALTER TABLE articles ADD COLUMN {col_name} {col_def}")
                conn.commit()
            except Exception:
                pass  # column already exists

    # Drop content column — raw article text is never stored, only AI summaries
    if IS_POSTGRES:
        cursor.execute("""
            DO $$ BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name='articles' AND column_name='content'
                ) THEN
                    ALTER TABLE articles DROP COLUMN content;
                END IF;
            END $$;
        """)
        conn.commit()

    # Indexes for the columns every list/filter query scans or sorts by —
    # without these, every /articles, /alerts, and Tanzania Insights request
    # does a full table scan. CREATE INDEX IF NOT EXISTS is identical in
    # SQLite and Postgres, so no IS_POSTGRES branching needed here.
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_articles_published_time ON articles (published_time)")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_articles_tanzania_relevance ON articles (tanzania_relevance)")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_articles_severity_reviewed ON articles (severity_level, reviewed)")
    conn.commit()
    conn.close()


def create_reports_table():
    conn = connect_db()
    cursor = conn.cursor()
    pk = "SERIAL PRIMARY KEY" if IS_POSTGRES else "INTEGER PRIMARY KEY AUTOINCREMENT"
    cursor.execute(f"""
        CREATE TABLE IF NOT EXISTS reports (
            id {pk},
            title TEXT NOT NULL,
            report_type TEXT DEFAULT 'daily',
            report_scope TEXT DEFAULT 'east_africa',
            date_covered TEXT NOT NULL,
            generated_at TEXT NOT NULL,
            article_count INTEGER DEFAULT 0,
            executive_summary TEXT,
            recommendations TEXT,
            predictions TEXT,
            stats_json TEXT,
            pdf_path TEXT,
            docx_path TEXT
        )
    """)
    if IS_POSTGRES:
        cursor.execute(
            "ALTER TABLE reports ADD COLUMN IF NOT EXISTS report_scope TEXT DEFAULT 'east_africa'"
        )
    else:
        try:
            cursor.execute("ALTER TABLE reports ADD COLUMN report_scope TEXT DEFAULT 'east_africa'")
        except Exception:
            pass
    conn.commit()
    conn.close()


def create_feed_config_table():
    conn = connect_db()
    cursor = conn.cursor()
    pk = "SERIAL PRIMARY KEY" if IS_POSTGRES else "INTEGER PRIMARY KEY AUTOINCREMENT"
    cursor.execute(f"""
        CREATE TABLE IF NOT EXISTS feed_config (
            id              {pk},
            url             TEXT NOT NULL UNIQUE,
            label           TEXT NOT NULL,
            group_name      TEXT NOT NULL DEFAULT 'Other',
            enabled         INTEGER NOT NULL DEFAULT 1,
            last_success_at TEXT,
            last_error      TEXT,
            last_error_at   TEXT,
            is_custom       INTEGER NOT NULL DEFAULT 0
        )
    """)
    # Columns added after initial schema — safe to re-run
    for col in ("last_success_at", "last_error", "last_error_at"):
        if IS_POSTGRES:
            cursor.execute(f"ALTER TABLE feed_config ADD COLUMN IF NOT EXISTS {col} TEXT")
        else:
            try:
                cursor.execute(f"ALTER TABLE feed_config ADD COLUMN {col} TEXT")
            except Exception:
                pass
    if IS_POSTGRES:
        cursor.execute("ALTER TABLE feed_config ADD COLUMN IF NOT EXISTS is_custom INTEGER NOT NULL DEFAULT 0")
    else:
        try:
            cursor.execute("ALTER TABLE feed_config ADD COLUMN is_custom INTEGER NOT NULL DEFAULT 0")
        except Exception:
            pass
    conn.commit()
    conn.close()


def create_auth_tables():
    conn = connect_db()
    cursor = conn.cursor()
    pk = "SERIAL PRIMARY KEY" if IS_POSTGRES else "INTEGER PRIMARY KEY AUTOINCREMENT"
    cursor.execute(f"""
        CREATE TABLE IF NOT EXISTS users (
            id            {pk},
            username      TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            role          TEXT NOT NULL DEFAULT 'Analyst',
            disabled      INTEGER NOT NULL DEFAULT 0,
            created_at    TEXT
        )
    """)
    cursor.execute(f"""
        CREATE TABLE IF NOT EXISTS refresh_tokens (
            id         {pk},
            user_id    INTEGER NOT NULL,
            token_hash TEXT NOT NULL UNIQUE,
            expires_at TEXT NOT NULL,
            revoked    INTEGER NOT NULL DEFAULT 0,
            created_at TEXT
        )
    """)
    cursor.execute(
        "CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON refresh_tokens (user_id)"
    )
    conn.commit()
    conn.close()


# Initialize schema on first import — CREATE TABLE IF NOT EXISTS is idempotent
create_table()
migrate_db()
create_reports_table()
create_feed_config_table()
create_auth_tables()
