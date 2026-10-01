"""
Projects & Datasets API — Aveniq DataViz (Enterprise Grade)
Tenant Isolation & Insecure Direct Object Reference (IDOR) Protection

Endpoints:
  GET    /api/v1/projects                      — List all projects owned by authenticated user
  POST   /api/v1/projects                      — Create new project owned by authenticated user
  GET    /api/v1/projects/{project_id}         — Get project details & layout (ownership check)
  PATCH  /api/v1/projects/{project_id}         — Update project layout, charts, filters, metadata (ownership check)
  DELETE /api/v1/projects/{project_id}         — Delete project and attached datasets (ownership check)
  POST   /api/v1/projects/{project_id}/datasets — Upload & process dataset directly into project
  GET    /api/v1/projects/{project_id}/datasets — Get datasets associated with project
  DELETE /api/v1/projects/{project_id}/datasets/{dataset_id} — Delete dataset
  POST   /api/v1/projects/{project_id}/exports  — Record an export event
  GET    /api/v1/exports                       — List export history for current user
"""

import logging
import os
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import pandas as pd
from database import Dataset, Project, ProjectVersion, User, get_db
from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel, Field
from services.analytics.pipeline import DataIntelligencePipeline
from services.analytics.stage1_ingestion import IngestionError
from services.analytics.stage13_export import generate_excel_briefing
from services.auth_service import log_audit_event
from services.ingestion import process_file_bytes
from services.storage_service import StorageService
from sqlalchemy.orm import Session

from api.auth import get_current_user

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/projects", tags=["projects"])


# ---------------------------------------------------------------------------
# Pydantic Schemas
# ---------------------------------------------------------------------------

class CreateProjectRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=150, description="Project name")
    description: str | None = None
    folder_id: str | None = None
    layout: dict[str, Any] | None = None


class UpdateProjectRequest(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=150)
    description: str | None = None
    status: str | None = None
    folder_id: str | None = None
    dataset_name: str | None = None
    dataset_size: int | None = None
    statistics: dict[str, Any] | None = None
    insights: list[dict[str, Any]] | None = None
    charts: list[dict[str, Any]] | None = None
    layout: dict[str, Any] | None = None
    filters: list[dict[str, Any]] | None = None
    archived: bool | None = None


class SaveProjectDataRequest(BaseModel):
    raw_data: list[dict[str, Any]] | None = None
    statistics: dict[str, Any] | None = None
    insights: list[dict[str, Any]] | None = None
    filename: str | None = None
    file_size: int | None = None


class ExportRecordRequest(BaseModel):
    format: str = Field(..., description="PDF, Excel, CSV, JSON, PNG, SVG")
    project_name: str | None = None
    file_name: str | None = None
    size_bytes: int | None = None
    status: str | None = "completed"


class ProjectResponse(BaseModel):
    id: str
    user_id: str
    name: str
    description: str | None = None
    status: str | None = "active"
    analysis_version: int | None = 1
    storage_usage: int | None = 0
    folder_id: str | None = None
    dataset_name: str | None = None
    dataset_size: int | None = None
    statistics: dict[str, Any] | None = None
    insights: list[dict[str, Any]] | None = None
    charts: list[dict[str, Any]] | None = None
    layout: dict[str, Any] | None = None
    filters: list[dict[str, Any]] | None = None
    archived: bool = False
    is_deleted: bool = False
    deleted_at: datetime | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None

    class Config:
        from_attributes = True


class RecycleBinProjectResponse(BaseModel):
    id: str
    name: str
    dataset_name: str | None = None
    dataset_size: int | None = None
    storage_usage: int | None = 0
    deleted_at: datetime | None = None
    days_remaining: int = 30


class ProjectVersionItem(BaseModel):
    id: str
    project_id: str
    version_number: int
    name: str | None = None
    created_at: datetime | None = None
    charts_count: int = 0
    filters_count: int = 0


class CreateVersionRequest(BaseModel):
    name: str | None = None


class DatasetResponse(BaseModel):
    id: str
    project_id: str
    filename: str
    file_size: int
    status: str
    metadata_json: dict[str, Any] | None = None
    statistics: dict[str, Any] | None = None
    insights: list[dict[str, Any]] | None = None
    created_at: datetime | None = None

    class Config:
        from_attributes = True


# ---------------------------------------------------------------------------
# Helper: Verify Project Ownership (Strict IDOR Protection)
# ---------------------------------------------------------------------------

def _get_project_with_ownership_check(project_id: str, user_id: str, db: Session, allow_deleted: bool = False) -> Project:
    query = db.query(Project).filter(Project.id == project_id)
    if not allow_deleted:
        query = query.filter(Project.is_deleted == False)
    project = query.first()
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found",
        )
    if project.user_id != user_id:
        logger.warning(
            "IDOR access violation attempt: User %s attempted to access Project %s owned by User %s",
            user_id, project_id, project.user_id,
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this project",
        )
    return project


# ---------------------------------------------------------------------------
# Project CRUD & Lifecycle Endpoints
# ---------------------------------------------------------------------------

@router.get("", response_model=list[ProjectResponse])
def list_projects(
    include_archived: bool = True,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    List all active projects belonging to the authenticated user.
    Soft-deleted projects are excluded and managed via /recycle-bin.
    """
    query = db.query(Project).filter(
        Project.user_id == current_user.id,
        Project.is_deleted == False
    )
    if not include_archived:
        query = query.filter(Project.archived == False)

    projects = query.order_by(Project.updated_at.desc().nullslast(), Project.created_at.desc()).all()
    return projects


@router.get("/recycle-bin", response_model=list[RecycleBinProjectResponse])
def get_recycle_bin(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Lists soft-deleted projects in the 30-day retention Recycle Bin.
    """
    deleted_projects = (
        db.query(Project)
        .filter(Project.user_id == current_user.id, Project.is_deleted == True)
        .order_by(Project.deleted_at.desc())
        .all()
    )
    now = datetime.now(timezone.utc)
    results = []
    for p in deleted_projects:
        days_passed = (now - p.deleted_at).days if p.deleted_at else 0
        days_remaining = max(0, 30 - days_passed)
        results.append(RecycleBinProjectResponse(
            id=p.id,
            name=p.name,
            dataset_name=p.dataset_name,
            dataset_size=p.dataset_size,
            storage_usage=p.storage_usage or 0,
            deleted_at=p.deleted_at,
            days_remaining=days_remaining,
        ))
    return results


@router.post("", response_model=ProjectResponse, status_code=201)
def create_project(
    req: CreateProjectRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Create a new project associated with the authenticated user.
    """
    new_id = str(uuid.uuid4())
    project = Project(
        id=new_id,
        user_id=current_user.id,
        name=req.name.strip(),
        description=req.description.strip() if req.description else None,
        folder_id=req.folder_id,
        layout=req.layout,
        status="active",
        analysis_version=1,
        storage_usage=0,
        archived=False,
        is_deleted=False,
    )
    db.add(project)
    db.commit()
    db.refresh(project)

    ip = request.client.host if request.client else None
    log_audit_event(db, user_id=current_user.id, event_type="PROJECT_CREATED", ip_address=ip, details={"project_id": new_id, "name": req.name})
    return project


@router.get("/{project_id}", response_model=ProjectResponse)
def get_project(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Retrieve project details with ownership verification.
    """
    return _get_project_with_ownership_check(project_id, current_user.id, db)


@router.patch("/{project_id}", response_model=ProjectResponse)
@router.put("/{project_id}", response_model=ProjectResponse)
def update_project(
    project_id: str,
    req: UpdateProjectRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Update project configuration, layout, charts, and metadata with ownership validation.
    Auto-save friendly.
    """
    project = _get_project_with_ownership_check(project_id, current_user.id, db)

    if req.name is not None:
        project.name = req.name.strip()
    if req.description is not None:
        project.description = req.description.strip()
    if req.status is not None:
        project.status = req.status
    if req.folder_id is not None:
        project.folder_id = req.folder_id
    if req.dataset_name is not None:
        project.dataset_name = req.dataset_name
    if req.dataset_size is not None:
        project.dataset_size = req.dataset_size
    if req.statistics is not None:
        project.statistics = req.statistics
    if req.insights is not None:
        project.insights = req.insights
    if req.charts is not None:
        project.charts = req.charts
    if req.layout is not None:
        project.layout = req.layout
    if req.filters is not None:
        project.filters = req.filters
    if req.archived is not None:
        project.archived = req.archived

    project.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(project)
    return project


@router.delete("/{project_id}")
def soft_delete_project(
    project_id: str,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Soft delete project — moves into Recycle Bin for 30 days without destroying data.
    """
    project = _get_project_with_ownership_check(project_id, current_user.id, db)
    name = project.name

    project.is_deleted = True
    project.deleted_at = datetime.now(timezone.utc)
    project.status = "archived"
    project.updated_at = datetime.now(timezone.utc)
    db.commit()

    ip = request.client.host if request.client else None
    log_audit_event(db, user_id=current_user.id, event_type="PROJECT_SOFT_DELETED", ip_address=ip, details={"project_id": project_id, "name": name})
    return {"success": True, "message": f"Project '{name}' moved to Recycle Bin (retained for 30 days)."}


@router.post("/{project_id}/restore")
def restore_project(
    project_id: str,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Restores a soft-deleted project from the Recycle Bin back to active status.
    """
    project = _get_project_with_ownership_check(project_id, current_user.id, db, allow_deleted=True)
    name = project.name

    project.is_deleted = False
    project.deleted_at = None
    project.status = "active"
    project.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(project)

    ip = request.client.host if request.client else None
    log_audit_event(db, user_id=current_user.id, event_type="PROJECT_RESTORED", ip_address=ip, details={"project_id": project_id, "name": name})
    return {"success": True, "message": f"Project '{name}' successfully restored."}


@router.delete("/{project_id}/permanent")
def permanently_delete_project(
    project_id: str,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Permanently purges project and removes all associated files from object storage.
    """
    project = _get_project_with_ownership_check(project_id, current_user.id, db, allow_deleted=True)
    name = project.name

    # Remove physical storage files
    datasets = db.query(Dataset).filter(Dataset.project_id == project_id).all()
    for d in datasets:
        if d.storage_path:
            StorageService.delete_dataset_file(d.storage_path)

    db.delete(project)
    db.commit()

    ip = request.client.host if request.client else None
    log_audit_event(db, user_id=current_user.id, event_type="PROJECT_PERMANENTLY_DELETED", ip_address=ip, details={"project_id": project_id, "name": name})
    return {"success": True, "message": f"Project '{name}' and attached datasets permanently deleted."}


@router.post("/recycle-bin/empty")
def empty_recycle_bin(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Permanently purges all user's projects currently in the Recycle Bin.
    """
    deleted_projects = (
        db.query(Project)
        .filter(Project.user_id == current_user.id, Project.is_deleted == True)
        .all()
    )
    purged_count = 0
    for p in deleted_projects:
        datasets = db.query(Dataset).filter(Dataset.project_id == p.id).all()
        for d in datasets:
            if d.storage_path:
                StorageService.delete_dataset_file(d.storage_path)
        db.delete(p)
        purged_count += 1
    db.commit()

    ip = request.client.host if request.client else None
    log_audit_event(db, user_id=current_user.id, event_type="RECYCLE_BIN_EMPTIED", ip_address=ip, details={"purged_count": purged_count})
    return {"success": True, "message": f"Recycle Bin emptied. {purged_count} projects permanently deleted."}


# ---------------------------------------------------------------------------
# Project Version History Endpoints
# ---------------------------------------------------------------------------

@router.post("/{project_id}/versions", status_code=201)
def create_project_version(
    project_id: str,
    req: CreateVersionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Snapshots the current project configuration, charts, filters, and analytics state.
    """
    project = _get_project_with_ownership_check(project_id, current_user.id, db)
    new_version_num = (project.analysis_version or 1) + 1
    project.analysis_version = new_version_num

    snapshot = {
        "name": project.name,
        "dataset_name": project.dataset_name,
        "dataset_size": project.dataset_size,
        "statistics": project.statistics,
        "insights": project.insights,
        "charts": project.charts,
        "layout": project.layout,
        "filters": project.filters,
        "version_number": new_version_num,
    }

    ver_id = str(uuid.uuid4())
    version_record = ProjectVersion(
        id=ver_id,
        project_id=project_id,
        user_id=current_user.id,
        version_number=new_version_num,
        name=req.name or f"Version {new_version_num}",
        snapshot_json=snapshot,
    )
    db.add(version_record)
    project.updated_at = datetime.now(timezone.utc)
    db.commit()

    return {
        "success": True,
        "version_id": ver_id,
        "version_number": new_version_num,
        "name": version_record.name,
        "message": f"Version {new_version_num} snapshot created."
    }


@router.get("/{project_id}/versions", response_model=list[ProjectVersionItem])
def list_project_versions(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Retrieves chronological version history for a project.
    """
    _get_project_with_ownership_check(project_id, current_user.id, db)
    versions = (
        db.query(ProjectVersion)
        .filter(ProjectVersion.project_id == project_id)
        .order_by(ProjectVersion.version_number.desc())
        .all()
    )
    return [
        ProjectVersionItem(
            id=v.id,
            project_id=v.project_id,
            version_number=v.version_number,
            name=v.name,
            created_at=v.created_at,
            charts_count=len(v.snapshot_json.get("charts", [])) if isinstance(v.snapshot_json, dict) else 0,
            filters_count=len(v.snapshot_json.get("filters", [])) if isinstance(v.snapshot_json, dict) else 0,
        )
        for v in versions
    ]


@router.post("/{project_id}/versions/{version_id}/restore")
def restore_project_version(
    project_id: str,
    version_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Rolls back project state to a designated version snapshot.
    """
    project = _get_project_with_ownership_check(project_id, current_user.id, db)
    version = (
        db.query(ProjectVersion)
        .filter(ProjectVersion.id == version_id, ProjectVersion.project_id == project_id)
        .first()
    )
    if not version:
        raise HTTPException(status_code=404, detail="Version snapshot not found.")

    snap = version.snapshot_json or {}
    if "statistics" in snap:
        project.statistics = snap["statistics"]
    if "insights" in snap:
        project.insights = snap["insights"]
    if "charts" in snap:
        project.charts = snap["charts"]
    if "layout" in snap:
        project.layout = snap["layout"]
    if "filters" in snap:
        project.filters = snap["filters"]

    project.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(project)

    return {
        "success": True,
        "message": f"Project restored to {version.name or f'Version {version.version_number}'}.",
        "project": {
            "id": project.id,
            "name": project.name,
            "charts": project.charts,
            "filters": project.filters,
            "layout": project.layout,
            "updated_at": project.updated_at.isoformat() if project.updated_at else None,
        }
    }


# ---------------------------------------------------------------------------
# Project Datasets Management
# ---------------------------------------------------------------------------

@router.post("/{project_id}/save-data")
def save_project_data(
    project_id: str,
    req: SaveProjectDataRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Persist dataset statistics, insights, and raw data to project with ownership validation.
    """
    project = _get_project_with_ownership_check(project_id, current_user.id, db)

    if req.filename:
        project.dataset_name = req.filename
    if req.file_size:
        project.dataset_size = req.file_size
    if req.statistics:
        project.statistics = req.statistics
    if req.insights:
        project.insights = req.insights

    project.updated_at = datetime.now(timezone.utc)

    # Update or create dataset metadata record (raw binary kept in file storage)
    dataset = db.query(Dataset).filter(Dataset.project_id == project_id).first()
    if not dataset:
        dataset = Dataset(
            id=str(uuid.uuid4()),
            project_id=project_id,
            user_id=current_user.id,
            filename=req.filename or "dataset.csv",
            file_size=req.file_size or 0,
            status="processed",
            statistics=req.statistics,
            insights=req.insights,
            raw_data=None,  # Do not store bulky JSON in PostgreSQL
            storage_version=1,
            last_accessed=datetime.now(timezone.utc),
        )
        db.add(dataset)
    else:
        dataset.statistics = req.statistics
        dataset.insights = req.insights
        dataset.raw_data = None
        dataset.filename = req.filename or dataset.filename
        dataset.file_size = req.file_size or dataset.file_size
        dataset.last_accessed = datetime.now(timezone.utc)

    db.commit()
    db.refresh(project)
    return {"success": True, "message": "Project data saved successfully."}


@router.post("/{project_id}/datasets")
async def upload_dataset_to_project(
    project_id: str,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Upload and analyze dataset directly attached to project with ownership validation.
    Persists immutable original file to disk storage before analytics execution.
    """
    project = _get_project_with_ownership_check(project_id, current_user.id, db)

    if not file.filename:
        raise HTTPException(status_code=400, detail="No file uploaded.")

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=422, detail="Empty file uploaded. Please upload a valid dataset.")

    # Persist immutable raw file using Cryptographic UUID StorageService
    try:
        storage_meta = StorageService.save_dataset_file(file_bytes, file.filename)
    except Exception as io_err:
        logger.error("Failed to persist raw dataset file via StorageService: %s", io_err)
        raise HTTPException(status_code=500, detail=f"Storage volume failure: {str(io_err)}")

    dataset_id = storage_meta["dataset_uuid"]
    internal_filename = storage_meta["internal_filename"]
    storage_path = storage_meta["storage_path"]
    sha256_checksum = storage_meta["sha256_checksum"]
    extension = storage_meta["extension"]

    log_audit_event(db, user_id=current_user.id, event_type="UPLOAD_STARTED", details={"filename": file.filename, "size": len(file_bytes), "checksum": sha256_checksum})

    try:
        pipeline_output = DataIntelligencePipeline.execute(file_bytes, file.filename)
    except IngestionError as e:
        # Save failure state with raw file preserved for retry
        failed_dataset = Dataset(
            id=dataset_id,
            project_id=project_id,
            user_id=current_user.id,
            filename=file.filename,
            internal_filename=internal_filename,
            storage_path=storage_path,
            file_size=len(file_bytes),
            sha256_checksum=sha256_checksum,
            extension=extension,
            status="failed",
            metadata_json={"error": e.message, "remediation": e.remediation, "storage_path": storage_path, "internal_filename": internal_filename},
        )
        db.add(failed_dataset)
        db.commit()
        raise HTTPException(status_code=422, detail=f"{e.message} {e.remediation}")
    except Exception as e:
        logger.error("Dataset intelligence processing failure: %s", e, exc_info=True)
        failed_dataset = Dataset(
            id=dataset_id,
            project_id=project_id,
            user_id=current_user.id,
            filename=file.filename,
            internal_filename=internal_filename,
            storage_path=storage_path,
            file_size=len(file_bytes),
            sha256_checksum=sha256_checksum,
            extension=extension,
            status="failed",
            metadata_json={"error": str(e), "storage_path": storage_path, "internal_filename": internal_filename},
        )
        db.add(failed_dataset)
        db.commit()
        raise HTTPException(status_code=400, detail=f"Failed to process dataset: {str(e)}")

    df = pipeline_output["df"]
    stats = pipeline_output["legacyStats"]
    insights = pipeline_output["insights"]
    charts = pipeline_output["charts"]
    domain = pipeline_output["kpis"]["domain"]
    clean_data = df.head(2000).to_dict(orient="records")

    row_count = int(stats["rowCount"])
    column_count = int(stats["columnCount"])

    dataset = Dataset(
        id=dataset_id,
        project_id=project_id,
        user_id=current_user.id,
        filename=file.filename,
        internal_filename=internal_filename,
        storage_path=storage_path,
        file_size=len(file_bytes),
        mime_type=file.content_type,
        extension=extension,
        sha256_checksum=sha256_checksum,
        row_count=row_count,
        column_count=column_count,
        status="processed",
        statistics=stats,
        insights=insights,
        raw_data=None,  # Single-source of truth on storage volume
        last_accessed=datetime.now(timezone.utc),
        metadata_json={
            "storage_path": storage_path,
            "internal_filename": internal_filename,
            "sha256_checksum": sha256_checksum,
            "quality_score": stats.get("dataQualityScore", 100.0),
        },
    )
    db.add(dataset)

    project.dataset_name = file.filename
    project.dataset_size = len(file_bytes)
    project.storage_usage = (project.storage_usage or 0) + len(file_bytes)
    project.status = "completed"
    project.analysis_version = (project.analysis_version or 1) + 1
    project.statistics = stats
    project.insights = insights
    project.charts = charts
    project.updated_at = datetime.now(timezone.utc)
    db.commit()

    log_audit_event(db, user_id=current_user.id, event_type="UPLOAD_COMPLETED", details={"dataset_id": dataset_id, "rows": row_count, "cols": column_count})
    log_audit_event(db, user_id=current_user.id, event_type="ANALYSIS_COMPLETED", details={"project_id": project_id, "charts_count": len(charts)})

    return {
        "success": True,
        "dataset_id": dataset_id,
        "internalFilename": internal_filename,
        "checksum": sha256_checksum,
        "rowCount": row_count,
        "columnCount": column_count,
        "columns": stats["columns"],
        "dataQualityScore": stats.get("dataQualityScore", 100.0),
        "qualityBreakdown": stats.get("qualityBreakdown", {}),
        "qualityWarnings": stats.get("qualityWarnings", []),
        "kpis": pipeline_output.get("kpis", {}).get("kpiCards", []),
        "insights": insights,
        "recommendedCharts": charts,
        "domain": domain,
        "data": clean_data[:1000],
    }


@router.get("/{project_id}/export/excel")
def export_project_excel(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Generate and stream an enterprise 5-sheet Excel briefing workbook.
    Loads raw tabular data from storage volume for high fidelity.
    """
    project = _get_project_with_ownership_check(project_id, current_user.id, db)
    dataset = db.query(Dataset).filter(Dataset.project_id == project_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="No dataset record found for this project.")

    df: pd.DataFrame | None = None
    storage_path = (dataset.metadata_json or {}).get("storage_path") or dataset.storage_path
    if storage_path and os.path.exists(storage_path):
        try:
            with open(storage_path, "rb") as f:
                raw_bytes = f.read()
            df, _ = process_file_bytes(raw_bytes, dataset.filename)
        except Exception as read_err:
            logger.warning("Could not parse storage file for export: %s", read_err)

    if df is None:
        if dataset.raw_data:
            df = pd.DataFrame(dataset.raw_data)
        else:
            raise HTTPException(status_code=404, detail="Dataset file unavailable on storage volume.")

    stats = dataset.statistics or project.statistics or {}
    profiling = stats
    relationships = stats.get("relationships", {})
    kpis = {"domain": stats.get("domain", "General"), "kpiCards": stats.get("kpis", [])}

    excel_buf = generate_excel_briefing(
        df=df,
        profiling=profiling,
        statistics={},
        kpis=kpis,
        relationships=relationships,
        filename=f"{project.name}_Intelligence_Briefing.xlsx"
    )

    safe_name = f"{project.name or 'Aveniq'}_Intelligence_Briefing.xlsx".replace(" ", "_")
    return StreamingResponse(
        excel_buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{safe_name}"'}
    )


@router.get("/{project_id}/datasets", response_model=list[DatasetResponse])
def get_project_datasets(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Get datasets for project with ownership verification.
    """
    _get_project_with_ownership_check(project_id, current_user.id, db)
    datasets = db.query(Dataset).filter(Dataset.project_id == project_id).all()
    return datasets


@router.delete("/{project_id}/datasets/{dataset_id}")
def delete_project_dataset(
    project_id: str,
    dataset_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Delete dataset record with ownership verification.
    """
    _get_project_with_ownership_check(project_id, current_user.id, db)
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.project_id == project_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")

    db.delete(dataset)
    db.commit()
    return {"success": True, "message": "Dataset deleted successfully."}


@router.get("/{project_id}/datasets/{dataset_id}/download")
def download_project_dataset(
    project_id: str,
    dataset_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Download the immutable original uploaded dataset file with ownership verification.
    """
    _get_project_with_ownership_check(project_id, current_user.id, db)
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.project_id == project_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")

    storage_path = (dataset.metadata_json or {}).get("storage_path")
    if storage_path and os.path.exists(storage_path):
        return FileResponse(
            path=storage_path,
            filename=dataset.filename,
            media_type="application/octet-stream",
        )

    # Fallback for legacy records: stream from raw_data if available
    if dataset.raw_data:
        df = pd.DataFrame(dataset.raw_data)
        csv_buffer = df.to_csv(index=False)
        return StreamingResponse(
            iter([csv_buffer]),
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="{dataset.filename}"'},
        )

    raise HTTPException(status_code=404, detail="Original dataset file is unavailable on storage volume.")


@router.post("/{project_id}/datasets/{dataset_id}/retry")
def retry_project_dataset_analysis(
    project_id: str,
    dataset_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Re-run the analytical intelligence pipeline on the preserved raw dataset file.
    """
    project = _get_project_with_ownership_check(project_id, current_user.id, db)
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.project_id == project_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")

    storage_path = (dataset.metadata_json or {}).get("storage_path")
    if not storage_path or not os.path.exists(storage_path):
        raise HTTPException(status_code=404, detail="Preserved dataset file not found for retry. Please upload again.")

    with open(storage_path, "rb") as f:
        file_bytes = f.read()

    try:
        pipeline_output = DataIntelligencePipeline.execute(file_bytes, dataset.filename)
    except IngestionError as e:
        dataset.status = "failed"
        meta = dataset.metadata_json or {}
        meta["error"] = e.message
        dataset.metadata_json = meta
        db.commit()
        raise HTTPException(status_code=422, detail=f"{e.message} {e.remediation}")
    except Exception as e:
        dataset.status = "failed"
        meta = dataset.metadata_json or {}
        meta["error"] = str(e)
        dataset.metadata_json = meta
        db.commit()
        raise HTTPException(status_code=400, detail=f"Failed to process dataset: {str(e)}")

    df = pipeline_output["df"]
    stats = pipeline_output["legacyStats"]
    insights = pipeline_output["insights"]
    charts = pipeline_output["charts"]
    clean_data = df.head(2000).to_dict(orient="records")

    dataset.status = "processed"
    dataset.statistics = stats
    dataset.insights = insights
    dataset.raw_data = clean_data[:2000]
    meta = dataset.metadata_json or {}
    meta["retry_success_at"] = datetime.now(timezone.utc).isoformat()
    dataset.metadata_json = meta

    project.statistics = stats
    project.insights = insights
    project.charts = charts
    project.updated_at = datetime.now(timezone.utc)
    db.commit()

    return {
        "success": True,
        "message": "Dataset analysis successfully recomputed.",
        "dataset_id": dataset.id,
        "rowCount": int(stats["rowCount"]),
        "columnCount": int(stats["columnCount"]),
        "columns": stats["columns"],
        "dataQualityScore": stats.get("dataQualityScore", 100.0),
        "kpis": pipeline_output.get("kpis", {}).get("kpiCards", []),
        "insights": insights,
        "recommendedCharts": charts,
        "data": clean_data[:1000],
    }


# ---------------------------------------------------------------------------
# Exports Management
# ---------------------------------------------------------------------------

@router.post("/{project_id}/exports")
def record_project_export(
    project_id: str,
    req: ExportRecordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Acknowledge an export event with ownership verification.
    """
    project = _get_project_with_ownership_check(project_id, current_user.id, db)
    export_id = str(uuid.uuid4())
    logger.info("Project export acknowledged: project_id=%s format=%s user_id=%s export_id=%s",
                project.id, req.format, current_user.id, export_id)
    return {"success": True, "export_id": export_id}
