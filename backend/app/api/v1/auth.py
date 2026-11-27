"""
Weave Authentication Endpoints (/api/v1/auth)
Implements JWT access tokens and rotating HTTP-only refresh tokens (PRD Document 7.1).
"""

from fastapi import APIRouter, Depends, HTTPException, status, Response, Request
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from typing import Optional
from backend.app.core.config import settings
from backend.app.core.database import get_db
from backend.app.core.security import (
    verify_password,
    create_access_token,
    create_refresh_token,
    hash_token,
)
from backend.app.models.models import User
from backend.app.schemas.schemas import UserCreate, UserLogin, UserResponse, TokenResponse, TokenRefreshRequest
from backend.app.repositories.user_repository import UserRepository
from backend.app.api.deps import get_current_user

router = APIRouter(prefix="/auth", tags=["Authentication"])

REFRESH_COOKIE_NAME = "weave_refresh_token"


def _set_refresh_cookie(response: Response, raw_refresh: str) -> None:
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=raw_refresh,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400,
        samesite="lax",
        path="/",
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(
        key=REFRESH_COOKIE_NAME,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="lax",
        path="/",
    )


def _unauthorized_clearing_cookie(detail: str) -> JSONResponse:
    res = JSONResponse(status_code=status.HTTP_401_UNAUTHORIZED, content={"detail": detail})
    _clear_refresh_cookie(res)
    return res


def _issue_session_tokens(user: User, response: Response, user_repo: UserRepository) -> TokenResponse:
    access_token = create_access_token(subject=user.id)
    raw_refresh, token_hash, expires_at = create_refresh_token()
    user_repo.create_refresh_token(user_id=user.id, token_hash=token_hash, expires_at=expires_at)
    _set_refresh_cookie(response, raw_refresh)

    return TokenResponse(
        user=UserResponse.model_validate(user),
        access_token=access_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        refresh_token=raw_refresh,
    )


@router.post("/signup", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def signup(payload: UserCreate, response: Response, db: Session = Depends(get_db)):
    """Registers a new fashion designer or analyst account."""
    user_repo = UserRepository(db)
    existing = user_repo.get_by_email(payload.email)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists."
        )

    user = user_repo.create(
        email=payload.email,
        password=payload.password,
        display_name=payload.display_name,
        role="designer"
    )
    return _issue_session_tokens(user, response, user_repo)


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLogin, response: Response, db: Session = Depends(get_db)):
    """Authenticates user credentials and issues tokens."""
    user_repo = UserRepository(db)
    user = user_repo.get_by_email(payload.email)
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password."
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is inactive."
        )

    return _issue_session_tokens(user, response, user_repo)


@router.post("/refresh", response_model=TokenResponse)
def refresh_token(
    request: Request,
    response: Response,
    payload: Optional[TokenRefreshRequest] = None,
    db: Session = Depends(get_db)
):
    """Exchanges an HTTP-only refresh token or body token for fresh access & rotated refresh tokens."""
    raw_token = (
        request.cookies.get(REFRESH_COOKIE_NAME)
        or (payload.refresh_token if payload else None)
        or request.headers.get("x-refresh-token")
    )
    if not raw_token:
        return _unauthorized_clearing_cookie("Refresh token missing. Please log in again.")

    user_repo = UserRepository(db)
    token_hash = hash_token(raw_token)
    db_token = user_repo.get_active_refresh_token(token_hash)

    if not db_token:
        return _unauthorized_clearing_cookie("Invalid, expired, or revoked refresh token.")

    user = user_repo.get_by_id(db_token.user_id)
    if not user or not user.is_active:
        user_repo.revoke_refresh_token(token_hash)
        return _unauthorized_clearing_cookie("User account inactive or deleted.")

    # Rotate refresh token: revoke the consumed token and mint a replacement
    user_repo.revoke_refresh_token(token_hash)
    return _issue_session_tokens(user, response, user_repo)


@router.post("/logout")
def logout(
    request: Request,
    response: Response,
    payload: Optional[TokenRefreshRequest] = None,
    db: Session = Depends(get_db)
):
    """Revokes refresh token and clears cookie."""
    raw_token = (
        request.cookies.get(REFRESH_COOKIE_NAME)
        or (payload.refresh_token if payload else None)
        or request.headers.get("x-refresh-token")
    )
    if raw_token:
        user_repo = UserRepository(db)
        token_hash = hash_token(raw_token)
        user_repo.revoke_refresh_token(token_hash)

    _clear_refresh_cookie(response)
    return {"message": "Logged out successfully"}


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    """Returns the profile of the currently authenticated designer."""
    return UserResponse.model_validate(current_user)
