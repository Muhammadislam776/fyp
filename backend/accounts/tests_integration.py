from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import User
from jobs.models import City, Country


class EndToEndRecruitmentIntegrationTests(TestCase):
    """
    Phase 2 Feature 4: Full recruitment & AI interview integration flow
    using a resettable test DB with all external services mocked (Gemini, Retell, D-ID, R2, email).
    """

    def setUp(self):
        self.client = APIClient()

    def test_full_recruitment_and_interview_flow(self):
        # 1. Register candidate & recruiter
        cand_reg = self.client.post(
            "/api/auth/register/",
            {
                "full_name": "Integration Candidate",
                "email": "int-cand@example.com",
                "password": "StrongPassword123!",
                "confirm_password": "StrongPassword123!",
                "role": "candidate",
            },
            format="json",
        )
        self.assertEqual(cand_reg.status_code, 201)

        rec_reg = self.client.post(
            "/api/auth/register/",
            {
                "full_name": "Integration Recruiter",
                "email": "int-rec@company.com",
                "password": "StrongPassword123!",
                "confirm_password": "StrongPassword123!",
                "role": "recruiter",
            },
            format="json",
        )
        self.assertEqual(rec_reg.status_code, 201)

        # Admin approves recruiter
        admin_user = User.objects.create_superuser(
            email="admin@example.com",
            password="AdminPassword123!",
        )
        admin_client = APIClient()
        admin_client.force_authenticate(user=admin_user)
        rec_user = User.objects.get(email="int-rec@company.com")
        approve_res = admin_client.post(f"/api/admin/recruiters/{rec_user.id}/approve/")
        self.assertEqual(approve_res.status_code, 200)

        # 2. Login recruiter & candidate (HttpOnly cookies)
        rec_client = APIClient()
        rec_login = rec_client.post(
            "/api/auth/login/",
            {"email": "int-rec@company.com", "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(rec_login.status_code, 200)

        cand_client = APIClient()
        cand_login = cand_client.post(
            "/api/auth/login/",
            {"email": "int-cand@example.com", "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(cand_login.status_code, 200)

        # 3. Role access (403 checks)
        self.assertEqual(cand_client.get("/api/admin/dashboard/").status_code, 403)
        self.assertEqual(
            cand_client.post("/api/jobs/", {"title": "Unauthorized Job"}, format="json").status_code,
            403,
        )
        self.assertEqual(rec_client.get("/api/admin/dashboard/").status_code, 403)

        # 4. Create job (Recruiter)
        job_res = rec_client.post(
            "/api/jobs/",
            {
                "title": "Backend Python Engineer",
                "company": "IntegrationTech",
                "location": "Lahore, Pakistan",
                "employment_type": "Full-time",
                "work_mode": "Remote",
                "experience": "Entry Level",
                "description": "Build Django APIs.",
                "technical_skills": ["Python", "Django", "PostgreSQL"],
            },
            format="json",
        )
        self.assertEqual(job_res.status_code, 201)
        job_id = job_res.json()["id"]

        # 5. Apply to job (Candidate) — mock Gemini + R2
        mock_analysis = {
            "match_score": 88,
            "skills_match_score": 90,
            "experience_match_score": 85,
            "education_match_score": 90,
            "skills_matched": ["Python", "Django"],
            "skills_missing": ["PostgreSQL"],
            "recommendation": "Highly Recommended",
            "eligibility": "Directly Eligible (Priority)",
            "scoring_method": "mocked",
            "parsed_data": {"skills": ["Python", "Django"]},
        }
        country = Country.objects.create(name="Pakistan", iso2="PK")
        city = City.objects.create(country=country, name="Lahore")
        resume_file = SimpleUploadedFile("cv.pdf", b"%PDF-1.4 fake", content_type="application/pdf")
        with patch("jobs.views.analyze_resume_and_match", return_value=mock_analysis), patch(
            "jobs.views.generate_interview_questions",
            return_value=["Tell me about Django ORM.", "Explain REST APIs."],
        ), patch("jobs.views.upload_resume", return_value="resumes/mock-cv.pdf"):
            apply_res = cand_client.post(
                "/api/applications/",
                {
                    "job_id": job_id,
                    "name": "Integration Candidate",
                    "email": "int-cand@example.com",
                    "country_id": country.id,
                    "city_id": city.id,
                    "resumeFile": resume_file,
                },
                format="multipart",
            )
        self.assertEqual(apply_res.status_code, 201)
        app_id = apply_res.json()["id"]

        # 6. Start interview (Candidate) — mock Retell & D-ID
        mock_retell = {
            "call_id": "retell-call-mock-1",
            "access_token": "mock-retell-token",
            "transport": "gateway",
            "ice_servers": [],
            "expires_at": None,
            "agent_id": "mock-agent",
        }
        mock_did = {
            "session_id": "did-sess-mock-1",
            "session_url": "wss://mock.livekit/room/did-sess-mock-1",
            "livekit_url": "wss://mock.livekit",
            "session_token": "mock-did-token",
            "expires_at": "2026-12-31T00:00:00Z",
            "agent_id": "mock-did-agent",
            "presenter_type": "expressive",
            "bridge_token": "mock-bridge-token",
        }
        with patch("jobs.views.create_retell_web_call", return_value=mock_retell), patch(
            "jobs.views.create_did_echo_session", return_value=mock_did
        ):
            start_res = cand_client.post(
                "/api/interviews/start/",
                {"application_id": app_id},
                format="json",
            )
        self.assertEqual(start_res.status_code, 201)
        self.assertEqual(start_res.json()["retell"]["call_id"], "retell-call-mock-1")

        # 7. Submit answer (Candidate)
        save_res = cand_client.post(
            "/api/interviews/save-answer/",
            {
                "application_id": app_id,
                "question_id": "q1",
                "answer_text": "I use select_related and prefetch_related to optimize Django queries.",
                "sender": "candidate",
            },
            format="json",
        )
        self.assertEqual(save_res.status_code, 200)

        # 8. End interview & get result (Candidate) — mock Retell & Gemini evaluation
        mock_eval = {
            "overall_score": 86,
            "skills_match_score": 90,
            "experience_match_score": 84,
            "education_match_score": 85,
            "recommendation": "Highly Recommended",
            "eligibility": "Directly Eligible (Priority)",
            "ai_feedback": "Strong Django optimization knowledge.",
        }
        with patch("jobs.views.stop_retell_call", return_value=True), patch(
            "jobs.views.close_did_echo_sessions_for_application", return_value=None
        ), patch(
            "jobs.views.get_retell_call",
            return_value={
                "transcript_object": [
                    {"role": "agent", "content": "Tell me about Django ORM."},
                    {"role": "user", "content": "I use select_related and prefetch_related."},
                ],
                "recording_url": "https://recordings.example.com/mock.wav",
            },
        ), patch("jobs.views.evaluate_interview_answers", return_value=mock_eval):
            end_res = cand_client.post(
                "/api/interviews/end/",
                {"application_id": app_id, "retell_call_id": "retell-call-mock-1"},
                format="json",
            )
        self.assertEqual(end_res.status_code, 200)
        self.assertEqual(end_res.json()["evaluation"]["overall_score"], 86)

        result_res = cand_client.get(f"/api/applications/{app_id}/")
        self.assertEqual(result_res.status_code, 200)
        self.assertEqual(result_res.json()["status"], "Interview Completed")
        self.assertEqual(result_res.json()["overallScore"], 86)
