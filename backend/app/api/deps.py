"""FastAPI auth dependencies."""
from fastapi import Depends, HTTPException, status, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import jwt

from app.auth.security import decode_access_token

_bearer = HTTPBearer(auto_error=False)

_CREDENTIALS_EXC = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Not authenticated",
    headers={"WWW-Authenticate": "Bearer"},
)


def _user_from_token(token: str) -> dict:
    try:
        payload = decode_access_token(token)
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token expired",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except jwt.InvalidTokenError:
        raise _CREDENTIALS_EXC
    return {"id": int(payload["sub"]), "username": payload["username"], "role": payload["role"]}


def get_current_user(
    cred: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> dict:
    if cred is None:
        raise _CREDENTIALS_EXC
    return _user_from_token(cred.credentials)


def require_admin(user: dict = Depends(get_current_user)) -> dict:
    if user["role"] != "Administrator":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access required",
        )
    return user


def get_user_header_or_query(
    cred: HTTPAuthorizationCredentials | None = Depends(_bearer),
    token: str | None = Query(None),
) -> dict:
    """Auth for file downloads opened via plain browser navigation, where the
    Authorization header can't be set — the access token rides as ?token=."""
    if cred is not None:
        return _user_from_token(cred.credentials)
    if token:
        return _user_from_token(token)
    raise _CREDENTIALS_EXC
