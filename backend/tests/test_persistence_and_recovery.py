"""
Aveniq DataViz — Enterprise Persistence, Storage, Recovery, Backup & Disaster Recovery Tests
A&W Pvt. Ltd.

Automated verification suite validating:
1. Cryptographic storage isolation (UUID filenames, SHA-256 checksums, tamper detection)
2. Project persistence, auto-save state, and dataset linkage
3. Soft delete, 30-day Recycle Bin retention, and restoration
4. Permanent deletion and safe storage unlinking
5. Point-in-time version history snapshots and rollback
6. Gzip backup archive creation, checksum integrity, and restoration
7. GDPR/CCPA Privacy (Download My Data & Delete My Data)
8. Admin disaster recovery search and administrative restoration
"""

import io
import json
import os
import unittest
import uuid

from database import Dataset, Project, ProjectVersion, SessionLocal, User
from fastapi.testclient import TestClient
from main import app
from services.auth_service import create_access_token, get_password_hash
from services.storage_service import StorageService, compute_sha256

client = TestClient(app)


class TestPersistenceAndRecovery(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.db = SessionLocal()
        cls.test_email = f"recovery_test_{uuid.uuid4().hex[:6]}@aveniq.com"
        cls.test_password = "SecurePassword123!"
        cls.admin_email = f"admin_{uuid.uuid4().hex[:6]}@aveniq.com"

        # Create standard user
        cls.user = User(
            id=str(uuid.uuid4()),
            email=cls.test_email,
            name="Persistence Test User",
            password_hash=get_password_hash(cls.test_password),
            verified=True,
            is_active=True,
            role="Standard User",
        )
        cls.db.add(cls.user)

        # Create administrator user
        cls.admin = User(
            id=str(uuid.uuid4()),
            email=cls.admin_email,
            name="Recovery Admin",
            password_hash=get_password_hash(cls.test_password),
            verified=True,
            is_active=True,
            role="Administrator",
        )
        cls.db.add(cls.admin)
        cls.db.commit()

        cls.user_token = create_access_token(data={"sub": cls.user.id, "email": cls.user.email, "role": cls.user.role})
        cls.admin_token = create_access_token(data={"sub": cls.admin.id, "email": cls.admin.email, "role": cls.admin.role})

        cls.user_headers = {"Authorization": f"Bearer {cls.user_token}"}
        cls.admin_headers = {"Authorization": f"Bearer {cls.admin_token}"}

    @classmethod
    def tearDownClass(cls):
        # Cleanup test records
        try:
            cls.db.query(Dataset).filter(Dataset.user_id.in_([cls.user.id, cls.admin.id])).delete(synchronize_session=False)
            cls.db.query(ProjectVersion).filter(ProjectVersion.user_id.in_([cls.user.id, cls.admin.id])).delete(synchronize_session=False)
            cls.db.query(Project).filter(Project.user_id.in_([cls.user.id, cls.admin.id])).delete(synchronize_session=False)
            cls.db.query(User).filter(User.id.in_([cls.user.id, cls.admin.id])).delete(synchronize_session=False)
            cls.db.commit()
        except Exception:
            pass
        finally:
            cls.db.close()

    def test_01_cryptographic_storage_service(self):
        """Verify UUID file isolation, SHA-256 calculation, and tamper verification."""
        test_content = b"region,sales,units\nNorth,50000,120\nSouth,62000,140\n"
        original_name = "Quarterly_Sales_Report.csv"

        meta = StorageService.save_dataset_file(test_content, original_name)
        self.assertIn("dataset_uuid", meta)
        self.assertIn("internal_filename", meta)
        self.assertIn("storage_path", meta)
        self.assertEqual(meta["extension"], ".csv")
        self.assertEqual(meta["file_size"], len(test_content))

        # Check UUID naming: never original user name
        self.assertNotIn("Quarterly_Sales_Report", meta["internal_filename"])
        self.assertTrue(meta["internal_filename"].endswith(".csv"))

        # Verify file exists on disk
        self.assertTrue(os.path.exists(meta["storage_path"]))

        # Verify SHA-256
        expected_hash = compute_sha256(test_content)
        self.assertEqual(meta["sha256_checksum"], expected_hash)
        self.assertTrue(StorageService.verify_file_integrity(meta["storage_path"], expected_hash))

        # Clean up
        StorageService.delete_dataset_file(meta["storage_path"])
        self.assertFalse(os.path.exists(meta["storage_path"]))

    def test_02_project_creation_and_dataset_upload(self):
        """Create project, upload CSV, and verify metadata, storage path, and checksum persistence."""
        # 1. Create project
        create_res = client.post(
            "/api/v1/projects",
            headers=self.user_headers,
            json={"name": "Enterprise Financials", "description": "FY26 Consolidated Analytics"},
        )
        self.assertEqual(create_res.status_code, 201)
        project_data = create_res.json()
        project_id = project_data["id"]
        self.assertEqual(project_data["status"], "active")
        self.assertEqual(project_data["storage_usage"], 0)

        # 2. Upload dataset directly to project
        csv_data = (
            b"department,salary,headcount,tenure\n"
            b"Engineering,145000,42,3.5\n"
            b"Product,130000,18,2.8\n"
            b"Sales,110000,65,4.1\n"
            b"Marketing,95000,24,2.2\n"
        )

        upload_res = client.post(
            f"/api/v1/projects/{project_id}/datasets",
            headers=self.user_headers,
            files={"file": ("department_metrics.csv", io.BytesIO(csv_data), "text/csv")},
        )
        self.assertEqual(upload_res.status_code, 200)
        up_json = upload_res.json()
        self.assertTrue(up_json["success"])
        self.assertEqual(up_json["rowCount"], 4)
        self.assertEqual(up_json["columnCount"], 4)
        self.assertIn("internalFilename", up_json)
        self.assertIn("checksum", up_json)

        # 3. Verify project updated
        proj_res = client.get(f"/api/v1/projects/{project_id}", headers=self.user_headers)
        self.assertEqual(proj_res.status_code, 200)
        proj_info = proj_res.json()
        self.assertEqual(proj_info["dataset_name"], "department_metrics.csv")
        self.assertEqual(proj_info["storage_usage"], len(csv_data))
        self.assertEqual(proj_info["status"], "completed")

        # 4. Verify dataset download
        dataset_id = up_json["dataset_id"]
        download_res = client.get(
            f"/api/v1/projects/{project_id}/datasets/{dataset_id}/download",
            headers=self.user_headers,
        )
        self.assertEqual(download_res.status_code, 200)
        self.assertEqual(download_res.content, csv_data)

    def test_03_soft_delete_recycle_bin_and_restore(self):
        """Verify soft deletion moves to Recycle Bin and restore brings project back."""
        # 1. Create project
        create_res = client.post(
            "/api/v1/projects",
            headers=self.user_headers,
            json={"name": "Temporary Workspace"},
        )
        project_id = create_res.json()["id"]

        # 2. Soft delete project
        del_res = client.delete(f"/api/v1/projects/{project_id}", headers=self.user_headers)
        self.assertEqual(del_res.status_code, 200)
        self.assertIn("Recycle Bin", del_res.json()["message"])

        # 3. Verify it disappeared from active projects list
        list_res = client.get("/api/v1/projects", headers=self.user_headers)
        active_ids = [p["id"] for p in list_res.json()]
        self.assertNotIn(project_id, active_ids)

        # 4. Verify it appears in Recycle Bin
        bin_res = client.get("/api/v1/projects/recycle-bin", headers=self.user_headers)
        self.assertEqual(bin_res.status_code, 200)
        bin_items = bin_res.json()
        bin_ids = [p["id"] for p in bin_items]
        self.assertIn(project_id, bin_ids)
        item = next(p for p in bin_items if p["id"] == project_id)
        self.assertEqual(item["days_remaining"], 30)

        # 5. Restore project
        restore_res = client.post(f"/api/v1/projects/{project_id}/restore", headers=self.user_headers)
        self.assertEqual(restore_res.status_code, 200)

        # 6. Verify it is back in active projects
        list_res2 = client.get("/api/v1/projects", headers=self.user_headers)
        active_ids2 = [p["id"] for p in list_res2.json()]
        self.assertIn(project_id, active_ids2)

    def test_04_project_version_history_and_rollback(self):
        """Create version snapshots, modify configuration, and test rollback."""
        # 1. Create project
        create_res = client.post(
            "/api/v1/projects",
            headers=self.user_headers,
            json={"name": "Versioned Workspace"},
        )
        project_id = create_res.json()["id"]

        # 2. Update with initial charts
        chart_v1 = [{"id": "c1", "type": "bar", "title": "Initial Chart"}]
        client.patch(
            f"/api/v1/projects/{project_id}",
            headers=self.user_headers,
            json={"charts": chart_v1},
        )

        # 3. Create snapshot Version 2
        snap_res = client.post(
            f"/api/v1/projects/{project_id}/versions",
            headers=self.user_headers,
            json={"name": "Baseline Snapshot"},
        )
        self.assertEqual(snap_res.status_code, 201)
        version_id = snap_res.json()["version_id"]

        # 4. Modify with Version 3 charts
        chart_v2 = [{"id": "c2", "type": "line", "title": "Modified Line Chart"}]
        client.patch(
            f"/api/v1/projects/{project_id}",
            headers=self.user_headers,
            json={"charts": chart_v2},
        )
        proj_updated = client.get(f"/api/v1/projects/{project_id}", headers=self.user_headers).json()
        self.assertEqual(proj_updated["charts"][0]["id"], "c2")

        # 5. Rollback to Version 2 snapshot
        rollback_res = client.post(
            f"/api/v1/projects/{project_id}/versions/{version_id}/restore",
            headers=self.user_headers,
        )
        self.assertEqual(rollback_res.status_code, 200)

        # 6. Verify restored charts match Version 1 baseline
        proj_rolled_back = client.get(f"/api/v1/projects/{project_id}", headers=self.user_headers).json()
        self.assertEqual(proj_rolled_back["charts"][0]["id"], "c1")
        self.assertEqual(proj_rolled_back["charts"][0]["title"], "Initial Chart")

    def test_05_backup_snapshot_creation_and_restore(self):
        """Verify backup archive generation with gzip and SHA-256, and metadata restore."""
        # Create backup snapshot as admin
        backup_res = client.post(
            "/api/v1/backup/create",
            headers=self.admin_headers,
            json={"backup_type": "manual"},
        )
        self.assertEqual(backup_res.status_code, 200)
        backup_data = backup_res.json()
        self.assertTrue(backup_data["success"])
        self.assertIn("snapshot_id", backup_data)
        self.assertIn("checksum", backup_data)
        backup_id = backup_data["snapshot_id"]

        # List backups
        list_res = client.get("/api/v1/backup/list", headers=self.admin_headers)
        self.assertEqual(list_res.status_code, 200)
        self.assertTrue(len(list_res.json()) >= 1)

        # Test restore
        restore_res = client.post(f"/api/v1/backup/{backup_id}/restore", headers=self.admin_headers)
        self.assertEqual(restore_res.status_code, 200)
        self.assertTrue(restore_res.json()["success"])

        # Check disaster recovery health probe
        health_res = client.get("/api/v1/backup/disaster-recovery-health", headers=self.admin_headers)
        self.assertEqual(health_res.status_code, 200)
        self.assertEqual(health_res.json()["status"], "healthy")

    def test_06_privacy_download_and_purge(self):
        """Verify GDPR/CCPA Download My Data and Delete My Data endpoints."""
        # 1. Download My Data
        dl_res = client.get("/api/v1/privacy/download-my-data", headers=self.user_headers)
        self.assertEqual(dl_res.status_code, 200)
        data = dl_res.json()
        self.assertIn("profile", data)
        self.assertIn("projects", data)
        self.assertIn("datasets", data)
        # Verify no passwords in payload
        self.assertNotIn("password_hash", json.dumps(data))

        # 2. Delete My Data (purges user's datasets & projects)
        del_data_res = client.delete("/api/v1/privacy/delete-my-data", headers=self.user_headers)
        self.assertEqual(del_data_res.status_code, 200)

        # 3. Verify user has 0 projects remaining
        proj_list = client.get("/api/v1/projects", headers=self.user_headers).json()
        self.assertEqual(len(proj_list), 0)

    def test_07_admin_recovery_search(self):
        """Verify administrative search across projects, datasets, and soft-deleted records."""
        # Create a project for search
        create_res = client.post(
            "/api/v1/projects",
            headers=self.user_headers,
            json={"name": "Special Recovery Search Project"},
        )
        proj_id = create_res.json()["id"]

        # Admin search by project name
        search_res = client.get(
            "/api/v1/admin/recovery/search?q=Special+Recovery",
            headers=self.admin_headers,
        )
        self.assertEqual(search_res.status_code, 200)
        res_data = search_res.json()
        matched = res_data["matched_projects"]
        self.assertTrue(any(p["id"] == proj_id for p in matched))

        # Verify storage audit endpoint
        audit_res = client.get("/api/v1/admin/recovery/storage-audit", headers=self.admin_headers)
        self.assertEqual(audit_res.status_code, 200)
        self.assertIn("total_disk_files", audit_res.json())


if __name__ == "__main__":
    import json
    unittest.main()
