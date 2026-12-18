"""Security helpers: bcrypt password hashing, JWT tokens, OTP store & rate limiting."""

from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
import hmac
import time
from typing import Any

import bcrypt
import jwt

from app.core.config import get_settings


def hash_password(password: str) -> str:
    """Hash a plaintext password using bcrypt."""
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str | None) -> bool:
    """Verify a plaintext password against its bcrypt hash."""
    if not hashed_password:
        return False
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8"),
            hashed_password.encode("utf-8"),
        )
    except ValueError:
        return False


def create_token(
    subject: str,
    role: str,
    token_type: str = "access",
    expires_delta: timedelta | None = None,
) -> str:
    """Create a signed JWT access or refresh token."""
    settings = get_settings()
    now = datetime.now(timezone.utc)
    if expires_delta is None:
        if token_type == "refresh":
            expires_delta = timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
        else:
            expires_delta = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)

    payload: dict[str, Any] = {
        "sub": subject,
        "role": role,
        "type": token_type,
        "iat": int(now.timestamp()),
        "exp": int((now + expires_delta).timestamp()),
    }
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_token(token: str) -> dict[str, Any]:
    """Decode and validate a JWT token."""
    settings = get_settings()
    return jwt.decode(
        token,
        settings.JWT_SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
    )


def verify_api_key(provided_key: str | None, expected_key: str) -> bool:
    """Constant-time API key comparison."""
    if not provided_key:
        return False
    return hmac.compare_digest(provided_key, expected_key)


class OtpRateLimiter:
    """In-memory sliding-window OTP request rate limiter & dev OTP store."""

    def __init__(self) -> None:
        self._requests: dict[str, deque[float]] = defaultdict(deque)
        self._otps: dict[str, tuple[str, float]] = {}

    def check_and_issue(self, phone: str) -> tuple[bool, str | None, int]:
        """Record an OTP request for `phone`. Returns (allowed, otp_code, retry_after_sec)."""
        settings = get_settings()
        now = time.monotonic()
        window_start = now - 60.0
        bucket = self._requests[phone]
        while bucket and bucket[0] < window_start:
            bucket.popleft()

        if len(bucket) >= settings.OTP_RATE_LIMIT_PER_MINUTE:
            retry_after = max(1, int(60 - (now - bucket[0])))
            return False, None, retry_after

        bucket.append(now)
        code = settings.DEV_MOCK_OTP
        self._otps[phone] = (code, now + 300.0)  # 5 minute validity
        return True, code, 0

    def verify(self, phone: str, otp: str) -> bool:
        """Verify an OTP for `phone`. In development, accepts DEV_MOCK_OTP after request."""
        settings = get_settings()
        now = time.monotonic()
        entry = self._otps.get(phone)
        if entry is not None:
            expected_code, expires_at = entry
            if now <= expires_at and hmac.compare_digest(otp.strip(), expected_code):
                self._otps.pop(phone, None)
                return True
        if settings.ENVIRONMENT == "development" and hmac.compare_digest(
            otp.strip(), settings.DEV_MOCK_OTP
        ):
            return True
        return False

    def reset(self) -> None:
        """Clear rate limiter state (useful in tests)."""
        self._requests.clear()
        self._otps.clear()


otp_manager = OtpRateLimiter()
