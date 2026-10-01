import logging
import re
import secrets
import string
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

import bcrypt
import jwt
from sqlalchemy.orm import Session

try:
    from argon2 import PasswordHasher
    from argon2.exceptions import (
        InvalidHashError,
        VerificationError,
        VerifyMismatchError,
    )
    _ph = PasswordHasher(
        time_cost=3,
        memory_cost=65536,
        parallelism=4,
        hash_len=32,
        salt_len=16,
    )
except ImportError:
    _ph = None

from config import settings

logger = logging.getLogger(__name__)

# RBAC Roles Hierarchy
ROLES_HIERARCHY = {
    "Administrator": 100,
    "Team Owner": 80,
    "Editor": 60,
    "Viewer": 40,
    "Standard User": 20,
}


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """
    Verify password against Argon2id or bcrypt hash safely.
    Strictly rejects non-hashed plain text passwords.
    """
    if not hashed_password or not hashed_password.startswith(("$argon2", "$2a$", "$2b$", "$2y$")):
        logger.warning("Rejected verification against invalid/unhashed password string.")
        return False

    if hashed_password.startswith("$argon2"):
        if _ph is not None:
            try:
                return _ph.verify(hashed_password, plain_password)
            except (VerifyMismatchError, VerificationError, InvalidHashError):
                return False
            except Exception as e:
                logger.warning("Argon2 verification failure: %s", e)
                return False
        return False

    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8")[:72],
            hashed_password.encode("utf-8"),
        )
    except Exception as e:
        logger.warning("Bcrypt password hash verification failure: %s", e)
        return False


def get_password_hash(password: str) -> str:
    """
    Generate standard bcrypt hash formatted as $2b$ for complete interoperability
    across FastAPI backend, InsForge BaaS Native Auth, and PostgreSQL pgcrypto.
    """
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(password.encode("utf-8")[:72], salt).decode("utf-8")


def validate_password_strength(password: str) -> tuple[bool, str | None]:
    """
    Validate password complexity:
    - Minimum 8 characters
    - At least one uppercase letter
    - At least one lowercase letter
    - At least one number
    - At least one special character
    """
    if len(password) < 8:
        return False, "Password must be at least 8 characters long."
    if len(password) > 128:
        return False, "Password cannot exceed 128 characters."
    if not re.search(r"[A-Z]", password):
        return False, "Password must contain at least one uppercase letter (A-Z)."
    if not re.search(r"[a-z]", password):
        return False, "Password must contain at least one lowercase letter (a-z)."
    if not re.search(r"[0-9]", password):
        return False, "Password must contain at least one number (0-9)."
    if not re.search(r"[!@#$%^&*()_+\-=\[\]{};':\"\\|,.<>/?]", password):
        return False, "Password must contain at least one special character (e.g. !@#$%^&*)."
    return True, None


def has_role(user_role: str, minimum_role: str) -> bool:
    """Evaluate whether user role satisfies minimum required role level."""
    return ROLES_HIERARCHY.get(user_role, 0) >= ROLES_HIERARCHY.get(minimum_role, 0)


def create_access_token(data: dict, expires_delta: timedelta | None = None) -> str:
    to_encode = data.copy()
    now = datetime.now(timezone.utc)
    if expires_delta:
        expire = now + expires_delta
    else:
        expire = now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)

    jti = str(uuid.uuid4())
    to_encode.update({"exp": expire, "iat": now.timestamp(), "jti": jti, "token_type": "access"})
    return jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def create_refresh_token(data: dict) -> str:
    to_encode = data.copy()
    now = datetime.now(timezone.utc)
    expire = now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    jti = str(uuid.uuid4())
    to_encode.update({"exp": expire, "iat": now.timestamp(), "jti": jti, "token_type": "refresh"})
    return jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def create_reset_token(email: str) -> str:
    now = datetime.now(timezone.utc)
    expire = now + timedelta(minutes=settings.RESET_TOKEN_EXPIRE_MINUTES)
    jti = str(uuid.uuid4())
    payload = {"sub": email, "scope": "password_reset", "iat": now.timestamp(), "jti": jti, "exp": expire}
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str, db: Session | None = None) -> dict | None:
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
        if payload.get("token_type") != "access":
            return None
        
        # Verify token has not been revoked
        if db:
            jti = payload.get("jti")
            sub = payload.get("sub")
            iat = payload.get("iat")
            if jti and is_token_revoked(jti, db, user_id=sub, token_iat=iat):
                logger.warning("Rejected revoked access token (jti=%s, user_id=%s)", jti, sub)
                return None

        return payload
    except jwt.PyJWTError:
        return None


def decode_refresh_token(token: str, db: Session | None = None) -> dict | None:
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
        if payload.get("token_type") != "refresh":
            return None

        if db:
            jti = payload.get("jti")
            sub = payload.get("sub")
            iat = payload.get("iat")
            if jti and is_token_revoked(jti, db, user_id=sub, token_iat=iat):
                logger.warning("Rejected revoked refresh token (jti=%s, user_id=%s)", jti, sub)
                return None

        return payload
    except jwt.PyJWTError:
        return None


def decode_reset_token(token: str, db: Session | None = None) -> dict | None:
    """Decode and validate a password reset token. Returns full payload dict or None."""
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
        if payload.get("scope") == "password_reset":
            if db:
                jti = payload.get("jti")
                sub = payload.get("sub")
                iat = payload.get("iat")
                if jti and is_token_revoked(jti, db, user_id=sub, token_iat=iat):
                    logger.warning("Rejected revoked reset token (jti=%s)", jti)
                    return None
            return payload
        return None
    except jwt.PyJWTError:
        return None


# In-Memory Token Revocation Cache for Beta MVP (Zero Database Table Dependency)
_REVOKED_JTIS = set()
_USER_LOGOUT_ALL: dict[str, float] = {}


def is_token_revoked(
    jti: str,
    db: Session | None = None,
    user_id: str | None = None,
    token_iat: float | None = None
) -> bool:
    """
    Beta MVP: Fast in-memory token revocation registry.
    Checks single-token logout JTI or user-wide global logout timestamp.
    """
    if jti in _REVOKED_JTIS:
        return True

    if user_id and user_id in _USER_LOGOUT_ALL:
        logout_ts = _USER_LOGOUT_ALL[user_id]
        if token_iat is not None and token_iat <= logout_ts or token_iat is None:
            return True

    return False


def revoke_token(jti: str, token_type: str, user_id: str, expires_at: datetime, db: Session | None = None):
    """Register token revocation in memory without database dependency."""
    if token_type == "all":
        _USER_LOGOUT_ALL[user_id] = datetime.now(timezone.utc).timestamp()
    else:
        _REVOKED_JTIS.add(jti)
    logger.info("Session revoked: jti=%s type=%s user_id=%s", jti, token_type, user_id)


def log_audit_event(
    db: Session,
    user_id: str | None,
    event_type: str,
    ip_address: str | None = None,
    user_agent: str | None = None,
    details: dict[str, Any] | None = None,
):
    """Record a structured security audit trail event to application telemetry logs with full secret redaction."""
    from services.structured_logger import StructuredLogger
    StructuredLogger.log_event(
        event_name=event_type,
        user_id=user_id,
        status="SUCCESS",
        ip_address=ip_address,
        details=details
    )


def generate_otp_code(length: int = 6) -> str:
    """Generate a cryptographically secure numeric OTP code."""
    digits = string.digits
    return "".join(secrets.choice(digits) for _ in range(length))
