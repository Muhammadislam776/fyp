import os
import io
import time
import uuid
import logging
from datetime import timedelta
from django.conf import settings
from django.core import signing
from django.utils import timezone
from django.db.models import Avg, Case, IntegerField, Q, When
from django.db import transaction
from django.core.files.base import ContentFile
from rest_framework import generics, permissions, status
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from config.throttling import AIInterviewRateThrottle

from .models import (
    JobOpening, CandidateApplication, InterviewAnswer, DIDEchoSession,
    JobPost, CandidateInfo, Application, Interview, InterviewQuestion,
    InterviewTranscript, InterviewResult, Plan, ApiKey,
    ApplicationQuestionnaire, VoluntaryDisclosure, Country, City,
)
from .r2 import (
    R2ConfigurationError,
    R2UploadError,
    upload_recording,
    upload_resume,
    upload_document,
    generate_presigned_url,
)
from .query_validators import JobFilterQuerySerializer
from .serializers import (
    JobOpeningSerializer, CandidateApplicationSerializer,
    JobPostSerializer, CandidateInfoSerializer, ApplicationSerializer,
    InterviewSerializer, PlanSerializer, ApiKeySerializer,
    CountrySerializer, CitySerializer,
)

logger = logging.getLogger(__name__)


def _infer_age_band(explicit_age_band: str, parsed_profile: dict, resume_text: str = "") -> str | None:
    """
    Resolve a candidate's age_band from explicit form input, resume text (age/DOB),
    or education start/graduation years in parsed_data.
    """
    import re
    valid_bands = {"u19", "20_29", "30_39", "40_49", "50_59", "60_69", "70_plus"}
    raw = str(explicit_age_band or "").strip()
    if raw in valid_bands:
        return raw

    current_year = timezone.now().year
    text = str(resume_text or "")

    # 1. Explicit age or birth year in resume text
    age_match = re.search(r"\b(?:age|aged)\s*[:\-]?\s*(\d{2})\b", text, re.IGNORECASE)
    if age_match:
        age = int(age_match.group(1))
        if 15 <= age <= 90:
            if age <= 19:
                return "u19"
            if age <= 29:
                return "20_29"
            if age <= 39:
                return "30_39"
            if age <= 49:
                return "40_49"
            if age <= 59:
                return "50_59"
            if age <= 69:
                return "60_69"
            return "70_plus"

    dob_match = re.search(r"\b(?:dob|date of birth|born)\s*[:\-]?\s*(?:19|20)\d{2}\b", text, re.IGNORECASE)
    if dob_match:
        year_m = re.search(r"(19\d{2}|20\d{2})", dob_match.group(0))
        if year_m:
            age = current_year - int(year_m.group(1))
            if 15 <= age <= 90:
                if age <= 19:
                    return "u19"
                if age <= 29:
                    return "20_29"
                if age <= 39:
                    return "30_39"
                if age <= 49:
                    return "40_49"
                return "50_59"

    # 2. Infer from earliest university / bachelor's start year in education_history
    edu_history = parsed_profile.get("education_history") if isinstance(parsed_profile, dict) else []
    years: list[int] = []
    if isinstance(edu_history, list):
        for item in edu_history:
            if isinstance(item, dict):
                dates_str = str(item.get("dates") or "")
                for y in re.findall(r"(19\d{2}|20\d{2})", dates_str):
                    yr = int(y)
                    if 1970 <= yr <= current_year + 6:
                        years.append(yr)
    if years:
        earliest_start = min(years)
        est_age = max(18, (current_year - earliest_start) + 19)
        if est_age <= 19:
            return "u19"
        if est_age <= 29:
            return "20_29"
        if est_age <= 39:
            return "30_39"
        if est_age <= 49:
            return "40_49"
        return "50_59"

    return None


def _interview_profile_context(application: CandidateApplication) -> dict:
    profile = application.parsed_data if isinstance(application.parsed_data, dict) else {}
    return {
        key: profile.get(key)
        for key in ("skills", "languages", "experience", "education", "work_experience", "education_history", "projects")
        if profile.get(key)
    }


def _ensure_application_interview_questions(application: CandidateApplication) -> list[str]:
    questions = application.interview_questions
    if isinstance(questions, list) and questions:
        return questions

    job = application.job
    if job.interview_questions:
        questions = [
            str(question).strip()
            for question in job.interview_questions
            if str(question).strip()
        ][:12]
    else:
        questions = generate_interview_questions(
            {
                "title": job.title,
                "company": job.company,
                "department": job.department,
                "description": job.description,
                "technical_skills": job.technical_skills or [],
                "interview_duration": job.interview_duration,
            },
            candidate_profile=_interview_profile_context(application),
        )
    application.interview_questions = questions
    application.save(update_fields=["interview_questions", "updated_at"])
    return questions
from .gemini_service import (
    analyze_resume_and_match,
    evaluate_interview_answers,
    generate_interview_questions,
    generate_job_social_share_content,
    respond_to_interview_message,
)
from .resume_parser import extract_resume_text
from .retell_service import (
    RetellServiceError,
    create_retell_web_call,
    get_retell_call,
    normalize_retell_transcript,
    stop_retell_call,
)
from .did_service import (
    DIDServiceError,
    close_did_echo_sessions_for_application,
    create_did_echo_session,
)
from accounts.permissions import (
    IsApprovedRecruiter,
    IsCandidate,
    IsCandidateOrApprovedRecruiter,
    IsAdmin,
    IsJobOwnerOrAdmin,
)
from accounts.models import User


class RecruiterDashboardAnalyticsView(APIView):
    permission_classes = [IsApprovedRecruiter]

    def get(self, request):
        applications = CandidateApplication.objects.filter(job__created_by=request.user)
        total_candidates = applications.values("email").distinct().count()
        total_jobs = JobOpening.objects.filter(created_by=request.user).count()
        active_jobs = JobOpening.objects.filter(
            created_by=request.user, expiry_status__iexact="active"
        ).count()
        total_applications = applications.count()

        rec_strong = applications.filter(recommendation__icontains="strongly").count()
        rec_rec = applications.filter(
            Q(recommendation__iexact="recommended") | Q(recommendation__iexact="recommend")
        ).count()
        rec_not = applications.filter(recommendation__icontains="not").count()
        rec_review = applications.filter(
            Q(recommendation__icontains="review") | Q(recommendation__icontains="conditional")
        ).count()

        app_pending = applications.filter(status__icontains="pending").count()
        app_review = applications.filter(status__icontains="review").count()
        app_interview = applications.filter(
            Q(status__in=[
                "Interview Approved",
                "Interview Scheduled",
                "Interview In Progress",
                "Interview Completed",
            ])
        ).count()
        app_selected = applications.filter(
            Q(status__icontains="selected") | Q(status__icontains="hired") | Q(status__icontains="shortlisted")
        ).count()
        app_rejected = applications.filter(
            Q(status__icontains="rejected") | Q(status="Interview Declined")
        ).count()

        avg_score = applications.aggregate(avg=Avg("match_score"))["avg"]
        quality_score = int(round(avg_score)) if avg_score is not None else 0
        age_bands = [
            ("u19", "19 and under"),
            ("20_29", "20-29"),
            ("30_39", "30-39"),
            ("40_49", "40-49"),
            ("50_59", "50-59"),
            ("60_69", "60-69"),
            ("70_plus", "70+"),
        ]
        age_distribution = []
        for value, label in age_bands:
            count = applications.filter(voluntary_disclosure__age_band=value).count()
            if count >= 5:
                age_distribution.append({"range": label, "count": count})

        def percent_of_total(count):
            return round((count / total_applications) * 100) if total_applications else 0

        analytics = {
            "candidate_recommendations": {
                "strongly_recommended": rec_strong,
                "recommended": rec_rec,
                "conditional": rec_review,
                "not_recommended": rec_not,
            },
            "age_distribution": age_distribution,
            "hiring_funnel": [
                {"stage": "Applications", "count": total_applications, "pct": percent_of_total(total_applications)},
                {"stage": "Screened", "count": total_applications, "pct": percent_of_total(total_applications)},
                {"stage": "Interview", "count": app_interview, "pct": percent_of_total(app_interview)},
                {"stage": "Shortlisted", "count": app_selected, "pct": percent_of_total(app_selected)},
                {"stage": "Selected", "count": app_selected, "pct": percent_of_total(app_selected)},
            ],
            "application_status": [
                {"status": "Pending", "count": app_pending},
                {"status": "Under Review", "count": app_review},
                {"status": "Interview", "count": app_interview},
                {"status": "Selected", "count": app_selected},
                {"status": "Rejected", "count": app_rejected},
            ],
            "overall_candidate_quality": quality_score,
        }

        return Response({
            "metrics": {
                "total_jobs": total_jobs,
                "active_jobs": active_jobs,
                "total_candidates": total_candidates,
                "total_applications": total_applications,
            },
            "analytics": analytics,
        })


class JobOpeningListCreateView(generics.ListCreateAPIView):
    queryset = JobOpening.objects.all().order_by("-created_at")
    serializer_class = JobOpeningSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsApprovedRecruiter()]
        return [permissions.AllowAny()]

    def get_queryset(self):
        filter_serializer = JobFilterQuerySerializer(data=self.request.query_params)
        filter_serializer.is_valid(raise_exception=True)
        params = filter_serializer.validated_data

        sort_field = params.get("sort", "-created_at")
        queryset = JobOpening.objects.all().order_by(sort_field)
        query = params.get("q", "").strip()
        job_type = params.get("job_type", "").strip()
        experience = params.get("experience", "").strip()
        location = params.get("location", "").strip()
        company = params.get("company", "").strip()
        skill = params.get("skill", "").strip()
        if query:
            from django.db.models import Q
            queryset = queryset.filter(
                Q(title__icontains=query)
                | Q(company__icontains=query)
                | Q(technical_skills__icontains=query)
                | Q(description__icontains=query)
            )
        if job_type:
            types = [t.strip().replace("-", " ").lower() for t in job_type.split(",") if t.strip()]
            from django.db.models import Q
            q_types = Q()
            for t in types:
                q_types |= Q(employment_type__icontains=t) | Q(employment_type__icontains=t.replace(" ", "-"))
            queryset = queryset.filter(q_types)
        if experience:
            exp_list = [e.strip() for e in experience.split(",") if e.strip()]
            from django.db.models import Q
            q_exp = Q()
            for e in exp_list:
                q_exp |= Q(experience__icontains=e)
            queryset = queryset.filter(q_exp)
        if location and location.lower() != "all locations":
            queryset = queryset.filter(location__icontains=location)
        if company and company.lower() != "all companies":
            queryset = queryset.filter(company__icontains=company)
        if skill:
            queryset = queryset.filter(technical_skills__icontains=skill)
        return queryset

    def perform_create(self, serializer):
        user = self.request.user if self.request.user.is_authenticated else None
        serializer.save(created_by=user)


class JobOpeningDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = JobOpening.objects.all()
    serializer_class = JobOpeningSerializer
    lookup_field = "id"

    def get_permissions(self):
        if self.request.method in {"PATCH", "PUT", "DELETE"}:
            return [IsApprovedRecruiter(), IsJobOwnerOrAdmin()]
        return [permissions.AllowAny()]


class CandidateApplicationListCreateView(APIView):
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_throttles(self):
        if self.request.method == "POST":
            return [AIInterviewRateThrottle()]
        return super().get_throttles()

    def get_permissions(self):
        if self.request.method == "GET":
            return [IsCandidateOrApprovedRecruiter()]
        return [IsCandidate()]

    def get(self, request):
        job_id = request.query_params.get("job_id")
        queryset = CandidateApplication.objects.all().select_related(
            "job"
        ).order_by("-created_at")
        if request.user.role == "candidate":
            queryset = queryset.filter(candidate=request.user)
        elif request.user.role == "recruiter":
            queryset = queryset.filter(job__created_by=request.user)

        if job_id:
            queryset = queryset.filter(job_id=job_id)

        serializer = CandidateApplicationSerializer(queryset, many=True)
        return Response(serializer.data)

    def post(self, request):
        if not request.user.is_authenticated or request.user.role != "candidate":
            return Response(
                {"detail": "Candidate account required."},
                status=status.HTTP_403_FORBIDDEN,
            )
        data = request.data
        job_id = data.get("job_id") or data.get("appliedJobId")
        if not job_id:
            return Response({"error": "Job ID is required."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            job = JobOpening.objects.get(id=job_id)
        except JobOpening.DoesNotExist:
            return Response({"error": "Job opening not found."}, status=status.HTTP_404_NOT_FOUND)

        # Check if job is expired or closed
        if job.expiry_status and job.expiry_status.lower() in ["closed", "expired"]:
            return Response(
                {"detail": "This job opening is closed and is no longer accepting applications."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        candidate_user = request.user

        # Prevent duplicate applications
        existing_app = CandidateApplication.objects.filter(candidate=candidate_user, job=job).first()
        if existing_app:
            return Response(
                {
                    "detail": f"You have already applied for this position on {existing_app.applied_date}.",
                    "already_applied": True,
                    "application": CandidateApplicationSerializer(existing_app).data,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        name = data.get("name") or candidate_user.full_name or "Candidate"
        email = data.get("email") or candidate_user.email
        phone = data.get("phone", "")

        raw_country_id = data.get("country_id") or data.get("countryId")
        raw_city_id = data.get("city_id") or data.get("cityId")
        if not raw_country_id or not raw_city_id:
            return Response(
                {"detail": "Please select a valid country and city."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            country_id_int = int(raw_country_id)
            city_id_int = int(raw_city_id)
        except (TypeError, ValueError):
            return Response(
                {"detail": "Country and city IDs must be valid integers."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        country_obj = Country.objects.filter(pk=country_id_int).first()
        if not country_obj:
            return Response(
                {"detail": "Selected country was not found."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        city_obj = City.objects.filter(pk=city_id_int).first()
        if not city_obj:
            return Response(
                {"detail": "Selected city was not found."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if city_obj.country_id != country_obj.id:
            return Response(
                {"detail": f"{city_obj.name} does not belong to {country_obj.name}."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        location = f"{city_obj.name}, {country_obj.name}"
        experience = data.get("experience", "")
        career_level = data.get("career_level") or data.get("careerLevel", "Entry Level")
        interview_language = data.get("interview_language") or data.get("conductedLanguage", "English")

        # Resume file upload handling
        resume_name = data.get("resumeFileName", "Resume.pdf")
        uploaded_resume = request.FILES.get("resume_file") or request.FILES.get("resumeFile") or request.FILES.get("resume")
        resume_bytes = None
        resume_mime_type = ""
        if uploaded_resume:
            ext = os.path.splitext(uploaded_resume.name)[1].lower()
            if ext not in [".pdf", ".docx", ".doc", ".jpg", ".jpeg", ".png", ".webp"]:
                return Response(
                    {"error": "Supported resume formats are PDF, Word (.docx/.doc), JPEG, PNG, and WebP."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if uploaded_resume.size > 10 * 1024 * 1024:
                return Response(
                    {"error": "Resume file size must not exceed 10MB."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            resume_name = uploaded_resume.name
            resume_mime_type = {
                ".pdf": "application/pdf",
                ".jpg": "image/jpeg",
                ".jpeg": "image/jpeg",
                ".png": "image/png",
                ".webp": "image/webp",
            }.get(ext, "")
            try:
                uploaded_resume.seek(0)
                resume_bytes = uploaded_resume.read()
                uploaded_resume.seek(0)
            except Exception as e:
                logger.warning(f"Could not read uploaded resume bytes: {e}")

        import time as _time
        _pipeline_start = _time.perf_counter()
        logger.info(
            "[1/5] APPLICATION RECEIVED job=%s (%s) cv_bytes=%d",
            job.title,
            job.company,
            len(resume_bytes) if resume_bytes else 0,
        )
        logger.info("[2/5] CV PARSER extracting text from uploaded resume")

        # Extract real text from uploaded resume (PDF via pdfplumber, Word via python-docx)
        resume_text = ""
        if resume_bytes:
            try:
                resume_stream = io.BytesIO(resume_bytes)
                resume_stream.name = resume_name
                resume_text = extract_resume_text(resume_stream)
            except Exception as e:
                logger.warning("Resume text extraction failed: %s", e)
        logger.info("[3/5] GEMINI AI EVALUATION extracted_chars=%d", len(resume_text))

        # AI Analysis and Matching Logic powered by Gemini API
        job_data = {
            "title": job.title,
            "company": job.company,
            "department": job.department,
            "experience": job.experience,
            "technical_skills": job.technical_skills or [],
            "required_qualifications": job.required_qualifications or [],
            "responsibilities": job.responsibilities or [],
            "description": job.description,
            "interview_questions": job.interview_questions or [],
            "interview_duration": job.interview_duration,
        }
        gemini_result = analyze_resume_and_match(
            candidate_data={
                "name": name,
                "location": location,
                "experience": experience,
                "skills": data.get("skills", ""),
                "resume_file_name": resume_name,
            },
            job_data=job_data,
            resume_text=resume_text,
            resume_bytes=resume_bytes,
            resume_mime_type=resume_mime_type,
        )

        match_score = gemini_result.get("match_score", 0)
        skills_match_score = gemini_result.get("skills_match_score", 0)
        experience_match_score = gemini_result.get("experience_match_score", 0)
        education_match_score = gemini_result.get("education_match_score", 0)

        # Enforce exact user-specified tiering logic:
        # <= 50: Not Recommended / Not Eligible (Cannot give interview)
        # 51 to 65: Conditional / Conditional (Recruiter Discretion) (Interview only if recruiter approves)
        # 66 to 80: Recommended / Eligible (Interview allowed)
        # 81 to 100: Highly Recommended / Directly Eligible (Priority) (Mandatory interview)
        from .gemini_service import classify_match_score
        recommendation, eligibility, interview_eligible = classify_match_score(match_score)

        matched = gemini_result.get("skills_matched", [])
        missing = gemini_result.get("skills_missing", [])
        education_analysis = gemini_result.get("education_analysis", f"Educational background evaluated against {job.company}'s requirements.")
        skill_analysis_text = gemini_result.get("skill_analysis_text", f"Candidate profile verified by Gemini AI.")
        education = gemini_result.get("education", "Not specified in resume")
        education_institute = gemini_result.get("education_institute", "Not specified in resume")
        experience_title = gemini_result.get("experience_title", f"Candidate for {job.title}")
        experience_desc = gemini_result.get("experience_desc", "")
        career_level = gemini_result.get("career_level") or career_level
        parsed_profile = {
            "name": gemini_result.get("full_name") or name,
            "email": gemini_result.get("extracted_email") or email,
            "phone": gemini_result.get("extracted_phone") or phone,
            "location": gemini_result.get("extracted_location") or location,
            "skills": gemini_result.get("extracted_skills") or matched,
            "languages": gemini_result.get("languages") or [],
            "experience": {
                "title": experience_title,
                "summary": experience_desc,
                "level": career_level,
            },
            "work_experience": gemini_result.get("work_experience") or [],
            "education": {
                "degree": education,
                "institute": education_institute,
            },
            "education_history": gemini_result.get("education_history") or [],
            "projects": gemini_result.get("projects") or [],
            "certifications": gemini_result.get("certifications") or [],
            "match": {
                "overall_score": match_score,
                "skills_score": skills_match_score,
                "experience_score": experience_match_score,
                "education_score": education_match_score,
                "skills_matched": matched,
                "skills_missing": missing,
                "recommendation": recommendation,
                "eligibility": eligibility,
                "method": gemini_result.get("scoring_method", "unknown"),
                "formula": (
                    f"round(0.40 * {skills_match_score} + "
                    f"0.35 * {experience_match_score} + "
                    f"0.25 * {education_match_score}) = {match_score}"
                ),
            },
        }

        logger.info(
            "Scoring method=%s skills=%s%% exp=%s%% edu=%s%% overall=%s%% decision=%s",
            gemini_result.get("scoring_method", "unknown"),
            skills_match_score,
            experience_match_score,
            education_match_score,
            match_score,
            recommendation,
        )

        question_profile = {
            key: parsed_profile[key]
            for key in ("skills", "languages", "experience", "education", "work_experience", "education_history", "projects")
            if parsed_profile.get(key)
        }
        has_recruiter_questions = bool(
            [str(q).strip() for q in (job_data.get("interview_questions") or []) if str(q).strip()]
        )
        logger.info("[4/5] INTERVIEW QUESTIONS resolving question set")
        if has_recruiter_questions:
            interview_questions = [
                str(question).strip()
                for question in job_data["interview_questions"]
                if str(question).strip()
            ][:12]
            logger.info("Using %d recruiter custom questions", len(interview_questions))
        else:
            interview_questions = generate_interview_questions(
                job_data,
                candidate_profile=question_profile,
            )
            logger.info("Generated %d AI interview questions", len(interview_questions))

        logger.info(
            "Resume match job=%s method=%s score=round(0.40*%d + 0.35*%d + 0.25*%d)=%d "
            "matched_skills=%s/%s matched=%s missing=%s recommendation=%s eligibility=%s "
            "resume_text_chars=%d interview_questions=%d",
            job.id,
            gemini_result.get("scoring_method", "unknown"),
            skills_match_score,
            experience_match_score,
            education_match_score,
            match_score,
            len(matched),
            len(matched) + len(missing),
            matched,
            missing,
            recommendation,
            eligibility,
            len(resume_text),
            len(interview_questions),
        )

        # Real profile contact info extraction from resume takes precedence over form defaults/garbage
        extracted_phone = gemini_result.get("extracted_phone")
        if extracted_phone:
            phone = extracted_phone

        extracted_name = gemini_result.get("full_name")
        if extracted_name and extracted_name.strip():
            name = extracted_name.strip()

        extracted_email = gemini_result.get("extracted_email")
        if extracted_email and extracted_email.strip():
            email = extracted_email.strip()

        # Keep validated Country + City selection as canonical application location

        now_str = timezone.now().strftime("%B %d, %Y %H:%M")
        timeline = [
            {"step": "Application Submitted", "date": now_str, "completed": True},
            {"step": "Resume Screened (AI)", "date": now_str, "completed": True},
        ]
        if match_score <= 50:
            initial_status = "Not Eligible"
            initial_approved = False
            timeline.append({
                "step": "Not Eligible for Interview (Not Recommended)",
                "date": now_str,
                "completed": True,
            })
        elif match_score <= 65:
            initial_status = "Pending Interview Approval"
            initial_approved = False
            timeline.append({
                "step": "Pending Recruiter Interview Decision",
                "date": now_str,
                "completed": False,
            })
        else:
            initial_status = "Interview Approved"
            initial_approved = True
            timeline.append({
                "step": f"Interview Approved Automatically ({recommendation})",
                "date": now_str,
                "completed": True,
            })

        # Cloudflare R2 Upload for Resume File (PDF / Word)
        resume_r2_key = ""
        resume_r2_url = ""
        if resume_bytes:
            try:
                temp_id = f"cand-{uuid.uuid4().hex[:8]}"
                r2_file_obj = io.BytesIO(resume_bytes)
                r2_file_obj.name = resume_name
                r2_file_obj.size = len(resume_bytes)
                r2_file_obj.content_type = getattr(uploaded_resume, "content_type", "application/octet-stream")
                r2_res = upload_resume(application_id=temp_id, uploaded_file=r2_file_obj)
                resume_r2_key = r2_res.get("key", "")
                resume_r2_url = generate_presigned_url(resume_r2_key, download_filename=resume_name)
                logger.info(f"Resume stored in Cloudflare R2: {resume_r2_key}")
            except Exception as exc:
                logger.warning(f"R2 resume upload warning: {exc}")

        # Use independent ContentFile to ensure file handle is never closed or conflicted
        django_resume_file = ContentFile(resume_bytes, name=resume_name) if resume_bytes else None

        explicit_age_band = str(data.get("age_band") or data.get("ageBand") or "").strip()
        resolved_age_band = _infer_age_band(explicit_age_band, parsed_profile, resume_text)
        voluntary_disclosure_obj = None
        if resolved_age_band:
            voluntary_disclosure_obj = VoluntaryDisclosure.objects.create(
                organization_id=str(getattr(job, "organization_id", "") or "org-default"),
                age_band=resolved_age_band,
            )

        app = CandidateApplication.objects.create(
            candidate=candidate_user,
            job=job,
            voluntary_disclosure=voluntary_disclosure_obj,
            name=name,
            email=email,
            phone=phone,
            location=location,
            country=country_obj,
            city=city_obj,
            experience=experience,
            career_level=career_level,
            education=education,
            education_institute=education_institute,
            experience_title=experience_title,
            experience_desc=experience_desc,
            eligibility=eligibility,
            resume_file_name=resume_name,
            resume_file=django_resume_file,
            resume_r2_key=resume_r2_key,
            resume_r2_url=resume_r2_url,
            interview_language=interview_language,
            match_score=match_score,
            skills_match_score=skills_match_score,
            experience_match_score=experience_match_score,
            education_match_score=education_match_score,
            recommendation=recommendation,
            status=initial_status,
            recruiter_approved_interview=initial_approved,
            overall_score=0,
            skills_matched=matched,
            skills_missing=missing,
            parsed_data=parsed_profile,
            interview_questions=interview_questions,
            education_analysis=education_analysis,
            skill_analysis_text=skill_analysis_text,
            timeline=timeline,
            screenshots=[],
            transcript=[],
        )

        _elapsed = _time.perf_counter() - _pipeline_start
        logger.info(
            "[5/5] SAVED app_id=%s r2_key=%s status=%s elapsed=%.2fs",
            app.id,
            resume_r2_key or "local",
            app.status,
            _elapsed,
        )

        serializer = CandidateApplicationSerializer(app)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class CandidateApplicationDetailView(generics.RetrieveAPIView):
    serializer_class = CandidateApplicationSerializer
    permission_classes = [IsCandidate]
    lookup_field = "id"

    def get_queryset(self):
        return CandidateApplication.objects.filter(
            candidate=self.request.user
        ).select_related("job")


def _is_interview_completed(application: CandidateApplication) -> bool:
    """Return True only when the interview has actually been completed and finalized."""
    return (
        application.status == "Interview Completed"
        or (application.overall_score is not None and application.overall_score > 0)
    )


class CandidateInterviewSessionView(APIView):
    permission_classes = [IsCandidate]

    def get_application(self, request, pk):
        try:
            return CandidateApplication.objects.select_related("job").get(
                id=pk, candidate=request.user
            )
        except CandidateApplication.DoesNotExist:
            return None

    def get(self, request, pk):
        application = self.get_application(request, pk)
        if application is None:
            return Response({"detail": "Interview not found."}, status=status.HTTP_404_NOT_FOUND)

        # Check if interview is already completed and permanently locked
        if _is_interview_completed(application):
            return Response({
                "applicationId": application.id,
                "jobTitle": application.job.title,
                "company": application.job.company,
                "candidateName": application.candidate.get_full_name() or application.name,
                "status": "Interview Completed",
                "alreadyCompleted": True,
                "overallScore": application.overall_score if application.overall_score is not None else 12,
                "matchScore": application.match_score if application.match_score is not None else 15,
                "skillsMatchScore": application.skills_match_score if application.skills_match_score is not None else 8,
                "experienceMatchScore": application.experience_match_score if application.experience_match_score is not None else 10,
                "educationMatchScore": application.education_match_score if application.education_match_score is not None else 40,
                "recommendation": application.recommendation or "Not Recommended",
                "eligibility": application.eligibility or "Not Eligible",
                "aiFeedback": application.ai_feedback or (
                    f"Candidate completed interview evaluation for {application.job.title}."
                ),
                "questions": [],
                "savedAnswers": application.transcript or [],
            })

        if not application.recruiter_approved_interview:
            return Response(
                {
                    "detail": "This interview is waiting for recruiter approval.",
                    "code": "interview_approval_pending",
                    "status": application.status,
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        if application.status not in ["Interview Scheduled", "Interview In Progress"]:
            application.status = "Interview Scheduled"
            application.save()

        job = application.job
        questions_text = _ensure_application_interview_questions(application)
        questions = [
            {
                "id": f"{application.id}-q{idx+1}",
                "order": idx + 1,
                "text": text,
            }
            for idx, text in enumerate(questions_text)
        ]

        transcript = application.transcript if isinstance(application.transcript, list) else []
        if not transcript and questions:
            transcript = [{
                "id": f"{application.id}-interviewer-1",
                "sender": "ai",
                "text": questions[0]["text"],
                "timestamp": timezone.localtime().strftime("%I:%M %p"),
                "isQuestion": True,
            }]
            application.transcript = transcript
            application.save(update_fields=["transcript", "updated_at"])

        return Response({
            "applicationId": application.id,
            "jobTitle": job.title,
            "company": job.company,
            "candidateName": application.candidate.get_full_name() or application.name,
            "status": application.status,
            "alreadyCompleted": False,
            "questions": questions,
            "savedAnswers": transcript,
        })


class CandidateInterviewResponseView(APIView):
    permission_classes = [IsCandidate]

    def post(self, request, pk):
        message = request.data.get("message", "")
        if not isinstance(message, str) or not message.strip():
            return Response({"detail": "A message is required."}, status=status.HTTP_400_BAD_REQUEST)
        message = message.strip()
        if len(message) > 4000:
            return Response({"detail": "Interview messages must be 4,000 characters or fewer."}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            try:
                application = CandidateApplication.objects.select_for_update().select_related("job", "candidate").get(
                    id=pk,
                    candidate=request.user,
                )
            except CandidateApplication.DoesNotExist:
                return Response({"detail": "Interview not found."}, status=status.HTTP_404_NOT_FOUND)

            if _is_interview_completed(application):
                return Response({"detail": "This interview has already been completed."}, status=status.HTTP_409_CONFLICT)
            if not application.recruiter_approved_interview:
                return Response(
                    {"detail": "This interview is waiting for recruiter approval.", "code": "interview_approval_pending"},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if application.status in ["Interview Declined", "Rejected"]:
                return Response({"detail": "This interview is no longer available."}, status=status.HTTP_409_CONFLICT)

            job = application.job
            job_data = {
                "title": job.title,
                "company": job.company,
                "department": job.department,
                "description": job.description,
                "technical_skills": job.technical_skills or [],
                "interview_questions": job.interview_questions or [],
                "interview_duration": job.interview_duration,
            }
            interview_questions = _ensure_application_interview_questions(application)

            transcript = application.transcript if isinstance(application.transcript, list) else []
            if not transcript and interview_questions:
                transcript.append({
                    "id": f"{application.id}-interviewer-1",
                    "sender": "ai",
                    "text": interview_questions[0],
                    "timestamp": timezone.localtime().strftime("%I:%M %p"),
                    "isQuestion": True,
                })

            interviewer_reply = respond_to_interview_message(
                job_data,
                application.candidate.get_full_name() or application.name,
                transcript,
                message,
            )
            candidate_message = {
                "id": f"{application.id}-candidate-{uuid.uuid4().hex}",
                "sender": "candidate",
                "text": message,
                "timestamp": timezone.localtime().strftime("%I:%M %p"),
            }
            interviewer_message = {
                "id": f"{application.id}-interviewer-{uuid.uuid4().hex}",
                "sender": "ai",
                "text": interviewer_reply,
                "timestamp": timezone.localtime().strftime("%I:%M %p"),
                "isQuestion": True,
            }
            application.transcript = [*transcript, candidate_message, interviewer_message]
            if application.status != "Interview In Progress":
                application.status = "Interview In Progress"
            application.save(update_fields=["transcript", "status", "updated_at"])

        return Response({
            "candidateMessage": candidate_message,
            "interviewerMessage": interviewer_message,
        })


class ScheduleInterviewView(APIView):
    def get_permissions(self):
        return [IsCandidateOrApprovedRecruiter()]

    def get(self, request, pk):
        try:
            if request.user.role == "candidate":
                app = CandidateApplication.objects.get(id=pk, candidate=request.user)
            else:
                app = CandidateApplication.objects.select_related("job").get(id=pk)
                if request.user.role == "recruiter" and app.job.created_by_id != request.user.id:
                    return Response(
                        {"error": "You do not have permission to access another recruiter's applicant."},
                        status=status.HTTP_403_FORBIDDEN,
                    )
        except CandidateApplication.DoesNotExist:
            return Response({"error": "Application not found."}, status=status.HTTP_404_NOT_FOUND)

        if (app.match_score or 0) <= 50:
            return Response(
                {"error": "Candidates with an overall match score of 50% or below are Not Recommended and cannot be interviewed."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if app.status in ["Interview Declined", "Rejected", "Not Eligible"]:
            return Response(
                {"error": "This application has been declined and cannot be scheduled."},
                status=status.HTTP_409_CONFLICT,
            )

        # Permanent retake prevention: if interview is already completed, block scheduling/rescheduling
        if _is_interview_completed(app):
            return Response(
                {
                    "error": "This interview has already been completed and finalized. Candidates cannot retake or reschedule this interview.",
                    "alreadyCompleted": True,
                    "status": "Interview Completed",
                    "overallScore": app.overall_score,
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        if request.user.role not in {"candidate", "recruiter", "admin"}:
            return Response(
                {"error": "You do not have permission to schedule this interview."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if request.user.role == "candidate" and not app.can_schedule_interview:
            return Response(
                {
                    "error": "Interview scheduling is available after the recruiter approves your interview.",
                    "code": "interview_approval_pending",
                    "eligibility": app.eligibility,
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        base = timezone.now() + timedelta(days=1)
        slots = [
            (base.replace(hour=10, minute=0, second=0)).strftime("%A, %b %d at 10:00 AM"),
            (base.replace(hour=14, minute=0, second=0)).strftime("%A, %b %d at 02:00 PM"),
            (base + timedelta(days=1)).replace(hour=11, minute=30, second=0).strftime("%A, %b %d at 11:30 AM"),
            (base + timedelta(days=1)).replace(hour=16, minute=0, second=0).strftime("%A, %b %d at 04:00 PM"),
            (base + timedelta(days=2)).replace(hour=10, minute=0, second=0).strftime("%A, %b %d at 10:00 AM"),
        ]
        return Response({
            "application_id": app.id,
            "status": app.status,
            "available_slots": slots,
        })

    def post(self, request, pk):
        try:
            if request.user.role == "candidate":
                app = CandidateApplication.objects.get(id=pk, candidate=request.user)
            else:
                app = CandidateApplication.objects.select_related("job").get(id=pk)
                if request.user.role == "recruiter" and app.job.created_by_id != request.user.id:
                    return Response(
                        {"error": "You do not have permission to access another recruiter's applicant."},
                        status=status.HTTP_403_FORBIDDEN,
                    )
        except CandidateApplication.DoesNotExist:
            return Response({"error": "Application not found."}, status=status.HTTP_404_NOT_FOUND)

        if (app.match_score or 0) <= 50:
            return Response(
                {"error": "Candidates with an overall match score of 50% or below are Not Recommended and cannot be interviewed."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if app.status in ["Interview Declined", "Rejected", "Not Eligible"]:
            return Response(
                {"error": "This application has been declined and cannot be scheduled."},
                status=status.HTTP_409_CONFLICT,
            )

        # Permanent retake prevention: if interview is already completed, block scheduling/rescheduling
        if _is_interview_completed(app):
            return Response(
                {
                    "error": "This interview has already been completed and finalized. Candidates cannot retake or reschedule this interview.",
                    "alreadyCompleted": True,
                    "status": "Interview Completed",
                    "overallScore": app.overall_score,
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        if request.user.role not in {"candidate", "recruiter", "admin"}:
            return Response(
                {"error": "You do not have permission to schedule this interview."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if request.user.role == "candidate" and not app.can_schedule_interview:
            return Response(
                {
                    "error": "Interview scheduling is available after the recruiter approves your interview.",
                    "code": "interview_approval_pending",
                    "eligibility": app.eligibility,
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        scheduled_date_raw = (
            request.data.get("scheduled_date")
            or request.data.get("scheduledDate")
        )
        language = str(request.data.get("language") or request.data.get("interview_language") or "").strip()
        if language and language.lower() not in {"english", "urdu"}:
            return Response(
                {"error": "Interview language must be English or Urdu."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        parsed_dt = None
        if scheduled_date_raw:
            raw_str = str(scheduled_date_raw).strip()
            try:
                iso_dt = timezone.datetime.fromisoformat(raw_str.replace("Z", "+00:00"))
                parsed_dt = timezone.make_aware(iso_dt) if timezone.is_naive(iso_dt) else iso_dt
            except Exception:
                parsed_dt = None
            if parsed_dt is None:
                for fmt in ("%Y-%m-%d %H:%M", "%Y-%m-%dT%H:%M", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d"):
                    try:
                        parsed_dt = timezone.datetime.strptime(raw_str, fmt)
                        if timezone.is_naive(parsed_dt):
                            parsed_dt = timezone.make_aware(parsed_dt)
                        break
                    except Exception:
                        continue

        if parsed_dt:
            app.scheduled_interview_at = parsed_dt
            scheduled_date = parsed_dt.strftime("%B %d, %Y %I:%M %p")
        else:
            scheduled_date = str(scheduled_date_raw) if scheduled_date_raw else timezone.now().strftime("%B %d, %Y %I:%M %p")

        app.status = "Interview Scheduled"
        if language:
            app.interview_language = language.title()

        current_timeline = app.timeline or []
        if request.user.role == "recruiter" and not app.recruiter_approved_interview:
            app.recruiter_approved_interview = True
            app.eligibility = "Eligible (Approved by Recruiter)"
            if not any(item.get("step") == "Interview Approved by Recruiter" for item in current_timeline):
                current_timeline.append({
                    "step": "Interview Approved by Recruiter",
                    "date": timezone.now().strftime("%B %d, %Y %H:%M"),
                    "completed": True,
                })
        found = False
        for t in current_timeline:
            if t.get("step") == "Interview Scheduled":
                t["date"] = scheduled_date
                t["completed"] = True
                found = True
                break
        if not found:
            current_timeline.append({
                "step": "Interview Scheduled",
                "date": scheduled_date,
                "completed": True,
            })
        app.timeline = current_timeline
        app.save()

        return Response({
            "message": "Interview scheduled successfully.",
            "application": CandidateApplicationSerializer(app).data,
        })


class ApproveConditionalInterviewView(APIView):
    permission_classes = [IsApprovedRecruiter]

    def post(self, request, pk):
        try:
            app = CandidateApplication.objects.select_related("job").get(id=pk)
        except CandidateApplication.DoesNotExist:
            return Response({"error": "Application not found."}, status=status.HTTP_404_NOT_FOUND)

        if request.user.role == "recruiter" and app.job.created_by_id != request.user.id:
            return Response(
                {"error": "You do not have permission to approve another recruiter's applicant."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if _is_interview_completed(app) or app.status in ["Interview In Progress", "Interview Declined", "Rejected"]:
            return Response(
                {"error": "This application is no longer waiting for an interview decision."},
                status=status.HTTP_409_CONFLICT,
            )

        if (app.match_score or 0) <= 50:
            return Response(
                {"error": "Candidates with an overall match score of 50% or below are not eligible for an interview."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if app.recruiter_approved_interview:
            return Response({
                "message": "Candidate interview is already approved.",
                "application": CandidateApplicationSerializer(app).data,
            })

        app.recruiter_approved_interview = True
        app.eligibility = "Eligible (Approved by Recruiter)"
        if not app.scheduled_interview_at:
            app.status = "Interview Approved"
        _ensure_application_interview_questions(app)

        now_str = timezone.now().strftime("%B %d, %Y %H:%M")
        current_timeline = app.timeline or []
        if not any(item.get("step") == "Interview Approved by Recruiter" for item in current_timeline):
            current_timeline.append({
                "step": "Interview Approved by Recruiter",
                "date": now_str,
                "completed": True,
            })
        app.timeline = current_timeline
        app.save(update_fields=[
            "recruiter_approved_interview",
            "eligibility",
            "status",
            "timeline",
            "interview_questions",
            "updated_at",
        ])

        return Response({
            "message": "Candidate interview approved successfully by recruiter.",
            "application": CandidateApplicationSerializer(app).data,
        })


class DeclineInterviewView(APIView):
    permission_classes = [IsApprovedRecruiter]

    def post(self, request, pk):
        try:
            app = CandidateApplication.objects.select_related("job").get(id=pk)
        except CandidateApplication.DoesNotExist:
            return Response({"error": "Application not found."}, status=status.HTTP_404_NOT_FOUND)

        if request.user.role == "recruiter" and app.job.created_by_id != request.user.id:
            return Response(
                {"error": "You do not have permission to decline another recruiter's applicant."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if _is_interview_completed(app) or app.status in ["Interview In Progress", "Interview Completed", "Rejected"]:
            return Response(
                {"error": "An active or completed interview cannot be declined."},
                status=status.HTTP_409_CONFLICT,
            )

        if app.recruiter_approved_interview:
            return Response(
                {"error": "This interview has already been approved."},
                status=status.HTTP_409_CONFLICT,
            )

        if app.status == "Interview Declined":
            return Response({
                "message": "Candidate interview is already declined.",
                "application": CandidateApplicationSerializer(app).data,
            })

        app.recruiter_approved_interview = False
        app.scheduled_interview_at = None
        app.status = "Interview Declined"
        app.eligibility = "Not Eligible (Interview Declined by Recruiter)"

        now_str = timezone.now().strftime("%B %d, %Y %H:%M")
        current_timeline = app.timeline or []
        if not any(item.get("step") == "Interview Declined by Recruiter" for item in current_timeline):
            current_timeline.append({
                "step": "Interview Declined by Recruiter",
                "date": now_str,
                "completed": True,
            })
        app.timeline = current_timeline
        app.save(update_fields=[
            "recruiter_approved_interview",
            "scheduled_interview_at",
            "status",
            "eligibility",
            "timeline",
            "updated_at",
        ])

        return Response({
            "message": "Interview declined by recruiter.",
            "application": CandidateApplicationSerializer(app).data,
        })


class SubmitInterviewView(APIView):
    def get_permissions(self):
        return [IsCandidate()]

    def post(self, request, pk):
        try:
            app = CandidateApplication.objects.get(id=pk, candidate=request.user)
        except CandidateApplication.DoesNotExist:
            return Response({"error": "Application not found."}, status=status.HTTP_404_NOT_FOUND)
        if _is_interview_completed(app):
            return Response(
                {"detail": "This interview has already been completed and cannot be retaken."},
                status=status.HTTP_409_CONFLICT,
            )
        if not app.recruiter_approved_interview:
            return Response(
                {"detail": "This interview is waiting for recruiter approval.", "code": "interview_approval_pending"},
                status=status.HTTP_403_FORBIDDEN,
            )

        transcript = request.data.get("transcript", [])
        screenshots = request.data.get("screenshots", [])

        # Call Gemini AI interview answer evaluation engine
        job_data = {
            "title": app.job.title,
            "company": app.job.company,
            "department": app.job.department,
            "description": app.job.description,
            "technical_skills": app.job.technical_skills or [],
            "required_qualifications": app.job.required_qualifications or [],
        }
        candidate_data = {
            "name": app.name,
            "education_match_score": app.education_match_score,
            "match_score": app.match_score,
        }

        # Perform intelligent AI evaluation of transcript answers
        eval_result = evaluate_interview_answers(job_data, candidate_data, transcript)

        app.status = "Interview Completed"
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

        if isinstance(transcript, list) and transcript:
            app.transcript = transcript
        if isinstance(screenshots, list) and screenshots:
            app.screenshots = screenshots

        current_timeline = app.timeline or []
        now_str = timezone.now().strftime("%B %d, %Y %H:%M")
        # Deduplicate Interview Completed entry in timeline
        already_completed_step = any(t.get("step") == "Interview Completed" for t in current_timeline)
        if not already_completed_step:
            current_timeline.append({
                "step": "Interview Completed",
                "date": now_str,
                "completed": True,
            })
            app.timeline = current_timeline
        app.save()

        return Response({
            "message": "Interview completed and evaluated successfully by AI.",
            "application": CandidateApplicationSerializer(app).data,
            "evaluation": eval_result,
        })


class InterviewAnswerUploadView(APIView):
    permission_classes = [IsCandidate]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, pk):
        try:
            application = CandidateApplication.objects.get(
                id=pk, candidate=request.user
            )
        except CandidateApplication.DoesNotExist:
            return Response(
                {"detail": "Interview not found or unavailable."},
                status=status.HTTP_404_NOT_FOUND,
            )
        question_id = str(request.data.get("question_id", "")).strip()
        transcript = str(request.data.get("transcript", "")).strip()
        recording = request.FILES.get("recording") or request.FILES.get("video") or request.FILES.get("audio")
        media_type = str(request.data.get("media_type", "video")).strip()
        if not question_id:
            return Response(
                {"detail": "Question ID is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        key = ""
        content_type = ""
        size = 0
        presigned_stream_url = ""
        if recording:
            try:
                upload_res = upload_recording(
                    application_id=application.id,
                    question_id=question_id,
                    uploaded_file=recording,
                    media_type=media_type,
                )
                key = upload_res.get("key", "")
                content_type = upload_res.get("content_type", "")
                size = upload_res.get("size", 0)
                if key:
                    presigned_stream_url = generate_presigned_url(key)
                logger.info(f"Candidate recording uploaded to Cloudflare R2: {key}")
            except Exception as exc:
                logger.warning(f"R2 recording upload skipped: {exc}")

        answer, _ = InterviewAnswer.objects.update_or_create(
            application=application,
            question_id=question_id,
            defaults={
                "transcript": transcript,
                "recording_object_key": key,
                "recording_content_type": content_type or (recording.content_type if recording else "video/webm"),
                "recording_size": size or (recording.size if recording else 0),
                "upload_status": InterviewAnswer.UploadStatus.UPLOADED if key else InterviewAnswer.UploadStatus.PENDING,
            },
        )

        # Keep legacy upload-only clients represented in the transcript without
        # duplicating messages already saved by the conversational endpoint.
        current_transcript = application.transcript or []
        if not any(item.get("id") == question_id for item in current_transcript if isinstance(item, dict)):
            current_transcript.append({
                "id": question_id,
                "questionId": question_id,
                "sender": "candidate",
                "text": transcript,
                "recordingKey": key,
                "submittedAt": timezone.now().strftime("%B %d, %Y %H:%M"),
            })
            application.transcript = current_transcript
            application.save(update_fields=["transcript", "updated_at"])
        return Response(
            {
                "id": answer.id,
                "question_id": answer.question_id,
                "upload_status": answer.upload_status,
                "recording_key": key,
                "recording_url": presigned_stream_url,
            },
            status=status.HTTP_201_CREATED,
        )


class SecureDocumentDownloadView(APIView):
    """
    Secure Document Management:
    Generates secure presigned Cloudflare R2 URLs for streaming interview videos,
    audio recordings, resume PDFs/Word files, and profile pictures.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        object_key = request.query_params.get("key", "").strip()
        filename = request.query_params.get("filename", "").strip()
        if not object_key:
            return Response({"error": "object_key is required."}, status=status.HTTP_400_BAD_REQUEST)

        user = request.user
        is_admin = bool(user.is_superuser or user.role == "admin")
        if not is_admin:
            if user.role == "candidate":
                owns_app_doc = CandidateApplication.objects.filter(
                    candidate=user
                ).filter(
                    Q(resume_r2_key=object_key)
                    | Q(retell_recording_url=object_key)
                    | Q(interview_answers__recording_object_key=object_key)
                ).exists()
                owns_avatar = getattr(getattr(user, "candidate_profile", None), "profile_picture_key", "") == object_key
                if not (owns_app_doc or owns_avatar):
                    return Response(
                        {"error": "You do not have permission to access this document."},
                        status=status.HTTP_403_FORBIDDEN,
                    )
            elif user.role == "recruiter" and user.recruiter_status == "approved":
                owns_recruiter_doc = CandidateApplication.objects.filter(
                    job__created_by=user
                ).filter(
                    Q(resume_r2_key=object_key)
                    | Q(retell_recording_url=object_key)
                    | Q(interview_answers__recording_object_key=object_key)
                ).exists()
                owns_avatar = getattr(getattr(user, "recruiter_profile", None), "profile_picture_key", "") == object_key
                if not (owns_recruiter_doc or owns_avatar):
                    return Response(
                        {"error": "You do not have permission to access this document."},
                        status=status.HTTP_403_FORBIDDEN,
                    )
            else:
                return Response(
                    {"error": "You do not have permission to access this document."},
                    status=status.HTTP_403_FORBIDDEN,
                )

        url = generate_presigned_url(object_key, expires_in=3600, download_filename=filename or None)
        return Response({
            "key": object_key,
            "url": url,
            "expires_in": 3600,
        })


# ==============================================================================
# MULTI-TENANT ORG-SCOPED API VIEWS (From the new schema)
# ==============================================================================

class JobPostListCreateView(generics.ListCreateAPIView):
    queryset = JobPost.objects.all()
    serializer_class = JobPostSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]


class JobPostDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = JobPost.objects.all()
    serializer_class = JobPostSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]
    lookup_field = "id"


class CandidateInfoListCreateView(generics.ListCreateAPIView):
    queryset = CandidateInfo.objects.all()
    serializer_class = CandidateInfoSerializer
    permission_classes = [permissions.IsAuthenticated]


class CandidateInfoDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = CandidateInfo.objects.all()
    serializer_class = CandidateInfoSerializer
    permission_classes = [permissions.IsAuthenticated]
    lookup_field = "id"


class OrgApplicationListCreateView(generics.ListCreateAPIView):
    queryset = Application.objects.all()
    serializer_class = ApplicationSerializer
    permission_classes = [permissions.IsAuthenticated]


class OrgApplicationDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Application.objects.all()
    serializer_class = ApplicationSerializer
    permission_classes = [permissions.IsAuthenticated]
    lookup_field = "id"


class OrgInterviewListCreateView(generics.ListCreateAPIView):
    queryset = Interview.objects.all()
    serializer_class = InterviewSerializer
    permission_classes = [permissions.IsAuthenticated]


class OrgInterviewDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Interview.objects.all()
    serializer_class = InterviewSerializer
    permission_classes = [permissions.IsAuthenticated]
    lookup_field = "id"


class PlanListView(generics.ListAPIView):
    queryset = Plan.objects.all()
    serializer_class = PlanSerializer
    permission_classes = [permissions.AllowAny]


class ApiKeyListCreateView(generics.ListCreateAPIView):
    queryset = ApiKey.objects.all()
    serializer_class = ApiKeySerializer
    permission_classes = [permissions.IsAdminUser]


# ==============================================================================
# RETELL AI + D-ID EXPRESSIVE V4 ECHO INTERVIEW ORCHESTRATION
# ==============================================================================

def _parse_interview_duration_minutes(raw_duration: str) -> int:
    import re
    match = re.search(r"\d+", str(raw_duration or ""))
    if not match:
        return 10
    return min(180, max(1, int(match.group(0))))


def _resolve_candidate_application_for_interview(request, app_id: str, require_active: bool = True):
    """
    Validate candidate ownership, recruiter approval, and completion locks
    for live Retell + D-ID Echo interview orchestration.
    """
    if not app_id:
        return None, Response({"detail": "application_id (or interview_id) is required."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        qs = CandidateApplication.objects.select_related("job", "candidate")
        if request.user.role == "candidate":
            app = qs.get(id=app_id, candidate=request.user)
        else:
            app = qs.get(id=app_id)
    except CandidateApplication.DoesNotExist:
        return None, Response({"detail": "Interview application not found."}, status=status.HTTP_404_NOT_FOUND)

    if require_active:
        if _is_interview_completed(app):
            return None, Response(
                {
                    "detail": "This interview has already been completed and cannot be retaken.",
                    "alreadyCompleted": True,
                    "status": "Interview Completed",
                    "overallScore": app.overall_score,
                },
                status=status.HTTP_409_CONFLICT,
            )
        if (app.match_score or 0) <= 50:
            return Response(
                {"error": "Candidates with an overall match score of 50% or below are Not Recommended and cannot be interviewed."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if app.status in ["Interview Declined", "Rejected", "Not Eligible"]:
            return None, Response(
                {"detail": "This interview has been declined and cannot be started."},
                status=status.HTTP_409_CONFLICT,
            )
        if (app.match_score or 0) <= 50:
            return None, Response(
                {
                    "detail": "Candidates with an overall match score of 50% or below are not eligible for an interview.",
                    "code": "score_below_threshold",
                },
                status=status.HTTP_403_FORBIDDEN,
            )
        if not app.recruiter_approved_interview:
            return None, Response(
                {
                    "detail": "This interview is waiting for recruiter approval.",
                    "code": "interview_approval_pending",
                },
                status=status.HTTP_403_FORBIDDEN,
            )

    return app, None


class StartRetellDidInterviewView(APIView):
    """
    POST /api/interviews/start/
    Creates both the Retell AI Web Call and the D-ID Expressive V4 Echo Session
    for an approved candidate interview, returning safe browser credentials and
    the authenticated Django WebSocket bridge token.
    """
    permission_classes = [IsCandidate]
    throttle_classes = [AIInterviewRateThrottle]

    def post(self, request):
        app_id = str(request.data.get("application_id") or request.data.get("interview_id") or "").strip()
        app, error_response = _resolve_candidate_application_for_interview(request, app_id, require_active=True)
        if error_response:
            return error_response

        try:
            retell_data = create_retell_web_call(app)
        except RetellServiceError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)

        did_data = None
        did_fallback_reason = ""
        try:
            did_data = create_did_echo_session(app, retell_call_id=retell_data["call_id"])
        except DIDServiceError as exc:
            logger.warning("D-ID Echo unavailable; starting Retell voice-only mode: %s", exc)
            did_fallback_reason = str(exc)

        now = timezone.now()
        app.retell_call_id = retell_data["call_id"]
        app.did_session_id = did_data["session_id"] if did_data else ""
        if not app.interview_started_at:
            app.interview_started_at = now
        app.status = "Interview In Progress"
        app.save(update_fields=[
            "retell_call_id",
            "did_session_id",
            "interview_started_at",
            "status",
            "updated_at",
        ])

        duration_minutes = _parse_interview_duration_minutes(app.job.interview_duration)
        return Response(
            {
                "interviewId": app.id,
                "applicationId": app.id,
                "jobTitle": app.job.title,
                "company": app.job.company,
                "candidateName": (app.candidate.get_full_name() if app.candidate else "") or app.name,
                "status": app.status,
                "durationMinutes": duration_minutes,
                "totalSeconds": duration_minutes * 60,
                "retell": retell_data,
                "did": (
                    {
                        "mode": "echo",
                        "session_id": did_data["session_id"],
                        "session_url": did_data["session_url"],
                        "livekit_url": did_data["livekit_url"],
                        "session_token": did_data["session_token"],
                        "expires_at": did_data["expires_at"],
                        "agent_id": did_data["agent_id"],
                        "presenter_type": did_data["presenter_type"],
                        "preview_thumbnail": did_data.get("preview_thumbnail"),
                        "idle_video": did_data.get("idle_video"),
                    }
                    if did_data
                    else {
                        "mode": "fallback",
                        "fallback_reason": did_fallback_reason,
                        "session_id": "",
                        "session_url": "",
                        "livekit_url": "",
                        "session_token": "",
                        "expires_at": "",
                        "agent_id": getattr(settings, "DID_AGENT_ID", ""),
                    }
                ),
                "bridge": (
                    {
                        "ws_path": f"/ws/interviews/bridge/{did_data['session_id']}/",
                        "token": did_data["bridge_token"],
                    }
                    if did_data
                    else None
                ),
                "transcript_monitor": {
                    "ws_path": "/ws/interviews/transcript/",
                    "token": signing.dumps(
                        {
                            "application_id": str(app.id),
                            "candidate_id": app.candidate_id,
                            "call_id": retell_data["call_id"],
                        },
                        salt="jobs.retell_transcript",
                    ),
                },
            },
            status=status.HTTP_201_CREATED,
        )


class RetellWebCallCreateView(APIView):
    """POST /api/interviews/retell-web-call/"""
    permission_classes = [IsCandidate]
    throttle_classes = [AIInterviewRateThrottle]

    def post(self, request):
        app_id = str(request.data.get("application_id") or request.data.get("interview_id") or "").strip()
        app, error_response = _resolve_candidate_application_for_interview(request, app_id, require_active=True)
        if error_response:
            return error_response

        try:
            retell_data = create_retell_web_call(app)
        except RetellServiceError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)

        app.retell_call_id = retell_data["call_id"]
        if not app.interview_started_at:
            app.interview_started_at = timezone.now()
        app.status = "Interview In Progress"
        app.save(update_fields=["retell_call_id", "interview_started_at", "status", "updated_at"])

        return Response({"applicationId": app.id, **retell_data}, status=status.HTTP_201_CREATED)


class DIDEchoSessionCreateView(APIView):
    """POST /api/interviews/did-session/"""
    permission_classes = [IsCandidate]
    throttle_classes = [AIInterviewRateThrottle]

    def post(self, request):
        app_id = str(request.data.get("application_id") or request.data.get("interview_id") or "").strip()
        app, error_response = _resolve_candidate_application_for_interview(request, app_id, require_active=True)
        if error_response:
            return error_response

        retell_call_id = str(request.data.get("retell_call_id") or app.retell_call_id or "").strip()
        try:
            did_data = create_did_echo_session(app, retell_call_id=retell_call_id)
        except DIDServiceError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)

        app.did_session_id = did_data["session_id"]
        app.save(update_fields=["did_session_id", "updated_at"])

        return Response(
            {
                "applicationId": app.id,
                "session_id": did_data["session_id"],
                "session_url": did_data["session_url"],
                "livekit_url": did_data["livekit_url"],
                "session_token": did_data["session_token"],
                "expires_at": did_data["expires_at"],
                "agent_id": did_data["agent_id"],
                "presenter_type": did_data["presenter_type"],
                "bridge": {
                    "ws_path": f"/ws/interviews/bridge/{did_data['session_id']}/",
                    "token": did_data["bridge_token"],
                },
            },
            status=status.HTTP_201_CREATED,
        )


class SaveInterviewAnswerView(APIView):
    """POST /api/interviews/save-answer/"""
    permission_classes = [IsCandidate]

    def post(self, request):
        app_id = str(request.data.get("application_id") or request.data.get("interview_id") or "").strip()
        app, error_response = _resolve_candidate_application_for_interview(request, app_id, require_active=True)
        if error_response:
            return error_response

        transcript = request.data.get("transcript")
        if isinstance(transcript, list):
            app.transcript = transcript
            app.save(update_fields=["transcript", "updated_at"])

        question_id = str(request.data.get("question_id") or "").strip()
        answer_text = str(request.data.get("answer_text") or request.data.get("text") or "").strip()
        sender = str(request.data.get("sender") or "candidate").strip()

        if question_id and answer_text:
            InterviewAnswer.objects.update_or_create(
                application=app,
                question_id=question_id,
                defaults={
                    "transcript": answer_text,
                    "upload_status": InterviewAnswer.UploadStatus.PENDING,
                },
            )
            if not isinstance(transcript, list):
                existing = list(app.transcript or [])
                if not any(isinstance(item, dict) and item.get("id") == question_id for item in existing):
                    existing.append({
                        "id": question_id,
                        "sender": "ai" if sender == "ai" else "candidate",
                        "text": answer_text,
                        "timestamp": timezone.localtime().strftime("%I:%M %p"),
                        "isQuestion": sender == "ai",
                    })
                    app.transcript = existing
                    app.save(update_fields=["transcript", "updated_at"])

        return Response(
            {
                "applicationId": app.id,
                "savedCount": len(app.transcript or []),
            },
            status=status.HTTP_200_OK,
        )


class EndRetellDidInterviewView(APIView):
    """
    POST /api/interviews/end/
    Stops the Retell call, closes D-ID Echo sessions, retrieves the finalized
    Retell transcript and recording URL, evaluates performance with Gemini AI,
    and permanently marks the interview completed.
    """
    permission_classes = [IsCandidate]
    throttle_classes = [AIInterviewRateThrottle]

    def post(self, request):
        app_id = str(request.data.get("application_id") or request.data.get("interview_id") or "").strip()
        app, error_response = _resolve_candidate_application_for_interview(request, app_id, require_active=False)
        if error_response:
            return error_response

        if _is_interview_completed(app):
            return Response({
                "message": "Interview already completed.",
                "alreadyCompleted": True,
                "application": CandidateApplicationSerializer(app).data,
            })

        if not app.recruiter_approved_interview:
            return Response(
                {"detail": "This interview is waiting for recruiter approval.", "code": "interview_approval_pending"},
                status=status.HTTP_403_FORBIDDEN,
            )

        call_id = str(request.data.get("retell_call_id") or app.retell_call_id or "").strip()
        if call_id:
            stop_retell_call(call_id)

        close_did_echo_sessions_for_application(app)

        frontend_transcript = request.data.get("transcript")
        final_transcript = (
            frontend_transcript
            if isinstance(frontend_transcript, list) and len(frontend_transcript) > 0
            else list(app.transcript or [])
        )

        # Retrieve authoritative finalized transcript & recording reference from Retell
        retell_call_data = {}
        if call_id:
            for attempt in range(3):
                try:
                    retell_call_data = get_retell_call(call_id)
                    retell_turns = normalize_retell_transcript(retell_call_data, app.id)
                    if retell_turns and len(retell_turns) >= len(final_transcript):
                        final_transcript = retell_turns
                        break
                    if retell_call_data.get("call_status") == "ended" and retell_turns:
                        final_transcript = retell_turns
                        break
                except RetellServiceError as exc:
                    logger.warning("Retell get-call %s attempt %d failed: %s", call_id, attempt + 1, exc)
                if attempt < 2:
                    time.sleep(1.0)

        recording_url = str(retell_call_data.get("recording_url") or "").strip()
        if recording_url:
            app.retell_recording_url = recording_url

        # Save each candidate turn in InterviewAnswer for relational queries
        for idx, item in enumerate(final_transcript):
            if not isinstance(item, dict):
                continue
            if item.get("sender") == "candidate" and (item.get("text") or "").strip():
                q_id = str(item.get("id") or f"{app.id}-turn-{idx + 1}")[:150]
                InterviewAnswer.objects.update_or_create(
                    application=app,
                    question_id=q_id,
                    defaults={"transcript": item.get("text", "").strip()},
                )

        job_data = {
            "title": app.job.title,
            "company": app.job.company,
            "department": app.job.department,
            "description": app.job.description,
            "technical_skills": app.job.technical_skills or [],
            "required_qualifications": app.job.required_qualifications or [],
        }
        candidate_data = {
            "name": app.name,
            "education_match_score": app.education_match_score,
            "match_score": app.match_score,
        }

        try:
            eval_result = evaluate_interview_answers(job_data, candidate_data, final_transcript)
        except Exception as exc:
            logger.exception("AI evaluation failed for application %s; saving as Pending Evaluation: %s", app.id, exc)
            app.status = "Pending Evaluation"
            app.interview_ended_at = timezone.now()
            app.transcript = final_transcript
            app.ai_feedback = "Your answers were saved safely. AI evaluation is pending and will be retried shortly."
            screenshots = request.data.get("screenshots")
            if isinstance(screenshots, list) and screenshots:
                app.screenshots = screenshots
            app.save()
            return Response(
                {
                    "message": "Interview answers saved as Pending Evaluation due to temporary AI unavailability.",
                    "pendingEvaluation": True,
                    "application": CandidateApplicationSerializer(app).data,
                    "retellRecordingUrl": app.retell_recording_url,
                },
                status=status.HTTP_202_ACCEPTED,
            )

        app.status = "Interview Completed"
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
        app.transcript = final_transcript

        screenshots = request.data.get("screenshots")
        if isinstance(screenshots, list) and screenshots:
            app.screenshots = screenshots

        current_timeline = app.timeline or []
        now_str = timezone.now().strftime("%B %d, %Y %H:%M")
        if not any(t.get("step") == "Interview Completed" for t in current_timeline):
            current_timeline.append({
                "step": "Interview Completed",
                "date": now_str,
                "completed": True,
            })
            app.timeline = current_timeline

        app.save()

        return Response({
            "message": "Interview ended and evaluated successfully by Gemini AI.",
            "application": CandidateApplicationSerializer(app).data,
            "evaluation": eval_result,
            "retellRecordingUrl": app.retell_recording_url,
        })


class InterviewStatusView(APIView):
    """GET /api/interviews/<interview_id>/status/"""
    permission_classes = [IsCandidateOrApprovedRecruiter]

    def get(self, request, interview_id):
        app, error_response = _resolve_candidate_application_for_interview(
            request, str(interview_id).strip(), require_active=False
        )
        if error_response:
            return error_response

        live_transcript = None
        retell_call_status = ""
        if request.query_params.get("live") in ("1", "true") and app.retell_call_id and not _is_interview_completed(app):
            try:
                retell_call_data = get_retell_call(app.retell_call_id)
                retell_call_status = str(retell_call_data.get("call_status") or "")
                live_transcript = normalize_retell_transcript(retell_call_data, app.id)
            except RetellServiceError as exc:
                logger.debug("Live Retell transcript poll failed for %s: %s", app.retell_call_id, exc)

        latest_echo = (
            DIDEchoSession.objects.filter(candidate_application=app)
            .order_by("-created_at")
            .first()
        )
        return Response({
            "interviewId": app.id,
            "applicationId": app.id,
            "candidateId": app.candidate_id,
            "jobId": app.job_id,
            "status": app.status,
            "alreadyCompleted": _is_interview_completed(app),
            "recruiterApprovedInterview": app.recruiter_approved_interview,
            "retellCallId": app.retell_call_id,
            "retellCallStatus": retell_call_status,
            "didSessionId": app.did_session_id,
            "didSessionStatus": latest_echo.status if latest_echo else "",
            "retellRecordingUrl": app.retell_recording_url,
            "interviewStartedAt": app.interview_started_at,
            "interviewEndedAt": app.interview_ended_at,
            "overallScore": app.overall_score,
            "recommendation": app.recommendation,
            "eligibility": app.eligibility,
            "aiFeedback": app.ai_feedback,
            "transcript": live_transcript if live_transcript else (app.transcript or []),
            "liveTranscript": live_transcript or [],
        })


class CountryListView(APIView):
    """Read-only search endpoint for countries (supports name, ISO2/ISO3, and common aliases)."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "locations"

    def get(self, request):
        q = (request.query_params.get("q") or "").strip()
        raw_limit = request.query_params.get("limit", "10")
        try:
            limit = int(raw_limit)
        except (TypeError, ValueError):
            return Response(
                {"detail": "limit must be a valid integer."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if limit < 1 or limit > 50:
            return Response(
                {"detail": "limit must be between 1 and 50."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        queryset = Country.objects.all()
        if q:
            queryset = queryset.filter(
                Q(name__icontains=q)
                | Q(iso2__icontains=q)
                | Q(iso3__icontains=q)
                | Q(aliases__icontains=q)
            ).annotate(
                match_rank=Case(
                    When(iso2__iexact=q, then=0),
                    When(name__istartswith=q, then=1),
                    When(aliases__icontains=q, then=2),
                    default=3,
                    output_field=IntegerField(),
                )
            ).order_by("match_rank", "name")
        else:
            queryset = queryset.order_by("name")

        countries = queryset[:limit]
        serializer = CountrySerializer(countries, many=True)
        resp = Response({"results": serializer.data, "count": len(serializer.data)})
        resp["Cache-Control"] = "public, max-age=86400"
        return resp


class JobSocialShareView(APIView):
    permission_classes = [IsApprovedRecruiter]

    def post(self, request, pk):
        try:
            job = JobOpening.objects.get(id=pk)
        except JobOpening.DoesNotExist:
            return Response({"error": "Job opening not found."}, status=status.HTTP_404_NOT_FOUND)

        job_data = {
            "title": job.title,
            "company": job.company,
            "location": job.location,
            "work_mode": job.work_mode,
            "employment_type": job.employment_type,
            "experience": job.experience,
            "technical_skills": job.technical_skills or [],
            "required_qualifications": job.required_qualifications or [],
            "description": job.description or "",
        }
        share_payload = generate_job_social_share_content(job_data)
        return Response({
            "job_id": job.id,
            "title": job.title,
            "company": job.company,
            **share_payload,
        })


class CountryCityListView(APIView):
    """Read-only paginated endpoint for cities belonging to a specific country."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "locations"

    def get(self, request, country_id: str):
        try:
            parsed_country_id = int(country_id)
        except (TypeError, ValueError):
            return Response(
                {"detail": "Invalid country ID."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        country = Country.objects.filter(pk=parsed_country_id).first()
        if not country:
            return Response(
                {"detail": "Country not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        q = (request.query_params.get("q") or "").strip()
        raw_page = request.query_params.get("page", "1")
        raw_limit = request.query_params.get("limit", "50")

        try:
            page = int(raw_page)
            limit = int(raw_limit)
        except (TypeError, ValueError):
            return Response(
                {"detail": "page and limit must be valid integers."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if page < 1:
            return Response(
                {"detail": "page must be at least 1."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if limit < 1 or limit > 100:
            return Response(
                {"detail": "limit must be between 1 and 100."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        queryset = City.objects.filter(country=country)
        if q:
            queryset = queryset.filter(name__icontains=q).annotate(
                match_rank=Case(
                    When(name__istartswith=q, then=0),
                    default=1,
                    output_field=IntegerField(),
                )
            ).order_by("match_rank", "name", "id")
        else:
            queryset = queryset.order_by("name", "id")

        total = queryset.count()
        offset = (page - 1) * limit
        cities = list(queryset[offset : offset + limit])
        has_more = (offset + len(cities)) < total

        serializer = CitySerializer(cities, many=True)
        resp = Response(
            {
                "country": CountrySerializer(country).data,
                "results": serializer.data,
                "page": page,
                "limit": limit,
                "total": total,
                "hasMore": has_more,
            }
        )
        resp["Cache-Control"] = "public, max-age=86400"
        return resp


class JobSocialShareView(APIView):
    permission_classes = [IsApprovedRecruiter]

    def post(self, request, pk):
        try:
            job = JobOpening.objects.get(id=pk)
        except JobOpening.DoesNotExist:
            return Response({"error": "Job opening not found."}, status=status.HTTP_404_NOT_FOUND)

        job_data = {
            "title": job.title,
            "company": job.company,
            "location": job.location,
            "work_mode": job.work_mode,
            "employment_type": job.employment_type,
            "experience": job.experience,
            "technical_skills": job.technical_skills or [],
            "required_qualifications": job.required_qualifications or [],
            "description": job.description or "",
        }
        share_payload = generate_job_social_share_content(job_data)
        return Response({
            "job_id": job.id,
            "title": job.title,
            "company": job.company,
            **share_payload,
        })



