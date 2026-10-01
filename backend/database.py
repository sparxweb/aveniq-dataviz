"""
Aveniq DataViz — Enterprise Database Engine (Public Beta / MVP Schema)
A&W Pvt. Ltd.

Streamlined Relational Architecture for High-Performance Analytical Operations.
Retained Core Tables:
  1. users                       — Identity & Security Credentials
  2. user_profiles               — User Profile Settings & UI Preferences
  3. projects                    — Analytical Workspaces & Visual Layouts
  4. datasets                    — Ingested Tabular Records & Statistical Cache
  5. analysis_history            — Historical Calculation Telemetry
  6. visualization_configurations— Saved Analytical Visualizations
  7. otp_verifications           — Verification & Password Reset OTPs
  8. feedback_submissions        — User Experience & Usability Ratings
  9. contact_submissions         — Unified Inbound Inquiries (Contact, Support & Talent)
"""

import logging
import threading
import time

from config import settings
from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    create_engine,
    text,
)
from sqlalchemy.orm import declarative_base, relationship, sessionmaker
from sqlalchemy.sql import func

logger = logging.getLogger(__name__)

# Try to connect to PostgreSQL, fallback to SQLite if testing or not configured
DATABASE_URL = settings.DATABASE_URL
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

engine_kwargs = {}
if DATABASE_URL.startswith("sqlite"):
    engine_kwargs["connect_args"] = {"check_same_thread": False}
else:
    # Production PostgreSQL connection pool configurations
    engine_kwargs["pool_size"] = 15
    engine_kwargs["max_overflow"] = 25
    engine_kwargs["pool_pre_ping"] = True
    engine_kwargs["pool_recycle"] = 300

try:
    engine = create_engine(DATABASE_URL, **engine_kwargs)
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
except Exception as e:
    logger.error(f"Failed to create database engine: {e}")
    SessionLocal = sessionmaker(autocommit=False, autoflush=False)

Base = declarative_base()


# ---------------------------------------------------------------------------
# 1. Core Authentication & User Records
# ---------------------------------------------------------------------------

class User(Base):
    """
    Primary Authentication Entity.
    Stores security credentials, verified status, and lockout controls.
    """
    __tablename__ = "users"

    id = Column(String, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)
    role = Column(String, default="Standard User", nullable=False)  # Administrator, Team Owner, Editor, Viewer, Standard User
    mobile = Column(String, unique=True, index=True, nullable=True)
    company = Column(String, nullable=True)
    country = Column(String, nullable=True)
    password_hash = Column(String, nullable=False)
    verified = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)
    is_locked = Column(Boolean, default=False)
    locked_until = Column(DateTime(timezone=True), nullable=True)
    failed_login_attempts = Column(Integer, default=0)
    subscription_plan = Column(String, default="Free")
    profile_settings = Column(JSON, nullable=True)
    notification_preferences = Column(JSON, nullable=True)
    workspace_metadata = Column(JSON, nullable=True)
    is_deleted = Column(Boolean, default=False)
    deleted_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    last_login = Column(DateTime(timezone=True), nullable=True)
    
    # Relationships
    profile = relationship("UserProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    projects = relationship("Project", back_populates="owner", cascade="all, delete-orphan")
    datasets = relationship("Dataset", back_populates="user", cascade="all, delete-orphan")


class UserProfile(Base):
    """
    Normalized User Profile & UI Preferences Entity.
    """
    __tablename__ = "user_profiles"

    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    full_name = Column(String, nullable=True)
    mobile = Column(String, nullable=True)
    company = Column(String, nullable=True)
    designation = Column(String, nullable=True)
    country = Column(String, nullable=True)
    timezone = Column(String, default="UTC")
    language = Column(String, default="en")
    currency = Column(String, default="USD")
    number_format = Column(String, default="international")
    theme = Column(String, default="dark")
    gemini_api_key = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    user = relationship("User", back_populates="profile")


class OtpVerification(Base):
    """
    One-Time Password Records (Email Verification & Password Reset).
    """
    __tablename__ = "otp_verifications"
    
    id = Column(String, primary_key=True, index=True)
    email = Column(String, index=True, nullable=False)
    otp_code = Column(String, nullable=False)
    purpose = Column(String, default="email_verification", nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    is_used = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    __table_args__ = (
        Index("idx_otp_email_purpose_used", "email", "purpose", "is_used"),
    )


OTPVerification = OtpVerification


# ---------------------------------------------------------------------------
# 2. Project, Dataset & Analytical Artifacts
# ---------------------------------------------------------------------------

class Project(Base):
    """
    Project Metadata & Workspace Configuration.
    """
    __tablename__ = "projects"

    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String, index=True, nullable=False)
    description = Column(String, nullable=True)
    status = Column(String, default="active", index=True)  # active, archived, error, processing
    analysis_version = Column(Integer, default=1)
    storage_usage = Column(Integer, default=0)
    folder_id = Column(String, nullable=True, index=True)
    dataset_name = Column(String, nullable=True)
    dataset_size = Column(Integer, nullable=True)
    statistics = Column(JSON, nullable=True)
    insights = Column(JSON, nullable=True)
    charts = Column(JSON, nullable=True)
    layout = Column(JSON, nullable=True)
    filters = Column(JSON, nullable=True)
    archived = Column(Boolean, default=False)
    is_deleted = Column(Boolean, default=False, index=True)
    deleted_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    __table_args__ = (
        Index("idx_projects_user_updated", "user_id", "updated_at"),
        Index("idx_projects_user_soft_delete", "user_id", "is_deleted", "deleted_at"),
    )

    owner = relationship("User", back_populates="projects")
    datasets = relationship("Dataset", back_populates="project", cascade="all, delete-orphan")
    analysis_history = relationship("AnalysisHistory", back_populates="project", cascade="all, delete-orphan")
    visualization_configs = relationship("VisualizationConfiguration", back_populates="project", cascade="all, delete-orphan")
    versions = relationship("ProjectVersion", back_populates="project", cascade="all, delete-orphan")


class Dataset(Base):
    """
    Persisted Ingested Datasets.
    """
    __tablename__ = "datasets"

    id = Column(String, primary_key=True, index=True)
    project_id = Column(String, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    filename = Column(String, nullable=False)
    internal_filename = Column(String, nullable=True)  # UUID storage filename
    storage_path = Column(String, nullable=True)
    file_size = Column(Integer, nullable=False)
    mime_type = Column(String, nullable=True)
    extension = Column(String, nullable=True)
    encoding = Column(String, nullable=True)
    sha256_checksum = Column(String, nullable=True, index=True)
    row_count = Column(Integer, default=0)
    column_count = Column(Integer, default=0)
    status = Column(String, default="uploaded")  # uploaded, processing, processed, failed
    metadata_json = Column(JSON, nullable=True)
    statistics = Column(JSON, nullable=True)
    insights = Column(JSON, nullable=True)
    raw_data = Column(JSON, nullable=True)
    last_accessed = Column(DateTime(timezone=True), nullable=True)
    storage_version = Column(Integer, default=1)
    is_deleted = Column(Boolean, default=False)
    deleted_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    __table_args__ = (
        Index("idx_datasets_project_created", "project_id", "created_at"),
        Index("idx_datasets_checksum", "sha256_checksum"),
    )

    project = relationship("Project", back_populates="datasets")
    user = relationship("User", back_populates="datasets")


class ProjectVersion(Base):
    """
    Point-in-Time Project State Snapshots for Versioning and Rollback.
    """
    __tablename__ = "project_versions"

    id = Column(String, primary_key=True, index=True)
    project_id = Column(String, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    version_number = Column(Integer, nullable=False)
    name = Column(String, nullable=True)
    snapshot_json = Column(JSON, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    project = relationship("Project", back_populates="versions")


class BackupSnapshot(Base):
    """
    Enterprise Backup Archives and Disaster Recovery Snapshots.
    """
    __tablename__ = "backup_snapshots"

    id = Column(String, primary_key=True, index=True)
    backup_type = Column(String, default="manual")  # daily, weekly, monthly, manual
    filename = Column(String, nullable=False)
    file_path = Column(String, nullable=False)
    file_size = Column(Integer, nullable=False)
    checksum = Column(String, nullable=False)
    status = Column(String, default="completed")  # completed, in_progress, failed
    metadata_json = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class AnalysisHistory(Base):
    """
    Chronological Historical Record of Dataset Computations.
    """
    __tablename__ = "analysis_history"

    id = Column(String, primary_key=True, index=True)
    project_id = Column(String, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    dataset_id = Column(String, ForeignKey("datasets.id", ondelete="SET NULL"), nullable=True, index=True)
    row_count = Column(Integer, default=0)
    column_count = Column(Integer, default=0)
    domain = Column(String, nullable=True)
    stats_summary = Column(JSON, nullable=True)
    insights_count = Column(Integer, default=0)
    execution_time_ms = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    project = relationship("Project", back_populates="analysis_history")


class VisualizationConfiguration(Base):
    """
    Custom Analytical Chart & Builder Configuration.
    """
    __tablename__ = "visualization_configurations"

    id = Column(String, primary_key=True, index=True)
    project_id = Column(String, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    chart_id = Column(String, nullable=False, index=True)
    chart_type = Column(String, nullable=False)
    title = Column(String, nullable=False)
    x_axis = Column(String, nullable=True)
    y_axis = Column(JSON, nullable=True)
    aggregation_method = Column(String, default="sum")
    color_palette = Column(String, default="default")
    config_json = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    project = relationship("Project", back_populates="visualization_configs")


# ---------------------------------------------------------------------------
# 3. User Feedback & Inbound Communications
# ---------------------------------------------------------------------------

class FeedbackSubmission(Base):
    """
    Platform Usability & Experience Feedback.
    """
    __tablename__ = "feedback_submissions"

    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    user_name = Column(String, nullable=False)
    user_email = Column(String, nullable=False, index=True)
    rating = Column(Integer, nullable=False)
    category = Column(String, nullable=False)
    feedback_text = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class ContactSubmission(Base):
    """
    Unified Inbound Communications (General Contact, Support Tickets & Talent Network).
    """
    __tablename__ = "contact_submissions"

    id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, nullable=False, index=True)
    subject = Column(String, nullable=True)
    message = Column(String, nullable=False)
    category = Column(String, default="contact", index=True)  # contact, support, talent
    metadata_json = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)


# ---------------------------------------------------------------------------
# 4. Migration & Schema Initialization
# ---------------------------------------------------------------------------

def init_db():
    """
    Initializes database tables, runs non-destructive schema migrations,
    enables SQLite WAL optimizations, and sanitizes legacy user security states.
    """
    try:
        Base.metadata.create_all(bind=engine)
        
        with engine.connect() as conn:
            if DATABASE_URL.startswith("sqlite"):
                # SQLite column validations
                result_users = conn.execute(text("PRAGMA table_info(users)"))
                user_cols = [row[1] for row in result_users.fetchall()]
                user_new_columns = {
                    "role": "TEXT DEFAULT 'Standard User'",
                    "mobile": "TEXT",
                    "subscription_plan": "TEXT DEFAULT 'Free'",
                    "profile_settings": "JSON",
                    "notification_preferences": "JSON",
                    "workspace_metadata": "JSON",
                    "is_deleted": "BOOLEAN DEFAULT 0",
                    "deleted_at": "DATETIME",
                    "updated_at": "DATETIME",
                    "last_login": "DATETIME",
                    "is_locked": "BOOLEAN DEFAULT 0",
                    "locked_until": "DATETIME",
                    "failed_login_attempts": "INTEGER DEFAULT 0",
                }
                for col_name, col_type in user_new_columns.items():
                    if col_name not in user_cols:
                        logger.info("Migrating database: adding '%s' to users", col_name)
                        conn.execute(text(f"ALTER TABLE users ADD COLUMN {col_name} {col_type}"))
                
                result_proj = conn.execute(text("PRAGMA table_info(projects)"))
                proj_cols = [row[1] for row in result_proj.fetchall()]
                proj_new_cols = {
                    "description": "TEXT",
                    "status": "TEXT DEFAULT 'active'",
                    "analysis_version": "INTEGER DEFAULT 1",
                    "storage_usage": "INTEGER DEFAULT 0",
                    "folder_id": "TEXT",
                    "dataset_name": "TEXT",
                    "dataset_size": "INTEGER",
                    "statistics": "JSON",
                    "insights": "JSON",
                    "charts": "JSON",
                    "layout": "JSON",
                    "filters": "JSON",
                    "archived": "BOOLEAN DEFAULT 0",
                    "is_deleted": "BOOLEAN DEFAULT 0",
                    "deleted_at": "DATETIME",
                }
                for col_name, col_type in proj_new_cols.items():
                    if col_name not in proj_cols:
                        logger.info("Migrating database: adding '%s' to projects", col_name)
                        conn.execute(text(f"ALTER TABLE projects ADD COLUMN {col_name} {col_type}"))

                result_ds = conn.execute(text("PRAGMA table_info(datasets)"))
                ds_cols = [row[1] for row in result_ds.fetchall()]
                ds_new_cols = {
                    "user_id": "TEXT",
                    "internal_filename": "TEXT",
                    "storage_path": "TEXT",
                    "extension": "TEXT",
                    "sha256_checksum": "TEXT",
                    "row_count": "INTEGER DEFAULT 0",
                    "column_count": "INTEGER DEFAULT 0",
                    "last_accessed": "DATETIME",
                    "storage_version": "INTEGER DEFAULT 1",
                    "mime_type": "TEXT",
                    "encoding": "TEXT",
                    "is_deleted": "BOOLEAN DEFAULT 0",
                    "deleted_at": "DATETIME",
                }
                for col_name, col_type in ds_new_cols.items():
                    if col_name not in ds_cols:
                        logger.info("Migrating database: adding '%s' to datasets", col_name)
                        conn.execute(text(f"ALTER TABLE datasets ADD COLUMN {col_name} {col_type}"))

                result_otp = conn.execute(text("PRAGMA table_info(otp_verifications)"))
                otp_cols = [row[1] for row in result_otp.fetchall()]
                if "purpose" not in otp_cols:
                    conn.execute(text("ALTER TABLE otp_verifications ADD COLUMN purpose TEXT DEFAULT 'email_verification'"))

                result_contact = conn.execute(text("PRAGMA table_info(contact_submissions)"))
                contact_cols = [row[1] for row in result_contact.fetchall()]
                if "category" not in contact_cols:
                    conn.execute(text("ALTER TABLE contact_submissions ADD COLUMN category TEXT DEFAULT 'contact'"))
                if "metadata_json" not in contact_cols:
                    conn.execute(text("ALTER TABLE contact_submissions ADD COLUMN metadata_json JSON"))

                # Create performance & recovery indexes
                conn.execute(text("CREATE INDEX IF NOT EXISTS idx_projects_user_updated ON projects (user_id, updated_at);"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS idx_projects_user_soft_delete ON projects (user_id, is_deleted, deleted_at);"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS idx_otp_email_purpose_used ON otp_verifications (email, purpose, is_used);"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS idx_datasets_project_created ON datasets (project_id, created_at);"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS idx_datasets_checksum ON datasets (sha256_checksum);"))

                conn.execute(text("PRAGMA journal_mode=WAL;"))
                conn.execute(text("PRAGMA synchronous=NORMAL;"))
                conn.execute(text("PRAGMA busy_timeout=5000;"))
                conn.execute(text("PRAGMA cache_size=-64000;"))
                conn.commit()
            else:
                # PostgreSQL Beta schema validation & indexes
                conn.execute(text("ALTER TABLE projects ADD COLUMN IF NOT EXISTS description TEXT"))
                conn.execute(text("ALTER TABLE projects ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'active'"))
                conn.execute(text("ALTER TABLE projects ADD COLUMN IF NOT EXISTS analysis_version INTEGER DEFAULT 1"))
                conn.execute(text("ALTER TABLE projects ADD COLUMN IF NOT EXISTS storage_usage BIGINT DEFAULT 0"))
                conn.execute(text("ALTER TABLE datasets ADD COLUMN IF NOT EXISTS internal_filename VARCHAR(255)"))
                conn.execute(text("ALTER TABLE datasets ADD COLUMN IF NOT EXISTS storage_path TEXT"))
                conn.execute(text("ALTER TABLE datasets ADD COLUMN IF NOT EXISTS extension VARCHAR(50)"))
                conn.execute(text("ALTER TABLE datasets ADD COLUMN IF NOT EXISTS sha256_checksum VARCHAR(100)"))
                conn.execute(text("ALTER TABLE datasets ADD COLUMN IF NOT EXISTS row_count INTEGER DEFAULT 0"))
                conn.execute(text("ALTER TABLE datasets ADD COLUMN IF NOT EXISTS column_count INTEGER DEFAULT 0"))
                conn.execute(text("ALTER TABLE datasets ADD COLUMN IF NOT EXISTS last_accessed TIMESTAMP WITH TIME ZONE"))
                conn.execute(text("ALTER TABLE datasets ADD COLUMN IF NOT EXISTS storage_version INTEGER DEFAULT 1"))
                conn.execute(text("ALTER TABLE contact_submissions ADD COLUMN IF NOT EXISTS category VARCHAR(50) DEFAULT 'contact'"))
                conn.execute(text("ALTER TABLE contact_submissions ADD COLUMN IF NOT EXISTS metadata_json JSONB"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS idx_projects_user_updated ON projects (user_id, updated_at);"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS idx_projects_user_soft_delete ON projects (user_id, is_deleted, deleted_at);"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS idx_otp_email_purpose_used ON otp_verifications (email, purpose, is_used);"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS idx_datasets_project_created ON datasets (project_id, created_at);"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS idx_datasets_checksum ON datasets (sha256_checksum);"))
                conn.commit()

        # Bootstrap default admin role for existing founder or first account if unassigned
        db = SessionLocal()
        try:
            admin_user = db.query(User).filter(
                (User.email.ilike("%admin%")) | 
                (User.email == "datavizstudioai@gmail.com")
            ).first()
            if admin_user and admin_user.role != "Administrator":
                admin_user.role = "Administrator"
                db.commit()
                logger.info("Designated %s as platform Administrator", admin_user.email)
        except Exception as e:
            logger.warning("Admin bootstrap note: %s", e)
        finally:
            db.close()

        logger.info("Database initialized and beta schema verified successfully.")
    except Exception as e:
        logger.error(f"Failed to initialize database: {e}")


def run_storage_and_db_optimization() -> dict:
    """
    Public Beta Storage & Database Optimization Routine:
      1. Cleans expired/used OTPs to prevent database bloat.
      2. Enforces 30-day Recycle Bin retention and purges expired soft-deleted projects.
      3. Nullifies legacy raw_data JSON in datasets table to reclaim PostgreSQL storage.
      4. Purges orphaned dataset files from the filesystem.
    """
    db = SessionLocal()
    results = {
        "expired_otps_purged": 0,
        "expired_projects_purged": 0,
        "raw_data_blobs_nullified": 0,
        "orphaned_files_deleted": 0,
        "storage_bytes_freed": 0,
    }
    try:
        from datetime import datetime, timedelta, timezone

        from services.storage_service import StorageService

        now = datetime.now(timezone.utc)

        # 1. Clean expired/used OTPs (> 1 hour expired or already used)
        expired_cutoff = now - timedelta(hours=1)
        deleted_otps = db.query(OtpVerification).filter(
            (OtpVerification.expires_at < expired_cutoff) | (OtpVerification.is_used == True)
        ).delete(synchronize_session=False)
        results["expired_otps_purged"] = deleted_otps
        db.commit()

        # 2. Enforce 30-day Recycle Bin retention (purge soft-deleted projects older than 30 days)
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

        # 3. Nullify legacy raw_data in datasets to free PostgreSQL memory
        raw_data_datasets = db.query(Dataset).filter(Dataset.raw_data != None).all()
        for d in raw_data_datasets:
            d.raw_data = None
            results["raw_data_blobs_nullified"] += 1
        db.commit()

        # 4. Clean orphaned storage files
        all_datasets = db.query(Dataset).all()
        active_paths = [d.storage_path for d in all_datasets if d.storage_path]
        orphaned_report = StorageService.cleanup_orphaned_files(active_paths)
        results["orphaned_files_deleted"] = orphaned_report["orphaned_deleted"]
        results["storage_bytes_freed"] = orphaned_report["bytes_freed"]

        logger.info(
            "Storage & DB Optimization complete: %d OTPs purged, %d expired projects purged, %d raw blobs freed, %d orphaned files removed (%d bytes)",
            results["expired_otps_purged"], results["expired_projects_purged"],
            results["raw_data_blobs_nullified"], results["orphaned_files_deleted"],
            results["storage_bytes_freed"]
        )
    except Exception as opt_err:
        logger.error("Error during storage & DB optimization: %s", opt_err)
    finally:
        db.close()

    return results


def get_db():
    """
    Yields an active database session with automatic pool recycling and reconnection on failure.
    """
    db = SessionLocal()
    try:
        yield db
    except Exception as e:
        # If operational or connection error, trigger self-recovery pool recycling
        err_msg = str(e).lower()
        if "connection" in err_msg or "closed" in err_msg or "terminat" in err_msg or "operationalerror" in err_msg:
            logger.warning("[Database Self-Recovery] Detected connection issue (%s). Recycling pool...", e)
            try:
                engine.dispose()
            except Exception:
                pass
        raise
    finally:
        db.close()


_last_db_check_time = 0.0
_last_db_check_status = False
_db_check_lock = threading.Lock()

def check_db_connectivity(force: bool = False, max_retries: int = 3) -> bool:
    """
    Thread-safe health check probe with automatic reconnect retry on failure.
    Protects database connection pool from thundering herd spikes under high concurrent load.
    """
    global _last_db_check_time, _last_db_check_status
    now = time.monotonic()
    if not force and (now - _last_db_check_time) < 3.0:
        return _last_db_check_status

    with _db_check_lock:
        now = time.monotonic()
        if not force and (now - _last_db_check_time) < 3.0:
            return _last_db_check_status

        for attempt in range(1, max_retries + 1):
            try:
                with engine.connect() as conn:
                    conn.execute(text("SELECT 1"))
                _last_db_check_status = True
                _last_db_check_time = now
                return True
            except Exception as e:
                logger.warning("[Database Self-Recovery] Ping attempt %d/%d failed: %s", attempt, max_retries, e)
                if attempt < max_retries:
                    try:
                        engine.dispose()
                    except Exception:
                        pass
                    time.sleep(0.3 * attempt)
                else:
                    logger.error("[Database Self-Recovery] All %d reconnect attempts failed: %s", max_retries, e)
                    _last_db_check_status = False
                    _last_db_check_time = now
                    return False
        return False

