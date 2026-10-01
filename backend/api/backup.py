"""
Aveniq DataViz — Enterprise Backup & Disaster Recovery API
A&W Pvt. Ltd.

Provides automated backup creation, snapshot listing, backup restoration,
and disaster recovery readiness probes.
"""

import logging
from typing import Optional

from database import User, get_db
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from services.backup_service import BackupService
from sqlalchemy.orm import Session

from api.admin import require_admin

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/backup", tags=["backup"])


class CreateBackupRequest(BaseModel):
    backup_type: str | None = "manual"  # daily, weekly, monthly, manual


@router.post("/create")
def create_backup(
    req: CreateBackupRequest | None = None,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """
    Creates a full gzip-compressed point-in-time backup snapshot archive.
    """
    backup_type = req.backup_type if req and req.backup_type else "manual"
    try:
        result = BackupService.create_backup_snapshot(db, backup_type=backup_type)
        return result
    except Exception as e:
        logger.error("Failed to create backup: %s", e, exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to generate backup: {str(e)}")


@router.get("/list")
def list_backups(
    limit: int = 50,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """
    Lists existing backup snapshots with size and SHA-256 checksums.
    """
    return BackupService.list_backups(db, limit=limit)


@router.post("/{backup_id}/restore")
def restore_backup(
    backup_id: str,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """
    Restores metadata from an immutable backup snapshot archive.
    """
    try:
        result = BackupService.restore_backup(backup_id, db)
        return result
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error("Failed to restore backup %s: %s", backup_id, e, exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to restore backup: {str(e)}")


@router.get("/{backup_id}/verify-integrity")
def verify_backup_integrity(
    backup_id: str,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """
    Cryptographically verifies the SHA-256 integrity and gzip payload of a backup snapshot.
    """
    result = BackupService.verify_backup_integrity(db, backup_id)
    if not result.get("valid"):
        raise HTTPException(status_code=400, detail=result.get("error", "Integrity check failed"))
    return result


@router.get("/disaster-recovery-health")
def disaster_recovery_health(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """
    Disaster recovery readiness probe checking DB connectivity, storage writeability, and backup volumes.
    """
    return BackupService.disaster_recovery_health(db)

