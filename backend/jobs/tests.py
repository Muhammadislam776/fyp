from unittest.mock import patch
from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import User
from .models import CandidateApplication, JobOpening


class InterviewSessionAndRetakeLockTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.candidate = User.objects.create_user(
            email="candidate@example.org",
            password="test-password",
            full_name="Test Candidate",
            role="candidate",
        )
        self.job = JobOpening.objects.create(
            title="Full Stack Developer",
            company="Innovate Labs",
            technical_skills=["React", "Django", "PostgreSQL"],
            interview_duration="5 minutes",
        )
        self.application = CandidateApplication.objects.create(
            candidate=self.candidate,
            job=self.job,
            name="Test Candidate",
            email="candidate@example.org",
            match_score=78,
            skills_match_score=100,
            experience_match_score=30,
            education_match_score=95,
            recommendation="Recommended",
            eligibility="Eligible",
            status="Interview Scheduled",
            overall_score=0,
        )
        self.client.force_authenticate(self.candidate)

    def test_new_application_with_default_zero_score_can_open_interview_session(self):
        response = self.client.get(f"/api/applications/{self.application.id}/interview/session/")

        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertFalse(data["alreadyCompleted"])
        self.assertEqual(data["status"], "Interview Scheduled")
        self.assertEqual(len(data["questions"]), 5)

    def test_new_application_with_default_zero_score_can_schedule_and_reschedule(self):
        get_res = self.client.get(f"/api/applications/{self.application.id}/schedule/")
        self.assertEqual(get_res.status_code, 200)
        self.assertIn("available_slots", get_res.json())

        post_res = self.client.post(
            f"/api/applications/{self.application.id}/schedule/",
            {"scheduled_date": "2026-12-10 14:30"},
            format="json",
        )
        self.assertEqual(post_res.status_code, 200)

    def test_submit_interview_succeeds_from_zero_score_and_locks_subsequent_attempts(self):
        mocked_eval = {
            "overall_score": 82,
            "skills_match_score": 85,
            "experience_match_score": 78,
            "education_match_score": 90,
            "recommendation": "Highly Recommended",
            "eligibility": "Directly Eligible (Priority)",
            "ai_feedback": "Strong full stack explanation.",
        }
        transcript = [
            {"sender": "ai", "text": "Introduce yourself."},
            {"sender": "candidate", "text": "I build React and Django applications."},
        ]

        with patch("jobs.views.evaluate_interview_answers", return_value=mocked_eval):
            submit_res = self.client.post(
                f"/api/applications/{self.application.id}/interview/",
                {"transcript": transcript},
                format="json",
            )

        self.assertEqual(submit_res.status_code, 200)
        self.application.refresh_from_db()
        self.assertEqual(self.application.status, "Interview Completed")
        self.assertEqual(self.application.overall_score, 82)

        # Session endpoint now reports alreadyCompleted and blocks new questions
        session_res = self.client.get(f"/api/applications/{self.application.id}/interview/session/")
        self.assertEqual(session_res.status_code, 200)
        session_data = session_res.json()
        self.assertTrue(session_data["alreadyCompleted"])
        self.assertEqual(session_data["status"], "Interview Completed")
        self.assertEqual(session_data["overallScore"], 82)
        self.assertEqual(session_data["questions"], [])

        # Scheduling and re-submitting are permanently blocked
        self.assertEqual(
            self.client.get(f"/api/applications/{self.application.id}/schedule/").status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                f"/api/applications/{self.application.id}/schedule/",
                {"scheduled_date": "2026-12-12 10:00"},
                format="json",
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                f"/api/applications/{self.application.id}/interview/",
                {"transcript": transcript},
                format="json",
            ).status_code,
            409,
        )

    def test_completed_interview_with_zero_score_remains_locked(self):
        self.application.status = "Interview Completed"
        self.application.overall_score = 0
        self.application.save(update_fields=["status", "overall_score"])

        session_res = self.client.get(f"/api/applications/{self.application.id}/interview/session/")
        self.assertEqual(session_res.status_code, 200)
        self.assertTrue(session_res.json()["alreadyCompleted"])
        self.assertEqual(session_res.json()["overallScore"], 0)
        self.assertEqual(
            self.client.get(f"/api/applications/{self.application.id}/schedule/").status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                f"/api/applications/{self.application.id}/interview/",
                {"transcript": []},
                format="json",
            ).status_code,
            409,
        )
