"""
Aveniq DataViz — Enterprise Database Restore & Disaster Recovery Utility
A&W Pvt. Ltd.
"""

import json
import logging
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from database import Dataset, Project, SessionLocal, User, init_db

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s — %(message)s")
logger = logging.getLogger("db_restore")

def restore_backup(backup_file: str):
    if not os.path.isfile(backup_file):
        logger.error("Backup file not found: %s", backup_file)
        sys.exit(1)

    logger.info("Restoring database from snapshot: %s", backup_file)
    with open(backup_file, encoding="utf-8") as f:
        data = json.load(f)

    init_db()
    db = SessionLocal()
    try:
        # Restore Users
        user_count = 0
        for u_data in data.get("users", []):
            existing = db.query(User).filter(User.id == u_data["id"]).first()
            if not existing:
                u = User(
                    id=u_data["id"],
                    email=u_data["email"],
                    name=u_data["name"],
                    role=u_data.get("role", "Standard User"),
                    mobile=u_data.get("mobile"),
                    company=u_data.get("company"),
                    country=u_data.get("country"),
                    password_hash=u_data["password_hash"],
                    verified=u_data.get("verified", False),
                    is_active=u_data.get("is_active", True),
                    subscription_plan=u_data.get("subscription_plan", "Free"),
                )
                db.add(u)
                user_count += 1
        db.commit()

        # Restore Projects
        proj_count = 0
        for p_data in data.get("projects", []):
            existing = db.query(Project).filter(Project.id == p_data["id"]).first()
            if not existing:
                p = Project(
                    id=p_data["id"],
                    user_id=p_data["user_id"],
                    name=p_data["name"],
                    folder_id=p_data.get("folder_id"),
                    dataset_name=p_data.get("dataset_name"),
                    dataset_size=p_data.get("dataset_size"),
                    statistics=p_data.get("statistics"),
                    insights=p_data.get("insights"),
                    charts=p_data.get("charts"),
                    layout=p_data.get("layout"),
                    filters=p_data.get("filters"),
                    archived=p_data.get("archived", False),
                )
                db.add(p)
                proj_count += 1
        db.commit()

        # Restore Datasets
        ds_count = 0
        for d_data in data.get("datasets", []):
            existing = db.query(Dataset).filter(Dataset.id == d_data["id"]).first()
            if not existing:
                d = Dataset(
                    id=d_data["id"],
                    project_id=d_data["project_id"],
                    user_id=d_data.get("user_id"),
                    filename=d_data["filename"],
                    file_size=d_data["file_size"],
                    status=d_data.get("status", "uploaded"),
                    metadata_json=d_data.get("metadata_json"),
                    statistics=d_data.get("statistics"),
                    insights=d_data.get("insights"),
                    raw_data=d_data.get("raw_data"),
                )
                db.add(d)
                ds_count += 1
        db.commit()

        logger.info("Database restoration complete: restored %d users, %d projects, %d datasets.",
                    user_count, proj_count, ds_count)
    except Exception as e:
        logger.error("Restore failed: %s", e)
        db.rollback()
        sys.exit(1)
    finally:
        db.close()

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python db_restore.py <path_to_backup.json>")
        sys.exit(1)
    restore_backup(sys.argv[1])
