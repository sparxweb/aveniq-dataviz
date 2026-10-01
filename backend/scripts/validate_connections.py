"""
Aveniq DataViz — Backend Connectivity & Security Validation Script
Verifies all backend services, InsForge connections, password hashing,
JWT configuration, CORS setup, SMTP, and API endpoints.

Usage:
    python backend/scripts/validate_connections.py
"""

import logging
import os
import sys
import time

# Ensure backend directory is importable
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))

logging.basicConfig(level=logging.INFO, format="%(message)s")
logger = logging.getLogger("validator")

PASS = "\u2705"
FAIL = "\u274c"
WARN = "\u26a0\ufe0f"
INFO = "\u2139\ufe0f"

results = {"passed": 0, "failed": 0, "warnings": 0}


def check(name: str, passed: bool, detail: str = ""):
    if passed:
        results["passed"] += 1
        logger.info(f"  {PASS} {name}" + (f" — {detail}" if detail else ""))
    else:
        results["failed"] += 1
        logger.info(f"  {FAIL} {name}" + (f" — {detail}" if detail else ""))


def warn(name: str, detail: str = ""):
    results["warnings"] += 1
    logger.info(f"  {WARN} {name}" + (f" — {detail}" if detail else ""))


def section(title: str):
    logger.info(f"\n{'='*60}")
    logger.info(f"  {title}")
    logger.info(f"{'='*60}")


# ==========================================================================
# 1. DATABASE CONNECTIVITY
# ==========================================================================
def test_database():
    section("1. Database Connectivity")
    try:
        from config import settings
        check("DATABASE_URL configured", bool(settings.DATABASE_URL), settings.DATABASE_URL[:50])
    except Exception as e:
        check("Config import", False, str(e))
        return

    try:
        from database import SessionLocal, check_db_connectivity
        db_ok = check_db_connectivity()
        check("Database connection", db_ok)
    except Exception as e:
        check("Database connection", False, str(e))
        return

    try:
        from database import User
        db = SessionLocal()
        user_count = db.query(User).count()
        check("Users table accessible", True, f"{user_count} user(s) found")
        db.close()
    except Exception as e:
        check("Users table accessible", False, str(e))


# ==========================================================================
# 2. PASSWORD HASHING VERIFICATION
# ==========================================================================
def test_password_hashing():
    section("2. Password Hashing (bcrypt) Verification")

    try:
        import bcrypt
        check("bcrypt module imported", True, f"version {bcrypt.__version__}")
    except ImportError:
        check("bcrypt module imported", False, "Run: pip install bcrypt>=4.0.0")
        return

    try:
        from services.auth_service import get_password_hash, verify_password

        test_password = "TestPassword123!@#"

        # Test hashing
        hashed = get_password_hash(test_password)
        check("Password hashing works", bool(hashed))
        check("Hash uses bcrypt format ($2b$)", hashed.startswith("$2b$"), hashed[:30] + "...")
        check("Hash has 12 salt rounds", "$2b$12$" in hashed)

        # Test verification (correct password)
        verify_ok = verify_password(test_password, hashed)
        check("Password verification (correct)", verify_ok)

        # Test verification (wrong password)
        verify_wrong = verify_password("WrongPassword999!", hashed)
        check("Password verification (wrong rejected)", not verify_wrong)

        # Test that plain text passwords are rejected
        verify_plain = verify_password(test_password, test_password)
        check("Plain text password rejected by verifier", not verify_plain)

        # Test that empty hash is rejected
        verify_empty = verify_password(test_password, "")
        check("Empty hash rejected by verifier", not verify_empty)

    except Exception as e:
        check("Password hashing pipeline", False, str(e))

    # Verify existing users have bcrypt hashes (not plain text)
    try:
        from database import SessionLocal, User
        db = SessionLocal()
        users = db.query(User).limit(20).all()
        plain_text_count = 0
        hashed_count = 0
        for user in users:
            ph = user.password_hash or ""
            if ph.startswith("$2a$") or ph.startswith("$2b$") or ph.startswith("$2y$") or ph.startswith("$argon2"):
                hashed_count += 1
            elif ph and ph != "$$MANAGED_BY_AUTH$$":
                plain_text_count += 1
                logger.info(f"    {FAIL} USER {user.email} has UNHASHED password! (starts with: {ph[:10]}...)")

        check(
            f"Existing users password audit ({hashed_count} hashed, {plain_text_count} plain)",
            plain_text_count == 0,
            f"{plain_text_count} user(s) have plain-text passwords!" if plain_text_count > 0 else "All passwords properly hashed"
        )
        db.close()
    except Exception as e:
        warn("Existing user password audit", str(e))


# ==========================================================================
# 3. JWT CONFIGURATION
# ==========================================================================
def test_jwt():
    section("3. JWT Token Configuration")

    try:
        from config import settings

        # Check secret is not default
        is_default = settings.JWT_SECRET_KEY in (
            "super_secret_key_change_in_production",
            "dev_secret_key_not_for_production_use",
            "changeme",
            "secret",
        )
        if is_default:
            warn("JWT_SECRET_KEY is using insecure default value — CHANGE FOR PRODUCTION")
        else:
            check("JWT_SECRET_KEY is non-default", True, f"length={len(settings.JWT_SECRET_KEY)}")

        check("JWT_ALGORITHM configured", settings.JWT_ALGORITHM in ("HS256", "HS384", "HS512", "RS256"), settings.JWT_ALGORITHM)
        check("ACCESS_TOKEN_EXPIRE_MINUTES set", settings.ACCESS_TOKEN_EXPIRE_MINUTES > 0, f"{settings.ACCESS_TOKEN_EXPIRE_MINUTES}min")
        check("REFRESH_TOKEN_EXPIRE_DAYS set", settings.REFRESH_TOKEN_EXPIRE_DAYS > 0, f"{settings.REFRESH_TOKEN_EXPIRE_DAYS}d")

        # Test token creation and verification
        from services.auth_service import create_access_token, decode_access_token

        token = create_access_token(data={"sub": "test_user_id", "email": "test@test.com", "role": "Standard User"})
        check("Access token creation", bool(token))

        decoded = decode_access_token(token)
        check("Access token decode", decoded is not None and decoded.get("sub") == "test_user_id")
        check("Token contains JTI (unique ID)", bool(decoded.get("jti")))
        check("Token contains token_type", decoded.get("token_type") == "access")

    except Exception as e:
        check("JWT configuration", False, str(e))


# ==========================================================================
# 4. INSFORGE CONNECTIVITY
# ==========================================================================
def test_insforge():
    section("4. InsForge BaaS Connectivity")

    try:
        from config import settings
        is_configured = bool(settings.INSFORGE_URL) and bool(settings.INSFORGE_ANON_KEY)
        check("INSFORGE_URL configured", bool(settings.INSFORGE_URL), settings.INSFORGE_URL or "Not configured")
        check(
            "INSFORGE_ANON_KEY configured",
            bool(settings.INSFORGE_ANON_KEY),
            f"length={len(settings.INSFORGE_ANON_KEY)}" if settings.INSFORGE_ANON_KEY else "Not configured",
        )
        if not is_configured:
            warn("InsForge BaaS", "Skipping connectivity tests — INSFORGE_URL or INSFORGE_ANON_KEY is missing")
            return
    except Exception as e:
        check("InsForge config", False, str(e))
        return

    try:
        import httpx
    except ImportError:
        warn("InsForge BaaS", "httpx is not installed — skipping connectivity tests")
        return

    url = (settings.INSFORGE_URL or "").rstrip("/")

    # Test HTTP connectivity to InsForge
    try:
        resp = httpx.get(f"{url}/rest/v1/", headers={
            "apikey": settings.INSFORGE_ANON_KEY,
            "Authorization": f"Bearer {settings.INSFORGE_ANON_KEY}",
        }, timeout=10)
        check("InsForge REST API reachable", resp.status_code < 500, f"HTTP {resp.status_code}")
    except Exception as e:
        warn("InsForge REST API reachable", f"Connection issue: {e}")

    # Test InsForge Auth endpoint
    try:
        resp = httpx.get(f"{url}/auth/v1/settings", headers={
            "apikey": settings.INSFORGE_ANON_KEY,
        }, timeout=10)
        check("InsForge Auth API reachable", resp.status_code < 500, f"HTTP {resp.status_code}")
    except Exception as e:
        warn("InsForge Auth API reachable", f"Connection issue: {e}")


# ==========================================================================
# 5. SMTP CONFIGURATION
# ==========================================================================
def test_smtp():
    section("5. SMTP Email Configuration")

    try:
        from config import settings
        check("SMTP_HOST configured", bool(settings.SMTP_HOST), settings.SMTP_HOST)
        check("SMTP_PORT configured", settings.SMTP_PORT > 0, str(settings.SMTP_PORT))
        check("SMTP_USER configured", bool(settings.SMTP_USER), settings.SMTP_USER)

        if settings.SMTP_PASSWORD:
            check("SMTP_PASSWORD set", True, "Password is configured (not shown)")
        else:
            warn("SMTP_PASSWORD not set — email delivery will use local simulation mode")
    except Exception as e:
        check("SMTP configuration", False, str(e))


# ==========================================================================
# 6. CORS CONFIGURATION
# ==========================================================================
def test_cors():
    section("6. CORS Configuration")

    try:
        from config import settings
        origins = settings.get_cors_origins()
        check("CORS origins configured", len(origins) > 0, f"{len(origins)} origin(s)")

        # Verify key origins are present
        has_localhost = any("localhost" in o for o in origins)
        has_insforge = any("insforge" in o for o in origins)
        check("Localhost origins present", has_localhost)
        check("InsForge production origin present", has_insforge)

        if "*" in origins:
            warn("CORS allows all origins (*) — disable in production for security")

        for origin in origins:
            logger.info(f"    {INFO} Allowed: {origin}")

    except Exception as e:
        check("CORS configuration", False, str(e))


# ==========================================================================
# 7. API ENDPOINTS AVAILABILITY
# ==========================================================================
def test_api_endpoints():
    section("7. API Endpoint Registration")

    try:
        from main import app
        routes = [r.path for r in app.routes if hasattr(r, 'path')]

        expected_endpoints = [
            "/health",
            "/api/v1/health",
            "/api/v1/auth/register",
            "/api/v1/auth/login",
            "/api/v1/auth/verify-otp",
            "/api/v1/auth/refresh",
            "/api/v1/auth/logout",
            "/api/v1/auth/me",
            "/api/v1/auth/profile",
            "/api/v1/auth/forgot-password",
            "/api/v1/auth/reset-password",
            "/api/v1/projects",
            "/api/v1/forms/contact",
            "/api/v1/forms/feedback",
        ]

        for ep in expected_endpoints:
            found = ep in routes
            check(f"Endpoint {ep}", found)

        logger.info(f"    {INFO} Total registered routes: {len(routes)}")

    except Exception as e:
        check("API endpoint registration", False, str(e))


# ==========================================================================
# 8. PASSWORD STRENGTH VALIDATOR
# ==========================================================================
def test_password_strength():
    section("8. Password Strength Validation")

    try:
        from services.auth_service import validate_password_strength

        # Should FAIL
        weak_passwords = [
            ("short", "Short1!"),
            ("no_uppercase", "password123!"),
            ("no_lowercase", "PASSWORD123!"),
            ("no_digit", "Password!!!"),
            ("no_special", "Password123"),
        ]

        for label, pwd in weak_passwords:
            is_strong, _ = validate_password_strength(pwd)
            check(f"Weak password rejected ({label})", not is_strong)

        # Should PASS
        strong = "SecureP@ssw0rd!2024"
        is_strong, _ = validate_password_strength(strong)
        check("Strong password accepted", is_strong)

    except Exception as e:
        check("Password strength validator", False, str(e))


# ==========================================================================
# 9. FILE STORAGE
# ==========================================================================
def test_storage():
    section("9. Upload Storage Directory")

    try:
        from config import settings
        storage_dir = settings.STORAGE_DIR
        check("STORAGE_DIR configured", bool(storage_dir), storage_dir)
        os.makedirs(storage_dir, exist_ok=True)
        check("Storage directory exists", os.path.isdir(storage_dir))
        check("Storage directory writable", os.access(storage_dir, os.W_OK))
    except Exception as e:
        check("Storage directory", False, str(e))


# ==========================================================================
# SUMMARY
# ==========================================================================
def print_summary():
    section("VALIDATION SUMMARY")
    total = results["passed"] + results["failed"]
    logger.info(f"  {PASS} Passed:   {results['passed']}/{total}")
    logger.info(f"  {FAIL} Failed:   {results['failed']}/{total}")
    logger.info(f"  {WARN} Warnings: {results['warnings']}")
    logger.info("")
    if results["failed"] > 0:
        logger.info(f"  {FAIL} VALIDATION INCOMPLETE — {results['failed']} check(s) failed.")
        logger.info("     Review failed items above and fix before deploying to production.")
    else:
        logger.info(f"  {PASS} ALL CHECKS PASSED — Backend is ready for deployment.")
    logger.info(f"{'='*60}\n")


if __name__ == "__main__":
    logger.info(f"\n{'='*60}")
    logger.info("  Aveniq DataViz — Backend Validation Suite")
    logger.info(f"  Timestamp: {time.strftime('%Y-%m-%d %H:%M:%S')}")
    logger.info(f"{'='*60}")

    test_database()
    test_password_hashing()
    test_jwt()
    test_insforge()
    test_smtp()
    test_cors()
    test_api_endpoints()
    test_password_strength()
    test_storage()
    print_summary()

    sys.exit(1 if results["failed"] > 0 else 0)
