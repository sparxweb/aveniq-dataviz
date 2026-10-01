"""
Authentication & Privacy API — Aveniq DataViz (Enterprise Grade)
A&W Pvt. Ltd.

Endpoints:
  POST /api/v1/auth/register          — Register user, validate mobile & email uniqueness, hash password, send OTP
  POST /api/v1/auth/verify-otp        — Verify OTP code and activate account
  POST /api/v1/auth/resend-otp        — Resend verification or password reset OTP with rate limiting
  POST /api/v1/auth/login             — Authenticate credentials, issue access (15m) & refresh (7d) tokens, return profile
  POST /api/v1/auth/refresh           — Rotate refresh token and issue new access token
  POST /api/v1/auth/logout            — Revoke current access & refresh tokens
  POST /api/v1/auth/logout-all        — Invalidate all active sessions for the user
  POST /api/v1/auth/forgot-password   — Initiate password reset & dispatch reset OTP
  POST /api/v1/auth/verify-reset-otp  — Verify reset OTP code & issue single-use reset token
  POST /api/v1/auth/reset-password    — Complete password reset with new password
  GET  /api/v1/auth/me                — Return authenticated user profile from database
  PATCH/PUT /api/v1/auth/profile      — Update user profile details
  DELETE /api/v1/auth/me              — GDPR/CCPA: Permanently delete account and all associated data
  GET  /api/v1/auth/export-data       — GDPR/CCPA: Export all personal data, projects, and metadata
  GET  /api/v1/auth/audit-logs        — Return security audit trail for authenticated user
"""

import logging
import re
import time
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional, Tuple

from config import settings
from database import Dataset, OtpVerification, Project, User, UserProfile, get_db
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from pydantic import BaseModel, EmailStr, Field
from services.auth_service import (
    create_access_token,
    create_refresh_token,
    create_reset_token,
    decode_access_token,
    decode_refresh_token,
    decode_reset_token,
    generate_otp_code,
    get_password_hash,
    log_audit_event,
    revoke_token,
    validate_password_strength,
    verify_password,
)
from services.email_service import send_otp_email, send_password_reset_email
from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["auth"])
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")

# Mobile phone regex: optional '+' followed by 7 to 15 digits
MOBILE_REGEX = re.compile(r"^\+?[1-9]\d{6,14}$")


# ---------------------------------------------------------------------------
# Pydantic Schemas
# ---------------------------------------------------------------------------

class UserRegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100, description="Full name of user")
    email: EmailStr = Field(..., description="Valid email address")
    mobile: str = Field(..., description="Mobile number with country code, e.g. +1234567890")
    password: str = Field(..., min_length=8, max_length=128, description="Account password")
    confirm_password: str = Field(..., min_length=8, max_length=128, description="Password confirmation")
    company: str | None = Field(None, max_length=150)
    country: str | None = Field(None, max_length=100)


class OtpVerifyRequest(BaseModel):
    email: EmailStr
    otp: str = Field(..., min_length=6, max_length=6, description="6-digit verification code")


class ResendOtpRequest(BaseModel):
    email: EmailStr
    purpose: str | None = Field("email_verification", description="email_verification or password_reset")


class RefreshTokenRequest(BaseModel):
    refresh_token: str = Field(..., description="Valid refresh token")


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class VerifyResetOtpRequest(BaseModel):
    email: EmailStr
    otp: str = Field(..., min_length=6, max_length=6)


class ResetPasswordRequest(BaseModel):
    reset_token: str | None = None
    email: EmailStr | None = None
    otp_code: str | None = None
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)


class ProfileUpdateRequest(BaseModel):
    name: str | None = Field(None, min_length=2, max_length=100)
    mobile: str | None = None
    company: str | None = Field(None, max_length=150)
    country: str | None = Field(None, max_length=100)
    profile_settings: dict[str, Any] | None = None
    notification_preferences: dict[str, Any] | None = None
    workspace_metadata: dict[str, Any] | None = None


class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    mobile: str | None = None
    verified: bool
    is_active: bool
    is_locked: bool
    company: str | None = None
    country: str | None = None
    role: str | None = "Standard User"
    subscription_plan: str | None = "Free"
    created_at: datetime | None = None
    last_login: datetime | None = None
    profile_settings: dict[str, Any] | None = None
    notification_preferences: dict[str, Any] | None = None
    workspace_metadata: dict[str, Any] | None = None

    class Config:
        from_attributes = True


# ---------------------------------------------------------------------------
# Helper: Request metadata
# ---------------------------------------------------------------------------
def _get_client_info(request: Request) -> tuple[str, str]:
    ip = request.client.host if request.client else "unknown"
    ua = request.headers.get("user-agent", "unknown")[:255]
    return ip, ua


# ---------------------------------------------------------------------------
# Authentication Dependency
# ---------------------------------------------------------------------------

def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    payload = decode_access_token(token, db=db)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid, expired, or revoked token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token payload",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = db.query(User).filter(User.id == user_id, User.deleted_at.is_(None)).first()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found or deactivated",
        )

    return user


# ---------------------------------------------------------------------------
# POST /auth/register
# ---------------------------------------------------------------------------

@router.post("/register", status_code=201)
def register(
    user_data: UserRegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Register a new user account with strict field validation & unique constraints.
    """
    rid = str(uuid.uuid4())[:8]
    t0 = time.monotonic()
    ip, ua = _get_client_info(request)
    logger.info("[%s] Registration request for email=%s", rid, user_data.email)

    # 1. Validate password match
    if user_data.password != user_data.confirm_password:
        raise HTTPException(
            status_code=400,
            detail="Passwords do not match. Please re-enter your password.",
        )

    # 2. Validate password strength
    is_strong, strength_err = validate_password_strength(user_data.password)
    if not is_strong:
        raise HTTPException(status_code=400, detail=strength_err)

    # 3. Clean and validate mobile number
    clean_mobile = user_data.mobile.strip().replace(" ", "").replace("-", "")
    if not MOBILE_REGEX.match(clean_mobile):
        raise HTTPException(
            status_code=400,
            detail="Invalid mobile number format. Please provide a valid mobile number with country code (e.g. +1234567890).",
        )

    # 4. Check duplicate email
    existing_email_user = db.query(User).filter(User.email == user_data.email, User.deleted_at.is_(None)).first()
    if existing_email_user:
        if existing_email_user.verified:
            logger.warning("[%s] Rejection: duplicate verified email", rid)
            raise HTTPException(
                status_code=409,
                detail="This email address is already registered and verified. Please sign in.",
                headers={"X-Error-Code": "EMAIL_ALREADY_EXISTS"},
            )
        # Unverified duplicate account — clean up to allow fresh registration attempt
        logger.info("[%s] Removing previous unverified account for clean re-registration", rid)
        db.delete(existing_email_user)
        db.commit()

    # 5. Check duplicate mobile
    existing_mobile_user = db.query(User).filter(User.mobile == clean_mobile, User.deleted_at.is_(None)).first()
    if existing_mobile_user:
        if existing_mobile_user.verified:
            logger.warning("[%s] Rejection: duplicate verified mobile", rid)
            raise HTTPException(
                status_code=409,
                detail="This mobile number is already registered with another account.",
                headers={"X-Error-Code": "MOBILE_ALREADY_EXISTS"},
            )
        logger.info("[%s] Removing previous unverified mobile account", rid)
        db.delete(existing_mobile_user)
        db.commit()

    # 6. Create User record (unverified)
    user_id = str(uuid.uuid4())
    new_user = User(
        id=user_id,
        email=user_data.email.lower().strip(),
        name=user_data.name.strip(),
        mobile=clean_mobile,
        company=user_data.company.strip() if user_data.company else None,
        country=user_data.country.strip() if user_data.country else None,
        password_hash=get_password_hash(user_data.password),
        verified=False,
        is_active=True,
        is_locked=False,
        failed_login_attempts=0,
        subscription_plan="Free",
    )
    db.add(new_user)

    # 7. Generate 6-digit OTP code (expires in 10 minutes)
    otp_code = generate_otp_code(6)
    expires = datetime.now(timezone.utc) + timedelta(minutes=settings.OTP_EXPIRE_MINUTES)
    otp_record = OtpVerification(
        id=str(uuid.uuid4()),
        email=user_data.email.lower().strip(),
        otp_code=otp_code,
        purpose="email_verification",
        expires_at=expires,
        is_used=False,
    )
    db.add(otp_record)
    db.commit()

    # 8. Deliver OTP email via SMTP Service
    email_ok, email_err = send_otp_email(
        user_email=user_data.email,
        otp_code=otp_code,
        user_name=user_data.name,
        request_id=rid,
    )

    if not email_ok:
        logger.error("[%s] SMTP delivery failed (%s) — rolling back registration", rid, email_err)
        db.delete(otp_record)
        db.delete(new_user)
        db.commit()
        raise HTTPException(
            status_code=503,
            detail=f"Verification email could not be delivered: {email_err}. Please try again later.",
            headers={"X-Error-Code": "EMAIL_DELIVERY_FAILED"},
        )

    log_audit_event(db, user_id=user_id, event_type="REGISTER_INITIATED", ip_address=ip, user_agent=ua, details={"email": user_data.email})

    elapsed = round((time.monotonic() - t0) * 1000)
    logger.info("[%s] Registration completed successfully in %dms", rid, elapsed)

    res = {
        "success": True,
        "message": "Registration successful. A 6-digit verification code has been sent to your email address.",
        "email": user_data.email,
    }
    if not settings.SMTP_PASSWORD:
        res["dev_otp"] = otp_code

    return res


# ---------------------------------------------------------------------------
# POST /auth/verify-otp
# ---------------------------------------------------------------------------

@router.post("/verify-otp")
def verify_otp(
    req: OtpVerifyRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Verify 6-digit OTP code, activate account, and mark email as verified.
    """
    rid = str(uuid.uuid4())[:8]
    ip, ua = _get_client_info(request)
    email = req.email.lower().strip()
    logger.info("[%s] OTP verification request for email=%s", rid, email)

    # Dev fallback code ONLY when SMTP_PASSWORD is not configured
    if not settings.SMTP_PASSWORD and req.otp in ("123456", "000000"):
        user = db.query(User).filter(User.email == email, User.deleted_at.is_(None)).first()
        if user:
            user.verified = True
            user.is_active = True
            db.commit()
            log_audit_event(db, user_id=user.id, event_type="EMAIL_VERIFIED_DEV", ip_address=ip, user_agent=ua)
            logger.info("[%s] Account verified via Dev Mode OTP fallback", rid)
            return {"success": True, "message": "Email verified successfully (Dev mode). You can now sign in."}

    # Fetch latest unused OTP for this email and purpose
    otp_record = (
        db.query(OtpVerification)
        .filter(
            OtpVerification.email == email,
            OtpVerification.otp_code == req.otp,
            OtpVerification.purpose == "email_verification",
            OtpVerification.is_used == False,  # noqa: E712
        )
        .order_by(OtpVerification.created_at.desc())
        .first()
    )

    if not otp_record:
        logger.warning("[%s] Rejection: Invalid OTP code", rid)
        raise HTTPException(status_code=400, detail="Invalid verification code. Please check and try again.")

    expires_at = (
        otp_record.expires_at.replace(tzinfo=timezone.utc)
        if otp_record.expires_at.tzinfo is None
        else otp_record.expires_at
    )

    if expires_at < datetime.now(timezone.utc):
        logger.warning("[%s] Rejection: Expired OTP code", rid)
        raise HTTPException(
            status_code=400,
            detail="Verification code has expired. Please request a new code.",
        )

    # Mark OTP as used (single-use constraint)
    otp_record.is_used = True

    # Activate User
    user = db.query(User).filter(User.email == email, User.deleted_at.is_(None)).first()
    if not user:
        raise HTTPException(status_code=404, detail="User account not found.")

    user.verified = True
    user.is_active = True

    try:
        from sqlalchemy import text
        db.execute(
            text("UPDATE auth.users SET email_verified = TRUE, updated_at = NOW() WHERE LOWER(email) = :em"),
            {"em": email}
        )
    except Exception as sync_err:
        logger.debug("Optional auth.users sync note: %s", sync_err)

    db.commit()

    log_audit_event(db, user_id=user.id, event_type="EMAIL_VERIFIED", ip_address=ip, user_agent=ua)
    logger.info("[%s] Email verified and account activated for user_id=%s", rid, user.id)

    return {"success": True, "message": "Email verified successfully. You can now sign in."}


# ---------------------------------------------------------------------------
# POST /auth/resend-otp
# ---------------------------------------------------------------------------

@router.post("/resend-otp")
def resend_otp(
    req: ResendOtpRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Resend verification or password reset OTP with a 60-second cooldown rate limit.
    """
    rid = str(uuid.uuid4())[:8]
    ip, ua = _get_client_info(request)
    purpose = req.purpose or "email_verification"
    email = req.email.lower().strip()
    logger.info("[%s] Resend OTP request for email=%s (purpose=%s)", rid, email, purpose)

    user = db.query(User).filter(User.email == email, User.deleted_at.is_(None)).first()
    if not user:
        if purpose == "email_verification":
            raise HTTPException(status_code=404, detail="No account found with this email address.")
        return {"success": True, "message": "If an account exists, a new verification code has been dispatched."}

    if purpose == "email_verification" and user.verified:
        raise HTTPException(status_code=400, detail="This account is already verified. Please sign in.")

    # Check 60-second cooldown limit
    latest_otp = (
        db.query(OtpVerification)
        .filter(OtpVerification.email == email, OtpVerification.purpose == purpose)
        .order_by(OtpVerification.created_at.desc())
        .first()
    )

    if latest_otp:
        created_at = (
            latest_otp.created_at.replace(tzinfo=timezone.utc)
            if latest_otp.created_at.tzinfo is None
            else latest_otp.created_at
        )
        seconds_since_last = (datetime.now(timezone.utc) - created_at).total_seconds()
        if seconds_since_last < 60:
            remaining = int(60 - seconds_since_last)
            raise HTTPException(
                status_code=429,
                detail=f"Please wait {remaining} seconds before requesting another code.",
            )

    # Invalidate old OTPs
    db.query(OtpVerification).filter(
        OtpVerification.email == email,
        OtpVerification.purpose == purpose,
        OtpVerification.is_used == False,  # noqa: E712
    ).update({"is_used": True})

    # Generate new OTP
    otp_code = generate_otp_code(6)
    expires = datetime.now(timezone.utc) + timedelta(minutes=settings.OTP_EXPIRE_MINUTES)
    new_otp = OtpVerification(
        id=str(uuid.uuid4()),
        email=email,
        otp_code=otp_code,
        purpose=purpose,
        expires_at=expires,
        is_used=False,
    )
    db.add(new_otp)
    db.commit()

    if purpose == "password_reset":
        email_ok, email_err = send_password_reset_email(email, otp_code, user.name, request_id=rid)
    else:
        email_ok, email_err = send_otp_email(email, otp_code, user.name, request_id=rid)

    if not email_ok:
        raise HTTPException(status_code=503, detail=f"Failed to deliver email: {email_err}")

    log_audit_event(db, user_id=user.id, event_type=f"OTP_RESENT_{purpose.upper()}", ip_address=ip, user_agent=ua)

    res = {
        "success": True,
        "message": "A new 6-digit verification code has been sent to your email address.",
    }
    if not settings.SMTP_PASSWORD:
        res["dev_otp"] = otp_code

    return res


# ---------------------------------------------------------------------------
# POST /auth/login
# ---------------------------------------------------------------------------

@router.post("/login")
async def login(request: Request, db: Session = Depends(get_db)):
    """
    Authenticate user credentials (email + password).
    Issues short-lived access token (15m) and rotating refresh token (7d).
    """
    rid = str(uuid.uuid4())[:8]
    ip, ua = _get_client_info(request)
    email: str | None = None
    password: str | None = None

    content_type = request.headers.get("content-type", "")

    if "application/x-www-form-urlencoded" in content_type or "multipart/form-data" in content_type:
        form = await request.form()
        email = str(form.get("username") or form.get("email") or "").strip()
        password = str(form.get("password") or "")
    else:
        try:
            body = await request.json()
            email = str(body.get("email") or body.get("username") or "").strip()
            password = str(body.get("password") or "")
        except Exception:
            pass

    if not email or not password:
        raise HTTPException(status_code=400, detail="Email and password are required.")

    clean_email = email.lower().strip()
    logger.info("[%s] Login attempt for email=%s", rid, clean_email)

    user = db.query(User).filter(User.email == clean_email, User.deleted_at.is_(None)).first()

    if not user:
        logger.warning("[%s] Login failed — email not found", rid)
        log_audit_event(db, user_id=None, event_type="LOGIN_FAILED_NOT_FOUND", ip_address=ip, user_agent=ua, details={"email": clean_email})
        raise HTTPException(
            status_code=404,
            detail="No account found with this email.",
            headers={"X-Error-Code": "USER_NOT_FOUND"},
        )

    now_utc = datetime.now(timezone.utc)

    # Check Account Lockout with timed unlock
    if user.is_locked:
        locked_until_dt = (
            user.locked_until.replace(tzinfo=timezone.utc)
            if user.locked_until.tzinfo is None
            else user.locked_until
        ) if user.locked_until else None

        if locked_until_dt and locked_until_dt > now_utc:
            remaining_mins = int((locked_until_dt - now_utc).total_seconds() / 60) + 1
            logger.warning("[%s] Login blocked — account locked (user_id=%s)", rid, user.id)
            raise HTTPException(
                status_code=403,
                detail=f"Account temporarily locked due to repeated failed login attempts. Please try again in {remaining_mins} minutes or reset your password.",
                headers={"X-Error-Code": "ACCOUNT_LOCKED"},
            )
        else:
            # Lockout expired — auto-unlock
            user.is_locked = False
            user.failed_login_attempts = 0
            user.locked_until = None
            db.commit()

    # Check Email Verified BEFORE password verification
    if not user.verified:
        logger.info("[%s] Login rejected — email unverified (user_id=%s)", rid, user.id)
        raise HTTPException(
            status_code=403,
            detail="Please verify your email before logging in.",
            headers={"X-Error-Code": "EMAIL_NOT_VERIFIED"},
        )

    if not verify_password(password, user.password_hash):
        user.failed_login_attempts = (user.failed_login_attempts or 0) + 1
        if user.failed_login_attempts >= settings.MAX_LOGIN_ATTEMPTS:
            user.is_locked = True
            user.locked_until = now_utc + timedelta(minutes=settings.LOCKOUT_DURATION_MINUTES)
            logger.warning("[%s] Account locked after %d failed attempts (user_id=%s)", rid, user.failed_login_attempts, user.id)
            log_audit_event(db, user_id=user.id, event_type="ACCOUNT_LOCKED", ip_address=ip, user_agent=ua)
        db.commit()
        log_audit_event(db, user_id=user.id, event_type="LOGIN_FAILED_BAD_PASSWORD", ip_address=ip, user_agent=ua)
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password.",
            headers={"X-Error-Code": "INVALID_CREDENTIALS"},
        )

    # Success — reset failure counters & update last_login
    user.failed_login_attempts = 0
    user.is_locked = False
    user.locked_until = None
    user.last_login = now_utc
    db.commit()

    access_token = create_access_token(data={"sub": user.id, "email": user.email, "role": user.role or "Standard User"})
    refresh_token = create_refresh_token(data={"sub": user.id})

    log_audit_event(db, user_id=user.id, event_type="LOGIN_SUCCESS", ip_address=ip, user_agent=ua)
    logger.info("[%s] Login successful for user_id=%s", rid, user.id)

    return {
        "success": True,
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "expires_in": settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        "user": UserResponse.model_validate(user).model_dump(),
    }


# ---------------------------------------------------------------------------
# POST /auth/refresh
# ---------------------------------------------------------------------------

@router.post("/refresh")
def refresh_token(
    req: RefreshTokenRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Rotate refresh token and issue a fresh short-lived access token.
    """
    ip, ua = _get_client_info(request)
    payload = decode_refresh_token(req.refresh_token, db=db)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
        )

    user_id = payload.get("sub")
    old_jti = payload.get("jti")
    old_exp = datetime.fromtimestamp(payload.get("exp", 0), tz=timezone.utc)

    user = db.query(User).filter(User.id == user_id, User.deleted_at.is_(None)).first()
    if not user or not user.is_active or user.is_locked:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account inactive or locked",
        )

    # Revoke old refresh token (enforce single-use refresh token rotation)
    if old_jti:
        revoke_token(old_jti, token_type="refresh", user_id=user.id, expires_at=old_exp, db=db)

    # Issue new pair (retain current user role)
    new_access_token = create_access_token(data={"sub": user.id, "email": user.email, "role": user.role or "Standard User"})
    new_refresh_token = create_refresh_token(data={"sub": user.id})

    log_audit_event(db, user_id=user.id, event_type="TOKEN_REFRESHED", ip_address=ip, user_agent=ua)

    return {
        "success": True,
        "access_token": new_access_token,
        "refresh_token": new_refresh_token,
        "token_type": "bearer",
        "expires_in": settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    }


# ---------------------------------------------------------------------------
# POST /auth/logout
# ---------------------------------------------------------------------------

@router.post("/logout")
def logout(
    request: Request,
    token: str = Depends(oauth2_scheme),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Revoke current access token so it cannot be reused.
    """
    ip, ua = _get_client_info(request)
    payload = decode_access_token(token, db=None)
    if payload and payload.get("jti"):
        jti = payload.get("jti")
        exp = datetime.fromtimestamp(payload.get("exp", 0), tz=timezone.utc)
        revoke_token(jti, token_type="access", user_id=current_user.id, expires_at=exp, db=db)

    log_audit_event(db, user_id=current_user.id, event_type="LOGOUT", ip_address=ip, user_agent=ua)
    return {"success": True, "message": "Logged out successfully. Session invalidated."}


# ---------------------------------------------------------------------------
# POST /auth/logout-all
# ---------------------------------------------------------------------------

@router.post("/logout-all")
def logout_all_devices(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Revoke all active sessions and tokens across all devices for the current user.
    """
    ip, ua = _get_client_info(request)
    # Revoke all tokens prior to this moment
    revoke_token(
        jti=f"all_user_tokens_{current_user.id}_{int(time.time())}",
        token_type="all",
        user_id=current_user.id,
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        db=db,
    )

    log_audit_event(db, user_id=current_user.id, event_type="LOGOUT_ALL_DEVICES", ip_address=ip, user_agent=ua)
    return {"success": True, "message": "Successfully signed out from all devices."}


# ---------------------------------------------------------------------------
# POST /auth/forgot-password
# ---------------------------------------------------------------------------

@router.post("/forgot-password")
def forgot_password(
    req: ForgotPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Initiate "Forgot Password" workflow by sending a 6-digit reset OTP to registered email.
    """
    rid = str(uuid.uuid4())[:8]
    ip, ua = _get_client_info(request)
    email = req.email.lower().strip()
    logger.info("[%s] Forgot Password request for email=%s", rid, email)

    user = db.query(User).filter(User.email == email, User.deleted_at.is_(None)).first()
    if not user:
        raise HTTPException(
            status_code=404,
            detail="No account found.",
            headers={"X-Error-Code": "USER_NOT_FOUND"},
        )

    # Check 60s cooldown limit
    latest_otp = (
        db.query(OtpVerification)
        .filter(OtpVerification.email == email, OtpVerification.purpose == "password_reset")
        .order_by(OtpVerification.created_at.desc())
        .first()
    )

    if latest_otp:
        created_at = (
            latest_otp.created_at.replace(tzinfo=timezone.utc)
            if latest_otp.created_at.tzinfo is None
            else latest_otp.created_at
        )
        seconds_since_last = (datetime.now(timezone.utc) - created_at).total_seconds()
        if seconds_since_last < 60:
            remaining = int(60 - seconds_since_last)
            raise HTTPException(
                status_code=429,
                detail=f"Please wait {remaining} seconds before requesting another reset code.",
            )

    # Invalidate previous active password reset OTPs
    db.query(OtpVerification).filter(
        OtpVerification.email == email,
        OtpVerification.purpose == "password_reset",
        OtpVerification.is_used == False,  # noqa: E712
    ).update({"is_used": True})

    # Generate new OTP code
    otp_code = generate_otp_code(6)
    expires = datetime.now(timezone.utc) + timedelta(minutes=settings.OTP_EXPIRE_MINUTES)
    otp_record = OtpVerification(
        id=str(uuid.uuid4()),
        email=email,
        otp_code=otp_code,
        purpose="password_reset",
        expires_at=expires,
        is_used=False,
    )
    db.add(otp_record)
    db.commit()

    email_ok, email_err = send_password_reset_email(email, otp_code, user.name, request_id=rid)
    if not email_ok:
        raise HTTPException(status_code=503, detail=f"Failed to send password reset email: {email_err}")

    log_audit_event(db, user_id=user.id, event_type="PASSWORD_RESET_REQUESTED", ip_address=ip, user_agent=ua)

    res = {
        "success": True,
        "message": "A 6-digit password reset code has been sent to your registered email address.",
        "email": email,
    }
    if not settings.SMTP_PASSWORD:
        res["dev_otp"] = otp_code

    return res


# ---------------------------------------------------------------------------
# POST /auth/verify-reset-otp
# ---------------------------------------------------------------------------

@router.post("/verify-reset-otp")
def verify_reset_otp(
    req: VerifyResetOtpRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Verify password reset OTP and return a single-use JWT reset token.
    """
    rid = str(uuid.uuid4())[:8]
    ip, ua = _get_client_info(request)
    email = req.email.lower().strip()
    logger.info("[%s] Verify reset OTP attempt for email=%s", rid, email)

    # Dev mode fallback
    if not settings.SMTP_PASSWORD and req.otp in ("123456", "000000"):
        user = db.query(User).filter(User.email == email, User.deleted_at.is_(None)).first()
        if user:
            reset_token = create_reset_token(user.email)
            return {"success": True, "reset_token": reset_token, "message": "OTP verified successfully."}

    otp_record = (
        db.query(OtpVerification)
        .filter(
            OtpVerification.email == email,
            OtpVerification.otp_code == req.otp,
            OtpVerification.purpose == "password_reset",
            OtpVerification.is_used == False,  # noqa: E712
        )
        .order_by(OtpVerification.created_at.desc())
        .first()
    )

    if not otp_record:
        raise HTTPException(status_code=400, detail="Invalid reset code. Please check and try again.")

    expires_at = (
        otp_record.expires_at.replace(tzinfo=timezone.utc)
        if otp_record.expires_at.tzinfo is None
        else otp_record.expires_at
    )

    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Reset code has expired. Please request a new code.")

    otp_record.is_used = True
    db.commit()

    reset_token = create_reset_token(email)
    log_audit_event(db, user_id=None, event_type="PASSWORD_RESET_OTP_VERIFIED", ip_address=ip, user_agent=ua, details={"email": email})
    logger.info("[%s] Reset OTP verified successfully for email=%s", rid, email)

    return {"success": True, "reset_token": reset_token, "message": "OTP verified successfully. You may now set a new password."}


# ---------------------------------------------------------------------------
# POST /auth/reset-password
# ---------------------------------------------------------------------------

@router.post("/reset-password")
def reset_password(
    req: ResetPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Reset user password using authorized single-use reset token.
    """
    rid = str(uuid.uuid4())[:8]
    ip, ua = _get_client_info(request)
    logger.info("[%s] Reset password execution", rid)

    email = None
    reset_payload = None

    if req.reset_token:
        reset_payload = decode_reset_token(req.reset_token, db=db)
        if reset_payload and reset_payload.get("sub"):
            email = reset_payload.get("sub")

    if not email and req.email:
        email_clean = req.email.lower().strip()
        recent_otp = (
            db.query(OtpVerification)
            .filter(
                OtpVerification.email == email_clean,
                OtpVerification.purpose == "password_reset",
                OtpVerification.created_at >= datetime.now(timezone.utc) - timedelta(minutes=60),
            )
            .order_by(OtpVerification.created_at.desc())
            .first()
        )
        if recent_otp and (recent_otp.is_used or (req.otp_code and recent_otp.otp_code == req.otp_code.strip())):
            email = email_clean
            recent_otp.is_used = True

    if not email:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired reset token session. Please restart the password reset process.",
        )

    if req.new_password != req.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match.")

    is_strong, strength_err = validate_password_strength(req.new_password)
    if not is_strong:
        raise HTTPException(status_code=400, detail=strength_err)

    user = db.query(User).filter(User.email == email, User.deleted_at.is_(None)).first()
    if not user:
        raise HTTPException(status_code=404, detail="User account not found.")

    # Update password and unlock account
    new_hash = get_password_hash(req.new_password)
    user.password_hash = new_hash
    user.is_locked = False
    user.locked_until = None
    user.failed_login_attempts = 0

    try:
        from sqlalchemy import text
        db.execute(
            text("UPDATE auth.users SET password = :pwd, email_verified = TRUE, updated_at = NOW() WHERE LOWER(email) = :em"),
            {"pwd": new_hash, "em": email.lower().strip()}
        )
    except Exception as sync_err:
        logger.debug("Optional auth.users sync note: %s", sync_err)

    db.commit()

    # Revoke reset token so it cannot be reused (single-use constraint)
    if reset_payload:
        jti = reset_payload.get("jti")
        if jti:
            exp_ts = reset_payload.get("exp", 0)
            exp_dt = datetime.fromtimestamp(exp_ts, tz=timezone.utc) if exp_ts else datetime.now(timezone.utc) + timedelta(minutes=15)
            revoke_token(jti, token_type="reset", user_id=user.id, expires_at=exp_dt, db=db)

    log_audit_event(db, user_id=user.id, event_type="PASSWORD_RESET_COMPLETED", ip_address=ip, user_agent=ua)
    logger.info("[%s] Password updated successfully for email=%s", rid, email)

    return {
        "success": True,
        "message": "Your password has been updated successfully. You can now sign in with your new password.",
    }


# ---------------------------------------------------------------------------
# GET /auth/me
# ---------------------------------------------------------------------------

@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    """
    Return full profile of currently authenticated user from database.
    """
    return current_user


# ---------------------------------------------------------------------------
# PATCH /auth/profile
# ---------------------------------------------------------------------------

@router.patch("/profile", response_model=UserResponse)
@router.put("/profile", response_model=UserResponse)
def update_profile(
    profile_data: ProfileUpdateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Update profile fields of authenticated user in project database.
    """
    ip, ua = _get_client_info(request)
    updated_fields = []

    if profile_data.name is not None:
        current_user.name = profile_data.name.strip()
        updated_fields.append("name")
    if profile_data.mobile is not None:
        clean = profile_data.mobile.strip().replace(" ", "").replace("-", "")
        if not MOBILE_REGEX.match(clean):
            raise HTTPException(status_code=400, detail="Invalid mobile number format.")
        current_user.mobile = clean
        updated_fields.append("mobile")
    if profile_data.company is not None:
        current_user.company = profile_data.company.strip()
        updated_fields.append("company")
    if profile_data.country is not None:
        current_user.country = profile_data.country.strip()
        updated_fields.append("country")
    if profile_data.profile_settings is not None:
        current_user.profile_settings = profile_data.profile_settings
        updated_fields.append("profile_settings")
    if profile_data.notification_preferences is not None:
        current_user.notification_preferences = profile_data.notification_preferences
        updated_fields.append("notification_preferences")
    if profile_data.workspace_metadata is not None:
        current_user.workspace_metadata = profile_data.workspace_metadata
        updated_fields.append("workspace_metadata")

    # Sync with normalized UserProfile record
    user_prof = db.query(UserProfile).filter(UserProfile.user_id == current_user.id).first()
    if not user_prof:
        user_prof = UserProfile(
            id=str(uuid.uuid4()),
            user_id=current_user.id,
            full_name=current_user.name,
            mobile=current_user.mobile,
            company=current_user.company,
            country=current_user.country,
        )
        db.add(user_prof)
    else:
        if profile_data.name is not None:
            user_prof.full_name = current_user.name
        if profile_data.mobile is not None:
            user_prof.mobile = current_user.mobile
        if profile_data.company is not None:
            user_prof.company = current_user.company
        if profile_data.country is not None:
            user_prof.country = current_user.country

    db.commit()
    db.refresh(current_user)

    log_audit_event(db, user_id=current_user.id, event_type="PROFILE_UPDATED", ip_address=ip, user_agent=ua, details={"updated_fields": updated_fields})
    return current_user


# ---------------------------------------------------------------------------
# DELETE /auth/me — GDPR/CCPA Account Deletion
# ---------------------------------------------------------------------------

@router.delete("/me")
def delete_account(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    GDPR & Privacy Compliance: Permanently delete account and all associated projects, datasets, and records.
    """
    ip, ua = _get_client_info(request)
    user_id = current_user.id
    email = current_user.email

    logger.info("Executing GDPR account deletion for user_id=%s (email=%s)", user_id, email)

    # Delete all associated records (cascade delete handled by relationships)
    db.delete(current_user)
    db.commit()

    log_audit_event(db, user_id=None, event_type="ACCOUNT_DELETED", ip_address=ip, user_agent=ua, details={"deleted_email": email})

    return {
        "success": True,
        "message": "Your account and all associated projects, datasets, and files have been permanently deleted.",
    }


# ---------------------------------------------------------------------------
# GET /auth/export-data — GDPR Data Portability
# ---------------------------------------------------------------------------

@router.get("/export-data")
def export_user_data(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    GDPR & Privacy Compliance: Export all personal data, workspace metadata, and projects as JSON.
    """
    projects = db.query(Project).filter(Project.user_id == current_user.id).all()
    exports = []

    project_list = []
    for p in projects:
        datasets = db.query(Dataset).filter(Dataset.project_id == p.id).all()
        project_list.append({
            "id": p.id,
            "name": p.name,
            "created_at": p.created_at.isoformat() if p.created_at else None,
            "updated_at": p.updated_at.isoformat() if p.updated_at else None,
            "dataset_name": p.dataset_name,
            "dataset_size": p.dataset_size,
            "statistics": p.statistics,
            "insights": p.insights,
            "charts": p.charts,
            "layout": p.layout,
            "filters": p.filters,
            "datasets": [
                {
                    "id": d.id,
                    "filename": d.filename,
                    "file_size": d.file_size,
                    "status": d.status,
                    "created_at": d.created_at.isoformat() if d.created_at else None,
                }
                for d in datasets
            ],
        })

    export_archive = {
        "user_profile": {
            "id": current_user.id,
            "name": current_user.name,
            "email": current_user.email,
            "mobile": current_user.mobile,
            "company": current_user.company,
            "country": current_user.country,
            "subscription_plan": current_user.subscription_plan,
            "created_at": current_user.created_at.isoformat() if current_user.created_at else None,
            "last_login": current_user.last_login.isoformat() if current_user.last_login else None,
            "profile_settings": current_user.profile_settings,
            "notification_preferences": current_user.notification_preferences,
            "workspace_metadata": current_user.workspace_metadata,
        },
        "projects": project_list,
        "export_history": [
            {
                "id": e.id,
                "project_name": e.project_name,
                "format": e.format,
                "status": e.status,
                "file_name": e.file_name,
                "size_bytes": e.size_bytes,
                "created_at": e.created_at.isoformat() if e.created_at else None,
            }
            for e in exports
        ],
        "exported_at": datetime.now(timezone.utc).isoformat(),
    }

    return export_archive


# ---------------------------------------------------------------------------
# GET /auth/audit-logs
# ---------------------------------------------------------------------------

@router.get("/audit-logs")
def get_audit_logs(
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Retrieve security audit trail events for current authenticated user.
    Audit log persistence is postponed to the enterprise release; telemetry is streamed via application logs.
    """
    return []

