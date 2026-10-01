"""
Aveniq DataViz — Enterprise Database Snapshot & Backup Utility
A&W Pvt. Ltd.

Dumps relational records (users, projects, datasets, metadata) into a timestamped,
encrypted/structured JSON snapshot for disaster recovery and rollback.
"""

import json
import logging
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from database import Dataset, Project, SessionLocal, User

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s — %(message)s")
logger = logging.getLogger("db_backup")

def create_backup(output_dir: str = "backups") -> str:
    os.makedirs(output_dir, exist_ok=True)
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    backup_file = os.path.join(output_dir, f"aveniq_backup_{timestamp}.json")
    
    db = SessionLocal()
    try:
        data = {
            "version": "2.0.0",
            "timestamp": timestamp,
            "users": [
                {
                    "id": u.id,
                    "email": u.email,
                    "name": u.name,
                    "role": u.role,
                    "mobile": u.mobile,
                    "company": u.company,
                    "country": u.country,
                    "password_hash": u.password_hash,
                    "verified": u.verified,
                    "is_active": u.is_active,
                    "subscription_plan": u.subscription_plan,
                    "created_at": u.created_at.isoformat() if u.created_at else None,
                }
                for u in db.query(User).filter(User.is_deleted == False).all()  # noqa: E712
            ],
            "projects": [
                {
                    "id": p.id,
                    "user_id": p.user_id,
                    "name": p.name,
                    "folder_id": p.folder_id,
                    "dataset_name": p.dataset_name,
                    "dataset_size": p.dataset_size,
                    "statistics": p.statistics,
                    "insights": p.insights,
                    "charts": p.charts,
                    "layout": p.layout,
                    "filters": p.filters,
                    "archived": p.archived,
                    "created_at": p.created_at.isoformat() if p.created_at else None,
                }
                for p in db.query(Project).filter(Project.is_deleted == False).all()  # noqa: E712
            ],
            "datasets": [
                {
                    "id": d.id,
                    "project_id": d.project_id,
                    "user_id": d.user_id,
                    "filename": d.filename,
                    "file_size": d.file_size,
                    "status": d.status,
                    "metadata_json": d.metadata_json,
                    "statistics": d.statistics,
                    "insights": d.insights,
                    "raw_data": d.raw_data,
                    "created_at": d.created_at.isoformat() if d.created_at else None,
                }
                for d in db.query(Dataset).filter(Dataset.is_deleted == False).all()  # noqa: E712
            ],
        }

        with open(backup_file, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2)

        logger.info("Backup successfully written to %s (%d users, %d projects, %d datasets)",
                    backup_file, len(data["users"]), len(data["projects"]), len(data["datasets"]))
        return backup_file
    except Exception as e:
        logger.error("Failed to create database backup: %s", e)
        raise
    finally:
        db.close()

if __name__ == "__main__":
    create_backup()
