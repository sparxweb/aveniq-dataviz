"""
Test Suite: System Integration, Health Probes, Tracing & API Contracts
A&W Pvt. Ltd. - Aveniq DataViz Platform
"""

import os
import sys
import unittest
import uuid

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from database import FeedbackSubmission, SessionLocal, User, init_db
from fastapi.testclient import TestClient
from main import app
from services.auth_service import create_access_token, get_password_hash

client = TestClient(app)

class TestSystemIntegration(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        init_db()

    def setUp(self):
        self.db = SessionLocal()
        
        # Create standard user
        self.target_user_email = f"target_{uuid.uuid4().hex[:6]}@example.com"
        self.target_user = User(
            id=f"user_tgt_{uuid.uuid4().hex[:6]}",
            email=self.target_user_email,
            name="Target User",
            role="Viewer",
            password_hash=get_password_hash("Pass123!"),
            verified=True,
            is_active=True,
        )
        self.db.add(self.target_user)

        # Create admin user
        self.admin_user_email = f"admin_int_{uuid.uuid4().hex[:6]}@example.com"
        self.admin_user = User(
            id=f"user_adm_{uuid.uuid4().hex[:6]}",
            email=self.admin_user_email,
            name="Admin Integration",
            role="Administrator",
            password_hash=get_password_hash("AdminPass123!"),
            verified=True,
            is_active=True,
        )
        self.db.add(self.admin_user)
        self.db.commit()

        self.admin_token = create_access_token(data={"sub": self.admin_user.id, "email": self.admin_user.email, "role": "Administrator"})

    def tearDown(self):
        # Clean up database entities
        try:
            self.db.query(FeedbackSubmission).filter(FeedbackSubmission.user_email.in_([
                "test_compat_1@example.com", "test_compat_2@example.com"
            ])).delete(synchronize_session=False)
            
            u1 = self.db.query(User).filter(User.id == self.target_user.id).first()
            if u1:
                self.db.delete(u1)
            u2 = self.db.query(User).filter(User.id == self.admin_user.id).first()
            if u2:
                self.db.delete(u2)
            self.db.commit()
        except Exception:
            self.db.rollback()
        finally:
            self.db.close()

    def test_health_and_status_endpoints(self):
        """Verify root and prefixed health/status probes return 200 OK and valid health telemetry."""
        for ep in ["/health", "/api/v1/health"]:
            res = client.get(ep)
            self.assertEqual(res.status_code, 200, f"Endpoint {ep} failed with {res.status_code}")
            data = res.json()
            self.assertEqual(data.get("status"), "ok")
            self.assertEqual(data.get("database"), "connected")
            self.assertEqual(data.get("storage"), "available")

        for ep in ["/status", "/api/v1/status"]:
            res = client.get(ep)
            self.assertEqual(res.status_code, 200, f"Endpoint {ep} failed with {res.status_code}")
            data = res.json()
            self.assertEqual(data.get("status"), "running")

    def test_request_id_tracing_middleware(self):
        """Verify X-Request-ID header is generated or preserved across all requests."""
        # Auto-generated Request-ID
        res1 = client.get("/health")
        self.assertIn("x-request-id", res1.headers)
        self.assertTrue(len(res1.headers["x-request-id"]) > 0)

        # Injected Request-ID preservation
        custom_id = f"req-{uuid.uuid4()}"
        res2 = client.get("/health", headers={"X-Request-ID": custom_id})
        self.assertEqual(res2.headers.get("x-request-id"), custom_id)

    def test_admin_role_update_query_and_body_compatibility(self):
        """Verify PATCH /api/v1/admin/users/{id}/role accepts role via both query string and JSON body."""
        headers = {"Authorization": f"Bearer {self.admin_token}"}

        # 1. Update via query parameter (?role=Editor)
        res_query = client.patch(
            f"/api/v1/admin/users/{self.target_user.id}/role?role=Editor",
            headers=headers
        )
        self.assertEqual(res_query.status_code, 200, res_query.text)
        self.assertEqual(res_query.json().get("role"), "Editor")

        # 2. Update via JSON body ({"role": "Administrator"})
        res_body = client.patch(
            f"/api/v1/admin/users/{self.target_user.id}/role",
            headers=headers,
            json={"role": "Administrator"}
        )
        self.assertEqual(res_body.status_code, 200, res_body.text)
        self.assertEqual(res_body.json().get("role"), "Administrator")

    def test_feedback_submission_schema_compatibility(self):
        """Verify POST /api/v1/forms/feedback accepts both frontend naming conventions."""
        # 1. Using user_name, user_email, feedback_text
        payload1 = {
            "user_name": "Compat User 1",
            "user_email": "test_compat_1@example.com",
            "feedback_text": "Testing backend compatibility 1",
            "rating": 5,
            "category": "General",
        }
        res1 = client.post("/api/v1/forms/feedback", json=payload1)
        self.assertEqual(res1.status_code, 200, res1.text)
        self.assertTrue(res1.json().get("success"))

        # 2. Using name, email, message (frontend React form convention)
        payload2 = {
            "name": "Compat User 2",
            "email": "test_compat_2@example.com",
            "message": "Testing frontend compatibility 2",
            "rating": 4,
            "category": "Bug Report",
        }
        res2 = client.post("/api/v1/forms/feedback", json=payload2)
        self.assertEqual(res2.status_code, 200, res2.text)
        self.assertTrue(res2.json().get("success"))


if __name__ == "__main__":
    unittest.main()
