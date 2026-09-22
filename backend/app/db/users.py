"""User accounts and refresh-token lifecycle (grant / validate / revoke)."""
import os
from datetime import datetime, timezone, timedelta

from app.db.connection import connect_db, IS_POSTGRES
from app.auth.security import (
    hash_password, verify_password,
    new_refresh_token, hash_refresh_token,
    REFRESH_TOKEN_TTL_DAYS,
)


def _now_str() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


# ── Users ────────────────────────────────────────────────────────────────────
def get_user_by_username(username: str) -> dict | None:
    conn = connect_db()
    cur = conn.cursor()
    cur.execute(
        "SELECT id, username, password_hash, role, disabled FROM users WHERE username = %s",
        (username,),
    )
    row = cur.fetchone()
    conn.close()
    if not row:
        return None
    return {"id": row[0], "username": row[1], "password_hash": row[2],
            "role": row[3], "disabled": bool(row[4])}


def get_user_by_id(user_id: int) -> dict | None:
    conn = connect_db()
    cur = conn.cursor()
    cur.execute("SELECT id, username, role, disabled FROM users WHERE id = %s", (user_id,))
    row = cur.fetchone()
    conn.close()
    if not row:
        return None
    return {"id": row[0], "username": row[1], "role": row[2], "disabled": bool(row[3])}


def authenticate(username: str, password: str) -> dict | None:
    user = get_user_by_username((username or "").strip())
    if not user or user["disabled"]:
        return None
    if not verify_password(password, user["password_hash"]):
        return None
    return {"id": user["id"], "username": user["username"], "role": user["role"]}


def list_users() -> list[dict]:
    conn = connect_db()
    cur = conn.cursor()
    cur.execute("""
        SELECT u.id, u.username, u.role, u.disabled,
               (SELECT COUNT(*) FROM refresh_tokens rt
                 WHERE rt.user_id = u.id AND rt.revoked = 0) AS sessions
        FROM users u ORDER BY u.username
    """)
    rows = cur.fetchall()
    conn.close()
    return [{"id": r[0], "username": r[1], "role": r[2],
             "disabled": bool(r[3]), "active_sessions": r[4]} for r in rows]


def update_password(user_id: int, password_hash: str) -> None:
    conn = connect_db()
    cur = conn.cursor()
    cur.execute("UPDATE users SET password_hash = %s WHERE id = %s", (password_hash, user_id))
    conn.commit()
    conn.close()


def set_user_disabled(user_id: int, disabled: bool) -> None:
    conn = connect_db()
    cur = conn.cursor()
    cur.execute("UPDATE users SET disabled = %s WHERE id = %s",
                (1 if disabled else 0, user_id))
    conn.commit()
    conn.close()


# ── Refresh tokens ───────────────────────────────────────────────────────────
def issue_refresh_token(user_id: int) -> str:
    raw, token_hash = new_refresh_token()
    expires = datetime.now(timezone.utc) + timedelta(days=REFRESH_TOKEN_TTL_DAYS)
    conn = connect_db()
    cur = conn.cursor()
    cur.execute(
        "INSERT INTO refresh_tokens (user_id, token_hash, expires_at, revoked, created_at)"
        " VALUES (%s, %s, %s, 0, %s)",
        (user_id, token_hash, expires.strftime("%Y-%m-%d %H:%M:%S"), _now_str()),
    )
    conn.commit()
    conn.close()
    return raw


def validate_refresh_token(raw: str) -> dict | None:
    """Return the user if the refresh token exists, is unrevoked, unexpired,
    and the account is still enabled — else None."""
    token_hash = hash_refresh_token(raw or "")
    conn = connect_db()
    cur = conn.cursor()
    cur.execute("""
        SELECT rt.expires_at, rt.revoked, u.id, u.username, u.role, u.disabled
        FROM refresh_tokens rt JOIN users u ON u.id = rt.user_id
        WHERE rt.token_hash = %s
    """, (token_hash,))
    row = cur.fetchone()
    conn.close()
    if not row:
        return None
    expires_at, revoked, uid, username, role, disabled = row
    if revoked or disabled:
        return None
    try:
        exp = datetime.strptime(str(expires_at)[:19], "%Y-%m-%d %H:%M:%S")
    except ValueError:
        return None
    if exp < datetime.now(timezone.utc).replace(tzinfo=None):
        return None
    return {"id": uid, "username": username, "role": role}


def revoke_refresh_token(raw: str) -> None:
    conn = connect_db()
    cur = conn.cursor()
    cur.execute("UPDATE refresh_tokens SET revoked = 1 WHERE token_hash = %s",
                (hash_refresh_token(raw or ""),))
    conn.commit()
    conn.close()


def revoke_all_user_tokens(user_id: int) -> None:
    conn = connect_db()
    cur = conn.cursor()
    cur.execute("UPDATE refresh_tokens SET revoked = 1 WHERE user_id = %s", (user_id,))
    conn.commit()
    conn.close()


# ── Seed ─────────────────────────────────────────────────────────────────────
def create_user(username: str, password_hash: str, role: str) -> dict:
    """Create an enabled account. Caller must have already validated the
    username is free and the password is strong. Returns the new user row."""
    conn = connect_db()
    cur = conn.cursor()
    if IS_POSTGRES:
        cur.execute(
            "INSERT INTO users (username, password_hash, role, disabled, created_at)"
            " VALUES (%s, %s, %s, 0, %s) RETURNING id",
            (username, password_hash, role, _now_str()),
        )
        uid = cur.fetchone()[0]
    else:
        cur.execute(
            "INSERT INTO users (username, password_hash, role, disabled, created_at)"
            " VALUES (%s, %s, %s, 0, %s)",
            (username, password_hash, role, _now_str()),
        )
        uid = cur.lastrowid
    conn.commit()
    conn.close()
    return {"id": uid, "username": username, "role": role,
            "disabled": False, "active_sessions": 0}


def seed_users() -> None:
    """Insert the initial admin account on first startup if the users table is empty.
    Requires INITIAL_ADMIN_USERNAME and INITIAL_ADMIN_PASSWORD env vars to be set."""
    conn = connect_db()
    cur = conn.cursor()
    cur.execute("SELECT COUNT(*) FROM users")
    if cur.fetchone()[0] == 0:
        username = os.environ.get("INITIAL_ADMIN_USERNAME", "").strip()
        password = os.environ.get("INITIAL_ADMIN_PASSWORD", "").strip()

        if not username or not password:
            print(
                "ERROR: Database is empty but INITIAL_ADMIN_USERNAME and/or "
                "INITIAL_ADMIN_PASSWORD are not set. Please set them before starting.\n"
                "Example:\n"
                "  export INITIAL_ADMIN_USERNAME=admin\n"
                "  export INITIAL_ADMIN_PASSWORD=YourSecurePassword123!\n"
            )
            conn.close()
            return

        cur.execute(
            "INSERT INTO users (username, password_hash, role, disabled, created_at)"
            " VALUES (%s, %s, %s, 0, %s)",
            (username, hash_password(password), "Administrator", _now_str()),
        )
        conn.commit()
        print(f"Created initial admin user: {username}")
    conn.close()
