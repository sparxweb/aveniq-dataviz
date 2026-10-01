"""
Aveniq DataViz — Enterprise Structured Audit & Operational Logger
A&W Pvt. Ltd.

Standardized, secure telemetry stream tracking all platform events:
- LOGIN
- LOGOUT
- UPLOAD_STARTED
- UPLOAD_COMPLETED
- ANALYSIS_STARTED
- ANALYSIS_COMPLETED
- EXPORT_GENERATED
- PASSWORD_RESET
- PROJECT_DELETED
- PROJECT_RESTORED
- STORAGE_ERROR
- DATABASE_ERROR

MANDATE: Strictly redacts all passwords, auth tokens, secrets, API keys, and OTP values.
"""

import json
import logging
from datetime import datetime, timezone
from typing import Any

logger = logging.getLogger("structured_audit")

# Sensitive keys to redact unconditionally
REDACT_KEYS = {
    "password", "password_hash", "confirm_password", "token",
    "access_token", "refresh_token", "jwt", "secret",
    "api_key", "otp", "code", "authorization"
}


def sanitize_dict(d: Any) -> Any:
    """Recursively redacts sensitive security fields."""
    if isinstance(d, dict):
        sanitized = {}
        for k, v in d.items():
            if str(k).lower() in REDACT_KEYS:
                sanitized[k] = "[REDACTED]"
            elif isinstance(v, (dict, list)):
                sanitized[k] = sanitize_dict(v)
            else:
                sanitized[k] = v
        return sanitized
    elif isinstance(d, list):
        return [sanitize_dict(item) for item in d]
    return d


class StructuredLogger:
    """
    Enterprise Structured Telemetry Dispatcher.
    """

    @classmethod
    def log_event(
        cls,
        event_name: str,
        user_id: str | None = None,
        status: str = "SUCCESS",
        ip_address: str | None = None,
        request_id: str | None = None,
        details: dict[str, Any] | None = None,
        error: str | None = None
    ):
        """
        Emits a structured JSON audit record to the telemetry stream.
        """
        cleaned_details = sanitize_dict(details or {})
        record = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "event": event_name.upper(),
            "status": status.upper(),
            "user_id": user_id or "anonymous",
            "request_id": request_id,
            "ip_address": ip_address,
            "details": cleaned_details,
        }
        if error:
            record["error"] = str(error)[:300]

        json_line = json.dumps(record)
        if status.upper() in ("FAILURE", "ERROR"):
            logger.error("[TELEMETRY] %s", json_line)
        else:
            logger.info("[TELEMETRY] %s", json_line)

    # Convenience shortcuts matching all Phase 10 required events
    @classmethod
    def login(cls, user_id: str, email: str, ip: str | None = None, success: bool = True):
        cls.log_event(
            event_name="LOGIN",
            user_id=user_id,
            status="SUCCESS" if success else "FAILURE",
            ip_address=ip,
            details={"email": email}
        )

    @classmethod
    def logout(cls, user_id: str, ip: str | None = None):
        cls.log_event(event_name="LOGOUT", user_id=user_id, ip_address=ip)

    @classmethod
    def upload_started(cls, user_id: str, filename: str, size: int, checksum: str):
        cls.log_event(
            event_name="UPLOAD_STARTED",
            user_id=user_id,
            details={"filename": filename, "size_bytes": size, "checksum": checksum}
        )

    @classmethod
    def upload_completed(cls, user_id: str, project_id: str, dataset_id: str, filename: str):
        cls.log_event(
            event_name="UPLOAD_COMPLETED",
            user_id=user_id,
            details={"project_id": project_id, "dataset_id": dataset_id, "filename": filename}
        )

    @classmethod
    def analysis_started(cls, user_id: str, dataset_id: str, filename: str):
        cls.log_event(
            event_name="ANALYSIS_STARTED",
            user_id=user_id,
            details={"dataset_id": dataset_id, "filename": filename}
        )

    @classmethod
    def analysis_completed(cls, user_id: str, dataset_id: str, rows: int, cols: int, quality_score: float):
        cls.log_event(
            event_name="ANALYSIS_COMPLETED",
            user_id=user_id,
            details={"dataset_id": dataset_id, "rows": rows, "cols": cols, "quality_score": quality_score}
        )

    @classmethod
    def export_generated(cls, user_id: str, project_id: str, format_type: str, file_size: int):
        cls.log_event(
            event_name="EXPORT_GENERATED",
            user_id=user_id,
            details={"project_id": project_id, "format": format_type, "size_bytes": file_size}
        )

    @classmethod
    def password_reset(cls, user_id: str, email: str, ip: str | None = None):
        cls.log_event(
            event_name="PASSWORD_RESET",
            user_id=user_id,
            ip_address=ip,
            details={"email": email}
        )

    @classmethod
    def project_deleted(cls, user_id: str, project_id: str, name: str):
        cls.log_event(
            event_name="PROJECT_DELETED",
            user_id=user_id,
            details={"project_id": project_id, "name": name, "retention_days": 30}
        )

    @classmethod
    def project_restored(cls, user_id: str, project_id: str, name: str):
        cls.log_event(
            event_name="PROJECT_RESTORED",
            user_id=user_id,
            details={"project_id": project_id, "name": name}
        )

    @classmethod
    def storage_error(cls, operation: str, error: str, path: str | None = None):
        cls.log_event(
            event_name="STORAGE_ERROR",
            status="ERROR",
            details={"operation": operation, "path": path},
            error=error
        )

    @classmethod
    def database_error(cls, operation: str, error: str):
        cls.log_event(
            event_name="DATABASE_ERROR",
            status="ERROR",
            details={"operation": operation},
            error=error
        )
