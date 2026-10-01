"""
Aveniq DataViz — FastAPI Application Entry Point
Production-Ready Platform for A&W Pvt. Ltd.

Startup order:
  1. Load environment variables from backend/.env
  2. Configure structured logging
  3. Run DB migrations (create_all) via lifespan
  4. Mount Security Headers & Rate Limiting Middleware
  5. Mount CORS middleware with explicit allowed origins
  6. Register routers (auth, projects, analyze, forms) and global exception handlers
  7. Expose /health, /status, /version probes
"""

import logging
import os
import time
import uuid
from contextlib import asynccontextmanager

from api.admin import router as admin_router
from api.auth import router as auth_router
from api.backup import router as backup_router
from api.forms import router as forms_router
from api.privacy import router as privacy_router
from api.projects import router as projects_router
from api.router import router as api_router
from config import settings
from database import check_db_connectivity, init_db
from dotenv import load_dotenv
from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from middleware.security import RateLimitMiddleware, SecurityHeadersMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import Response

# Load environment variables before anything else
load_dotenv()
START_TIME = time.time()

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s — %(message)s",
)
logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Request Tracing & Structured Telemetry Middleware
# ---------------------------------------------------------------------------
class RequestLoggingMiddleware(BaseHTTPMiddleware):
    """
    Enterprise Request Tracing & Latency Telemetry.
    Assigns/propagates X-Request-ID, measures execution time, and records structured audit logs.
    """
    async def dispatch(self, request: Request, call_next) -> Response:
        req_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())[:8]
        request.state.request_id = req_id
        t0 = time.monotonic()

        client_host = request.client.host if request.client else "unknown"
        # Skip excessive logging on lightweight health check probes
        is_probe = request.url.path in ("/health", "/api/v1/health", "/status", "/version")
        if not is_probe:
            logger.info("[%s] --> %s %s from %s", req_id, request.method, request.url.path, client_host)

        try:
            response = await call_next(request)
            duration_ms = round((time.monotonic() - t0) * 1000, 2)
            response.headers["X-Request-ID"] = req_id

            from services.health_service import record_request_metric
            record_request_metric(response.status_code, request.url.path)

            if not is_probe:
                logger.info("[%s] <-- %s %s [%d] in %.2fms",
                            req_id, request.method, request.url.path, response.status_code, duration_ms)
            return response
        except Exception as exc:
            duration_ms = round((time.monotonic() - t0) * 1000, 2)
            from services.health_service import record_request_metric
            record_request_metric(500, request.url.path, str(exc))
            logger.error("[%s] <-- %s %s FAILED in %.2fms: %s",
                         req_id, request.method, request.url.path, duration_ms, exc, exc_info=True)
            raise


# ---------------------------------------------------------------------------
# Lifespan
# ---------------------------------------------------------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("============================================================")
    logger.info("  Aveniq DataViz Intelligence Engine v%s (A&W Pvt. Ltd.)", app.version)
    logger.info("============================================================")

    # 1. Database Initialization & Optimization
    logger.info("[Startup:1/4] Initializing database and verifying schema...")
    init_db()
    db_connected = check_db_connectivity()
    if db_connected:
        logger.info("[Startup:1/4] Database connected and operational.")
        from database import run_storage_and_db_optimization
        opt_report = run_storage_and_db_optimization()
        logger.info("[Startup:1/4] Optimization report: %s", opt_report)
    else:
        logger.error("[Startup:1/4] DATABASE CONNECTION FAILED. Check DATABASE_URL setting.")

    # 2. Storage Directory Initialization
    logger.info("[Startup:2/4] Initializing upload storage directory: %s", settings.STORAGE_DIR)
    try:
        os.makedirs(settings.STORAGE_DIR, exist_ok=True)
        test_file = os.path.join(settings.STORAGE_DIR, ".storage_probe")
        with open(test_file, "w") as f:
            f.write("ok")
        os.remove(test_file)
        logger.info("[Startup:2/4] Upload storage initialized and verified writable.")
    except Exception as e:
        logger.error("[Startup:2/4] Failed to initialize storage directory: %s", e)

    # 3. SMTP Status Validation
    logger.info("[Startup:3/4] Checking email delivery configuration...")
    if settings.SMTP_PASSWORD:
        logger.info("[Startup:3/4] SMTP operational mode: LIVE DELIVERY (via %s:%d)",
                    settings.SMTP_HOST, settings.SMTP_PORT)
    else:
        logger.warning(
            "[Startup:3/4] SMTP operational mode: LOCAL SIMULATION (SMTP_PASSWORD not configured). "
            "Verification and password reset OTPs will be logged locally."
        )

    # 4. Security & JWT Validation
    logger.info("[Startup:4/4] Validating security tokens and environment...")
    if settings.JWT_SECRET_KEY == "super_secret_key_change_in_production":
        logger.warning(
            "[Startup:4/4] Insecure default JWT_SECRET_KEY in use. "
            "Set a strong secret via the JWT_SECRET_KEY environment variable in production."
        )
    else:
        logger.info("[Startup:4/4] JWT configuration verified.")

    # 5. Background Self-Maintenance Daemon
    logger.info("[Startup:Self-Healing] Starting automated maintenance and cleanup daemon...")
    from services.cleanup_service import AutomatedCleanupService
    AutomatedCleanupService.start_background_daemon(interval_seconds=3600)

    logger.info("Server startup complete. System ready to accept connections.")
    yield
    AutomatedCleanupService.stop_background_daemon()
    logger.info("Shutting down Aveniq DataViz backend cleanly.")


# ---------------------------------------------------------------------------
# App
# ---------------------------------------------------------------------------
app = FastAPI(
    title="Aveniq DataViz Intelligence Engine",
    description="Production-grade Data Intelligence Engine by A&W Pvt. Ltd.",
    version="2.0.0",
    lifespan=lifespan,
)


# ---------------------------------------------------------------------------
# Middleware Pipeline
# ---------------------------------------------------------------------------
app.add_middleware(RequestLoggingMiddleware)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(RateLimitMiddleware)


# ---------------------------------------------------------------------------
# CORS
# ---------------------------------------------------------------------------
allowed_origins = settings.get_cors_origins()
cors_credentials = allowed_origins != ["*"]
logger.info("CORS allowed origins: %s (credentials=%s)", allowed_origins, cors_credentials)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=cors_credentials,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["*", "X-Request-ID"],
)


# ---------------------------------------------------------------------------
# Global exception handlers
# ---------------------------------------------------------------------------
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    req_id = getattr(request.state, "request_id", "unknown")
    logger.error(
        "[%s] Unhandled exception on %s %s: %s",
        req_id, request.method, request.url.path, exc,
        exc_info=exc,
    )
    from services.health_service import record_request_metric
    record_request_metric(500, request.url.path, str(exc))
    return JSONResponse(
        status_code=500,
        content={
            "detail": "We couldn't complete your request right now. Please try again later.",
            "error_code": "INTERNAL_SERVER_ERROR",
            "request_id": req_id,
        },
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    logger.warning(
        "Validation error on %s %s: %s",
        request.method, request.url.path, exc,
    )
    errors = [
        {"field": ".".join(str(loc) for loc in e["loc"]), "message": e["msg"]}
        for e in exc.errors()
    ]
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "detail": "Request validation failed.",
            "error_code": "VALIDATION_ERROR",
            "errors": errors,
        },
    )


# ---------------------------------------------------------------------------
# Routers
# ---------------------------------------------------------------------------
app.include_router(api_router, prefix="/api/v1")
app.include_router(auth_router, prefix="/api/v1")
app.include_router(projects_router, prefix="/api/v1")
app.include_router(forms_router, prefix="/api/v1")
app.include_router(admin_router, prefix="/api/v1")
app.include_router(privacy_router, prefix="/api/v1")
app.include_router(backup_router, prefix="/api/v1")


# ---------------------------------------------------------------------------
# Probes
# ---------------------------------------------------------------------------
@app.get("/health", tags=["ops"])
@app.get("/api/v1/health", tags=["ops"])
def health_check():
    """
    Enterprise Platform Health Monitor — observes 16 architectural dimensions.
    Returns HTTP 200 when Healthy or Warning, HTTP 503 when Critical.
    """
    from services.health_service import SystemHealthMonitor
    telemetry = SystemHealthMonitor.get_system_health(START_TIME)
    
    # Backwards compatible top-level fields
    telemetry["service"] = "Aveniq DataViz Intelligence Engine"
    telemetry["version"] = app.version
    telemetry["environment"] = settings.ENVIRONMENT
    telemetry["overall_status"] = telemetry["status"]
    is_ok = telemetry["status"] in ("Healthy", "Warning")
    telemetry["status"] = "ok" if is_ok else "critical"
    db_connected = bool(telemetry.get("subsystems", {}).get("database", {}).get("connected", False))
    telemetry["database"] = "connected" if db_connected else "disconnected"
    telemetry["database_pool"] = telemetry.get("subsystems", {}).get("database", {}).get("pool", {})
    storage_healthy = telemetry.get("subsystems", {}).get("storage", {}).get("status") == "healthy"
    telemetry["storage"] = "available" if storage_healthy else "unavailable"

    status_code = 503 if telemetry["overall_status"] == "Critical" else 200
    return JSONResponse(status_code=status_code, content=telemetry)


@app.get("/status", tags=["ops"])
@app.get("/api/v1/status", tags=["ops"])
def status_check():
    """Lightweight liveness probe — always returns 200 if the process is up."""
    return {"status": "running", "version": app.version}


@app.get("/version", tags=["ops"])
@app.get("/api/v1/version", tags=["ops"])
def version_info():
    return {"version": app.version}

