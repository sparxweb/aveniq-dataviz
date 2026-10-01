"""
Test Suite: Authorization, Tenant Isolation & IDOR Protection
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

class TestAuthorizationAndIDOR(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        init_db()

    def setUp(self):
        self.db = SessionLocal()

        # Clean existing test users & projects
        self.db.query(Project).filter(Project.user_id.in_(["user_tenant_A", "user_tenant_B"])).delete(synchronize_session=False)
        self.db.query(User).filter(User.id.in_(["user_tenant_A", "user_tenant_B"])).delete(synchronize_session=False)
        self.db.commit()

        # Create User A
        self.user_a = User(
            id="user_tenant_A",
            email="tenant_a@example.com",
            name="Tenant User A",
            password_hash=get_password_hash("PassA12345!"),
            verified=True,
            is_active=True,
        )
        self.db.add(self.user_a)

        # Create User B
        self.user_b = User(
            id="user_tenant_B",
            email="tenant_b@example.com",
            name="Tenant User B",
            password_hash=get_password_hash("PassB12345!"),
            verified=True,
            is_active=True,
        )
        self.db.add(self.user_b)
        self.db.commit()

        self.token_a = create_access_token(data={"sub": self.user_a.id, "email": self.user_a.email})
        self.token_b = create_access_token(data={"sub": self.user_b.id, "email": self.user_b.email})

    def tearDown(self):
        self.db.close()

    def test_tenant_isolation_and_idor_protection(self):
        """Ensure User B cannot access, modify, or delete User A's projects."""
        # 1. User A creates a project
        create_res = client.post(
            "/api/v1/projects",
            headers={"Authorization": f"Bearer {self.token_a}"},
            json={"name": "Confidential Project A"},
        )
        self.assertEqual(create_res.status_code, 201, msg=create_res.text)
        project_a_id = create_res.json()["id"]

        # 2. User A can retrieve project
        get_res_a = client.get(
            f"/api/v1/projects/{project_a_id}",
            headers={"Authorization": f"Bearer {self.token_a}"},
        )
        self.assertEqual(get_res_a.status_code, 200)

        # 3. IDOR Attack: User B tries to read User A's project -> 403 Forbidden
        get_res_b = client.get(
            f"/api/v1/projects/{project_a_id}",
            headers={"Authorization": f"Bearer {self.token_b}"},
        )
        self.assertEqual(get_res_b.status_code, 403)

        # 4. IDOR Attack: User B tries to update User A's project -> 403 Forbidden
        patch_res_b = client.patch(
            f"/api/v1/projects/{project_a_id}",
            headers={"Authorization": f"Bearer {self.token_b}"},
            json={"name": "Hacked by User B"},
        )
        self.assertEqual(patch_res_b.status_code, 403)

        # 5. IDOR Attack: User B tries to delete User A's project -> 403 Forbidden
        del_res_b = client.delete(
            f"/api/v1/projects/{project_a_id}",
            headers={"Authorization": f"Bearer {self.token_b}"},
        )
        self.assertEqual(del_res_b.status_code, 403)

        # 6. User A's project list only contains User A's projects
        list_res_a = client.get("/api/v1/projects", headers={"Authorization": f"Bearer {self.token_a}"})
        self.assertEqual(list_res_a.status_code, 200)
        user_a_projects = list_res_a.json()
        self.assertEqual(len(user_a_projects), 1)
        self.assertEqual(user_a_projects[0]["id"], project_a_id)

        # 7. User B's project list does NOT contain User A's projects
        list_res_b = client.get("/api/v1/projects", headers={"Authorization": f"Bearer {self.token_b}"})
        self.assertEqual(list_res_b.status_code, 200)
        user_b_projects = list_res_b.json()
        self.assertEqual(len(user_b_projects), 0)

if __name__ == "__main__":
    unittest.main()
