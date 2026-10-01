"""
Test Suite: Privacy Compliance (GDPR/CCPA Data Export & Account Deletion)
"""

import os
import sys
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from database import Project, SessionLocal, User, init_db
from fastapi.testclient import TestClient
from main import app
from services.auth_service import create_access_token, get_password_hash

client = TestClient(app)

class TestPrivacyAndPersistence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        init_db()

    def setUp(self):
        self.db = SessionLocal()

        # Clean prior test user
        self.db.query(Project).filter(Project.user_id == "user_gdpr_test").delete(synchronize_session=False)
        self.db.query(User).filter(User.id == "user_gdpr_test").delete(synchronize_session=False)
        self.db.commit()

        # Create GDPR test user
        self.user = User(
            id="user_gdpr_test",
            email="gdpr_compliance@example.com",
            name="GDPR Subject User",
            password_hash=get_password_hash("GdprPass123!"),
            verified=True,
            is_active=True,
            company="Aveniq Privacy Corp",
            country="DE",
        )
        self.db.add(self.user)
        self.db.commit()

        self.token = create_access_token(data={"sub": self.user.id, "email": self.user.email})

    def tearDown(self):
        self.db.close()

    def test_gdpr_data_export_and_cascade_deletion(self):
        """Verify data export format and cascading deletion of user account and associated projects."""
        # 1. Create a project for user
        create_res = client.post(
            "/api/v1/projects",
            headers={"Authorization": f"Bearer {self.token}"},
            json={"name": "GDPR Private Project"},
        )
        self.assertEqual(create_res.status_code, 201)
        project_id = create_res.json()["id"]

        # 2. Export user data (Right to Data Portability)
        export_res = client.get(
            "/api/v1/auth/export-data",
            headers={"Authorization": f"Bearer {self.token}"},
        )
        self.assertEqual(export_res.status_code, 200, msg=export_res.text)
        export_data = export_res.json()

        self.assertIn("user_profile", export_data)
        self.assertEqual(export_data["user_profile"]["email"], "gdpr_compliance@example.com")
        self.assertEqual(export_data["user_profile"]["country"], "DE")
        self.assertIn("projects", export_data)
        self.assertEqual(len(export_data["projects"]), 1)
        self.assertEqual(export_data["projects"][0]["name"], "GDPR Private Project")

        # 3. GDPR Account Deletion (Right to Erasure)
        del_res = client.delete(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {self.token}"},
        )
        self.assertEqual(del_res.status_code, 200, msg=del_res.text)
        self.assertTrue(del_res.json()["success"])

        # 4. Verify user and projects are completely removed from database
        user_in_db = self.db.query(User).filter(User.id == "user_gdpr_test").first()
        self.assertIsNone(user_in_db)

        project_in_db = self.db.query(Project).filter(Project.id == project_id).first()
        self.assertIsNone(project_in_db)

        # 5. Token is now invalid (User deleted)
        me_res = client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {self.token}"},
        )
        self.assertEqual(me_res.status_code, 401)

if __name__ == "__main__":
    unittest.main()
