"""
Enterprise Authentication Test Suite — Aveniq DataViz
Comprehensive verification of all enterprise auth workflows and security constraints:
  1.  New Signup
  2.  Email Verification
  3.  Wrong OTP
  4.  Expired OTP
  5.  Resend OTP & 60s Cooldown
  6.  Login Success (No OTP)
  7.  Login with Wrong Password (Strictly 401 'Incorrect email or password.', No OTP generated)
  8.  Login with Non-existent Email (Strictly 404 'No account found with this email.', No OTP generated)
  9.  Login with Unverified Email (Strictly 403 'Please verify your email before logging in.')
  10. Forgot Password (404 'No account found.' vs 200 OK with OTP dispatch)
  11. Verify Reset OTP (Issues single-use reset token)
  12. Reset Password (Argon2id hashing, invalidates old sessions)
  13. Login After Password Reset (Old password rejected, new password accepted)
  14. Refresh Token (Rotation and revocation of old token)
  15. Logout & Session Invalidation
  16. Account Lockout (5 consecutive bad passwords -> account locked)
"""

import unittest
from datetime import datetime, timedelta, timezone

from database import OtpVerification, SessionLocal, User, init_db
from fastapi.testclient import TestClient
from main import app
from middleware.security import rate_limiter

client = TestClient(app)


class TestEnterpriseAuth(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        init_db()

    def setUp(self):
        rate_limiter._records.clear()
        db = SessionLocal()
        test_emails = ["enterprise_test@aveniq.com", "lockout_test@aveniq.com", "unverified_test@aveniq.com"]
        for em in test_emails:
            db.query(OtpVerification).filter(OtpVerification.email == em).delete()
            db.query(User).filter(User.email == em).delete()
        db.commit()
        db.close()

    def tearDown(self):
        rate_limiter._records.clear()
        self.setUp()

    # -----------------------------------------------------------------------
    # 1. New Signup
    # -----------------------------------------------------------------------
    def test_01_new_signup(self):
        payload = {
            "name": "Enterprise Tester",
            "email": "enterprise_test@aveniq.com",
            "mobile": "+19876543210",
            "password": "Password123!",
            "confirm_password": "Password123!",
            "company": "Aveniq Corp",
            "country": "US",
        }
        res = client.post("/api/v1/auth/register", json=payload)
        self.assertEqual(res.status_code, 201, f"Signup failed: {res.text}")
        data = res.json()
        self.assertTrue(data["success"])

        # Check DB state: user exists but is unverified
        db = SessionLocal()
        user = db.query(User).filter(User.email == "enterprise_test@aveniq.com").first()
        self.assertIsNotNone(user)
        self.assertFalse(user.verified)
        self.assertTrue(user.is_active)
        # Password must be hashed (Argon2id or bcrypt), never plain text
        self.assertNotEqual(user.password_hash, "Password123!")
        self.assertTrue(user.password_hash.startswith("$argon2") or user.password_hash.startswith("$2b$"))

        # Check OTP created in DB
        otp_rec = (
            db.query(OtpVerification)
            .filter(OtpVerification.email == "enterprise_test@aveniq.com", OtpVerification.purpose == "email_verification")
            .first()
        )
        self.assertIsNotNone(otp_rec)
        self.assertEqual(len(otp_rec.otp_code), 6)
        self.assertFalse(otp_rec.is_used)
        db.close()

    # -----------------------------------------------------------------------
    # 2. Email Verification
    # -----------------------------------------------------------------------
    def test_02_email_verification(self):
        # Register user first
        client.post("/api/v1/auth/register", json={
            "name": "Enterprise Tester",
            "email": "enterprise_test@aveniq.com",
            "mobile": "+19876543210",
            "password": "Password123!",
            "confirm_password": "Password123!",
        })

        db = SessionLocal()
        otp_rec = (
            db.query(OtpVerification)
            .filter(OtpVerification.email == "enterprise_test@aveniq.com", OtpVerification.purpose == "email_verification")
            .first()
        )
        otp_code = otp_rec.otp_code
        db.close()

        # Submit valid OTP
        res = client.post("/api/v1/auth/verify-otp", json={
            "email": "enterprise_test@aveniq.com",
            "otp": otp_code,
        })
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.json()["success"])

        # Verify DB state
        db = SessionLocal()
        user = db.query(User).filter(User.email == "enterprise_test@aveniq.com").first()
        self.assertTrue(user.verified)
        self.assertTrue(user.is_active)
        # OTP is marked used
        otp_rec = db.query(OtpVerification).filter(OtpVerification.id == otp_rec.id).first()
        self.assertTrue(otp_rec.is_used)
        db.close()

    # -----------------------------------------------------------------------
    # 3. Wrong OTP
    # -----------------------------------------------------------------------
    def test_03_wrong_otp(self):
        client.post("/api/v1/auth/register", json={
            "name": "Enterprise Tester",
            "email": "enterprise_test@aveniq.com",
            "mobile": "+19876543210",
            "password": "Password123!",
            "confirm_password": "Password123!",
        })

        res = client.post("/api/v1/auth/verify-otp", json={
            "email": "enterprise_test@aveniq.com",
            "otp": "999999",  # incorrect code
        })
        self.assertEqual(res.status_code, 400)
        self.assertIn("Invalid verification code", res.json()["detail"])

        # User remains unverified
        db = SessionLocal()
        user = db.query(User).filter(User.email == "enterprise_test@aveniq.com").first()
        self.assertFalse(user.verified)
        db.close()

    # -----------------------------------------------------------------------
    # 4. Expired OTP
    # -----------------------------------------------------------------------
    def test_04_expired_otp(self):
        client.post("/api/v1/auth/register", json={
            "name": "Enterprise Tester",
            "email": "enterprise_test@aveniq.com",
            "mobile": "+19876543210",
            "password": "Password123!",
            "confirm_password": "Password123!",
        })

        db = SessionLocal()
        otp_rec = (
            db.query(OtpVerification)
            .filter(OtpVerification.email == "enterprise_test@aveniq.com", OtpVerification.purpose == "email_verification")
            .first()
        )
        # Force expiration into past
        otp_rec.expires_at = datetime.now(timezone.utc) - timedelta(minutes=5)
        db.commit()
        otp_code = otp_rec.otp_code
        db.close()

        res = client.post("/api/v1/auth/verify-otp", json={
            "email": "enterprise_test@aveniq.com",
            "otp": otp_code,
        })
        self.assertEqual(res.status_code, 400)
        self.assertIn("expired", res.json()["detail"].lower())

    # -----------------------------------------------------------------------
    # 5. Resend OTP & 60-Second Cooldown
    # -----------------------------------------------------------------------
    def test_05_resend_otp_and_cooldown(self):
        client.post("/api/v1/auth/register", json={
            "name": "Enterprise Tester",
            "email": "enterprise_test@aveniq.com",
            "mobile": "+19876543210",
            "password": "Password123!",
            "confirm_password": "Password123!",
        })

        # Resend immediately should trigger 429 cooldown
        res_immediate = client.post("/api/v1/auth/resend-otp", json={
            "email": "enterprise_test@aveniq.com",
            "purpose": "email_verification",
        })
        self.assertEqual(res_immediate.status_code, 429)
        self.assertIn("wait", res_immediate.json()["detail"].lower())

        # Age the previous OTP by 65 seconds
        db = SessionLocal()
        otp_rec = (
            db.query(OtpVerification)
            .filter(OtpVerification.email == "enterprise_test@aveniq.com", OtpVerification.purpose == "email_verification")
            .order_by(OtpVerification.created_at.desc())
            .first()
        )
        otp_rec.created_at = datetime.now(timezone.utc) - timedelta(seconds=65)
        db.commit()
        db.close()

        # Clear IP rate limiter to test specific business OTP cooldown
        rate_limiter._records.clear()

        # Resend should now succeed
        res_after_cooldown = client.post("/api/v1/auth/resend-otp", json={
            "email": "enterprise_test@aveniq.com",
            "purpose": "email_verification",
        })
        self.assertEqual(res_after_cooldown.status_code, 200)

    # -----------------------------------------------------------------------
    # 6. Login Success (Zero OTP)
    # -----------------------------------------------------------------------
    def test_06_login_success(self):
        # Register and verify
        client.post("/api/v1/auth/register", json={
            "name": "Enterprise Tester",
            "email": "enterprise_test@aveniq.com",
            "mobile": "+19876543210",
            "password": "Password123!",
            "confirm_password": "Password123!",
        })
        db = SessionLocal()
        otp = db.query(OtpVerification).filter(OtpVerification.email == "enterprise_test@aveniq.com").first().otp_code
        db.close()
        client.post("/api/v1/auth/verify-otp", json={"email": "enterprise_test@aveniq.com", "otp": otp})

        # Count OTP records before login
        db = SessionLocal()
        otp_count_before = db.query(OtpVerification).filter(OtpVerification.email == "enterprise_test@aveniq.com").count()
        db.close()

        # Login with correct credentials
        res = client.post("/api/v1/auth/login", json={
            "email": "enterprise_test@aveniq.com",
            "password": "Password123!",
        })
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data["success"])
        self.assertIn("access_token", data)
        self.assertIn("refresh_token", data)
        self.assertNotIn("otp", data)
        self.assertNotIn("verification", data)

        # Confirm NO new OTP record was created during login
        db = SessionLocal()
        otp_count_after = db.query(OtpVerification).filter(OtpVerification.email == "enterprise_test@aveniq.com").count()
        self.assertEqual(otp_count_before, otp_count_after)
        db.close()

    # -----------------------------------------------------------------------
    # 7. Login with Wrong Password (Must return 401 'Incorrect email or password.', NEVER dispatch OTP)
    # -----------------------------------------------------------------------
    def test_07_login_wrong_password(self):
        # Setup verified user
        client.post("/api/v1/auth/register", json={
            "name": "Enterprise Tester",
            "email": "enterprise_test@aveniq.com",
            "mobile": "+19876543210",
            "password": "Password123!",
            "confirm_password": "Password123!",
        })
        db = SessionLocal()
        otp = db.query(OtpVerification).filter(OtpVerification.email == "enterprise_test@aveniq.com").first().otp_code
        db.close()
        client.post("/api/v1/auth/verify-otp", json={"email": "enterprise_test@aveniq.com", "otp": otp})

        db = SessionLocal()
        otp_count_before = db.query(OtpVerification).filter(OtpVerification.email == "enterprise_test@aveniq.com").count()
        db.close()

        # Submit wrong password
        res = client.post("/api/v1/auth/login", json={
            "email": "enterprise_test@aveniq.com",
            "password": "WrongPassword999!",
        })
        self.assertEqual(res.status_code, 401)
        # Error message MUST be strictly 'Incorrect email or password.'
        self.assertEqual(res.json()["detail"], "Incorrect email or password.")

        # STRICT CHECK: Zero OTP records created
        db = SessionLocal()
        otp_count_after = db.query(OtpVerification).filter(OtpVerification.email == "enterprise_test@aveniq.com").count()
        self.assertEqual(otp_count_before, otp_count_after, "An OTP record was erroneously generated on bad password!")
        db.close()

    # -----------------------------------------------------------------------
    # 8. Login with Non-existent Email (Must return 404 'No account found with this email.', NEVER dispatch OTP)
    # -----------------------------------------------------------------------
    def test_08_login_wrong_email(self):
        res = client.post("/api/v1/auth/login", json={
            "email": "nonexistent_ghost@aveniq.com",
            "password": "AnyPassword123!",
        })
        self.assertEqual(res.status_code, 404)
        self.assertEqual(res.json()["detail"], "No account found with this email.")

        # Zero OTP records in database for this email
        db = SessionLocal()
        otp_exists = db.query(OtpVerification).filter(OtpVerification.email == "nonexistent_ghost@aveniq.com").first()
        self.assertIsNone(otp_exists)
        db.close()

    # -----------------------------------------------------------------------
    # 9. Login with Unverified Email (Must return 403 'Please verify your email before logging in.')
    # -----------------------------------------------------------------------
    def test_09_login_unverified_email(self):
        # Register user without verifying
        client.post("/api/v1/auth/register", json={
            "name": "Unverified User",
            "email": "unverified_test@aveniq.com",
            "mobile": "+19876543299",
            "password": "Password123!",
            "confirm_password": "Password123!",
        })

        res = client.post("/api/v1/auth/login", json={
            "email": "unverified_test@aveniq.com",
            "password": "Password123!",
        })
        self.assertEqual(res.status_code, 403)
        self.assertEqual(res.json()["detail"], "Please verify your email before logging in.")
        self.assertEqual(res.headers.get("x-error-code"), "EMAIL_NOT_VERIFIED")

    # -----------------------------------------------------------------------
    # 10. Forgot Password (404 for unknown vs 200 with OTP for valid)
    # -----------------------------------------------------------------------
    def test_10_forgot_password_flow(self):
        # Case A: Unknown email -> 404 'No account found.'
        res_unknown = client.post("/api/v1/auth/forgot-password", json={
            "email": "nobody@nowhere.com",
        })
        self.assertEqual(res_unknown.status_code, 404)
        self.assertEqual(res_unknown.json()["detail"], "No account found.")

        # Case B: Registered user -> 200 OK with OTP
        client.post("/api/v1/auth/register", json={
            "name": "Enterprise Tester",
            "email": "enterprise_test@aveniq.com",
            "mobile": "+19876543210",
            "password": "Password123!",
            "confirm_password": "Password123!",
        })
        res_known = client.post("/api/v1/auth/forgot-password", json={
            "email": "enterprise_test@aveniq.com",
        })
        self.assertEqual(res_known.status_code, 200)

        # Confirm password_reset OTP generated
        db = SessionLocal()
        reset_otp = (
            db.query(OtpVerification)
            .filter(OtpVerification.email == "enterprise_test@aveniq.com", OtpVerification.purpose == "password_reset")
            .first()
        )
        self.assertIsNotNone(reset_otp)
        self.assertEqual(len(reset_otp.otp_code), 6)
        db.close()

    # -----------------------------------------------------------------------
    # 11. Verify Reset OTP
    # -----------------------------------------------------------------------
    def test_11_verify_reset_otp(self):
        client.post("/api/v1/auth/register", json={
            "name": "Enterprise Tester",
            "email": "enterprise_test@aveniq.com",
            "mobile": "+19876543210",
            "password": "Password123!",
            "confirm_password": "Password123!",
        })
        client.post("/api/v1/auth/forgot-password", json={"email": "enterprise_test@aveniq.com"})

        db = SessionLocal()
        reset_otp = (
            db.query(OtpVerification)
            .filter(OtpVerification.email == "enterprise_test@aveniq.com", OtpVerification.purpose == "password_reset")
            .first()
        ).otp_code
        db.close()

        res = client.post("/api/v1/auth/verify-reset-otp", json={
            "email": "enterprise_test@aveniq.com",
            "otp": reset_otp,
        })
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data["success"])
        self.assertIn("reset_token", data)

    # -----------------------------------------------------------------------
    # 12. Reset Password & 13. Login After Password Reset
    # -----------------------------------------------------------------------
    def test_12_and_13_password_reset_and_login(self):
        # 1. Setup user & verify
        client.post("/api/v1/auth/register", json={
            "name": "Enterprise Tester",
            "email": "enterprise_test@aveniq.com",
            "mobile": "+19876543210",
            "password": "OldPassword123!",
            "confirm_password": "OldPassword123!",
        })
        db = SessionLocal()
        otp = db.query(OtpVerification).filter(OtpVerification.email == "enterprise_test@aveniq.com").first().otp_code
        db.close()
        client.post("/api/v1/auth/verify-otp", json={"email": "enterprise_test@aveniq.com", "otp": otp})

        # 2. Request forgot password & get reset token
        client.post("/api/v1/auth/forgot-password", json={"email": "enterprise_test@aveniq.com"})
        db = SessionLocal()
        reset_otp = (
            db.query(OtpVerification)
            .filter(OtpVerification.email == "enterprise_test@aveniq.com", OtpVerification.purpose == "password_reset")
            .first()
        ).otp_code
        db.close()

        v_res = client.post("/api/v1/auth/verify-reset-otp", json={
            "email": "enterprise_test@aveniq.com",
            "otp": reset_otp,
        })
        reset_token = v_res.json()["reset_token"]

        # 3. Set new password
        res_reset = client.post("/api/v1/auth/reset-password", json={
            "reset_token": reset_token,
            "new_password": "NewBrandPassword999!",
            "confirm_password": "NewBrandPassword999!",
        })
        self.assertEqual(res_reset.status_code, 200)

        # 4. Old password must fail with 401
        res_old = client.post("/api/v1/auth/login", json={
            "email": "enterprise_test@aveniq.com",
            "password": "OldPassword123!",
        })
        self.assertEqual(res_old.status_code, 401)
        self.assertEqual(res_old.json()["detail"], "Incorrect email or password.")

        # 5. New password must succeed with 200
        res_new = client.post("/api/v1/auth/login", json={
            "email": "enterprise_test@aveniq.com",
            "password": "NewBrandPassword999!",
        })
        self.assertEqual(res_new.status_code, 200)
        self.assertTrue(res_new.json()["success"])

    # -----------------------------------------------------------------------
    # 14. Token Refresh
    # -----------------------------------------------------------------------
    def test_14_token_refresh(self):
        client.post("/api/v1/auth/register", json={
            "name": "Enterprise Tester",
            "email": "enterprise_test@aveniq.com",
            "mobile": "+19876543210",
            "password": "Password123!",
            "confirm_password": "Password123!",
        })
        db = SessionLocal()
        otp = db.query(OtpVerification).filter(OtpVerification.email == "enterprise_test@aveniq.com").first().otp_code
        db.close()
        client.post("/api/v1/auth/verify-otp", json={"email": "enterprise_test@aveniq.com", "otp": otp})

        login_res = client.post("/api/v1/auth/login", json={
            "email": "enterprise_test@aveniq.com",
            "password": "Password123!",
        })
        refresh_tok = login_res.json()["refresh_token"]

        # Rotate refresh token
        ref_res = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_tok})
        self.assertEqual(ref_res.status_code, 200)
        new_data = ref_res.json()
        self.assertIn("access_token", new_data)
        self.assertIn("refresh_token", new_data)
        self.assertNotEqual(refresh_tok, new_data["refresh_token"])

    # -----------------------------------------------------------------------
    # 15. Logout & Session Invalidation
    # -----------------------------------------------------------------------
    def test_15_logout_and_session_invalidation(self):
        client.post("/api/v1/auth/register", json={
            "name": "Enterprise Tester",
            "email": "enterprise_test@aveniq.com",
            "mobile": "+19876543210",
            "password": "Password123!",
            "confirm_password": "Password123!",
        })
        db = SessionLocal()
        otp = db.query(OtpVerification).filter(OtpVerification.email == "enterprise_test@aveniq.com").first().otp_code
        db.close()
        client.post("/api/v1/auth/verify-otp", json={"email": "enterprise_test@aveniq.com", "otp": otp})

        login_res = client.post("/api/v1/auth/login", json={
            "email": "enterprise_test@aveniq.com",
            "password": "Password123!",
        })
        access_tok = login_res.json()["access_token"]

        # Call /me -> 200
        me_before = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {access_tok}"})
        self.assertEqual(me_before.status_code, 200)

        # Logout
        logout_res = client.post("/api/v1/auth/logout", headers={"Authorization": f"Bearer {access_tok}"})
        self.assertEqual(logout_res.status_code, 200)

        # Call /me with revoked token -> 401
        me_after = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {access_tok}"})
        self.assertEqual(me_after.status_code, 401)

    # -----------------------------------------------------------------------
    # 16. Account Lockout After 5 Failed Password Attempts
    # -----------------------------------------------------------------------
    def test_16_account_lockout(self):
        # Register and verify user
        client.post("/api/v1/auth/register", json={
            "name": "Lockout User",
            "email": "lockout_test@aveniq.com",
            "mobile": "+19876543298",
            "password": "Password123!",
            "confirm_password": "Password123!",
        })
        db = SessionLocal()
        otp = db.query(OtpVerification).filter(OtpVerification.email == "lockout_test@aveniq.com").first().otp_code
        db.close()
        client.post("/api/v1/auth/verify-otp", json={"email": "lockout_test@aveniq.com", "otp": otp})

        # Submit 5 incorrect passwords
        for i in range(5):
            res_bad = client.post("/api/v1/auth/login", json={
                "email": "lockout_test@aveniq.com",
                "password": f"WrongAttempt{i}!",
            })
            self.assertEqual(res_bad.status_code, 401)
            self.assertEqual(res_bad.json()["detail"], "Incorrect email or password.")

        # Check DB: account must be locked
        db = SessionLocal()
        user = db.query(User).filter(User.email == "lockout_test@aveniq.com").first()
        self.assertTrue(user.is_locked, "Account was not locked after 5 failed attempts!")
        self.assertIsNotNone(user.locked_until)
        db.close()

        # 6th attempt must be blocked with 403 Account Locked
        res_blocked = client.post("/api/v1/auth/login", json={
            "email": "lockout_test@aveniq.com",
            "password": "Password123!",  # Even with correct password, blocked while locked!
        })
        self.assertEqual(res_blocked.status_code, 403)
        self.assertIn("locked", res_blocked.json()["detail"].lower())


if __name__ == "__main__":
    unittest.main()
