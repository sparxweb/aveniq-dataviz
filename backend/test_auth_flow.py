"""
End-to-End Authentication Test Suite for Aveniq DataViz
"""

import unittest

from database import OtpVerification, SessionLocal, User, init_db
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)


class TestAuthFlow(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        init_db()

    def setUp(self):
        # Clear test users before each test
        db = SessionLocal()
        db.query(OtpVerification).filter(OtpVerification.email == "jane@aveniq.com").delete()
        db.query(User).filter(User.email == "jane@aveniq.com").delete()
        db.commit()
        db.close()

    def test_full_auth_lifecycle(self):
        # 1. Test Registration with valid data
        reg_payload = {
            "name": "Jane Enterprise",
            "email": "jane@aveniq.com",
            "mobile": "+12345678901",
            "password": "Password123!",
            "confirm_password": "Password123!",
            "company": "Aveniq Analytics",
            "country": "US",
        }
        res = client.post("/api/v1/auth/register", json=reg_payload)
        self.assertEqual(res.status_code, 201, f"Register failed: {res.text}")
        data = res.json()
        self.assertTrue(data["success"])

        # Fetch actual OTP from database
        db = SessionLocal()
        otp_rec = (
            db.query(OtpVerification)
            .filter(OtpVerification.email == "jane@aveniq.com", OtpVerification.purpose == "email_verification")
            .order_by(OtpVerification.created_at.desc())
            .first()
        )
        self.assertIsNotNone(otp_rec)
        dev_otp = otp_rec.otp_code
        db.close()

        # 2. Test Duplicate Email Registration (unverified)
        res_dup_email = client.post("/api/v1/auth/register", json=reg_payload)
        self.assertEqual(res_dup_email.status_code, 201)

        # Retrieve new OTP after clean re-registration
        db = SessionLocal()
        otp_rec = (
            db.query(OtpVerification)
            .filter(OtpVerification.email == "jane@aveniq.com", OtpVerification.purpose == "email_verification")
            .order_by(OtpVerification.created_at.desc())
            .first()
        )
        self.assertIsNotNone(otp_rec)
        dev_otp = otp_rec.otp_code
        db.close()

        # Verify jane@aveniq.com to activate account
        res_verify = client.post("/api/v1/auth/verify-otp", json={"email": "jane@aveniq.com", "otp": dev_otp})
        self.assertEqual(res_verify.status_code, 200, f"Verify failed: {res_verify.text}")

        # Duplicate Registration for verified account -> 409 Conflict
        res_dup_verified_email = client.post("/api/v1/auth/register", json=reg_payload)
        self.assertEqual(res_dup_verified_email.status_code, 409)

        # 3. Test Duplicate Mobile Registration
        reg_dup_mobile = {
            "name": "John Doe",
            "email": "john@aveniq.com",
            "mobile": "+12345678901",  # Same mobile as Jane
            "password": "Password123!",
            "confirm_password": "Password123!",
        }
        res_dup_mobile = client.post("/api/v1/auth/register", json=reg_dup_mobile)
        self.assertEqual(res_dup_mobile.status_code, 409)

        # 4. Test Login with wrong password -> 401
        res_bad_login = client.post("/api/v1/auth/login", json={"email": "jane@aveniq.com", "password": "WrongPassword!"})
        self.assertEqual(res_bad_login.status_code, 401)

        # 5. Test Login with correct password -> 200 OK
        res_good_login = client.post("/api/v1/auth/login", json={"email": "jane@aveniq.com", "password": "Password123!"})
        self.assertEqual(res_good_login.status_code, 200)
        login_data = res_good_login.json()
        token = login_data["access_token"]
        self.assertIsNotNone(token)
        self.assertEqual(login_data["user"]["email"], "jane@aveniq.com")

        # 6. Test GET /auth/me with Bearer token
        res_me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
        self.assertEqual(res_me.status_code, 200)
        me_data = res_me.json()
        self.assertEqual(me_data["name"], "Jane Enterprise")
        self.assertEqual(me_data["mobile"], "+12345678901")

        # 7. Test Forgot Password
        res_forgot = client.post("/api/v1/auth/forgot-password", json={"email": "jane@aveniq.com"})
        self.assertEqual(res_forgot.status_code, 200)

        # Fetch reset OTP from database
        db = SessionLocal()
        reset_otp_rec = (
            db.query(OtpVerification)
            .filter(OtpVerification.email == "jane@aveniq.com", OtpVerification.purpose == "password_reset")
            .order_by(OtpVerification.created_at.desc())
            .first()
        )
        self.assertIsNotNone(reset_otp_rec)
        reset_otp = reset_otp_rec.otp_code
        db.close()

        # 8. Test Verify Reset OTP
        res_verify_reset = client.post("/api/v1/auth/verify-reset-otp", json={"email": "jane@aveniq.com", "otp": reset_otp})
        self.assertEqual(res_verify_reset.status_code, 200)
        reset_token = res_verify_reset.json()["reset_token"]

        # 9. Test Reset Password with strong new password
        res_reset_pass = client.post(
            "/api/v1/auth/reset-password",
            json={
                "reset_token": reset_token,
                "new_password": "NewSuperPassword123!",
                "confirm_password": "NewSuperPassword123!",
            },
        )
        self.assertEqual(res_reset_pass.status_code, 200)

        # 10. Test Login with NEW password -> 200 OK
        res_new_login = client.post("/api/v1/auth/login", json={"email": "jane@aveniq.com", "password": "NewSuperPassword123!"})
        self.assertEqual(res_new_login.status_code, 200)


    def test_probes_and_health(self):
        # 1. Test /health probe
        res_health = client.get("/health")
        self.assertEqual(res_health.status_code, 200)
        self.assertEqual(res_health.json()["status"], "ok")

        # 2. Test /status probe
        res_status = client.get("/status")
        self.assertEqual(res_status.status_code, 200)
        self.assertEqual(res_status.json()["status"], "running")

    def test_dataset_analysis(self):
        csv_content = (
            "Date,Revenue,Expenses,Customers,Region\n"
            "2026-01-01,10000,5000,120,North\n"
            "2026-01-02,12000,5200,140,North\n"
            "2026-01-03,15000,5800,180,South\n"
            "2026-01-04,18000,6100,210,East\n"
            "2026-01-05,22000,7000,260,West\n"
        )
        files = {"file": ("test_sales.csv", csv_content.encode("utf-8"), "text/csv")}
        res = client.post("/api/v1/analyze", files=files)
        self.assertEqual(res.status_code, 200, f"Analyze failed: {res.text}")
        data = res.json()
        self.assertEqual(data["rowCount"], 5)
        self.assertEqual(data["columnCount"], 5)
        self.assertTrue(len(data["columns"]) > 0)
        self.assertTrue(len(data["insights"]) > 0)
        self.assertTrue(len(data["recommendedCharts"]) > 0)

    def test_contact_form_submission(self):
        contact_payload = {
            "name": "Jane Enterprise",
            "email": "jane@aveniq.com",
            "subject": "Enterprise Data Viz Query",
            "message": "We would like to request an enterprise demo for Aveniq DataViz.",
        }
        res = client.post("/api/v1/forms/contact", json=contact_payload)
        self.assertEqual(res.status_code, 200, f"Contact form failed: {res.text}")
        self.assertIn("message", res.json())

    def test_talent_form_submission(self):
        talent_payload = {
            "name": "Alex Mercer",
            "email": "alex@mercer.dev",
            "role": "Frontend Engineer (React / TypeScript)",
            "experience": "3-5 Years (Senior Engineer)",
            "portfolio_url": "https://alexmercer.dev",
            "linkedin_url": "https://linkedin.com/in/alexmercer",
            "github_url": "https://github.com/alexmercer",
            "introduction": "Passionate about building responsive, high-performance data analytics platforms.",
        }
        res = client.post("/api/v1/forms/talent", json=talent_payload)
        self.assertEqual(res.status_code, 200, f"Talent form failed: {res.text}")
        self.assertIn("message", res.json())


if __name__ == "__main__":
    unittest.main()

