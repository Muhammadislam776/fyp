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


class LoginLockoutTests(TestCase):
    def setUp(self):
        from django.core.cache import cache
        cache.clear()
        self.client = APIClient()
        self.user = User.objects.create_user(
            email="locktest@example.com",
            password="correct-password",
            full_name="Lock Test",
        )

    def test_five_wrong_login_attempts_blocks_for_15_minutes(self):
        for attempt in range(4):
            res = self.client.post(
                "/api/auth/login/",
                {"email": "locktest@example.com", "password": "wrong-password"},
                format="json",
            )
            self.assertEqual(res.status_code, 401)

        # 5th wrong attempt triggers 429 lockout
        res5 = self.client.post(
            "/api/auth/login/",
            {"email": "locktest@example.com", "password": "wrong-password"},
            format="json",
        )
        self.assertEqual(res5.status_code, 429)

        # Even correct password is blocked while locked
        res_correct = self.client.post(
            "/api/auth/login/",
            {"email": "locktest@example.com", "password": "correct-password"},
            format="json",
        )
        self.assertEqual(res_correct.status_code, 429)

    def test_changing_email_on_same_ip_shares_attempt_counter(self):
        res1 = self.client.post(
            "/api/auth/login/",
            {"email": "locktest@example.com", "password": "wrong-password"},
            format="json",
        )
        self.assertEqual(res1.status_code, 401)
        self.assertIn("4 attempt(s) remaining", res1.json()["detail"])

        # Different email from the same IP should continue counting down (3 remaining)
        res2 = self.client.post(
            "/api/auth/login/",
            {"email": "other@example.com", "password": "wrong-password"},
            format="json",
        )
        self.assertEqual(res2.status_code, 401)
        self.assertIn("3 attempt(s) remaining", res2.json()["detail"])


class PasswordResetTests(TestCase):
    def setUp(self):
        from django.core.cache import cache
        cache.clear()
        self.client = APIClient()
        self.user = User.objects.create_user(
            email="resetuser@example.com",
            password="OldPassword123!",
            full_name="Reset User",
        )

    def test_forgot_and_reset_password_flow(self):
        from django.core import mail
        import re

        # Unknown email returns 404
        missing_res = self.client.post(
            "/api/auth/forgot-password/",
            {"email": "nobody@example.com"},
            format="json",
        )
        self.assertEqual(missing_res.status_code, 404)

        # Valid email sends reset link
        res = self.client.post(
            "/api/auth/forgot-password/",
            {"email": "resetuser@example.com"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        body = mail.outbox[0].body
        match = re.search(r"uid=([^&\s]+)&token=([^\s]+)", body)
        self.assertIsNotNone(match)
        uid, token = match.group(1), match.group(2)

        # Confirm password reset
        reset_res = self.client.post(
            "/api/auth/reset-password/",
            {
                "uid": uid,
                "token": token,
                "new_password": "NewStrongPassword456!",
                "confirm_password": "NewStrongPassword456!",
            },
            format="json",
        )
        self.assertEqual(reset_res.status_code, 200)

        # Login succeeds with new password
        login_res = self.client.post(
            "/api/auth/login/",
            {"email": "resetuser@example.com", "password": "NewStrongPassword456!"},
            format="json",
        )
        self.assertEqual(login_res.status_code, 200)
