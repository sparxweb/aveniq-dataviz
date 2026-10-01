"""
Aveniq DataViz — Enterprise User Privacy & Data Ownership API
A&W Pvt. Ltd.

Ensures GDPR and CCPA compliance:
- Users own 100% of their uploaded data.
- Download My Data (comprehensive JSON package of user profile, projects, datasets metadata, configurations).
- Delete My Data (purges user datasets and projects from database and object storage).
- Delete My Account (permanently removes account, sessions, and associated assets).
"""

import json
import logging
from datetime import datetime, timezone

from database import Dataset, Project, User, get_db
from fastapi import APIRouter, Depends, Request
from fastapi.responses import Response
from services.auth_service import log_audit_event
from services.storage_service import StorageService
from sqlalchemy.orm import Session

from api.auth import get_current_user

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/privacy", tags=["privacy"])


@router.get("/dashboard")
def get_privacy_dashboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Returns user privacy summary: total projects, active datasets, storage usage, retention policy.
    """
    projects = db.query(Project).filter(Project.user_id == current_user.id).all()
    datasets = db.query(Dataset).filter(Dataset.user_id == current_user.id).all()

    total_storage = sum(d.file_size for d in datasets)

    return {
        "user_id": current_user.id,
        "email": current_user.email,
        "name": current_user.name,
        "projects_count": len(projects),
        "datasets_count": len(datasets),
        "total_storage_bytes": total_storage,
        "retention_policy": "30 days for soft-deleted items; indefinitely for active items",
        "data_processing_purpose": "Solely for analytical visualization generation requested by user",
        "third_party_sharing": False,
    }


@router.get("/download-my-data")
def download_my_data(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Generates and streams an enterprise portable JSON archive of all user data,
    projects, visualization configs, and dataset metadata.
    """
    user_payload = {
        "id": current_user.id,
        "name": current_user.name,
        "email": current_user.email,
        "mobile": current_user.mobile,
        "role": current_user.role,
        "verified": current_user.verified,
        "created_at": current_user.created_at.isoformat() if current_user.created_at else None,
        "last_login": current_user.last_login.isoformat() if current_user.last_login else None,
    }

    projects = db.query(Project).filter(Project.user_id == current_user.id).all()
    projects_payload = []
    for p in projects:
        projects_payload.append({
            "id": p.id,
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
            "created_at": p.created_at.isoformat() if p.created_at else None,
            "updated_at": p.updated_at.isoformat() if p.updated_at else None,
        })

    datasets = db.query(Dataset).filter(Dataset.user_id == current_user.id).all()
    datasets_payload = []
    for d in datasets:
        datasets_payload.append({
            "id": d.id,
            "project_id": d.project_id,
            "filename": d.filename,
            "file_size": d.file_size,
            "mime_type": d.mime_type,
            "sha256_checksum": d.sha256_checksum,
            "row_count": d.row_count,
            "column_count": d.column_count,
            "status": d.status,
            "created_at": d.created_at.isoformat() if d.created_at else None,
        })

    archive = {
        "export_date": datetime.now(timezone.utc).isoformat(),
        "platform": "Aveniq DataViz Intelligence Platform",
        "profile": user_payload,
        "projects": projects_payload,
        "datasets": datasets_payload,
    }

    json_str = json.dumps(archive, indent=2)
    filename = f"aveniq_user_data_{current_user.id[:8]}.json"

    log_audit_event(db, user_id=current_user.id, event_type="DATA_EXPORTED", details={"filename": filename})

    return Response(
        content=json_str,
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'}
    )


@router.delete("/delete-my-data")
def delete_my_data(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Purges all datasets and projects belonging to the authenticated user from database
    and secure object storage, while preserving the user account.
    """
    datasets = db.query(Dataset).filter(Dataset.user_id == current_user.id).all()
    for d in datasets:
        if d.storage_path:
            StorageService.delete_dataset_file(d.storage_path)
        db.delete(d)

    projects = db.query(Project).filter(Project.user_id == current_user.id).all()
    for p in projects:
        db.delete(p)

    db.commit()

    ip = request.client.host if request.client else None
    log_audit_event(db, user_id=current_user.id, event_type="ALL_USER_DATA_PURGED", ip_address=ip)
    return {
        "success": True,
        "message": "All uploaded datasets, projects, and analytical records have been permanently deleted."
    }


@router.delete("/delete-my-account")
def delete_my_account(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Permanently deletes user account, all associated projects, dataset records, and object storage files.
    """
    datasets = db.query(Dataset).filter(Dataset.user_id == current_user.id).all()
    for d in datasets:
        if d.storage_path:
            StorageService.delete_dataset_file(d.storage_path)
        db.delete(d)

    projects = db.query(Project).filter(Project.user_id == current_user.id).all()
    for p in projects:
        db.delete(p)

    user_email = current_user.email
    db.delete(current_user)
    db.commit()

    logger.info("User account permanently deleted: %s", user_email)
    return {
        "success": True,
        "message": "Your account and all associated data have been permanently deleted."
    }
