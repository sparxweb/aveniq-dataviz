import os
import sys
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from database import ContactSubmission, FeedbackSubmission, engine, init_db
from fastapi.testclient import TestClient
from main import app
from sqlalchemy.orm import sessionmaker

TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

class TestFormsSecurityAndDelivery(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        init_db()

    def setUp(self):
        self.client = TestClient(app)
        self.db = TestingSessionLocal()

    def tearDown(self):
        self.db.close()

    def test_contact_form_submission_success(self):
        """Verify contact form accepts valid input, records submission in DB, and returns success."""
        payload = {
            "name": "Alex Enterprise",
            "email": "alex.enterprise@example.com",
            "subject": "Enterprise Deployment Inquiry",
            "message": "We would like to explore self-hosted Aveniq DataViz deployment."
        }
        response = self.client.post("/api/v1/forms/contact", json=payload)
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertTrue(data.get("success"))
        self.assertIn("received your message", data.get("message", ""))

        # Verify recorded in DB
        submission = self.db.query(ContactSubmission).filter_by(email="alex.enterprise@example.com").first()
        self.assertIsNotNone(submission)
        self.assertEqual(submission.name, "Alex Enterprise")
        self.assertEqual(submission.subject, "Enterprise Deployment Inquiry")

    def test_talent_form_submission_success(self):
        """Verify talent network form accepts candidate application, records in DB, and triggers notification."""
        payload = {
            "name": "Sarah Candidate",
            "email": "sarah.candidate@example.com",
            "role": "Frontend Engineering (React / TypeScript)",
            "experience": "3-5 Years (Senior Engineer)",
            "portfolio_url": "https://sarahdev.io",
            "linkedin_url": "https://linkedin.com/in/sarahcandidate",
            "github_url": "https://github.com/sarahcandidate",
            "introduction": "Passionate about high-performance data visualization engines and clean React 19 architecture."
        }
        response = self.client.post("/api/v1/forms/talent", json=payload)
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertTrue(data.get("success"))
        self.assertIn("A&W Talent Network", data.get("message", ""))

        # Verify recorded in DB (unified contact_submissions with category='talent')
        submission = self.db.query(ContactSubmission).filter_by(email="sarah.candidate@example.com", category="talent").first()
        self.assertIsNotNone(submission)
        self.assertEqual(submission.name, "Sarah Candidate")
        self.assertEqual(submission.metadata_json.get("role"), "Frontend Engineering (React / TypeScript)")
        self.assertEqual(submission.metadata_json.get("portfolio_url"), "https://sarahdev.io")

    def test_form_validation_rejects_invalid_email(self):
        """Verify invalid emails are rejected with 422 Unprocessable Entity."""
        invalid_payload = {
            "name": "Invalid Email User",
            "email": "not-an-email",
            "subject": "Testing",
            "message": "Message content"
        }
        response = self.client.post("/api/v1/forms/contact", json=invalid_payload)
        self.assertEqual(response.status_code, 422)

    def test_feedback_form_anonymous_empty_email_success(self):
        """Verify anonymous feedback with empty email string succeeds and defaults properly."""
        payload = {
            "name": "",
            "email": "",
            "rating": 5,
            "category": "Usability",
            "message": "Clean interface and fast chart rendering."
        }
        response = self.client.post("/api/v1/forms/feedback", json=payload)
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertTrue(data.get("success"))

        fb = self.db.query(FeedbackSubmission).filter_by(feedback_text="Clean interface and fast chart rendering.").first()
        self.assertIsNotNone(fb)
        self.assertEqual(fb.user_name, "Anonymous User")
        self.assertEqual(fb.user_email, "anonymous@aveniq.internal")
        self.assertEqual(fb.rating, 5)

    def test_feedback_form_rejects_empty_comment_with_422(self):
        """Verify empty feedback comments raise a 422 HTTPException cleanly without crashing."""
        payload = {
            "name": "Alice",
            "email": "alice@example.com",
            "rating": 4,
            "category": "Feedback",
            "message": "   "
        }
        response = self.client.post("/api/v1/forms/feedback", json=payload)
        self.assertEqual(response.status_code, 422)
        data = response.json()
        self.assertIn("cannot be empty", data.get("detail", ""))

    def test_support_ticket_submission_success(self):
        """Verify support ticket endpoint creates ticket in database and returns ticket_id."""
        payload = {
            "user_name": "Support User",
            "user_email": "support_user@example.com",
            "subject": "Billing inquiry",
            "message": "Need clarification on enterprise billing terms.",
            "priority": "high"
        }
        response = self.client.post("/api/v1/forms/support", json=payload)
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertTrue(data.get("success"))
        self.assertIn("ticket_id", data)

        ticket = self.db.query(ContactSubmission).filter_by(email="support_user@example.com", category="support").first()
        self.assertIsNotNone(ticket)
        self.assertEqual(ticket.metadata_json.get("priority"), "high")

    def test_support_ticket_null_priority_defaults_gracefully(self):
        """Verify support ticket submission with null priority does not crash with NoneType.upper."""
        payload = {
            "user_name": "Null Priority User",
            "user_email": "null_priority@example.com",
            "subject": "Platform guidance inquiry",
            "message": "Need general assistance with charts.",
            "priority": None
        }
        response = self.client.post("/api/v1/forms/support", json=payload)
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertTrue(data.get("success"))
        self.assertIn("ticket_id", data)

        ticket = self.db.query(ContactSubmission).filter_by(email="null_priority@example.com", category="support").first()
        self.assertIsNotNone(ticket)
        self.assertEqual(ticket.metadata_json.get("priority"), "medium")

    def test_privacy_and_security_disclosure_submission(self):
        """Verify privacy request and security disclosure endpoints accept submissions."""
        # Privacy
        res_privacy = self.client.post("/api/v1/forms/privacy", json={
            "name": "Privacy Requestor",
            "email": "privacy@example.com",
            "request_type": "Data Portability",
            "details": "Requesting full data export under Article 20."
        })
        self.assertEqual(res_privacy.status_code, 200)
        self.assertTrue(res_privacy.json().get("success"))

        # Security
        res_sec = self.client.post("/api/v1/forms/security", json={
            "reporter_name": "Security Researcher",
            "email": "sec@example.com",
            "severity": "medium",
            "target_component": "API Ingestion Engine",
            "description": "Observed rate limit header behavior."
        })
        self.assertEqual(res_sec.status_code, 200)
        self.assertTrue(res_sec.json().get("success"))

if __name__ == "__main__":
    unittest.main()
