from fastapi import APIRouter, HTTPException, Depends, status
from pydantic import BaseModel

from app.db.users import (
    authenticate, get_user_by_id, list_users,
    issue_refresh_token, validate_refresh_token, revoke_refresh_token,
    revoke_all_user_tokens, set_user_disabled,
)
from app.auth.security import create_access_token
from app.api.deps import get_current_user, require_admin

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginIn(BaseModel):
    username: str
    password: str


class TokenIn(BaseModel):
    refresh_token: str


def _session(user: dict) -> dict:
    return {
        "access_token": create_access_token(user),
        "refresh_token": issue_refresh_token(user["id"]),
        "user": {"username": user["username"], "role": user["role"]},
    }


@router.post("/login")
def login(body: LoginIn):
    user = authenticate(body.username, body.password)
    if not user:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid username or password")
    return _session(user)


@router.post("/refresh")
def refresh(body: TokenIn):
    user = validate_refresh_token(body.refresh_token)
    if not user:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired refresh token")
    return {
        "access_token": create_access_token(user),
        "user": {"username": user["username"], "role": user["role"]},
    }


@router.post("/logout")
def logout(body: TokenIn):
    revoke_refresh_token(body.refresh_token)
    return {"ok": True}


@router.get("/me")
def me(user: dict = Depends(get_current_user)):
    return {"username": user["username"], "role": user["role"]}


# ── Admin: grant / revoke access ─────────────────────────────────────────────
@router.get("/users")
def users(_: dict = Depends(require_admin)):
    return {"users": list_users()}


@router.post("/users/{user_id}/revoke")
def revoke_user(user_id: int, admin: dict = Depends(require_admin)):
    if user_id == admin["id"]:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "You cannot revoke your own account")
    if not get_user_by_id(user_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    set_user_disabled(user_id, True)     # blocks future logins
    revoke_all_user_tokens(user_id)      # kills existing sessions on next refresh
    return {"ok": True, "user_id": user_id, "disabled": True}


@router.post("/users/{user_id}/restore")
def restore_user(user_id: int, admin: dict = Depends(require_admin)):
    if not get_user_by_id(user_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    set_user_disabled(user_id, False)
    return {"ok": True, "user_id": user_id, "disabled": False}
