import re
from pathlib import Path
from unittest.mock import MagicMock, patch
import requests
from django.conf import settings
from django.test import SimpleTestCase

from jobs.http_client import compute_backoff_seconds, request_with_retry


REPO_ROOT = Path(settings.BASE_DIR).parent


class ApiKeyProtectionTests(SimpleTestCase):
    """Feature 1: Verify no secrets exist in frontend or hardcoded backend settings."""

    def test_frontend_contains_no_secrets_or_private_env_prefixes(self):
        frontend_src = REPO_ROOT / "frontend" / "src"
        forbidden_patterns = [
            re.compile(r"AIza[0-9A-Za-z\-_]{20,}"),
            re.compile(r"\bsk_(live|test)_[0-9A-Za-z]{16,}"),
            re.compile(r"\bghp_[0-9A-Za-z]{20,}"),
            re.compile(r"postgresql://[^'\"\s]+:[^'\"\s]+@"),
            re.compile(r"NEXT_PUBLIC_.*(SECRET|API_KEY|PASSWORD|PRIVATE_KEY|CLIENT_KEY)"),
            re.compile(r"(VITE_|REACT_APP_)[A-Z0-9_]*(SECRET|KEY|TOKEN|PASSWORD)"),
        ]
        for path in frontend_src.rglob("*"):
            if path.suffix not in {".ts", ".tsx", ".js", ".jsx"}:
                continue
            content = path.read_text(encoding="utf-8", errors="ignore")
            for pattern in forbidden_patterns:
                self.assertIsNone(
                    pattern.search(content),
                    f"Potential secret pattern {pattern.pattern} found in {path}",
                )

    def test_backend_settings_do_not_hardcode_agent_ids_or_prod_secret(self):
        settings_source = (REPO_ROOT / "backend" / "config" / "settings.py").read_text(
            encoding="utf-8"
        )
        self.assertNotIn("development-only-key", settings_source)
        self.assertNotIn("agent_6ccb72743b82c8c0eea3dcef59", settings_source)
        self.assertNotIn("v2_agt__L2ph9LM", settings_source)

    def test_env_examples_contain_no_real_agent_ids(self):
        env_example = (REPO_ROOT / "backend" / ".env.example").read_text(encoding="utf-8")
        self.assertNotIn("agent_6ccb72743b82c8c0eea3dcef59", env_example)
        self.assertNotIn("v2_agt__L2ph9LM", env_example)
        self.assertIn("DJANGO_SECRET_KEY=", env_example)
        self.assertIn("GEMINI_API_KEY=", env_example)


class TimeoutAndRetryTests(SimpleTestCase):
    """Phase 2 Feature 1: Outgoing timeouts & idempotent-only retries."""

    def test_timeout_settings_are_configured(self):
        self.assertGreater(settings.SERVER_REQUEST_TIMEOUT_SECONDS, 0)
        self.assertGreater(settings.GEMINI_TIMEOUT_SECONDS, 0)
        self.assertGreater(settings.RETELL_TIMEOUT_SECONDS, 0)
        self.assertGreater(settings.DID_TIMEOUT_SECONDS, 0)
        self.assertGreater(settings.EMAIL_TIMEOUT, 0)

    def test_idempotent_get_retries_on_503_with_jitter(self):
        resp_503 = MagicMock(status_code=503)
        resp_200 = MagicMock(status_code=200)
        with patch("jobs.http_client.requests.request", side_effect=[resp_503, resp_200]) as mock_req, patch(
            "jobs.http_client.time.sleep"
        ) as mock_sleep:
            result = request_with_retry("GET", "https://api.example.com/health", timeout=5, max_retries=2)
        self.assertEqual(result.status_code, 200)
        self.assertEqual(mock_req.call_count, 2)
        self.assertEqual(mock_req.call_args.kwargs["timeout"], 5)
        mock_sleep.assert_called_once()

    def test_non_idempotent_post_does_not_retry_on_timeout(self):
        with patch("jobs.http_client.requests.request", side_effect=requests.Timeout("timed out")) as mock_req:
            with self.assertRaises(requests.Timeout):
                request_with_retry("POST", "https://api.example.com/sessions", timeout=7, idempotent=False)
        self.assertEqual(mock_req.call_count, 1)

    def test_backoff_includes_positive_jitter(self):
        val = compute_backoff_seconds(1, base_delay=0.5)
        self.assertGreaterEqual(val, 1.0)
        self.assertLessEqual(val, 1.35)


class RateLimitingTests(SimpleTestCase):
    """Phase 1 Feature 2: Global + scoped rate limiting with 429 + Retry-After."""

    def test_throttle_429_includes_retry_after_and_json_detail(self):
        from django.core.cache import cache
        from rest_framework.test import APIClient
        from config.throttling import RegisterRateThrottle

        cache.clear()
        client = APIClient()
        original_rate = RegisterRateThrottle.THROTTLE_RATES if hasattr(RegisterRateThrottle, "THROTTLE_RATES") else None
        _ = original_rate
        with patch.object(RegisterRateThrottle, "get_rate", return_value="2/min"):
            r1 = client.post("/api/auth/register/", {}, format="json", HTTP_X_FORWARDED_FOR="203.0.113.10")
            r2 = client.post("/api/auth/register/", {}, format="json", HTTP_X_FORWARDED_FOR="203.0.113.10")
            r3 = client.post("/api/auth/register/", {}, format="json", HTTP_X_FORWARDED_FOR="203.0.113.10")
            # Different proxy client IP should not be blocked by the first IP's limit
            r_other = client.post("/api/auth/register/", {}, format="json", HTTP_X_FORWARDED_FOR="203.0.113.11")

        self.assertNotEqual(r1.status_code, 429)
        self.assertNotEqual(r2.status_code, 429)
        self.assertEqual(r3.status_code, 429)
        self.assertIn("Retry-After", r3)
        self.assertEqual(r3.json()["error"]["code"], "rate_limit_exceeded")
        self.assertIn("retry_after", r3.json())
        self.assertNotEqual(r_other.status_code, 429)
        cache.clear()


from django.test import TestCase
from accounts.models import User
from jobs.models import CandidateApplication, JobOpening


class RBACAndOwnershipTests(TestCase):
    """Phase 1 Feature 3: 401/403 enforcement and strict ownership checks."""

    def setUp(self):
        from rest_framework.test import APIClient

        self.client = APIClient()
        self.cand_a = User.objects.create_user(
            email="canda@example.com", password="StrongPassword123!", role="candidate"
        )
        self.cand_b = User.objects.create_user(
            email="candb@example.com", password="StrongPassword123!", role="candidate"
        )
        self.rec_a = User.objects.create_user(
            email="reca@company.com",
            password="StrongPassword123!",
            role="recruiter",
            recruiter_status="approved",
        )
        self.rec_b = User.objects.create_user(
            email="recb@company.com",
            password="StrongPassword123!",
            role="recruiter",
            recruiter_status="approved",
        )
        self.job_a = JobOpening.objects.create(
            id="job-rbac-a",
            title="Backend Engineer",
            company="Alpha Corp",
            created_by=self.rec_a,
        )
        self.app_a = CandidateApplication.objects.create(
            id="app-rbac-a",
            candidate=self.cand_a,
            job=self.job_a,
            name="Cand A",
            email=self.cand_a.email,
            match_score=60,
            resume_r2_key="resumes/canda.pdf",
        )

    def test_unauthenticated_returns_401(self):
        res = self.client.get("/api/applications/")
        self.assertEqual(res.status_code, 401)
        res_admin = self.client.get("/api/admin/dashboard/")
        self.assertEqual(res_admin.status_code, 401)

    def test_candidate_cannot_access_admin_or_recruiter_endpoints(self):
        self.client.force_authenticate(user=self.cand_a)
        self.assertEqual(self.client.get("/api/admin/dashboard/").status_code, 403)
        self.assertEqual(self.client.get("/api/recruiter/analytics/").status_code, 403)
        self.assertEqual(self.client.post("/api/jobs/", {"title": "X"}, format="json").status_code, 403)

    def test_candidate_cannot_access_other_candidate_application(self):
        self.client.force_authenticate(user=self.cand_b)
        res = self.client.get(f"/api/applications/{self.app_a.id}/")
        self.assertEqual(res.status_code, 404)
        res_doc = self.client.get("/api/storage/secure-url/", {"key": "resumes/canda.pdf"})
        self.assertEqual(res_doc.status_code, 403)


class SQLInjectionProtectionTests(TestCase):
    """Phase 1 Feature 4: Parameterized ORM queries, schema validation & sort whitelisting."""

    def setUp(self):
        from rest_framework.test import APIClient

        self.client = APIClient()
        self.recruiter = User.objects.create_user(
            email="sqli-rec@company.com",
            password="StrongPassword123!",
            role="recruiter",
            recruiter_status="approved",
        )
        self.job = JobOpening.objects.create(
            id="job-sqli-1",
            title="Python Developer",
            company="SafeCorp",
            created_by=self.recruiter,
        )

    def test_common_sqli_payloads_in_search_do_not_bypass_or_error(self):
        payloads = [
            "' OR '1'='1",
            "'; DROP TABLE jobs_jobopening; --",
            "1 UNION SELECT username, password FROM accounts_user--",
            "\" OR \"\"=\"",
        ]
        for payload in payloads:
            res = self.client.get("/api/jobs/", {"q": payload})
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.json(), [])
        # Table and row must still exist intact
        self.assertTrue(JobOpening.objects.filter(id=self.job.id).exists())

    def test_invalid_sort_field_rejected_with_400(self):
        res = self.client.get("/api/jobs/", {"sort": "id; DROP TABLE accounts_user--"})
        self.assertEqual(res.status_code, 400)
        res_ok = self.client.get("/api/jobs/", {"sort": "title"})
        self.assertEqual(res_ok.status_code, 200)
        self.assertEqual(len(res_ok.json()), 1)


class SecureAuthTests(TestCase):
    """Phase 1 Feature 5: Argon2id hashing, hash upgrade on login, HttpOnly cookies, rotation, CORS."""

    def test_new_passwords_use_argon2id_and_pbkdf2_upgrades_on_login(self):
        from django.contrib.auth.hashers import make_password
        from rest_framework.test import APIClient

        user = User.objects.create_user(
            email="argon@example.com",
            password="StrongPassword123!",
            role="candidate",
        )
        self.assertTrue(user.password.startswith("argon2$"))

        # Simulate legacy PBKDF2 hash and verify login upgrades it to argon2$
        user.password = make_password("StrongPassword123!", hasher="pbkdf2_sha256")
        user.save(update_fields=["password"])
        self.assertTrue(user.password.startswith("pbkdf2_sha256$"))

        client = APIClient()
        res = client.post(
            "/api/auth/login/",
            {"email": "argon@example.com", "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        user.refresh_from_db()
        self.assertTrue(user.password.startswith("argon2$"))

        # HttpOnly cookies set & usable without Bearer header
        self.assertIn(settings.JWT_ACCESS_COOKIE_NAME, res.cookies)
        self.assertTrue(res.cookies[settings.JWT_ACCESS_COOKIE_NAME]["httponly"])
        self.assertIn(settings.JWT_REFRESH_COOKIE_NAME, res.cookies)
        self.assertTrue(res.cookies[settings.JWT_REFRESH_COOKIE_NAME]["httponly"])

        # Authenticated endpoint works using only HttpOnly cookie
        me_res = client.get("/api/auth/me/")
        self.assertEqual(me_res.status_code, 200)
        self.assertEqual(me_res.json()["email"], "argon@example.com")

        # Refresh rotates token & issues new cookies
        refresh_res = client.post("/api/auth/token/refresh/", {}, format="json")
        self.assertEqual(refresh_res.status_code, 200)
        self.assertIn(settings.JWT_ACCESS_COOKIE_NAME, refresh_res.cookies)

        # Logout clears cookies
        logout_res = client.post("/api/auth/logout/", {}, format="json")
        self.assertEqual(logout_res.status_code, 200)
        self.assertEqual(logout_res.cookies[settings.JWT_ACCESS_COOKIE_NAME].value, "")

    def test_cors_explicit_allowlist_and_security_headers(self):
        self.assertFalse(settings.CORS_ALLOW_ALL_ORIGINS)
        self.assertTrue(settings.SECURE_CONTENT_TYPE_NOSNIFF)
        self.assertEqual(settings.X_FRAME_OPTIONS, "DENY")


class BackupAndRestoreTests(TestCase):
    """Phase 1 Feature 6: Compressed backup creation, 7d/4w retention, and dry-run restore."""

    def test_backup_creates_archive_applies_retention_and_dry_run_restores(self):
        import io
        import tempfile
        from pathlib import Path
        from django.core.management import call_command
        from jobs.management.commands.backup_platform import apply_retention

        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp)
            daily_dir = out_dir / "daily"
            daily_dir.mkdir(parents=True, exist_ok=True)
            # Pre-populate 8 stale daily archives to verify 7-daily retention pruning
            for i in range(8):
                (daily_dir / f"smarthire-backup-2026010{i}-000000.tar.gz").write_bytes(b"old")

            stdout = io.StringIO()
            call_command("backup_platform", output_dir=str(out_dir), weekly=True, skip_upload=True, stdout=stdout)

            daily_archives = list(daily_dir.glob("smarthire-backup-*.tar.gz"))
            weekly_archives = list((out_dir / "weekly").glob("smarthire-backup-*.tar.gz"))
            self.assertEqual(len(daily_archives), 7)
            self.assertEqual(len(weekly_archives), 1)

            newest = sorted(daily_archives, key=lambda p: p.name, reverse=True)[0]
            restore_out = io.StringIO()
            call_command("restore_platform", str(newest), dry_run=True, stdout=restore_out)
            self.assertIn("Dry-run OK", restore_out.getvalue())

            # Verify apply_retention directly for 4 weekly limit
            for i in range(5):
                (out_dir / "weekly" / f"smarthire-backup-2026011{i}-000000.tar.gz").write_bytes(b"old")
            apply_retention(out_dir / "weekly", 4)
            self.assertEqual(len(list((out_dir / "weekly").glob("smarthire-backup-*.tar.gz"))), 4)


class GlobalErrorHandlingTests(TestCase):
    """Phase 2 Feature 2: Consistent error shape, 404 JSON, no stack leaks, Pending Evaluation fallback."""

    def test_consistent_error_shape_and_request_id_header(self):
        from rest_framework.test import APIClient

        client = APIClient()
        res = client.get("/api/nonexistent-endpoint-xyz/", HTTP_X_REQUEST_ID="req-test-404")
        self.assertEqual(res.status_code, 404)
        self.assertEqual(res["X-Request-Id"], "req-test-404")
        body = res.json()
        self.assertFalse(body["success"])
        self.assertEqual(body["error"]["code"], "not_found")
        self.assertEqual(body["error"]["requestId"], "req-test-404")

    def test_end_interview_saves_pending_evaluation_when_gemini_fails(self):
        from rest_framework.test import APIClient
        from jobs.models import CandidateApplication, JobOpening

        cand = User.objects.create_user(
            email="err-cand@example.com", password="StrongPassword123!", role="candidate"
        )
        rec = User.objects.create_user(
            email="err-rec@company.com", password="StrongPassword123!", role="recruiter", recruiter_status="approved"
        )
        job = JobOpening.objects.create(id="job-err-1", title="QA", company="SafeCo", created_by=rec)
        app = CandidateApplication.objects.create(
            id="app-err-1",
            candidate=cand,
            job=job,
            name="Err Cand",
            email=cand.email,
            match_score=85,
            recruiter_approved_interview=True,
            status="Interview In Progress",
        )
        client = APIClient()
        client.force_authenticate(user=cand)
        with patch("jobs.views.evaluate_interview_answers", side_effect=RuntimeError("Gemini 503")):
            res = client.post(
                "/api/interviews/end/",
                {
                    "application_id": app.id,
                    "transcript": [{"id": "t1", "sender": "candidate", "text": "My answer"}],
                },
                format="json",
            )
        self.assertEqual(res.status_code, 202)
        self.assertTrue(res.json().get("pendingEvaluation"))
        app.refresh_from_db()
        self.assertEqual(app.status, "Pending Evaluation")
        self.assertEqual(len(app.transcript), 1)


class StructuredLoggingTests(SimpleTestCase):
    """Phase 2 Feature 3: JSON formatting, requestId context, and secret/PII redaction."""

    def test_json_formatter_outputs_valid_json_and_redacts_secrets(self):
        import json
        import logging
        from config.logging_utils import JsonLogFormatter, set_log_context

        set_log_context(request_id="req-log-123", trace_id="trace-abc-456")
        formatter = JsonLogFormatter()
        record = logging.LogRecord(
            name="smarthire.test",
            level=logging.INFO,
            pathname=__file__,
            lineno=1,
            msg="Auth failed password=MySecret123 Authorization: Bearer eyJhbGciOi.abc.def api_key=AIzaSyDummySecretKey12345",
            args=(),
            exc_info=None,
        )
        formatted = formatter.format(record)
        parsed = json.loads(formatted)
        self.assertEqual(parsed["level"], "INFO")
        self.assertEqual(parsed["requestId"], "req-log-123")
        self.assertEqual(parsed["traceId"], "trace-abc-456")
        self.assertNotIn("MySecret123", parsed["message"])
        self.assertNotIn("eyJhbGciOi", parsed["message"])
        self.assertNotIn("AIzaSyDummySecretKey12345", parsed["message"])
        self.assertIn("[REDACTED]", parsed["message"])


class OpenTelemetryTests(SimpleTestCase):
    """Phase 2 Feature 5: W3C traceparent propagation into headers, logs, and error payloads."""

    def test_traceparent_propagates_to_response_headers_and_error_body(self):
        from rest_framework.test import APIClient

        client = APIClient()
        trace_id = "0123456789abcdef0123456789abcdef"
        traceparent = f"00-{trace_id}-1111222233334444-01"
        res = client.get("/api/nonexistent-otel-check/", HTTP_TRACEPARENT=traceparent)
        self.assertEqual(res.status_code, 404)
        self.assertEqual(res["X-Trace-Id"], trace_id)
        self.assertEqual(res["traceparent"], traceparent)
        self.assertEqual(res.json()["error"]["traceId"], trace_id)


class PendingEvaluationRecoveryTests(TestCase):
    """Phase 2 follow-up: Admin & CLI retry for Pending Evaluation interviews."""

    def test_admin_retry_pending_evaluations_recovers_application(self):
        from rest_framework.test import APIClient
        from jobs.models import CandidateApplication, JobOpening

        admin = User.objects.create_superuser(email="admin@example.com", password="AdminPassword123!")
        cand = User.objects.create_user(email="pend-cand@example.com", password="StrongPassword123!", role="candidate")
        rec = User.objects.create_user(
            email="pend-rec@company.com", password="StrongPassword123!", role="recruiter", recruiter_status="approved"
        )
        job = JobOpening.objects.create(id="job-pend-1", title="Backend", company="SafeCo", created_by=rec)
        app = CandidateApplication.objects.create(
            id="app-pend-1",
            candidate=cand,
            job=job,
            name="Pend Cand",
            email=cand.email,
            match_score=80,
            status="Pending Evaluation",
            transcript=[{"sender": "candidate", "text": "Answer"}],
        )
        client = APIClient()
        client.force_authenticate(user=admin)
        mock_eval = {
            "overall_score": 84,
            "skills_match_score": 85,
            "experience_match_score": 80,
            "education_match_score": 88,
            "recommendation": "Recommended",
            "eligibility": "Eligible",
            "ai_feedback": "Recovered evaluation.",
        }
        with patch("jobs.management.commands.retry_pending_evaluations.evaluate_interview_answers", return_value=mock_eval):
            res = client.post("/api/admin/applications/retry-pending/", {"application_id": app.id}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["succeeded"], 1)
        app.refresh_from_db()
        self.assertEqual(app.status, "Interview Completed")
        self.assertEqual(app.overall_score, 84)

    def test_recruiter_cannot_modify_or_view_other_recruiter_job_or_applicant(self):
        self.client.force_authenticate(user=self.rec_b)
        self.assertEqual(
            self.client.patch(f"/api/jobs/{self.job_a.id}/", {"title": "Hijacked"}, format="json").status_code,
            403,
        )
        self.assertEqual(
            self.client.post(f"/api/applications/{self.app_a.id}/approve-interview/").status_code,
            403,
        )
        apps_res = self.client.get("/api/applications/")
        self.assertEqual(apps_res.status_code, 200)
        self.assertEqual(apps_res.json(), [])
        res_doc = self.client.get("/api/storage/secure-url/", {"key": "resumes/canda.pdf"})
        self.assertEqual(res_doc.status_code, 403)


class SQLInjectionProtectionTests(TestCase):
    """Phase 1 Feature 4: Parameterized ORM queries, schema validation & sort whitelisting."""

    def setUp(self):
        from rest_framework.test import APIClient

        self.client = APIClient()
        self.recruiter = User.objects.create_user(
            email="sqli-rec@company.com",
            password="StrongPassword123!",
            role="recruiter",
            recruiter_status="approved",
        )
        self.job = JobOpening.objects.create(
            id="job-sqli-1",
            title="Python Developer",
            company="SafeCorp",
            created_by=self.recruiter,
        )

    def test_common_sqli_payloads_in_search_do_not_bypass_or_error(self):
        payloads = [
            "' OR '1'='1",
            "'; DROP TABLE jobs_jobopening; --",
            "1 UNION SELECT username, password FROM accounts_user--",
            "\" OR \"\"=\"",
        ]
        for payload in payloads:
            res = self.client.get("/api/jobs/", {"q": payload})
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.json(), [])
        # Table and row must still exist intact
        self.assertTrue(JobOpening.objects.filter(id=self.job.id).exists())

    def test_invalid_sort_field_rejected_with_400(self):
        res = self.client.get("/api/jobs/", {"sort": "id; DROP TABLE accounts_user--"})
        self.assertEqual(res.status_code, 400)
        res_ok = self.client.get("/api/jobs/", {"sort": "title"})
        self.assertEqual(res_ok.status_code, 200)
        self.assertEqual(len(res_ok.json()), 1)


class SecureAuthTests(TestCase):
    """Phase 1 Feature 5: Argon2id hashing, hash upgrade on login, HttpOnly cookies, rotation, CORS."""

    def test_new_passwords_use_argon2id_and_pbkdf2_upgrades_on_login(self):
        from django.contrib.auth.hashers import make_password
        from rest_framework.test import APIClient

        user = User.objects.create_user(
            email="argon@example.com",
            password="StrongPassword123!",
            role="candidate",
        )
        self.assertTrue(user.password.startswith("argon2$"))

        # Simulate legacy PBKDF2 hash and verify login upgrades it to argon2$
        user.password = make_password("StrongPassword123!", hasher="pbkdf2_sha256")
        user.save(update_fields=["password"])
        self.assertTrue(user.password.startswith("pbkdf2_sha256$"))

        client = APIClient()
        res = client.post(
            "/api/auth/login/",
            {"email": "argon@example.com", "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        user.refresh_from_db()
        self.assertTrue(user.password.startswith("argon2$"))

        # HttpOnly cookies set & usable without Bearer header
        self.assertIn(settings.JWT_ACCESS_COOKIE_NAME, res.cookies)
        self.assertTrue(res.cookies[settings.JWT_ACCESS_COOKIE_NAME]["httponly"])
        self.assertIn(settings.JWT_REFRESH_COOKIE_NAME, res.cookies)
        self.assertTrue(res.cookies[settings.JWT_REFRESH_COOKIE_NAME]["httponly"])

        # Authenticated endpoint works using only HttpOnly cookie
        me_res = client.get("/api/auth/me/")
        self.assertEqual(me_res.status_code, 200)
        self.assertEqual(me_res.json()["email"], "argon@example.com")

        # Refresh rotates token & issues new cookies
        refresh_res = client.post("/api/auth/token/refresh/", {}, format="json")
        self.assertEqual(refresh_res.status_code, 200)
        self.assertIn(settings.JWT_ACCESS_COOKIE_NAME, refresh_res.cookies)

        # Logout clears cookies
        logout_res = client.post("/api/auth/logout/", {}, format="json")
        self.assertEqual(logout_res.status_code, 200)
        self.assertEqual(logout_res.cookies[settings.JWT_ACCESS_COOKIE_NAME].value, "")

    def test_cors_explicit_allowlist_and_security_headers(self):
        self.assertFalse(settings.CORS_ALLOW_ALL_ORIGINS)
        self.assertTrue(settings.SECURE_CONTENT_TYPE_NOSNIFF)
        self.assertEqual(settings.X_FRAME_OPTIONS, "DENY")


class BackupAndRestoreTests(TestCase):
    """Phase 1 Feature 6: Compressed backup creation, 7d/4w retention, and dry-run restore."""

    def test_backup_creates_archive_applies_retention_and_dry_run_restores(self):
        import io
        import tempfile
        from pathlib import Path
        from django.core.management import call_command
        from jobs.management.commands.backup_platform import apply_retention

        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp)
            daily_dir = out_dir / "daily"
            daily_dir.mkdir(parents=True, exist_ok=True)
            # Pre-populate 8 stale daily archives to verify 7-daily retention pruning
            for i in range(8):
                (daily_dir / f"smarthire-backup-2026010{i}-000000.tar.gz").write_bytes(b"old")

            stdout = io.StringIO()
            call_command("backup_platform", output_dir=str(out_dir), weekly=True, skip_upload=True, stdout=stdout)

            daily_archives = list(daily_dir.glob("smarthire-backup-*.tar.gz"))
            weekly_archives = list((out_dir / "weekly").glob("smarthire-backup-*.tar.gz"))
            self.assertEqual(len(daily_archives), 7)
            self.assertEqual(len(weekly_archives), 1)

            newest = sorted(daily_archives, key=lambda p: p.name, reverse=True)[0]
            restore_out = io.StringIO()
            call_command("restore_platform", str(newest), dry_run=True, stdout=restore_out)
            self.assertIn("Dry-run OK", restore_out.getvalue())

            # Verify apply_retention directly for 4 weekly limit
            for i in range(5):
                (out_dir / "weekly" / f"smarthire-backup-2026011{i}-000000.tar.gz").write_bytes(b"old")
            apply_retention(out_dir / "weekly", 4)
            self.assertEqual(len(list((out_dir / "weekly").glob("smarthire-backup-*.tar.gz"))), 4)


class GlobalErrorHandlingTests(TestCase):
    """Phase 2 Feature 2: Consistent error shape, 404 JSON, no stack leaks, Pending Evaluation fallback."""

    def test_consistent_error_shape_and_request_id_header(self):
        from rest_framework.test import APIClient

        client = APIClient()
        res = client.get("/api/nonexistent-endpoint-xyz/", HTTP_X_REQUEST_ID="req-test-404")
        self.assertEqual(res.status_code, 404)
        self.assertEqual(res["X-Request-Id"], "req-test-404")
        body = res.json()
        self.assertFalse(body["success"])
        self.assertEqual(body["error"]["code"], "not_found")
        self.assertEqual(body["error"]["requestId"], "req-test-404")

    def test_end_interview_saves_pending_evaluation_when_gemini_fails(self):
        from rest_framework.test import APIClient
        from jobs.models import CandidateApplication, JobOpening

        cand = User.objects.create_user(
            email="err-cand@example.com", password="StrongPassword123!", role="candidate"
        )
        rec = User.objects.create_user(
            email="err-rec@company.com", password="StrongPassword123!", role="recruiter", recruiter_status="approved"
        )
        job = JobOpening.objects.create(id="job-err-1", title="QA", company="SafeCo", created_by=rec)
        app = CandidateApplication.objects.create(
            id="app-err-1",
            candidate=cand,
            job=job,
            name="Err Cand",
            email=cand.email,
            match_score=85,
            recruiter_approved_interview=True,
            status="Interview In Progress",
        )
        client = APIClient()
        client.force_authenticate(user=cand)
        with patch("jobs.views.evaluate_interview_answers", side_effect=RuntimeError("Gemini 503")):
            res = client.post(
                "/api/interviews/end/",
                {
                    "application_id": app.id,
                    "transcript": [{"id": "t1", "sender": "candidate", "text": "My answer"}],
                },
                format="json",
            )
        self.assertEqual(res.status_code, 202)
        self.assertTrue(res.json().get("pendingEvaluation"))
        app.refresh_from_db()
        self.assertEqual(app.status, "Pending Evaluation")
        self.assertEqual(len(app.transcript), 1)


class StructuredLoggingTests(SimpleTestCase):
    """Phase 2 Feature 3: JSON formatting, requestId context, and secret/PII redaction."""

    def test_json_formatter_outputs_valid_json_and_redacts_secrets(self):
        import json
        import logging
        from config.logging_utils import JsonLogFormatter, set_log_context

        set_log_context(request_id="req-log-123", trace_id="trace-abc-456")
        formatter = JsonLogFormatter()
        record = logging.LogRecord(
            name="smarthire.test",
            level=logging.INFO,
            pathname=__file__,
            lineno=1,
            msg="Auth failed password=MySecret123 Authorization: Bearer eyJhbGciOi.abc.def api_key=AIzaSyDummySecretKey12345",
            args=(),
            exc_info=None,
        )
        formatted = formatter.format(record)
        parsed = json.loads(formatted)
        self.assertEqual(parsed["level"], "INFO")
        self.assertEqual(parsed["requestId"], "req-log-123")
        self.assertEqual(parsed["traceId"], "trace-abc-456")
        self.assertNotIn("MySecret123", parsed["message"])
        self.assertNotIn("eyJhbGciOi", parsed["message"])
        self.assertNotIn("AIzaSyDummySecretKey12345", parsed["message"])
        self.assertIn("[REDACTED]", parsed["message"])


class OpenTelemetryTests(SimpleTestCase):
    """Phase 2 Feature 5: W3C traceparent propagation into headers, logs, and error payloads."""

    def test_traceparent_propagates_to_response_headers_and_error_body(self):
        from rest_framework.test import APIClient

        client = APIClient()
        trace_id = "0123456789abcdef0123456789abcdef"
        traceparent = f"00-{trace_id}-1111222233334444-01"
        res = client.get("/api/nonexistent-otel-check/", HTTP_TRACEPARENT=traceparent)
        self.assertEqual(res.status_code, 404)
        self.assertEqual(res["X-Trace-Id"], trace_id)
        self.assertEqual(res["traceparent"], traceparent)
        self.assertEqual(res.json()["error"]["traceId"], trace_id)


class PendingEvaluationRecoveryTests(TestCase):
    """Phase 2 follow-up: Admin & CLI retry for Pending Evaluation interviews."""

    def test_admin_retry_pending_evaluations_recovers_application(self):
        from rest_framework.test import APIClient
        from jobs.models import CandidateApplication, JobOpening

        admin = User.objects.create_superuser(email="admin@example.com", password="AdminPassword123!")
        cand = User.objects.create_user(email="pend-cand@example.com", password="StrongPassword123!", role="candidate")
        rec = User.objects.create_user(
            email="pend-rec@company.com", password="StrongPassword123!", role="recruiter", recruiter_status="approved"
        )
        job = JobOpening.objects.create(id="job-pend-1", title="Backend", company="SafeCo", created_by=rec)
        app = CandidateApplication.objects.create(
            id="app-pend-1",
            candidate=cand,
            job=job,
            name="Pend Cand",
            email=cand.email,
            match_score=80,
            status="Pending Evaluation",
            transcript=[{"sender": "candidate", "text": "Answer"}],
        )
        client = APIClient()
        client.force_authenticate(user=admin)
        mock_eval = {
            "overall_score": 84,
            "skills_match_score": 85,
            "experience_match_score": 80,
            "education_match_score": 88,
            "recommendation": "Recommended",
            "eligibility": "Eligible",
            "ai_feedback": "Recovered evaluation.",
        }
        with patch("jobs.management.commands.retry_pending_evaluations.evaluate_interview_answers", return_value=mock_eval):
            res = client.post("/api/admin/applications/retry-pending/", {"application_id": app.id}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["succeeded"], 1)
        app.refresh_from_db()
        self.assertEqual(app.status, "Interview Completed")
        self.assertEqual(app.overall_score, 84)
