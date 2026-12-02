from unittest.mock import Mock, patch
from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import User
from .gemini_service import (
    InterviewAssistantUnavailable,
    conduct_interview_turn,
    evaluate_interview_answers,
)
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
            work_mode="Remote",
            location="Lahore",
            technical_skills=["React", "Django", "PostgreSQL"],
            responsibilities=["Build and maintain full-stack web features."],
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
        with patch("jobs.views.generate_opening_question", return_value="Hi Test, tell me about yourself!"):
            response = self.client.get(f"/api/applications/{self.application.id}/interview/session/")

        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertFalse(data["alreadyCompleted"])
        self.assertEqual(data["status"], "Interview Scheduled")
        self.assertTrue(data["conversational"])
        self.assertEqual(data["targetQuestionCount"], 5)
        self.assertEqual(data["openingMessage"], "Hi Test, tell me about yourself!")
        self.assertEqual(len(data["questions"]), 1)

    def test_interview_session_does_not_show_scripted_opening_when_ai_is_unavailable(self):
        with patch(
            "jobs.views.generate_opening_question",
            side_effect=InterviewAssistantUnavailable("The AI interviewer is unavailable. Please try again."),
        ):
            response = self.client.get(f"/api/applications/{self.application.id}/interview/session/")

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()["code"], "interview_assistant_unavailable")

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

    def test_conversational_clarification_and_candidate_question_do_not_skip_stage(self):
        mock_client = Mock()
        mock_client.models.generate_content.side_effect = [
            Mock(text='{"turn_type":"clarification","advance_stage":false,"should_complete":false,"reply":"Share your background, a project you enjoyed, and why this role interests you."}'),
            Mock(text='{"turn_type":"candidate_question","advance_stage":false,"should_complete":false,"reply":"The role uses React, Django, and PostgreSQL. What would you like to share about your background?"}'),
            Mock(text='{"turn_type":"answer_accepted","advance_stage":true,"should_complete":false,"reply":"That sounds like useful experience. What did you build with those tools?"}'),
            Mock(text='{"turn_type":"closing","advance_stage":true,"should_complete":true,"reply":"Thanks for sharing your experience. That is everything I wanted to cover today."}'),
        ]
        with patch("jobs.gemini_service.get_gemini_client", return_value=mock_client):
            clarify_res = self.client.post(
                f"/api/applications/{self.application.id}/interview/turn/",
                {
                    "message": "what type of introduction should I give?",
                    "conversation": [{"sender": "ai", "text": "Please introduce yourself."}],
                    "topic_index": 0,
                    "total_topics": 5,
                },
                format="json",
            )
            self.assertEqual(clarify_res.status_code, 200)
            clarify_data = clarify_res.json()
            self.assertEqual(clarify_data["turnType"], "clarification")
            self.assertFalse(clarify_data["advanceStage"])
            self.assertEqual(clarify_data["nextTopicIndex"], 0)
            self.assertFalse(clarify_data["shouldComplete"])

            reverse_q_res = self.client.post(
                f"/api/applications/{self.application.id}/interview/turn/",
                {
                    "message": "What tech stack does this team use?",
                    "conversation": [{"sender": "ai", "text": "Please introduce yourself."}],
                    "topic_index": 0,
                    "total_topics": 5,
                },
                format="json",
            )
            self.assertEqual(reverse_q_res.status_code, 200)
            reverse_q_data = reverse_q_res.json()
            self.assertEqual(reverse_q_data["turnType"], "candidate_question")
            self.assertFalse(reverse_q_data["advanceStage"])
            self.assertEqual(reverse_q_data["nextTopicIndex"], 0)
            self.assertIn("React", reverse_q_data["reply"])

            answer_res = self.client.post(
                f"/api/applications/{self.application.id}/interview/turn/",
                {
                    "message": "I am a full stack developer with 2 years of experience building React and Django web apps.",
                    "conversation": [{"sender": "ai", "text": "Please introduce yourself."}],
                    "topic_index": 0,
                    "total_topics": 5,
                },
                format="json",
            )
            self.assertEqual(answer_res.status_code, 200)
            answer_data = answer_res.json()
            self.assertTrue(answer_data["advanceStage"])
            self.assertEqual(answer_data["nextTopicIndex"], 1)
            self.assertFalse(answer_data["shouldComplete"])

            final_res = self.client.post(
                f"/api/applications/{self.application.id}/interview/turn/",
                {
                    "message": "My strongest strength is full-stack debugging and clean API design.",
                    "conversation": [],
                    "topic_index": 4,
                    "total_topics": 5,
                },
                format="json",
            )
            self.assertEqual(final_res.status_code, 200)
            final_data = final_res.json()
            self.assertTrue(final_data["advanceStage"])
            self.assertTrue(final_data["shouldComplete"])
            self.assertEqual(final_data["turnType"], "closing")

    def test_interview_turn_does_not_use_scripted_questions_when_ai_is_unavailable(self):
        with patch("jobs.gemini_service.get_gemini_client", return_value=None):
            response = self.client.post(
                f"/api/applications/{self.application.id}/interview/turn/",
                {
                    "message": "I built a Django API for a student project.",
                    "conversation": [{"sender": "ai", "text": "Tell me about yourself."}],
                    "topic_index": 0,
                    "total_topics": 5,
                },
                format="json",
            )

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()["code"], "interview_assistant_unavailable")

    def test_evaluation_ignores_clarification_turns_so_candidate_is_not_penalized(self):
        transcript = [
            {"sender": "ai", "text": "Could you introduce yourself?"},
            {"sender": "candidate", "text": "what type of introduction?", "turnType": "clarification"},
            {"sender": "ai", "text": "Share your background and key React/Django projects."},
            {
                "sender": "candidate",
                "text": "I have built full stack production applications using React, Django, and PostgreSQL.",
                "turnType": "answer_accepted",
            },
        ]
        with patch("jobs.gemini_service.get_gemini_client", return_value=None):
            result = evaluate_interview_answers(
                {
                    "title": self.job.title,
                    "company": self.job.company,
                    "technical_skills": self.job.technical_skills,
                },
                {"name": self.application.name, "education_match_score": 80},
                transcript,
            )
        self.assertEqual(result["response_count"], 1)
        self.assertGreater(result["overall_score"], 20)

    def test_interviewer_can_ask_one_follow_up_then_advances_after_answer(self):
        mock_client = Mock()
        mock_client.models.generate_content.side_effect = [
            Mock(text='{"turn_type":"follow_up","advance_stage":false,"should_complete":false,"reply":"What was the main trade-off you had to consider?"}'),
            Mock(text='{"turn_type":"answer_accepted","advance_stage":true,"should_complete":false,"reply":"That makes sense. What was your role on the project?"}'),
        ]
        job_data = {
            "title": self.job.title,
            "company": self.job.company,
            "technical_skills": self.job.technical_skills,
        }
        candidate_data = {"name": self.application.name}

        with patch("jobs.gemini_service.get_gemini_client", return_value=mock_client):
            first_turn = conduct_interview_turn(
                job_data,
                candidate_data,
                [{"sender": "ai", "text": "Tell me about a project."},
                 {"sender": "candidate", "text": "I built an online store."}],
                current_topic_index=0,
                total_topics=5,
                candidate_message="I built an online store.",
            )
            second_turn = conduct_interview_turn(
                job_data,
                candidate_data,
                [
                    {"sender": "ai", "text": "Tell me about a project.", "questionOrder": 1},
                    {"sender": "candidate", "text": "I built an online store.", "questionOrder": 1},
                    {"sender": "ai", "text": "What was the main trade-off?", "turnType": "follow_up", "questionOrder": 1},
                    {"sender": "candidate", "text": "I chose PostgreSQL for consistency.", "questionOrder": 1},
                ],
                current_topic_index=0,
                total_topics=5,
                candidate_message="I chose PostgreSQL for consistency.",
            )

        self.assertEqual(first_turn["turn_type"], "follow_up")
        self.assertFalse(first_turn["advance_stage"])
        self.assertEqual(first_turn["next_topic_index"], 0)
        self.assertTrue(second_turn["advance_stage"])
        self.assertEqual(second_turn["next_topic_index"], 1)
        second_prompt = mock_client.models.generate_content.call_args_list[1].kwargs["contents"]
        self.assertIn("already asked in this stage: yes", second_prompt)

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

        # Turn, scheduling, and re-submitting are permanently blocked
        self.assertEqual(
            self.client.post(
                f"/api/applications/{self.application.id}/interview/turn/",
                {"message": "hello"},
                format="json",
            ).status_code,
            409,
        )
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
