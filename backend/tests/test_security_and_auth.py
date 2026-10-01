"""
Test Suite: Authentication, Token Rotation, Lockout & Security
"""

import os
import sys
import time
import unittest

# Ensure backend root is on sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from database import OtpVerification, SessionLocal, User, init_db
from fastapi.testclient import TestClient
from main import app
from services.auth_service import get_password_hash, validate_password_strength

client = TestClient(app)

class TestSecurityAndAuth(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        init_db()

    def setUp(self):
        self.db = SessionLocal()

    def tearDown(self):
        self.db.close()

    def test_password_strength_validator(self):
        """Verify password complexity requirements."""
        # Too short (<8 chars)
        ok, msg = validate_password_strength("Short1!")
        self.assertFalse(ok)
        self.assertIn("at least 8 characters", msg)

        # No uppercase
        ok, msg = validate_password_strength("weakpassword1!")
        self.assertFalse(ok)
        self.assertIn("uppercase", msg)

        # No digit
        ok, msg = validate_password_strength("NoDigitsPassword!")
        self.assertFalse(ok)
        self.assertIn("number", msg)

        # No special character
        ok, msg = validate_password_strength("ValidPass12345")
        self.assertFalse(ok)
        self.assertIn("special character", msg)

        # Strong password
        ok, msg = validate_password_strength("Str0ngP@ssw0rd!2026")
        self.assertTrue(ok)
        self.assertIsNone(msg)

    def test_registration_and_otp_workflow(self):
        """Test full user registration, dev OTP retrieval, verification, and duplicate check."""
        test_email = "test_audit_user@example.com"
        test_mobile = "+1234567890"

        # Cleanup existing user if any
        self.db.query(OtpVerification).filter(OtpVerification.email == test_email).delete()
        self.db.query(User).filter((User.email == test_email) | (User.mobile == test_mobile)).delete()
        self.db.commit()

        # 1. Register User
        reg_payload = {
            "name": "Audit Test User",
            "email": test_email,
            "mobile": "+1234567890",
            "password": "SecurePassword123!",
            "confirm_password": "SecurePassword123!",
            "company": "A&W Pvt Ltd",
            "country": "US",
        }
        res = client.post("/api/v1/auth/register", json=reg_payload)
        self.assertEqual(res.status_code, 201, msg=res.text)
        data = res.json()
        self.assertTrue(data.get("success"))

        # In dev mode, dev_otp is returned or in DB
        otp_rec = (
            self.db.query(OtpVerification)
            .filter(OtpVerification.email == test_email, OtpVerification.purpose == "email_verification")
            .order_by(OtpVerification.created_at.desc())
            .first()
        )
        self.assertIsNotNone(otp_rec)
        otp_code = otp_rec.otp_code

        # 2. Verify OTP
        verify_res = client.post("/api/v1/auth/verify-otp", json={"email": test_email, "otp": otp_code})
        self.assertEqual(verify_res.status_code, 200, msg=verify_res.text)

        # 3. Verify duplicate registration is blocked with 409
        dup_res = client.post("/api/v1/auth/register", json=reg_payload)
        self.assertEqual(dup_res.status_code, 409)

    def test_login_and_token_rotation(self):
        """Test login, access token validity, refresh token rotation, and logout."""
        test_email = "token_rotation_user@example.com"
        password = "ValidTokenPass123!"

        # Ensure user exists and is verified
        user = self.db.query(User).filter(User.email == test_email).first()
        if not user:
            user = User(
                id="user_token_rot_01",
                email=test_email,
                name="Rotation User",
                password_hash=get_password_hash(password),
                verified=True,
                is_active=True,
            )
            self.db.add(user)
            self.db.commit()

        # 1. Login
        login_res = client.post("/api/v1/auth/login", json={"email": test_email, "password": password})
        self.assertEqual(login_res.status_code, 200, msg=login_res.text)
        tokens = login_res.json()
        access_token = tokens["access_token"]
        refresh_token = tokens["refresh_token"]

        self.assertIsNotNone(access_token)
        self.assertIsNotNone(refresh_token)

        # 2. Access protected endpoint
        me_res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {access_token}"})
        self.assertEqual(me_res.status_code, 200)
        self.assertEqual(me_res.json()["email"], test_email)

        # 3. Rotate Refresh Token
        ref_res = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_token})
        self.assertEqual(ref_res.status_code, 200, msg=ref_res.text)
        new_tokens = ref_res.json()
        new_access_token = new_tokens["access_token"]
        new_refresh_token = new_tokens["refresh_token"]

        self.assertNotEqual(access_token, new_access_token)
        self.assertNotEqual(refresh_token, new_refresh_token)

        # 4. Old refresh token should now be revoked and rejected
        old_ref_res = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_token})
        self.assertEqual(old_ref_res.status_code, 401)

        # 5. Logout
        logout_res = client.post("/api/v1/auth/logout", headers={"Authorization": f"Bearer {new_access_token}"})
        self.assertEqual(logout_res.status_code, 200)

        # 6. Access token after logout should be rejected (revoked)
        me_after_logout = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {new_access_token}"})
        self.assertEqual(me_after_logout.status_code, 401)

    def test_logout_all_devices(self):
        """Test multi-device session invalidation across all tokens."""
        test_email = "multidevice_user@example.com"
        password = "MultiDevicePass123!"

        user = self.db.query(User).filter(User.email == test_email).first()
        if not user:
            user = User(
                id="user_multidev_01",
                email=test_email,
                name="Multi-Device User",
                password_hash=get_password_hash(password),
                verified=True,
                is_active=True,
            )
            self.db.add(user)
            self.db.commit()

        # 1. Device 1 Login
        login_dev1 = client.post("/api/v1/auth/login", json={"email": test_email, "password": password})
        self.assertEqual(login_dev1.status_code, 200)
        token_dev1 = login_dev1.json()["access_token"]

        # 2. Device 2 Login
        login_dev2 = client.post("/api/v1/auth/login", json={"email": test_email, "password": password})
        self.assertEqual(login_dev2.status_code, 200)
        token_dev2 = login_dev2.json()["access_token"]

        # Both tokens are currently valid
        me1 = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_dev1}"})
        self.assertEqual(me1.status_code, 200)
        me2 = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_dev2}"})
        self.assertEqual(me2.status_code, 200)

        # 3. Trigger Logout All Devices from Device 1
        logout_all_res = client.post("/api/v1/auth/logout-all", headers={"Authorization": f"Bearer {token_dev1}"})
        self.assertEqual(logout_all_res.status_code, 200)
        self.assertTrue(logout_all_res.json().get("success"))

        # 4. Device 1 token is now revoked
        me1_after = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_dev1}"})
        self.assertEqual(me1_after.status_code, 401)

        # 5. Device 2 token MUST ALSO be rejected (revoked by logout-all)
        me2_after = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_dev2}"})
        self.assertEqual(me2_after.status_code, 401)

        # 6. Fresh login works with new token
        time.sleep(0.02)
        login_fresh = client.post("/api/v1/auth/login", json={"email": test_email, "password": password})
        self.assertEqual(login_fresh.status_code, 200)
        token_fresh = login_fresh.json()["access_token"]
        me_fresh = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_fresh}"})
        self.assertEqual(me_fresh.status_code, 200)

    def test_refresh_token_preserves_role(self):
        """Ensure token refresh does not reset or drop the user's RBAC role."""
        test_email = "admin_role_refresh@example.com"
        password = "AdminRefreshPass123!"

        user = self.db.query(User).filter(User.email == test_email).first()
        if not user:
            user = User(
                id="user_admin_refresh_01",
                email=test_email,
                name="Admin Refresh User",
                role="Administrator",
                password_hash=get_password_hash(password),
                verified=True,
                is_active=True,
            )
            self.db.add(user)
        else:
            user.role = "Administrator"
        self.db.commit()

        # Login
        login_res = client.post("/api/v1/auth/login", json={"email": test_email, "password": password})
        self.assertEqual(login_res.status_code, 200)
        data = login_res.json()
        refresh_token = data["refresh_token"]

        # Refresh
        ref_res = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_token})
        self.assertEqual(ref_res.status_code, 200)
        new_access_token = ref_res.json()["access_token"]

        # Verify role is preserved on protected admin endpoint
        admin_res = client.get("/api/v1/admin/overview", headers={"Authorization": f"Bearer {new_access_token}"})
        self.assertEqual(admin_res.status_code, 200, msg=admin_res.text)

    def test_password_reset_flow_and_single_use_revocation(self):
        """Ensure forgot-password OTP issues a reset token that cannot be reused after password update."""
        test_email = "reset_token_test@example.com"
        initial_password = "InitialPassword123!"
        new_password = "BrandNewPassword123!"

        user = self.db.query(User).filter(User.email == test_email).first()
        if not user:
            user = User(
                id="user_reset_test_01",
                email=test_email,
                name="Reset Test User",
                password_hash=get_password_hash(initial_password),
                verified=True,
                is_active=True,
            )
            self.db.add(user)
            self.db.commit()

        # 1. Request forgot password
        forgot_res = client.post("/api/v1/auth/forgot-password", json={"email": test_email})
        self.assertEqual(forgot_res.status_code, 200)

        # Retrieve OTP code
        otp_rec = (
            self.db.query(OtpVerification)
            .filter(OtpVerification.email == test_email, OtpVerification.purpose == "password_reset")
            .order_by(OtpVerification.created_at.desc())
            .first()
        )
        self.assertIsNotNone(otp_rec)
        otp_code = otp_rec.otp_code

        # 2. Verify reset OTP
        verify_otp_res = client.post("/api/v1/auth/verify-reset-otp", json={"email": test_email, "otp": otp_code})
        self.assertEqual(verify_otp_res.status_code, 200)
        reset_token = verify_otp_res.json()["reset_token"]
        self.assertIsNotNone(reset_token)

        # 3. Reset password
        reset_res = client.post("/api/v1/auth/reset-password", json={
            "reset_token": reset_token,
            "new_password": new_password,
            "confirm_password": new_password,
        })
        self.assertEqual(reset_res.status_code, 200)
        self.assertTrue(reset_res.json().get("success"))

        # 4. Attempt to reuse SAME reset token must be REJECTED (revoked single-use token)
        reuse_res = client.post("/api/v1/auth/reset-password", json={
            "reset_token": reset_token,
            "new_password": "YetAnotherPassword123!",
            "confirm_password": "YetAnotherPassword123!",
        })
        self.assertEqual(reuse_res.status_code, 401)

        # 5. Login with new password succeeds
        login_res = client.post("/api/v1/auth/login", json={"email": test_email, "password": new_password})
        self.assertEqual(login_res.status_code, 200)

    def test_security_headers_present(self):
        """Ensure OWASP security headers are present on all responses."""
        res = client.get("/health")
        self.assertEqual(res.status_code, 200)
        headers = res.headers
        self.assertEqual(headers.get("x-content-type-options"), "nosniff")
        self.assertEqual(headers.get("x-frame-options"), "DENY")
        self.assertIn("max-age=31536000", headers.get("strict-transport-security", ""))
        self.assertIn("default-src 'self'", headers.get("content-security-policy", ""))

if __name__ == "__main__":
    unittest.main()
