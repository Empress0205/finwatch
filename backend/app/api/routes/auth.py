from fastapi import APIRouter, HTTPException, Depends, status
from pydantic import BaseModel

from app.db.users import (
    authenticate, get_user_by_id, get_user_by_username, list_users,
    issue_refresh_token, validate_refresh_token, revoke_refresh_token,
    revoke_all_user_tokens, set_user_disabled, update_password, create_user,
)
from app.auth.security import (
    create_access_token, verify_password, hash_password, password_problems,
)
from app.api.deps import get_current_user, require_admin

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginIn(BaseModel):
    username: str
    password: str


class TokenIn(BaseModel):
    refresh_token: str


class ChangePasswordIn(BaseModel):
    current_password: str
    new_password: str


class CreateUserIn(BaseModel):
    username: str
    password: str
    role: str


VALID_ROLES = {"Administrator", "Senior Analyst", "Risk Officer"}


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


@router.post("/change-password")
def change_password(body: ChangePasswordIn, user: dict = Depends(get_current_user)):
    full = get_user_by_username(user["username"])
    if not full or not verify_password(body.current_password, full["password_hash"]):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Current password is incorrect")
    if body.new_password == body.current_password:
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            "New password must be different from the current one")
    problems = password_problems(body.new_password, user["username"])
    if problems:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Password must " + "; ".join(problems) + ".")

    update_password(user["id"], hash_password(body.new_password))
    revoke_all_user_tokens(user["id"])  # sign out every existing session
    # Issue a fresh session so the current user stays logged in seamlessly.
    return _session(user)


# ── Admin: grant / revoke access ─────────────────────────────────────────────
@router.get("/users")
def users(_: dict = Depends(require_admin)):
    return {"users": list_users()}


@router.post("/users")
def add_user(body: CreateUserIn, _: dict = Depends(require_admin)):
    username = body.username.strip()
    if not username:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Username is required")
    if " " in username:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Username cannot contain spaces")
    if body.role not in VALID_ROLES:
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            f"Role must be one of: {', '.join(sorted(VALID_ROLES))}")
    if get_user_by_username(username):
        raise HTTPException(status.HTTP_409_CONFLICT, "That username is already taken")
    problems = password_problems(body.password, username)
    if problems:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Password must " + ", ".join(problems))
    new_user = create_user(username, hash_password(body.password), body.role)
    return {"ok": True, "user": new_user}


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
