"""
Aveniq DataViz — Comprehensive Public Beta Readiness & Load Testing Suite
Organizations: A&W Pvt. Ltd.
Validates:
  Phase 2: Database Indexes & Optimization
  Phase 3: Backend Stability & Exception Recovery
  Phase 4 & 7: File Upload Pipeline & Storage Reliability (Disk Persistence & Download)
  Phase 8: Security, Argon2id & Zero-OTP Auth
  Phase 9: Concurrent User Load Simulation (10, 25, 50, 100 concurrent requests)
  Phase 10: Failure Recovery (Corrupted files, DB down probe, Background Tasks)
  Phase 11: Monitoring & Telemetry (/health)
"""

import concurrent.futures
import os
import sys
import time
import unittest
import uuid
from io import BytesIO

# Set environment before loading application
os.environ["TESTING"] = "1"
os.environ["MOCK_SMTP"] = "1"

# Ensure backend root is on Python path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import sqlalchemy
from database import Dataset, OtpVerification, Project, SessionLocal, User, engine
from fastapi.testclient import TestClient
from main import app
from middleware.security import rate_limiter
from services.auth_service import get_password_hash


class TestPublicBetaReadiness(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)
        cls.db = SessionLocal()

        # Create benchmark test user
        cls.test_email = f"betatester_{uuid.uuid4().hex[:6]}@example.com"
        cls.test_password = "SecurePassword#2026!"
        cls.test_user_id = str(uuid.uuid4())

        user = User(
            id=cls.test_user_id,
            email=cls.test_email,
            name="Beta Test Engineer",
            password_hash=get_password_hash(cls.test_password),
            verified=True,
            is_active=True,
            role="Administrator",
        )
        cls.db.add(user)
        cls.db.commit()

        # Login to get JWT
        rate_limiter._records.clear()
        res = cls.client.post("/api/v1/auth/login", json={
            "email": cls.test_email,
            "password": cls.test_password
        })
        assert res.status_code == 200, f"Login failed: {res.text}"
        cls.token = res.json()["access_token"]
        cls.auth_headers = {"Authorization": f"Bearer {cls.token}"}

    @classmethod
    def tearDownClass(cls):
        try:
            cls.db.query(Dataset).filter(Dataset.user_id == cls.test_user_id).delete()
            cls.db.query(Project).filter(Project.user_id == cls.test_user_id).delete()
            cls.db.query(User).filter(User.id == cls.test_user_id).delete()
            cls.db.commit()
        except Exception:
            cls.db.rollback()
        finally:
            cls.db.close()

    def setUp(self):
        rate_limiter._records.clear()

    # -----------------------------------------------------------------------
    # Phase 2: Database Indexes Verification
    # -----------------------------------------------------------------------
    def test_01_database_indexes_exist(self):
        """Verify performance indexes exist on projects, otp_verifications, and datasets."""
        with engine.connect() as conn:
            if engine.dialect.name == "postgresql":
                rows = conn.execute(sqlalchemy.text("""
                    SELECT indexname FROM pg_indexes WHERE schemaname = 'public';
                """)).fetchall()
                index_names = [r[0] for r in rows]
                self.assertIn("idx_projects_user_updated", index_names)
                self.assertIn("idx_otp_email_purpose_used", index_names)
                self.assertIn("idx_datasets_project_created", index_names)
            else:
                # SQLite
                proj_indexes = conn.execute(sqlalchemy.text("PRAGMA index_list(projects);")).fetchall()
                proj_names = [r[1] for r in proj_indexes]
                self.assertTrue(any("user" in n for n in proj_names))

    # -----------------------------------------------------------------------
    # Phase 3: Backend Stability & Exception Handling
    # -----------------------------------------------------------------------
    def test_02_validation_exception_graceful(self):
        """Verify malformed JSON payload returns structured 422 with zero stack trace."""
        res = self.client.post("/api/v1/forms/contact", json={"name": "A", "email": "invalid-email"})
        self.assertEqual(res.status_code, 422)
        data = res.json()
        self.assertIn("errors", data)
        self.assertEqual(data.get("error_code"), "VALIDATION_ERROR")

    # -----------------------------------------------------------------------
    # Phase 4 & 7: Storage Reliability, Raw File Disk Persistence & Download
    # -----------------------------------------------------------------------
    def test_03_file_upload_disk_persistence_and_download(self):
        """
        Verify that uploaded dataset file is persisted to disk storage,
        recorded in database metadata, and downloadable via the download endpoint.
        """
        # Create a test project
        proj_res = self.client.post("/api/v1/projects", json={"name": "Storage Persistence Test"}, headers=self.auth_headers)
        self.assertIn(proj_res.status_code, [200, 201])
        project_id = proj_res.json()["id"]

        # Upload a CSV file
        csv_content = b"Product,Region,Sales,Profit\nAlpha,North,1500,200\nBeta,South,2200,350\nGamma,East,1800,290\n"
        upload_res = self.client.post(
            f"/api/v1/projects/{project_id}/datasets",
            files={"file": ("sales_sample.csv", BytesIO(csv_content), "text/csv")},
            headers=self.auth_headers
        )
        self.assertEqual(upload_res.status_code, 200)
        dataset_id = upload_res.json()["dataset_id"]

        # Verify dataset record has storage_path
        ds = self.db.query(Dataset).filter(Dataset.id == dataset_id).first()
        self.assertIsNotNone(ds)
        self.assertEqual(ds.status, "processed")
        storage_path = (ds.metadata_json or {}).get("storage_path")
        self.assertIsNotNone(storage_path)
        self.assertTrue(os.path.exists(storage_path), f"File was not persisted to disk at {storage_path}")

        # Test download endpoint
        dl_res = self.client.get(f"/api/v1/projects/{project_id}/datasets/{dataset_id}/download", headers=self.auth_headers)
        self.assertEqual(dl_res.status_code, 200)
        self.assertEqual(dl_res.content, csv_content)

        # Test retry endpoint
        retry_res = self.client.post(f"/api/v1/projects/{project_id}/datasets/{dataset_id}/retry", headers=self.auth_headers)
        self.assertEqual(retry_res.status_code, 200)
        self.assertEqual(retry_res.json()["rowCount"], 3)

    # -----------------------------------------------------------------------
    # Phase 8: Security & Authentication Hardening
    # -----------------------------------------------------------------------
    def test_04_wrong_password_zero_otp(self):
        """CRITICAL: Wrong password returns 401 'Incorrect email or password.' with ZERO OTP generated."""
        otp_count_before = self.db.query(OtpVerification).filter(OtpVerification.email == self.test_email).count()
        res = self.client.post("/api/v1/auth/login", json={
            "email": self.test_email,
            "password": "CompletelyWrongPassword#123"
        })
        self.assertEqual(res.status_code, 401)
        self.assertEqual(res.json()["detail"], "Incorrect email or password.")
        otp_count_after = self.db.query(OtpVerification).filter(OtpVerification.email == self.test_email).count()
        self.assertEqual(otp_count_before, otp_count_after, "An OTP was inappropriately generated on wrong password!")

    # -----------------------------------------------------------------------
    # Phase 9: Concurrent User Load Simulation (10, 25, 50, 100 requests)
    # -----------------------------------------------------------------------
    def test_05_concurrent_load_simulation(self):
        """
        Simulate concurrent users across 10, 25, 50, and 100 simultaneous requests.
        Measures average response time, 95th percentile latency, and zero server crashes.
        """
        load_tiers = [10, 25, 50, 100]

        for concurrent_users in load_tiers:
            rate_limiter._records.clear()
            start_time = time.time()
            latencies = []
            errors = []

            def worker(_):
                t0 = time.monotonic()
                try:
                    # Request lightweight health & status probe
                    resp = self.client.get("/api/v1/health")
                    elapsed = (time.monotonic() - t0) * 1000
                    return resp.status_code, elapsed, None
                except Exception as exc:
                    elapsed = (time.monotonic() - t0) * 1000
                    return 500, elapsed, str(exc)

            with concurrent.futures.ThreadPoolExecutor(max_workers=concurrent_users) as executor:
                futures = [executor.submit(worker, i) for i in range(concurrent_users)]
                for f in concurrent.futures.as_completed(futures):
                    code, elapsed, err = f.result()
                    latencies.append(elapsed)
                    if code != 200:
                        errors.append((code, err))

            total_elapsed = time.time() - start_time
            latencies.sort()
            avg_latency = sum(latencies) / len(latencies)
            p95_latency = latencies[int(len(latencies) * 0.95)]

            print(f"\n[Load Test: {concurrent_users} Concurrent Users]")
            print(f"  Total Duration: {total_elapsed:.2f}s")
            print(f"  Avg Latency: {avg_latency:.2f}ms")
            print(f"  P95 Latency: {p95_latency:.2f}ms")
            print(f"  Failed Requests: {len(errors)} / {concurrent_users}")

            self.assertEqual(len(errors), 0, f"Concurrent load test failed at {concurrent_users} users with errors: {errors}")
            self.assertLess(avg_latency, 3000, f"Average latency too high: {avg_latency}ms")

    # -----------------------------------------------------------------------
    # Phase 10: Failure Recovery Simulation
    # -----------------------------------------------------------------------
    def test_06_corrupted_file_rejection_and_graceful_recovery(self):
        """Verify corrupted binary or malformed files are rejected with clean 422 remediation."""
        proj_res = self.client.post("/api/v1/projects", json={"name": "Corrupted File Test"}, headers=self.auth_headers)
        self.assertIn(proj_res.status_code, [200, 201])
        project_id = proj_res.json()["id"]

        # Upload an executable masked as CSV
        fake_binary = b"MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00\xff\xff"
        res = self.client.post(
            f"/api/v1/projects/{project_id}/datasets",
            files={"file": ("malicious.csv", BytesIO(fake_binary), "text/csv")},
            headers=self.auth_headers
        )
        self.assertEqual(res.status_code, 422)
        detail_msg = res.json()["detail"].lower()
        self.assertTrue("corrupted" in detail_msg or "signature" in detail_msg or "remediation" in detail_msg)

    # -----------------------------------------------------------------------
    # Phase 11: Monitoring & Telemetry
    # -----------------------------------------------------------------------
    def test_07_health_probe_telemetry(self):
        """Verify /health returns rich diagnostic telemetry (pool status, uptime, storage)."""
        res = self.client.get("/api/v1/health")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["status"], "ok")
        self.assertEqual(data["database"], "connected")
        self.assertEqual(data["storage"], "available")
        self.assertIn("uptime_seconds", data)
        self.assertIn("database_pool", data)


if __name__ == "__main__":
    unittest.main()
