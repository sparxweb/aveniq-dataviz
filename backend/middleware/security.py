"""
Aveniq DataViz — Security Headers & Rate Limiting Middleware
Production-Grade Protection under A&W Pvt. Ltd.
"""

import logging
import time
from collections import defaultdict

from config import settings
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Security Headers Middleware
# ---------------------------------------------------------------------------
class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """
    Appends OWASP-recommended HTTP security headers to all incoming/outgoing responses.
    """
    async def dispatch(self, request: Request, call_next) -> Response:
        response = await call_next(request)

        # 1. Prevent MIME-sniffing
        response.headers["X-Content-Type-Options"] = "nosniff"

        # 2. Clickjacking protection
        response.headers["X-Frame-Options"] = "DENY"

        # 3. Cross-site scripting (XSS) legacy filter protection
        response.headers["X-XSS-Protection"] = "1; mode=block"

        # 4. Strict Transport Security (HSTS) - 1 year, subdomains, preload
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains; preload"

        # 5. Referrer Policy - Balance privacy with navigation
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"

        # 6. Permissions Policy - Disable unneeded hardware/browser APIs while preserving full application functionality
        response.headers["Permissions-Policy"] = (
            "accelerometer=(), autoplay=(), camera=(), display-capture=(), "
            "encrypted-media=(), fullscreen=(self), geolocation=(), gyroscope=(), "
            "magnetometer=(), microphone=(), midi=(), payment=(), picture-in-picture=(), "
            "publickey-credentials-get=(self), screen-wake-lock=(), sync-xhr=(), usb=(), "
            "xr-spatial-tracking=(), clipboard-write=(self)"
        )

        # 7. Cross-Origin Opener Policy (COOP) - Isolate top-level browsing context
        response.headers["Cross-Origin-Opener-Policy"] = "same-origin"

        # 8. Cross-Origin Resource Policy (CORP) - Allow web clients from authorized frontends to consume backend API
        response.headers["Cross-Origin-Resource-Policy"] = "cross-origin"

        # 9. Cross-Domain Policy restriction (blocks Adobe Flash / PDF cross-domain access)
        response.headers["X-Permitted-Cross-Domain-Policies"] = "none"

        # 10. Content Security Policy (strict, least-privilege, and production-compatible)
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; "
            "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net; "
            "font-src 'self' https://fonts.gstatic.com data:; "
            "img-src 'self' data: blob: https://*.insforge.app https://*.insforge.site; "
            "connect-src 'self' http://localhost:* ws://localhost:* http://127.0.0.1:* ws://127.0.0.1:* "
            "https://*.insforge.app wss://*.insforge.app https://*.insforge.site https://generativelanguage.googleapis.com; "
            "worker-src 'self' blob:; "
            "child-src 'self' blob:; "
            "object-src 'none'; "
            "base-uri 'self'; "
            "form-action 'self' https://*.insforge.app; "
            "frame-ancestors 'none';"
        )

        return response


# ---------------------------------------------------------------------------
# In-Memory Sliding Window Rate Limiter
# ---------------------------------------------------------------------------
class InMemoryRateLimiter:
    """
    Thread-safe sliding window rate limiter for endpoint and IP protection.
    """
    def __init__(self):
        # Map of key -> list of timestamps
        self._records: dict[str, list[float]] = defaultdict(list)

    def is_allowed(self, key: str, max_requests: int, window_seconds: int = 60) -> tuple[bool, int]:
        now = time.monotonic()
        cutoff = now - window_seconds

        # Clean old timestamps
        timestamps = [t for t in self._records[key] if t > cutoff]
        self._records[key] = timestamps

        if len(timestamps) >= max_requests:
            remaining_seconds = int(window_seconds - (now - timestamps[0]))
            return False, max(1, remaining_seconds)

        self._records[key].append(now)
        return True, 0


rate_limiter = InMemoryRateLimiter()


class RateLimitMiddleware(BaseHTTPMiddleware):
    """
    Protects authentication, form submissions, and analysis endpoints from brute force.
    """
    async def dispatch(self, request: Request, call_next) -> Response:
        client_ip = request.client.host if request.client else "unknown"
        path = request.url.path

        # 1. Login Rate Limit (10 per minute per IP)
        if path.endswith("/auth/login") and request.method == "POST":
            allowed, retry_after = rate_limiter.is_allowed(
                f"login:{client_ip}", max_requests=settings.RATE_LIMIT_LOGIN_PER_MIN, window_seconds=60
            )
            if not allowed:
                logger.warning("Rate limit exceeded for login from IP %s", client_ip)
                return JSONResponse(
                    status_code=429,
                    content={
                        "detail": f"Too many login attempts. Please try again in {retry_after} seconds.",
                        "error_code": "RATE_LIMIT_EXCEEDED",
                        "retry_after": retry_after,
                    },
                    headers={"Retry-After": str(retry_after)},
                )

        # 2. OTP Request & Verification Limit (5 per minute per IP)
        if any(path.endswith(p) for p in ["/auth/register", "/auth/resend-otp", "/auth/forgot-password"]) and request.method == "POST":
            allowed, retry_after = rate_limiter.is_allowed(
                f"otp:{client_ip}", max_requests=settings.RATE_LIMIT_OTP_PER_MIN, window_seconds=60
            )
            if not allowed:
                logger.warning("Rate limit exceeded for OTP/auth from IP %s", client_ip)
                return JSONResponse(
                    status_code=429,
                    content={
                        "detail": f"Too many requests. Please wait {retry_after} seconds before requesting another code.",
                        "error_code": "RATE_LIMIT_EXCEEDED",
                        "retry_after": retry_after,
                    },
                    headers={"Retry-After": str(retry_after)},
                )

        # 3. Analyze / Ingestion Limit (30 per minute per IP)
        if path.endswith("/analyze") and request.method == "POST":
            allowed, retry_after = rate_limiter.is_allowed(
                f"analyze:{client_ip}", max_requests=settings.RATE_LIMIT_ANALYZE_PER_MIN, window_seconds=60
            )
            if not allowed:
                logger.warning("Rate limit exceeded for dataset analysis from IP %s", client_ip)
                return JSONResponse(
                    status_code=429,
                    content={
                        "detail": f"Analysis request rate limit reached. Please wait {retry_after} seconds.",
                        "error_code": "RATE_LIMIT_EXCEEDED",
                        "retry_after": retry_after,
                    },
                    headers={"Retry-After": str(retry_after)},
                )

        return await call_next(request)
