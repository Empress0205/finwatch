"""Password hashing and JWT / refresh-token helpers.

Access tokens are stateless JWTs (fast, no DB lookup per request). Refresh
tokens are opaque random strings stored *hashed* in the database so they can
be revoked — a plain JWT cannot be. See app/db/users.py for the refresh store.
"""
import os
import hashlib
import secrets
from datetime import datetime, timedelta, timezone

import jwt
import bcrypt

ALGORITHM = "HS256"
ACCESS_TOKEN_TTL_MIN   = int(os.environ.get("ACCESS_TOKEN_TTL_MIN", "30"))
REFRESH_TOKEN_TTL_DAYS = int(os.environ.get("REFRESH_TOKEN_TTL_DAYS", "7"))


def _load_secret() -> str:
    s = os.environ.get("JWT_SECRET")
    if s:
        return s
    # Never hard-fail (that would brick the API). Generate an ephemeral secret
    # so the service still boots; access tokens then invalidate on every restart.
    # Set JWT_SECRET in the environment for stable sessions across restarts.
    print(
        "WARNING: JWT_SECRET not set — using an ephemeral secret. "
        "Sessions will not survive an API restart. Set JWT_SECRET to fix."
    )
    return secrets.token_urlsafe(48)


JWT_SECRET = _load_secret()


# ── Passwords ────────────────────────────────────────────────────────────────
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except Exception:
        return False


# ── Access token (JWT) ───────────────────────────────────────────────────────
def create_access_token(user: dict) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user["id"]),
        "username": user["username"],
        "role": user["role"],
        "type": "access",
        "iat": now,
        "exp": now + timedelta(minutes=ACCESS_TOKEN_TTL_MIN),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=ALGORITHM)


def decode_access_token(token: str) -> dict:
    payload = jwt.decode(token, JWT_SECRET, algorithms=[ALGORITHM])
    if payload.get("type") != "access":
        raise jwt.InvalidTokenError("not an access token")
    return payload


# ── Refresh token (opaque, stored hashed) ────────────────────────────────────
def new_refresh_token() -> tuple[str, str]:
    """Return (raw_token, sha256_hash). Only the hash is ever stored."""
    raw = secrets.token_urlsafe(48)
    return raw, hash_refresh_token(raw)


def hash_refresh_token(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()
