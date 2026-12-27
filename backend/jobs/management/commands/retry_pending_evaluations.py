import logging
from django.core.management.base import BaseCommand
from django.utils import timezone

from jobs.gemini_service import evaluate_interview_answers
from jobs.models import CandidateApplication

logger = logging.getLogger(__name__)


def retry_pending_application(app: CandidateApplication) -> bool:
    """Re-run Gemini interview evaluation for a Pending Evaluation application."""
    job = app.job
    job_data = {
        "title": job.title if job else "Role",
        "company": job.company if job else "SmartHire",
        "department": job.department if job else "",
        "description": job.description if job else "",
        "technical_skills": (job.technical_skills or []) if job else [],
        "required_qualifications": (job.required_qualifications or []) if job else [],
    }
    candidate_data = {
        "name": app.name,
        "education_match_score": app.education_match_score,
        "match_score": app.match_score,
    }
    eval_result = evaluate_interview_answers(job_data, candidate_data, app.transcript or [])

    app.status = "Interview Completed"
    if not app.interview_ended_at:
        app.interview_ended_at = timezone.now()
    app.overall_score = eval_result.get("overall_score", 12)
    if app.skills_match_score is None:
        app.skills_match_score = eval_result.get("skills_match_score", 8)
    if app.experience_match_score is None:
        app.experience_match_score = eval_result.get("experience_match_score", 10)
    if app.education_match_score is None:
        app.education_match_score = eval_result.get("education_match_score", 40)
    app.recommendation = eval_result.get("recommendation", "Not Recommended")
    app.eligibility = eval_result.get("eligibility", "Not Eligible")
    app.ai_feedback = eval_result.get("ai_feedback", "Interview evaluation completed.")
    app.save()
    return True


class Command(BaseCommand):
    help = "Re-evaluate CandidateApplications stuck in 'Pending Evaluation' status."

    def handle(self, *args, **options):
        pending = CandidateApplication.objects.select_related("job").filter(status="Pending Evaluation")
        succeeded = 0
        failed = 0
        for app in pending:
            try:
                retry_pending_application(app)
                succeeded += 1
            except Exception as exc:
                failed += 1
                logger.warning("Pending evaluation retry failed for %s: %s", app.id, exc)
        self.stdout.write(
            self.style.SUCCESS(f"Retried pending evaluations: succeeded={succeeded}, failed={failed}")
        )
