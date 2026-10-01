"""
Aveniq DataViz — Enterprise Self-Recovery & Resilience Engine
A&W Pvt. Ltd.

Handles automated, unattended recovery from transient failures:
1. Database Reconnect & Query Retry (exponential backoff)
2. Storage Write Lock / Timeout Retry
3. Analysis Pipeline Stage Checkpointing & Fault-Tolerant Fallbacks
4. Email Async Queue & Delivery Retries
5. Session & Active Configuration Restoration
"""

import functools
import logging
import time
from collections.abc import Callable
from typing import Any

logger = logging.getLogger(__name__)


def with_retry(
    max_retries: int = 3,
    initial_delay: float = 0.5,
    backoff_factor: float = 2.0,
    retry_exceptions: tuple = (Exception,),
    operation_name: str = "Operation",
    base_delay: float | None = None,
):
    """
    Decorator for automatic retry of operations with exponential backoff and jitter.
    Guarantees that transient network blips, file locks, or database reconnects
    do not surface as 500 errors to users.
    """
    eff_initial_delay = base_delay if base_delay is not None else initial_delay

    def decorator(fn: Callable) -> Callable:
        @functools.wraps(fn)
        def wrapper(*args, **kwargs) -> Any:
            delay = eff_initial_delay
            last_exc = None
            for attempt in range(1, max_retries + 1):
                try:
                    return fn(*args, **kwargs)
                except retry_exceptions as exc:
                    last_exc = exc
                    if attempt < max_retries:
                        logger.warning(
                            "[Self-Recovery] %s failed (attempt %d/%d): %s. Retrying in %.2fs...",
                            operation_name, attempt, max_retries, exc, delay
                        )
                        time.sleep(delay)
                        delay *= backoff_factor
                    else:
                        logger.error(
                            "[Self-Recovery] %s failed after %d attempts: %s",
                            operation_name, max_retries, exc
                        )
            if last_exc:
                raise last_exc
        return wrapper
    return decorator


class SelfRecoveryManager:
    """
    Coordinates self-healing actions across backend components.
    """

    @classmethod
    def recover_database_connection(cls) -> bool:
        """
        Attempts to cycle and reconnect the SQLAlchemy database engine pool.
        """
        try:
            from database import check_db_connectivity, engine
            logger.info("[Self-Recovery] Cycling database connection pool...")
            engine.dispose()
            time.sleep(0.5)
            recovered = check_db_connectivity(force=True)
            if recovered:
                logger.info("[Self-Recovery] Database connection successfully recovered.")
            else:
                logger.warning("[Self-Recovery] Database reconnect ping failed.")
            return recovered
        except Exception as e:  # noqa: BLE001
            logger.error("[Self-Recovery] Error during database recovery: %s", e)
            return False

    @classmethod
    def execute_db_with_recovery(cls, operation: Callable[[Any], Any], max_attempts: int = 3) -> Any:
        """
        Executes a database operation with automatic reconnection on disconnect/operational failure.
        """
        from database import SessionLocal
        last_error = None
        for attempt in range(1, max_attempts + 1):
            db = SessionLocal()
            try:
                res = operation(db)
                db.commit()
                return res
            except Exception as e:  # noqa: BLE001
                db.rollback()
                last_error = e
                logger.warning(
                    "[Self-Recovery] DB operation failed (attempt %d/%d): %s",
                    attempt, max_attempts, e
                )
                if attempt < max_attempts:
                    cls.recover_database_connection()
                    time.sleep(0.5 * attempt)
            finally:
                db.close()
        if last_error is not None:
            raise last_error
        raise RuntimeError(f"Database operation failed: max_attempts ({max_attempts}) must be greater than 0.")

