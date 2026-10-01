"""
Aveniq DataViz — Enterprise Automated Cleanup & Maintenance Engine
A&W Pvt. Ltd.

Automatically and safely executes background maintenance:
1. Expired OTPs (> 15 minutes)
2. Temporary upload / probe files (*.tmp, .*probe*)
3. Soft-deleted projects exceeding 30-day Recycle Bin retention
4. Orphaned storage files
5. Stale memory revocation caches

CRITICAL MANDATE: Never removes active user projects or referenced dataset files.
"""

import logging
import os
import threading
import time
from datetime import datetime, timedelta, timezone
from typing import Any, Dict

from database import Dataset, OTPVerification, Project, SessionLocal

from services.storage_service import StorageService

logger = logging.getLogger(__name__)

_cleanup_daemon_thread: threading.Thread = None
_cleanup_daemon_running: bool = False


class AutomatedCleanupService:
    """
    Automated self-maintenance daemon running safely in the background.
    """

    @classmethod
    def execute_maintenance_cycle(cls) -> dict[str, Any]:
        """
        Executes a single maintenance sweep across all system storage and database tables.
        """
        now = datetime.now(timezone.utc)
        results = {
            "timestamp": now.isoformat(),
            "expired_otps_purged": 0,
            "expired_projects_purged": 0,
            "temporary_files_deleted": 0,
            "orphaned_storage_files_deleted": 0,
            "bytes_freed": 0,
        }

        db = SessionLocal()
        try:
            # 1. Purge expired OTP verifications (> 15 minutes)
            otp_cutoff = now - timedelta(minutes=15)
            expired_otps = db.query(OTPVerification).filter(OTPVerification.created_at < otp_cutoff).all()
            results["expired_otps_purged"] = len(expired_otps)
            for otp in expired_otps:
                db.delete(otp)
            db.commit()

            # 2. Purge soft-deleted projects exceeding 30 days
            retention_cutoff = now - timedelta(days=30)
            expired_projects = db.query(Project).filter(
                Project.is_deleted == True,
                Project.deleted_at < retention_cutoff
            ).all()

            for p in expired_projects:
                datasets = db.query(Dataset).filter(Dataset.project_id == p.id).all()
                for d in datasets:
                    if d.storage_path:
                        StorageService.delete_dataset_file(d.storage_path)
                db.delete(p)
                results["expired_projects_purged"] += 1
            db.commit()

            # 3. Clean temporary files in storage directory (*.tmp, .probe_*)
            storage_dir = StorageService.get_storage_dir()
            if os.path.exists(storage_dir):
                for fname in os.listdir(storage_dir):
                    fpath = os.path.join(storage_dir, fname)
                    if not os.path.isfile(fpath):
                        continue
                    # Check for temp or probe files
                    if fname.endswith(".tmp") or fname.startswith(".probe") or fname.startswith(".storage_probe"):
                        try:
                            # Only delete if older than 10 minutes to avoid race conditions with active uploads
                            file_mtime = datetime.fromtimestamp(os.path.getmtime(fpath), timezone.utc)
                            if (now - file_mtime).total_seconds() > 600:
                                fsize = os.path.getsize(fpath)
                                os.remove(fpath)
                                results["temporary_files_deleted"] += 1
                                results["bytes_freed"] += fsize
                        except Exception as file_err:
                            logger.warning("[Cleanup] Error deleting temp file %s: %s", fname, file_err)

            # 4. Clean orphaned storage files (files not tracked in datasets table)
            all_datasets = db.query(Dataset).all()
            active_paths = [d.storage_path for d in all_datasets if d.storage_path]
            orphan_report = StorageService.cleanup_orphaned_files(active_paths)
            results["orphaned_storage_files_deleted"] = orphan_report.get("orphaned_deleted", 0)
            results["bytes_freed"] += orphan_report.get("bytes_freed", 0)

            logger.info(
                "[Automated Maintenance] Completed cycle: %d OTPs purged, %d projects purged, %d temp files deleted, %d orphans removed (%d bytes freed)",
                results["expired_otps_purged"], results["expired_projects_purged"],
                results["temporary_files_deleted"], results["orphaned_storage_files_deleted"],
                results["bytes_freed"]
            )
        except Exception as e:
            logger.error("[Automated Maintenance] Cycle failed: %s", e, exc_info=True)
        finally:
            db.close()

        return results

    @classmethod
    def start_background_daemon(cls, interval_seconds: int = 3600):
        """
        Spawns a low-priority background daemon thread to execute maintenance cycles periodically.
        """
        global _cleanup_daemon_thread
        if _cleanup_daemon_running:
            return

        def _daemon_loop():
            global _cleanup_daemon_running
            _cleanup_daemon_running = True
            logger.info("[Automated Maintenance] Daemon started with %ds interval.", interval_seconds)
            while _cleanup_daemon_running:
                try:
                    time.sleep(interval_seconds)
                    cls.execute_maintenance_cycle()
                except Exception as loop_err:
                    logger.error("[Automated Maintenance] Daemon loop error: %s", loop_err)

        _cleanup_daemon_thread = threading.Thread(
            target=_daemon_loop,
            daemon=True,
            name="AutomatedCleanupDaemon"
        )
        _cleanup_daemon_thread.start()

    @classmethod
    def stop_background_daemon(cls):
        """Signals maintenance daemon to stop."""
        global _cleanup_daemon_running
        _cleanup_daemon_running = False
