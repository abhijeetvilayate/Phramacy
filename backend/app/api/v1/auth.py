from __future__ import annotations

import hmac
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import (
    clear_session_cookie,
    create_access_token,
    get_current_user,
    get_optional_user,
    hash_password,
    set_session_cookie,
    verify_password,
)
from app.models.db_models import User
from app.schemas.blueprint import (
    UserChangePasswordRequest,
    UserLoginRequest,
    UserRegisterRequest,
    UserResponse,
)

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])
settings = get_settings()


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register(
    payload: UserRegisterRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> UserResponse:
    if not settings.registration_key or not hmac.compare_digest(
        payload.registration_key.strip(), settings.registration_key
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid special registration key.",
        )

    email_norm = payload.email.strip().lower()
    existing = await db.execute(select(User).where(User.email == email_norm))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered.")

    user = User(
        email=email_norm,
        password_hash=hash_password(payload.password),
        role=payload.role,
        institution=payload.institution.strip(),
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    token = create_access_token(user.id, user.email, user.role)
    set_session_cookie(response, token)

    return UserResponse(
        id=user.id,
        email=user.email,
        role=user.role,
        institution=user.institution,
        created_at=user.created_at,
    )


@router.post("/login", response_model=UserResponse)
async def login(
    payload: UserLoginRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> UserResponse:
    email_norm = payload.email.strip().lower()
    result = await db.execute(select(User).where(User.email == email_norm))
    user = result.scalar_one_or_none()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")

    token = create_access_token(user.id, user.email, user.role)
    set_session_cookie(response, token)

    return UserResponse(
        id=user.id,
        email=user.email,
        role=user.role,
        institution=user.institution,
        created_at=user.created_at,
    )


@router.post("/change-password")
async def change_password(
    payload: UserChangePasswordRequest,
    db: AsyncSession = Depends(get_db),
) -> dict:
    email_norm = payload.email.strip().lower()
    result = await db.execute(select(User).where(User.email == email_norm))
    user = result.scalar_one_or_none()
    if not user or not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or current password.",
        )

    user.password_hash = hash_password(payload.new_password)
    await db.commit()
    return {
        "status": "password_updated",
        "message": "Password updated successfully. You can now sign in with your new password.",
    }


@router.post("/logout")
async def logout(response: Response) -> dict:
    clear_session_cookie(response)
    return {"status": "logged_out"}


@router.get("/session")
async def session_status(user: User | None = Depends(get_optional_user)) -> dict:
    """Return current session status without emitting 401 console errors on /login."""
    if not user:
        return {"authenticated": False, "user": None}
    return {
        "authenticated": True,
        "user": UserResponse(
            id=user.id,
            email=user.email,
            role=user.role,
            institution=user.institution,
            created_at=user.created_at,
        ),
    }


@router.get("/me", response_model=UserResponse)
async def me(user: User = Depends(get_current_user)) -> UserResponse:
    return UserResponse(
        id=user.id,
        email=user.email,
        role=user.role,
        institution=user.institution,
        created_at=user.created_at,
    )
