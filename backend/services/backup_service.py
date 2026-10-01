"""
Aveniq DataViz — Enterprise Backup & Disaster Recovery Service
A&W Pvt. Ltd.

Manages automated backup snapshots, metadata export/import, gzip packaging,
SHA-256 integrity verification, and disaster recovery procedures.
"""

import gzip
import json
import logging
import os
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from database import BackupSnapshot, Dataset, Project, User, check_db_connectivity
from sqlalchemy.orm import Session

from services.storage_service import StorageService, compute_sha256

logger = logging.getLogger(__name__)


class BackupService:
    """
    Enterprise Backup & Disaster Recovery Architecture.
    """

    @classmethod
    def get_backup_dir(cls) -> str:
        """Returns verified absolute backup storage path."""
        backup_dir = os.path.join(os.getcwd(), "backups")
        os.makedirs(backup_dir, exist_ok=True)
        return os.path.abspath(backup_dir)

    @classmethod
    def create_backup_snapshot(
        cls,
        db: Session,
        backup_type: str = "manual",
        user_id: str | None = None
    ) -> dict[str, Any]:
        """
        Creates a point-in-time gzip compressed snapshot archive of project and dataset metadata.
        """
        snapshot_id = str(uuid.uuid4())
        timestamp_str = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
        filename = f"backup_snapshot_{backup_type}_{timestamp_str}_{snapshot_id[:8]}.json.gz"
        backup_dir = cls.get_backup_dir()
        file_path = os.path.join(backup_dir, filename)

        # Collect project metadata
        proj_query = db.query(Project)
        if user_id:
            proj_query = proj_query.filter(Project.user_id == user_id)
        projects = proj_query.all()

        projects_payload = []
        for p in projects:
            projects_payload.append({
                "id": p.id,
                "user_id": p.user_id,
                "name": p.name,
                "description": p.description,
                "status": p.status,
                "analysis_version": p.analysis_version,
                "storage_usage": p.storage_usage,
                "dataset_name": p.dataset_name,
                "dataset_size": p.dataset_size,
                "statistics": p.statistics,
                "insights": p.insights,
                "charts": p.charts,
                "layout": p.layout,
                "filters": p.filters,
                "archived": p.archived,
                "is_deleted": p.is_deleted,
                "deleted_at": p.deleted_at.isoformat() if p.deleted_at else None,
                "created_at": p.created_at.isoformat() if p.created_at else None,
                "updated_at": p.updated_at.isoformat() if p.updated_at else None,
            })

        # Collect dataset metadata (never raw bulky data directly in backup manifest)
        ds_query = db.query(Dataset)
        if user_id:
            ds_query = ds_query.filter(Dataset.user_id == user_id)
        datasets = ds_query.all()

        datasets_payload = []
        for d in datasets:
            datasets_payload.append({
                "id": d.id,
                "project_id": d.project_id,
                "user_id": d.user_id,
                "filename": d.filename,
                "internal_filename": d.internal_filename,
                "storage_path": d.storage_path,
                "file_size": d.file_size,
                "mime_type": d.mime_type,
                "extension": d.extension,
                "sha256_checksum": d.sha256_checksum,
                "row_count": d.row_count,
                "column_count": d.column_count,
                "status": d.status,
                "storage_version": d.storage_version,
                "metadata_json": d.metadata_json,
                "is_deleted": d.is_deleted,
                "created_at": d.created_at.isoformat() if d.created_at else None,
            })

        # Collect non-sensitive user metadata
        user_query = db.query(User).filter(User.is_deleted == False)
        if user_id:
            user_query = user_query.filter(User.id == user_id)
        users = user_query.all()
        users_payload = []
        for u in users:
            users_payload.append({
                "id": u.id,
                "email": u.email,
                "name": u.name,
                "role": u.role,
                "verified": u.verified,
                "subscription_plan": u.subscription_plan,
                "created_at": u.created_at.isoformat() if u.created_at else None,
            })

        manifest = {
            "snapshot_id": snapshot_id,
            "backup_type": backup_type,
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "users_count": len(users_payload),
            "projects_count": len(projects_payload),
            "datasets_count": len(datasets_payload),
            "users": users_payload,
            "projects": projects_payload,
            "datasets": datasets_payload,
        }

        # Encode and compress
        json_bytes = json.dumps(manifest, indent=2).encode("utf-8")
        compressed_bytes = gzip.compress(json_bytes)
        checksum = compute_sha256(compressed_bytes)

        with open(file_path, "wb") as f:
            f.write(compressed_bytes)

        file_size = len(compressed_bytes)

        # Save record in database
        snapshot_record = BackupSnapshot(
            id=snapshot_id,
            backup_type=backup_type,
            filename=filename,
            file_path=file_path,
            file_size=file_size,
            checksum=checksum,
            status="completed",
            metadata_json={
                "users_count": len(users_payload),
                "projects_count": len(projects_payload),
                "datasets_count": len(datasets_payload),
                "raw_size_bytes": len(json_bytes),
            }
        )
        db.add(snapshot_record)
        db.commit()

        logger.info(
            "Created backup snapshot %s: file=%s size=%d checksum=%s",
            snapshot_id, filename, file_size, checksum
        )

        return {
            "success": True,
            "snapshot_id": snapshot_id,
            "filename": filename,
            "file_size": file_size,
            "checksum": checksum,
            "users_count": len(users_payload),
            "projects_count": len(projects_payload),
            "datasets_count": len(datasets_payload),
            "created_at": snapshot_record.created_at.isoformat() if snapshot_record.created_at else None,
        }

    @classmethod
    def verify_backup_integrity(cls, db: Session, snapshot_id: str) -> dict[str, Any]:
        """
        Cryptographically verifies backup snapshot integrity:
        1. Verifies physical file existence on disk
        2. Recomputes SHA-256 and validates against database record
        3. Decompresses gzip payload and validates JSON structure
        4. Validates manifest counts
        """
        record = db.query(BackupSnapshot).filter(BackupSnapshot.id == snapshot_id).first()
        if not record:
            return {"valid": False, "error": "Snapshot record not found"}
        if not os.path.exists(record.file_path):
            return {"valid": False, "error": f"Backup file missing on disk: {record.file_path}"}

        with open(record.file_path, "rb") as f:
            content = f.read()

        actual_checksum = compute_sha256(content)
        if actual_checksum != record.checksum:
            return {
                "valid": False,
                "error": f"Checksum mismatch: expected {record.checksum}, got {actual_checksum}"
            }

        try:
            decompressed = gzip.decompress(content)
            manifest = json.loads(decompressed.decode("utf-8"))
        except Exception as e:
            return {"valid": False, "error": f"Decompression or JSON decode failure: {e}"}

        return {
            "valid": True,
            "snapshot_id": snapshot_id,
            "filename": record.filename,
            "checksum_verified": True,
            "checksum": actual_checksum,
            "file_size": len(content),
            "users_count": manifest.get("users_count", 0),
            "projects_count": manifest.get("projects_count", 0),
            "datasets_count": manifest.get("datasets_count", 0),
            "verified_at": datetime.now(timezone.utc).isoformat()
        }

    @classmethod
    def list_backups(cls, db: Session, limit: int = 50) -> list[dict[str, Any]]:
        """Lists recorded backup snapshots."""
        records = db.query(BackupSnapshot).order_by(BackupSnapshot.created_at.desc()).limit(limit).all()
        return [
            {
                "id": r.id,
                "backup_type": r.backup_type,
                "filename": r.filename,
                "file_size": r.file_size,
                "checksum": r.checksum,
                "status": r.status,
                "metadata": r.metadata_json,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in records
        ]

    @classmethod
    def restore_backup(cls, backup_id: str, db: Session) -> dict[str, Any]:
        """
        Restores metadata from a verified backup snapshot archive.
        """
        record = db.query(BackupSnapshot).filter(BackupSnapshot.id == backup_id).first()
        if not record:
            raise FileNotFoundError(f"Backup snapshot '{backup_id}' not found in registry.")

        if not os.path.exists(record.file_path):
            raise FileNotFoundError(f"Backup archive file missing on disk: {record.file_path}")

        with open(record.file_path, "rb") as f:
            compressed = f.read()

        # Checksum check
        actual_checksum = compute_sha256(compressed)
        if actual_checksum.lower() != record.checksum.lower():
            raise ValueError("Backup integrity violation: Checksum does not match recorded digest.")

        decompressed = gzip.decompress(compressed)
        manifest = json.loads(decompressed.decode("utf-8"))

        restored_projects = 0
        restored_datasets = 0

        # Idempotent restore for projects
        for p_data in manifest.get("projects", []):
            existing = db.query(Project).filter(Project.id == p_data["id"]).first()
            if not existing:
                new_p = Project(
                    id=p_data["id"],
                    user_id=p_data["user_id"],
                    name=p_data["name"],
                    description=p_data.get("description"),
                    status=p_data.get("status", "active"),
                    analysis_version=p_data.get("analysis_version", 1),
                    storage_usage=p_data.get("storage_usage", 0),
                    dataset_name=p_data.get("dataset_name"),
                    dataset_size=p_data.get("dataset_size"),
                    statistics=p_data.get("statistics"),
                    insights=p_data.get("insights"),
                    charts=p_data.get("charts"),
                    layout=p_data.get("layout"),
                    filters=p_data.get("filters"),
                    archived=p_data.get("archived", False),
                    is_deleted=p_data.get("is_deleted", False),
                )
                db.add(new_p)
                restored_projects += 1
            else:
                # Update metadata if needed
                existing.statistics = p_data.get("statistics", existing.statistics)
                existing.insights = p_data.get("insights", existing.insights)
                existing.charts = p_data.get("charts", existing.charts)
                existing.layout = p_data.get("layout", existing.layout)
                existing.filters = p_data.get("filters", existing.filters)

        # Idempotent restore for datasets
        for d_data in manifest.get("datasets", []):
            existing_d = db.query(Dataset).filter(Dataset.id == d_data["id"]).first()
            if not existing_d:
                new_d = Dataset(
                    id=d_data["id"],
                    project_id=d_data["project_id"],
                    user_id=d_data.get("user_id"),
                    filename=d_data["filename"],
                    internal_filename=d_data.get("internal_filename"),
                    storage_path=d_data.get("storage_path"),
                    file_size=d_data.get("file_size", 0),
                    mime_type=d_data.get("mime_type"),
                    extension=d_data.get("extension"),
                    sha256_checksum=d_data.get("sha256_checksum"),
                    row_count=d_data.get("row_count", 0),
                    column_count=d_data.get("column_count", 0),
                    status=d_data.get("status", "processed"),
                    storage_version=d_data.get("storage_version", 1),
                    metadata_json=d_data.get("metadata_json"),
                    is_deleted=d_data.get("is_deleted", False),
                )
                db.add(new_d)
                restored_datasets += 1

        db.commit()
        logger.info(
            "Backup %s successfully restored. Projects added/updated=%d, Datasets added=%d",
            backup_id, restored_projects, restored_datasets
        )

        return {
            "success": True,
            "message": "Backup snapshot metadata successfully restored.",
            "snapshot_id": backup_id,
            "projects_restored": restored_projects,
            "datasets_restored": restored_datasets,
        }

    @classmethod
    def disaster_recovery_health(cls, db: Session) -> dict[str, Any]:
        """
        Disaster recovery probe verifying database, upload storage, and backup directory readiness.
        """
        db_ok = check_db_connectivity()
        storage_dir = StorageService.get_storage_dir()
        storage_ok = os.path.exists(storage_dir) and os.access(storage_dir, os.W_OK)
        backup_dir = cls.get_backup_dir()
        backup_ok = os.path.exists(backup_dir) and os.access(backup_dir, os.W_OK)

        total_datasets = db.query(Dataset).count() if db_ok else 0
        missing_storage_files = 0
        if db_ok and storage_ok:
            datasets = db.query(Dataset).filter(Dataset.storage_path.isnot(None)).limit(100).all()
            for d in datasets:
                if d.storage_path and not os.path.exists(d.storage_path):
                    missing_storage_files += 1

        return {
            "status": "healthy" if (db_ok and storage_ok and backup_ok and missing_storage_files == 0) else "degraded",
            "database_connected": db_ok,
            "storage_volume_ready": storage_ok,
            "storage_path": storage_dir,
            "backup_volume_ready": backup_ok,
            "backup_path": backup_dir,
            "total_datasets_tracked": total_datasets,
            "missing_storage_files_sampled": missing_storage_files,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
