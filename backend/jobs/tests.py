from unittest.mock import patch
from django.test import TestCase
from django.core import signing
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from accounts.models import User
from .did_service import DIDServiceError
from .gemini_service import _fallback_match, generate_interview_questions, respond_to_interview_message
from .models import CandidateApplication, City, Country, JobOpening


class ResumeProfilePersistenceTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.candidate = User.objects.create_user(
            email="profile-candidate@example.org",
            password="test-password",
            full_name="Profile Candidate",
            role="candidate",
        )
        self.job = JobOpening.objects.create(
            title="Backend Engineer",
            technical_skills=["Python", "Django"],
        )
        self.country = Country.objects.create(name="United Kingdom", iso2="GB", aliases="UK, Britain")
        self.city = City.objects.create(name="London", country=self.country, state="England")
        self.client.force_authenticate(self.candidate)

    @patch("jobs.views.analyze_resume_and_match")
    def test_application_persists_structured_resume_profile(self, analyze_resume):
        analyze_resume.return_value = {
            "match_score": 82,
            "skills_match_score": 90,
            "experience_match_score": 75,
            "education_match_score": 80,
            "recommendation": "Highly Recommended",
            "eligibility": "Directly Eligible (Priority)",
            "full_name": "Profile Candidate",
            "extracted_email": "profile-candidate@example.org",
            "extracted_phone": "+1234567890",
            "extracted_location": "London",
            "extracted_skills": ["Python", "Django"],
            "languages": ["English", "Urdu"],
            "education": "Computer Science",
            "education_institute": "Example University",
            "experience_title": "Backend Developer",
            "experience_desc": "Built API services.",
            "career_level": "Mid Level",
            "skills_matched": ["Python", "Django"],
            "skills_missing": [],
        }

        response = self.client.post(
            "/api/applications/",
            {
                "job_id": self.job.id,
                "country_id": self.country.id,
                "city_id": self.city.id,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        profile = response.json()["parsedData"]
        self.assertEqual(profile["languages"], ["English", "Urdu"])
        self.assertEqual(profile["skills"], ["Python", "Django"])
        self.assertEqual(profile["education"]["degree"], "Computer Science")
        self.assertEqual(profile["experience"]["title"], "Backend Developer")
        application = CandidateApplication.objects.get(id=response.json()["id"])
        self.assertEqual(application.parsed_data, profile)

    @patch("jobs.views.generate_presigned_url", return_value="https://example.test/resume.png")
    @patch("jobs.views.upload_resume", return_value={"key": "resumes/resume.png"})
    @patch("jobs.views.generate_interview_questions", return_value=[
        "Question 1", "Question 2", "Question 3", "Question 4", "Question 5",
    ])
    @patch("jobs.views.analyze_resume_and_match")
    def test_image_resume_is_passed_to_multimodal_profile_analysis(
        self, analyze_resume, generate_questions, _upload_resume, _presigned_url
    ):
        analyze_resume.return_value = {
            "match_score": 82,
            "skills_match_score": 90,
            "experience_match_score": 75,
            "education_match_score": 80,
            "full_name": "Profile Candidate",
            "extracted_skills": ["Python", "Django"],
            "languages": ["English"],
            "skills_matched": ["Python"],
            "skills_missing": ["Django"],
        }
        image_bytes = b"\x89PNG\r\n\x1a\nresume-image"
        image = SimpleUploadedFile("resume.png", image_bytes, content_type="image/png")

        with self.assertLogs("jobs.views", level="INFO") as captured:
            response = self.client.post(
                "/api/applications/",
                {
                    "job_id": self.job.id,
                    "country_id": self.country.id,
                    "city_id": self.city.id,
                    "resumeFile": image,
                },
                format="multipart",
            )

        self.assertEqual(response.status_code, 201)
        analysis_kwargs = analyze_resume.call_args.kwargs
        self.assertEqual(analysis_kwargs["resume_bytes"], image_bytes)
        self.assertEqual(analysis_kwargs["resume_mime_type"], "image/png")
        self.assertEqual(len(response.json()["interviewQuestions"]), 5)
        self.assertIn("score=round(0.40*90 + 0.35*75 + 0.25*80)=82", " ".join(captured.output))
        generate_questions.assert_called_once()

    def test_fallback_does_not_inflate_scores_without_resume_evidence(self):
        result = _fallback_match(
            candidate_data={},
            job_data={"technical_skills": ["Python"]},
        )

        self.assertEqual(result["skills_match_score"], 0)
        self.assertEqual(result["experience_match_score"], 0)
        self.assertEqual(result["education_match_score"], 0)
        self.assertEqual(result["match_score"], 0)

    @patch("jobs.gemini_service._call_gemini", return_value="")
    def test_five_minute_interview_gets_five_fallback_questions(self, _call_gemini):
        questions = generate_interview_questions(
            {
                "title": "Backend Engineer",
                "technical_skills": ["Python", "Django"],
                "interview_duration": "5 minutes",
            },
            candidate_profile={"skills": ["PostgreSQL"]},
        )

        self.assertEqual(len(questions), 5)
        self.assertEqual(len(set(questions)), 5)


class InterviewSessionAndRetakeLockTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.candidate = User.objects.create_user(
            email="candidate@example.org",
            password="test-password",
            full_name="Test Candidate",
            role="candidate",
        )
        self.recruiter = User.objects.create_user(
            email="recruiter@example.org",
            password="test-password",
            full_name="Test Recruiter",
            role="recruiter",
            recruiter_status="approved",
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
            status="Pending Interview Approval",
            overall_score=0,
        )
        self.client.force_authenticate(self.candidate)

    @patch("jobs.views.stop_retell_call")
    @patch(
        "jobs.views.create_did_echo_session",
        side_effect=DIDServiceError("D-ID agent lookup failed (403): Forbidden", status_code=403),
    )
    @patch(
        "jobs.views.create_retell_web_call",
        return_value={
            "call_id": "retell-call",
            "access_token": "retell-token",
            "transport": "gateway",
            "ice_servers": [],
            "expires_at": 123,
            "agent_id": "retell-agent",
        },
    )
    def test_did_forbidden_falls_back_to_retell_voice_interview(
        self, _create_retell_call, _create_did_session, stop_retell_call
    ):
        self.application.recruiter_approved_interview = True
        self.application.status = "Interview Scheduled"
        self.application.save(update_fields=["recruiter_approved_interview", "status"])

        response = self.client.post(
            "/api/interviews/start/",
            {"application_id": self.application.id},
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["did"]["mode"], "fallback")
        self.assertEqual(response.json()["retell"]["call_id"], "retell-call")
        monitor_claims = signing.loads(
            response.json()["transcript_monitor"]["token"],
            salt="jobs.retell_transcript",
            max_age=300,
        )
        self.assertEqual(monitor_claims["application_id"], str(self.application.id))
        self.assertEqual(monitor_claims["call_id"], "retell-call")
        self.application.refresh_from_db()
        self.assertEqual(self.application.status, "Interview In Progress")
        stop_retell_call.assert_not_called()

    def test_candidate_cannot_open_or_schedule_interview_before_recruiter_approval(self):
        session_response = self.client.get(
            f"/api/applications/{self.application.id}/interview/session/"
        )
        self.assertEqual(session_response.status_code, 403)
        self.assertEqual(session_response.json()["code"], "interview_approval_pending")

        schedule_response = self.client.get(
            f"/api/applications/{self.application.id}/schedule/"
        )
        self.assertEqual(schedule_response.status_code, 403)
        submit_response = self.client.post(
            f"/api/applications/{self.application.id}/interview/",
            {"transcript": []},
            format="json",
        )
        self.assertEqual(submit_response.status_code, 403)

    def test_recruiter_approval_allows_candidate_to_open_and_schedule_interview(self):
        self.client.force_authenticate(self.recruiter)
        approval_response = self.client.post(
            f"/api/applications/{self.application.id}/approve-interview/"
        )
        self.assertEqual(approval_response.status_code, 200)
        self.assertTrue(
            approval_response.json()["application"]["recruiterApprovedInterview"]
        )

        self.client.force_authenticate(self.candidate)
        session_response = self.client.get(
            f"/api/applications/{self.application.id}/interview/session/"
        )
        self.assertEqual(session_response.status_code, 200)
        self.assertEqual(session_response.json()["status"], "Interview Scheduled")
        self.assertGreater(len(session_response.json()["questions"]), 0)
        self.assertIn("sender", session_response.json()["savedAnswers"][0])

        schedule_response = self.client.get(
            f"/api/applications/{self.application.id}/schedule/"
        )
        self.assertEqual(schedule_response.status_code, 200)
        self.assertIn("available_slots", schedule_response.json())

        post_response = self.client.post(
            f"/api/applications/{self.application.id}/schedule/",
            {"scheduled_date": "2026-12-10 14:30", "language": "Urdu"},
            format="json",
        )
        self.assertEqual(post_response.status_code, 200)
        self.assertEqual(post_response.json()["application"]["interviewLanguage"], "Urdu")

    def test_recruiter_can_approve_and_schedule_interview(self):
        self.client.force_authenticate(self.recruiter)
        response = self.client.post(
            f"/api/applications/{self.application.id}/schedule/",
            {"scheduled_date": "2026-12-10 14:30", "language": "English"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.application.refresh_from_db()
        self.assertTrue(self.application.recruiter_approved_interview)
        self.assertEqual(self.application.status, "Interview Scheduled")

    def test_approved_recruiter_can_update_job_details(self):
        self.client.force_authenticate(self.recruiter)
        response = self.client.patch(
            f"/api/jobs/{self.job.id}/",
            {"title": "Senior Full Stack Developer"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.job.refresh_from_db()
        self.assertEqual(self.job.title, "Senior Full Stack Developer")

    def test_submit_interview_succeeds_from_zero_score_and_locks_subsequent_attempts(self):
        self.application.recruiter_approved_interview = True
        self.application.status = "Interview Scheduled"
        self.application.save(update_fields=["recruiter_approved_interview", "status"])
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
        self.application.recruiter_approved_interview = True
        self.application.status = "Interview Completed"
        self.application.overall_score = 0
        self.application.save(update_fields=["recruiter_approved_interview", "status", "overall_score"])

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

    def test_recruiter_can_decline_pending_interview_and_candidate_stays_blocked(self):
        self.client.force_authenticate(self.recruiter)
        response = self.client.post(
            f"/api/applications/{self.application.id}/decline-interview/"
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["application"]["status"], "Interview Declined")

        self.client.force_authenticate(self.candidate)
        session_response = self.client.get(
            f"/api/applications/{self.application.id}/interview/session/"
        )
        self.assertEqual(session_response.status_code, 403)
        self.client.force_authenticate(self.recruiter)
        schedule_response = self.client.post(
            f"/api/applications/{self.application.id}/schedule/",
            {"scheduled_date": "2026-12-10 14:30"},
            format="json",
        )
        self.assertEqual(schedule_response.status_code, 409)

    def test_candidate_questions_receive_interviewer_response_and_persist(self):
        self.application.recruiter_approved_interview = True
        self.application.status = "Interview Scheduled"
        self.application.save(update_fields=["recruiter_approved_interview", "status"])
        self.client.get(f"/api/applications/{self.application.id}/interview/session/")

        with patch("jobs.views.respond_to_interview_message", return_value="I mean a project using React. Could you describe your part?"):
            response = self.client.post(
                f"/api/applications/{self.application.id}/interview/respond/",
                {"message": "What type of project would you like me to discuss?"},
                format="json",
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["interviewerMessage"]["text"], "I mean a project using React. Could you describe your part?")
        self.application.refresh_from_db()
        self.assertEqual(self.application.status, "Interview In Progress")
        self.assertEqual(self.application.transcript[-2]["text"], "What type of project would you like me to discuss?")
        self.assertEqual(self.application.transcript[-2]["sender"], "candidate")
        self.assertEqual(self.application.transcript[-1]["sender"], "ai")

    def test_recruiter_questions_override_gemini_generated_question_set(self):
        self.application.recruiter_approved_interview = True
        self.application.status = "Interview Scheduled"
        self.application.save(update_fields=["recruiter_approved_interview", "status"])
        self.job.interview_questions = ["Tell me about your most relevant project."]
        self.job.save(update_fields=["interview_questions"])

        with patch("jobs.views.generate_interview_questions") as generate_questions:
            response = self.client.get(f"/api/applications/{self.application.id}/interview/session/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual([question["text"] for question in response.json()["questions"]], self.job.interview_questions)
        generate_questions.assert_not_called()

    def test_interview_response_requires_approval_and_rejects_empty_messages(self):
        blocked = self.client.post(
            f"/api/applications/{self.application.id}/interview/respond/",
            {"message": "Can you clarify?"},
            format="json",
        )
        self.assertEqual(blocked.status_code, 403)

        self.application.recruiter_approved_interview = True
        self.application.save(update_fields=["recruiter_approved_interview"])
        empty = self.client.post(
            f"/api/applications/{self.application.id}/interview/respond/",
            {"message": "  "},
            format="json",
        )
        self.assertEqual(empty.status_code, 400)


class InterviewerFallbackTests(TestCase):
    @patch("jobs.gemini_service._call_gemini", return_value="")
    def test_candidate_questions_get_grounded_job_context_without_gemini(self, _):
        reply = respond_to_interview_message(
            {
                "title": "Full Stack Developer",
                "company": "Innovate Labs",
                "department": "Engineering",
                "description": "Build customer-facing web applications with the product team.",
                "technical_skills": ["React", "Django"],
                "interview_questions": ["Tell me about a project you built."],
            },
            "Test Candidate",
            [{"sender": "ai", "text": "Tell me about a project you built?"}],
            "What kind of projects would I work on?",
        )

        self.assertIn("customer-facing web applications", reply)
        self.assertIn("recruiter can help", reply)
        self.assertIn("project", reply.lower())

    @patch("jobs.gemini_service._call_gemini", return_value="")
    def test_clarification_fallback_rephrases_current_question(self, _):
        reply = respond_to_interview_message(
            {"title": "Full Stack Developer", "technical_skills": ["React"]},
            "Test Candidate",
            [{"sender": "ai", "text": "Tell me about yourself."}],
            "What type of introduction?",
        )

        self.assertIn("brief overview of your background", reply)
        self.assertIn("Tell me about yourself.", reply)


class LocationApiAndValidationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.pk = Country.objects.create(name="Pakistan", iso2="PK", aliases="PK, Pak")
        self.us = Country.objects.create(name="United States", iso2="US", aliases="USA, US, America")
        self.uk = Country.objects.create(name="United Kingdom", iso2="GB", aliases="UK, GB, Britain")

        self.lahore = City.objects.create(name="Lahore", country=self.pk, state="Punjab")
        self.karachi = City.objects.create(name="Karachi", country=self.pk, state="Sindh")
        self.islamabad = City.objects.create(name="Islamabad", country=self.pk, state="Islamabad")
        self.new_york = City.objects.create(name="New York", country=self.us, state="New York")

        self.candidate = User.objects.create_user(
            email="loc-candidate@example.org",
            password="test-password",
            full_name="Location Candidate",
            role="candidate",
        )
        self.job = JobOpening.objects.create(
            title="Full Stack Developer",
            technical_skills=["React", "Django"],
        )

    def test_country_search_by_name_and_alias(self):
        res_name = self.client.get("/api/locations/countries/", {"q": "pak", "limit": 10})
        self.assertEqual(res_name.status_code, 200)
        self.assertIn("Cache-Control", res_name.headers)
        self.assertEqual(res_name.json()["results"][0]["name"], "Pakistan")

        res_alias = self.client.get("/api/locations/countries/", {"q": "USA"})
        self.assertEqual(res_alias.status_code, 200)
        self.assertEqual(res_alias.json()["results"][0]["iso2"], "US")

        res_uk = self.client.get("/api/locations/countries/", {"q": "UK"})
        self.assertEqual(res_uk.status_code, 200)
        self.assertEqual(res_uk.json()["results"][0]["iso2"], "GB")

    def test_city_filter_and_pagination(self):
        res_page1 = self.client.get(
            f"/api/locations/countries/{self.pk.id}/cities/",
            {"page": 1, "limit": 2},
        )
        self.assertEqual(res_page1.status_code, 200)
        data1 = res_page1.json()
        self.assertEqual(len(data1["results"]), 2)
        self.assertEqual(data1["total"], 3)
        self.assertTrue(data1["hasMore"])

        res_page2 = self.client.get(
            f"/api/locations/countries/{self.pk.id}/cities/",
            {"page": 2, "limit": 2},
        )
        self.assertEqual(res_page2.status_code, 200)
        data2 = res_page2.json()
        self.assertEqual(len(data2["results"]), 1)
        self.assertFalse(data2["hasMore"])

        res_filter = self.client.get(
            f"/api/locations/countries/{self.pk.id}/cities/",
            {"q": "lah"},
        )
        self.assertEqual(res_filter.status_code, 200)
        self.assertEqual([c["name"] for c in res_filter.json()["results"]], ["Lahore"])

    def test_invalid_country_id_returns_400_or_404(self):
        res_bad = self.client.get("/api/locations/countries/not-an-id/cities/")
        self.assertEqual(res_bad.status_code, 400)

        res_missing = self.client.get("/api/locations/countries/999999/cities/")
        self.assertEqual(res_missing.status_code, 404)

    @patch("jobs.views.analyze_resume_and_match", return_value={"match_score": 85})
    def test_application_rejects_missing_or_mismatched_city(self, _):
        self.client.force_authenticate(self.candidate)

        res_missing = self.client.post(
            "/api/applications/",
            {"job_id": self.job.id},
            format="json",
        )
        self.assertEqual(res_missing.status_code, 400)

        res_mismatch = self.client.post(
            "/api/applications/",
            {
                "job_id": self.job.id,
                "country_id": self.pk.id,
                "city_id": self.new_york.id,
            },
            format="json",
        )
        self.assertEqual(res_mismatch.status_code, 400)
        self.assertIn("does not belong", res_mismatch.json()["detail"])

        res_valid = self.client.post(
            "/api/applications/",
            {
                "job_id": self.job.id,
                "country_id": self.pk.id,
                "city_id": self.lahore.id,
            },
            format="json",
        )
        self.assertEqual(res_valid.status_code, 201)
        body = res_valid.json()
        self.assertEqual(body["location"], "Lahore, Pakistan")
        self.assertEqual(body["countryId"], self.pk.id)
        self.assertEqual(body["cityId"], self.lahore.id)

