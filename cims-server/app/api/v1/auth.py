"""Authentication routes: Citizen OTP login, Operator/Admin password login, JWT refresh."""

import re
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
import jwt
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.deps import get_current_user
from app.core.security import (
    create_token,
    decode_token,
    otp_manager,
    verify_password,
)
from app.models.entities import User
from app.schemas.schemas import (
    LoginIn,
    OtpRequestIn,
    OtpRequestOut,
    OtpVerifyIn,
    RefreshIn,
    TokenResponse,
    UserOut,
    UserUpdateMe,
)


router = APIRouter(prefix="/auth", tags=["Auth"])


def _normalize_phone(raw_phone: str) -> str:
    digits = re.sub(r"[^\d+]", "", raw_phone.strip())
    if digits.startswith("+"):
        return digits
    if len(digits) == 10:
        return f"+91{digits}"
    if digits.startswith("91") and len(digits) == 12:
        return f"+{digits}"
    return f"+{digits}" if digits else raw_phone.strip()


@router.post("/otp/request", response_model=OtpRequestOut)
def request_otp(payload: OtpRequestIn):
    """Request a mobile OTP for citizen login (rate-limited)."""
    phone = _normalize_phone(payload.phone)
    allowed, otp_code, retry_after = otp_manager.check_and_issue(phone)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many OTP requests. Retry after {retry_after} seconds.",
            headers={"Retry-After": str(retry_after)},
        )

    settings = get_settings()
    hint = otp_code if settings.ENVIRONMENT == "development" else None
    return OtpRequestOut(
        message=f"OTP sent to {phone}",
        expires_in_seconds=300,
        dev_otp_hint=hint,
    )


@router.post("/otp/verify", response_model=TokenResponse)
def verify_otp(payload: OtpVerifyIn, db: Session = Depends(get_db)):
    """Verify OTP and issue access/refresh JWT tokens for a citizen."""
    phone = _normalize_phone(payload.phone)
    if not otp_manager.verify(phone, payload.otp):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired OTP",
        )

    user = db.scalar(select(User).where(User.phone == phone))
    if user is None:
        display_name = (payload.name or "").strip() or f"Citizen {phone[-4:]}"
        user = User(
            id=f"usr-cit-{uuid.uuid4().hex[:10]}",
            name=display_name,
            role="citizen",
            title="Citizen",
            phone=phone,
            preferred_language="en",
            notifications_enabled=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    elif not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated",
        )

    access_token = create_token(user.id, user.role, token_type="access")
    refresh_token = create_token(user.id, user.role, token_type="refresh")
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=UserOut.model_validate(user),
    )


@router.post("/login", response_model=TokenResponse)
def staff_login(payload: LoginIn, db: Session = Depends(get_db)):
    """Email + password login for operators and administrators."""
    email = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    if user.role not in {"operator", "admin"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Staff login is restricted to operators and admins",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated",
        )

    access_token = create_token(user.id, user.role, token_type="access")
    refresh_token = create_token(user.id, user.role, token_type="refresh")
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=UserOut.model_validate(user),
    )


@router.post("/refresh", response_model=TokenResponse)
def refresh_tokens(payload: RefreshIn, db: Session = Depends(get_db)):
    """Exchange a valid refresh token for a new access + refresh token pair."""
    try:
        decoded = decode_token(payload.refresh_token)
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token expired",
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
        )

    if decoded.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token is not a refresh token",
        )

    user = db.get(User, decoded.get("sub"))
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or inactive",
        )

    access_token = create_token(user.id, user.role, token_type="access")
    new_refresh = create_token(user.id, user.role, token_type="refresh")
    return TokenResponse(
        access_token=access_token,
        refresh_token=new_refresh,
        user=UserOut.model_validate(user),
    )


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    """Get authenticated user's profile."""
    return UserOut.model_validate(current_user)


@router.patch("/me", response_model=UserOut)
def update_me(
    payload: UserUpdateMe,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update authenticated user's language, notification preference, or display name."""
    if payload.name is not None:
        current_user.name = payload.name.strip()
    if payload.preferred_language is not None:
        current_user.preferred_language = payload.preferred_language
    if payload.notifications_enabled is not None:
        current_user.notifications_enabled = payload.notifications_enabled
    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)
