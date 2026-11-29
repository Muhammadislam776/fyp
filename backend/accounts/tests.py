from django.test import TestCase
from unittest.mock import patch
from rest_framework.test import APIClient

from .models import User
from .recruiter_rules import is_company_email


class RecruiterApprovalTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            email="person@example.org",
            password="test-password",
            full_name="Person",
        )

    def test_free_email_cannot_become_recruiter(self):
        self.user.email = "person@gmail.com"
        self.user.save(update_fields=["email"])
        self.client.force_authenticate(self.user)

        response = self.client.post("/api/auth/role/", {"role": "recruiter"})

        self.assertEqual(response.status_code, 403)
        self.user.refresh_from_db()
        self.assertIsNone(self.user.role)
        self.assertEqual(self.user.recruiter_status, "none")

    def test_company_email_becomes_pending_recruiter(self):
        self.client.force_authenticate(self.user)

        with patch.dict("os.environ", {"RECRUITER_ALLOWED_DOMAINS": "example.org"}):
            response = self.client.post("/api/auth/role/", {"role": "recruiter"})

        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertEqual(self.user.role, "recruiter")
        self.assertEqual(self.user.recruiter_status, "pending")

    def test_existing_role_cannot_be_changed(self):
        self.user.role = "candidate"
        self.user.save(update_fields=["role"])
        self.client.force_authenticate(self.user)

        response = self.client.post("/api/auth/role/", {"role": "recruiter"})

        self.assertEqual(response.status_code, 403)

    def test_admin_role_is_rejected(self):
        self.client.force_authenticate(self.user)

        response = self.client.post("/api/auth/role/", {"role": "admin"})

        self.assertEqual(response.status_code, 400)

    def test_pending_recruiter_cannot_create_jobs(self):
        self.client.force_authenticate(self.user)
        with patch.dict("os.environ", {"RECRUITER_ALLOWED_DOMAINS": "example.org"}):
            self.client.post("/api/auth/role/", {"role": "recruiter"})

        response = self.client.post(
            "/api/jobs/",
            {"title": "Test job", "company": "Example"},
            format="json",
        )

        self.assertEqual(response.status_code, 403)

    def test_company_email_rule_supports_subdomains(self):
        with patch.dict("os.environ", {"RECRUITER_ALLOWED_DOMAINS": "example.org"}):
            self.assertTrue(is_company_email("person@eng.example.org"))
            self.assertFalse(is_company_email("person@example.net"))
