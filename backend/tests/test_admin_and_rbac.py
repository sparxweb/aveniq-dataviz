"""
Test Suite: Admin Observability, RBAC Authorization & Form Handling
A&W Pvt. Ltd.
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

class TestAdminAndRBAC(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        init_db()

    def setUp(self):
        self.db = SessionLocal()
        
        # Create standard user
        self.std_user_email = f"std_user_{uuid.uuid4().hex[:6]}@example.com"
        self.std_user = User(
            id=f"user_std_{uuid.uuid4().hex[:6]}",
            email=self.std_user_email,
            name="Standard User",
            role="Standard User",
            password_hash=get_password_hash("StandardPass123!"),
            verified=True,
            is_active=True,
        )
        self.db.add(self.std_user)

        # Create admin user
        self.admin_user_email = f"admin_{uuid.uuid4().hex[:6]}@example.com"
        self.admin_user = User(
            id=f"user_admin_{uuid.uuid4().hex[:6]}",
            email=self.admin_user_email,
            name="Admin User",
            role="Administrator",
            password_hash=get_password_hash("AdminPass123!"),
            verified=True,
            is_active=True,
        )
        self.db.add(self.admin_user)
        self.db.commit()

        self.std_token = create_access_token(data={"sub": self.std_user.id, "email": self.std_user.email, "role": "Standard User"})
        self.admin_token = create_access_token(data={"sub": self.admin_user.id, "email": self.admin_user.email, "role": "Administrator"})

    def tearDown(self):
        self.db.delete(self.std_user)
        self.db.delete(self.admin_user)
        self.db.commit()
        self.db.close()

    def test_admin_route_forbidden_for_standard_user(self):
        """Ensure standard users receive 403 Forbidden when accessing admin endpoints."""
        res = client.get(
            "/api/v1/admin/overview",
            headers={"Authorization": f"Bearer {self.std_token}"}
        )
        self.assertEqual(res.status_code, 403)
        self.assertIn("Administrative privileges required", res.json().get("detail", ""))

    def test_admin_route_success_for_admin_user(self):
        """Ensure administrators can fetch operational telemetry."""
        res = client.get(
            "/api/v1/admin/overview",
            headers={"Authorization": f"Bearer {self.admin_token}"}
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("telemetry", data)
        self.assertIn("system_health", data)
        self.assertGreaterEqual(data["telemetry"]["total_users"], 2)

    def test_admin_role_update(self):
        """Ensure admin can update another user's role."""
        res = client.patch(
            f"/api/v1/admin/users/{self.std_user.id}/role",
            headers={"Authorization": f"Bearer {self.admin_token}"},
            json={"role": "Editor"}
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["new_role"], "Editor")

        # Verify DB
        self.db.expire_all()
        updated = self.db.query(User).filter(User.id == self.std_user.id).first()
        self.assertEqual(updated.role, "Editor")

    def test_feedback_form_persistence(self):
        """Verify feedback form stores record in FeedbackSubmission table."""
        payload = {
            "user_name": "Valued Tester",
            "user_email": "feedback.tester@example.com",
            "rating": 5,
            "category": "Usability",
            "feedback_text": "The automated statistical engine and charts are remarkably clear!",
        }
        res = client.post("/api/v1/forms/feedback", json=payload)
        self.assertEqual(res.status_code, 200)

        # Verify in database
        fb = self.db.query(FeedbackSubmission).filter(FeedbackSubmission.user_email == "feedback.tester@example.com").first()
        self.assertIsNotNone(fb)
        self.assertEqual(fb.rating, 5)
        self.assertEqual(fb.category, "Usability")

        # Cleanup
        self.db.delete(fb)
        self.db.commit()

if __name__ == "__main__":
    unittest.main()
