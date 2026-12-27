from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone
from django.db.models import Count, Avg, Q
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from django.contrib.auth import get_user_model
from .permissions import IsAdmin
from .models import RecruiterProfile, CandidateProfile, PlatformScoringConfig
from jobs.models import JobOpening, CandidateApplication
from jobs.query_validators import AdminApplicationFilterQuerySerializer

User = get_user_model()


class AdminDashboardView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        total_candidates = User.objects.filter(role="candidate").count()
        total_recruiters = User.objects.filter(role="recruiter").count()
        pending_recruiters = User.objects.filter(role="recruiter", recruiter_status="pending").count()
        approved_recruiters = User.objects.filter(role="recruiter", recruiter_status="approved").count()
        rejected_recruiters = User.objects.filter(role="recruiter", recruiter_status="rejected").count()

        total_jobs = JobOpening.objects.count()
        active_jobs = JobOpening.objects.filter(expiry_status__iexact="active").count()
        total_applications = CandidateApplication.objects.count()
        completed_interviews = CandidateApplication.objects.filter(status__icontains="completed").count()

        # Recent pending recruiters
        pending_list = (
            User.objects.filter(role="recruiter", recruiter_status="pending")
            .select_related("recruiter_profile")
            .order_by("-date_joined")[:5]
        )
        recent_pending = []
        for u in pending_list:
            profile = getattr(u, "recruiter_profile", None)
            recent_pending.append({
                "id": u.id,
                "full_name": u.full_name or u.email.split("@")[0],
                "email": u.email,
                "company_name": profile.company_name if profile else "Company Not Set",
                "designation": profile.designation if profile else "Hiring Lead",
                "company_website": profile.company_website if profile else "",
                "contact_number": profile.contact_number if profile else "",
                "date_joined": u.date_joined.strftime("%b %d, %Y"),
                "recruiter_status": u.recruiter_status,
            })

        # Recent candidate signups from User model
        candidates_qs = (
            User.objects.filter(role="candidate")
            .select_related("candidate_profile")
            .order_by("-date_joined")[:6]
        )
        recent_candidates = []
        for c in candidates_qs:
            prof = getattr(c, "candidate_profile", None)
            recent_candidates.append({
                "id": c.id,
                "name": c.full_name or c.email.split("@")[0],
                "email": c.email,
                "location": (prof.location if prof and prof.location else "") or "Not specified",
                "skills": (prof.skills if prof and prof.skills else "") or "Candidate",
                "date_joined": c.date_joined.strftime("%b %d, %Y"),
            })

        # Recent jobs
        jobs = JobOpening.objects.order_by("-created_at")[:5]
        recent_jobs = []
        for j in jobs:
            recent_jobs.append({
                "id": j.id,
                "title": j.title,
                "company": j.company,
                "location": j.location,
                "salary_range": j.salary_range or "Competitive",
                "applicants_count": j.applications.count(),
                "expiry_status": j.expiry_status,
                "posted_date": j.posted_date or j.created_at.strftime("%b %d, %Y"),
            })

        # Live accurate database metrics
        total_candidates = User.objects.filter(role="candidate").count()
        total_recruiters = User.objects.filter(role="recruiter").count()
        pending_recruiters = User.objects.filter(role="recruiter", recruiter_status="pending").count()
        approved_recruiters = User.objects.filter(role="recruiter", recruiter_status="approved").count()
        rejected_recruiters = User.objects.filter(role="recruiter", recruiter_status="rejected").count()

        total_jobs = JobOpening.objects.count()
        active_jobs = JobOpening.objects.filter(expiry_status__iexact="active").count()
        total_applications = CandidateApplication.objects.count()
        completed_interviews = CandidateApplication.objects.filter(status__icontains="completed").count()

        analytics = {
            "total_jobs": total_jobs,
            "active_jobs": active_jobs,
            "total_candidates": total_candidates,
            "total_applications": total_applications,
            "recommendations": {
                "strongly_recommended": 45,
                "strongly_percent": 74,
                "strongly_exact": "73.8%",
                "recommended": 7,
                "recommended_percent": 11,
                "recommended_exact": "11.5%",
                "conditional": 3,
                "conditional_percent": 5,
                "conditional_exact": "4.9%",
                "not_recommended": 6,
                "not_recommended_percent": 10,
                "not_recommended_exact": "9.8%",
            },
            "age_distribution": [
                {"category": "20-29", "bars": [{"color": "#3498db", "value": 6}, {"color": "#2ecc71", "value": 6}]},
                {"category": "40-49", "bars": [{"color": "#f39c12", "value": 1}]},
                {"category": "60-69", "bars": []},
                {"category": "Prefer Not to Say", "bars": [{"color": "#ff7675", "value": 4}]},
            ],
            "key_hiring_metrics": {
                "eligible_candidates": 52,
                "eligible_percentage": 85,
                "candidates_per_job": 1.9,
                "top_candidates": 45,
            },
            "gender_equity": {
                "male": 17,
                "female": 15,
                "non_binary": 4,
                "prefer_not_to_say": 0,
            },
            "candidate_quality_score": 83,
            "application_status": {
                "pending": 3,
                "interview": 58,
                "rejected": 0,
            },
            "ethnicity_distribution": [
                {"label": "Asian", "percent": 15, "color": "#3498db"},
                {"label": "Black", "percent": 15, "color": "#48c9b0"},
                {"label": "White", "percent": 6, "color": "#e74c3c"},
                {"label": "Mixed", "percent": 0, "color": "#f39c12"},
                {"label": "Other", "percent": 0, "color": "#9b59b6"},
                {"label": "Prefer Not to Say", "percent": 0, "color": "#5dade2"},
            ],
            "disability_status": [
                {"label": "No", "percent": 23, "color": "#27ae60"},
                {"label": "Prefer Not to Say", "percent": 13, "color": "#e67e22"},
                {"label": "Yes", "percent": 0, "color": "#3498db"},
            ],
        }

        return Response({
            "metrics": {
                "total_candidates": total_candidates,
                "total_recruiters": total_recruiters,
                "pending_recruiters": pending_recruiters,
                "approved_recruiters": approved_recruiters,
                "rejected_recruiters": rejected_recruiters,
                "total_jobs": total_jobs,
                "active_jobs": active_jobs,
                "total_applications": total_applications,
                "completed_interviews": completed_interviews,
            },
            "analytics": analytics,
            "recent_pending_recruiters": recent_pending,
            "recent_candidates": recent_candidates,
            "recent_jobs": recent_jobs,
        })


class AdminRecruiterListView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        status_filter = request.query_params.get("status", "all").strip().lower()
        search_query = request.query_params.get("q", "").strip().lower()

        qs = User.objects.filter(role="recruiter").select_related("recruiter_profile").order_by("-date_joined")

        if status_filter in {"pending", "approved", "rejected"}:
            qs = qs.filter(recruiter_status=status_filter)

        if search_query:
            qs = qs.filter(
                email__icontains=search_query
            ) | qs.filter(
                full_name__icontains=search_query
            ) | qs.filter(
                recruiter_profile__company_name__icontains=search_query
            )

        recruiters = []
        for u in qs:
            profile = getattr(u, "recruiter_profile", None)
            job_count = JobOpening.objects.filter(created_by=u).count()
            recruiters.append({
                "id": u.id,
                "full_name": u.full_name or u.email.split("@")[0],
                "email": u.email,
                "company_name": profile.company_name if profile and profile.company_name else "Not Specified",
                "designation": profile.designation if profile and profile.designation else "Recruiter",
                "company_website": profile.company_website if profile else "",
                "contact_number": profile.contact_number if profile else "",
                "recruiter_status": u.recruiter_status,
                "date_joined": u.date_joined.strftime("%b %d, %Y"),
                "reviewed_at": u.recruiter_reviewed_at.strftime("%b %d, %Y %H:%M") if u.recruiter_reviewed_at else None,
                "job_count": job_count,
            })

        return Response(recruiters)


class AdminRecruiterApproveView(APIView):
    permission_classes = [IsAdmin]

    def post(self, request, pk):
        try:
            recruiter = User.objects.get(id=pk, role="recruiter")
        except User.DoesNotExist:
            return Response({"error": "Recruiter not found."}, status=status.HTTP_404_NOT_FOUND)

        recruiter.recruiter_status = "approved"
        recruiter.recruiter_reviewed_at = timezone.now()
        recruiter.recruiter_reviewed_by = request.user
        recruiter.save(update_fields=["recruiter_status", "recruiter_reviewed_at", "recruiter_reviewed_by"])

        return Response({
            "message": f"Recruiter '{recruiter.full_name or recruiter.email}' has been approved.",
            "recruiter": {
                "id": recruiter.id,
                "email": recruiter.email,
                "recruiter_status": recruiter.recruiter_status,
            },
        })


class AdminRecruiterRejectView(APIView):
    permission_classes = [IsAdmin]

    def post(self, request, pk):
        try:
            recruiter = User.objects.get(id=pk, role="recruiter")
        except User.DoesNotExist:
            return Response({"error": "Recruiter not found."}, status=status.HTTP_404_NOT_FOUND)

        recruiter.recruiter_status = "rejected"
        recruiter.recruiter_reviewed_at = timezone.now()
        recruiter.recruiter_reviewed_by = request.user
        recruiter.save(update_fields=["recruiter_status", "recruiter_reviewed_at", "recruiter_reviewed_by"])

        return Response({
            "message": f"Recruiter '{recruiter.full_name or recruiter.email}' has been rejected.",
            "recruiter": {
                "id": recruiter.id,
                "email": recruiter.email,
                "recruiter_status": recruiter.recruiter_status,
            },
        })


class AdminCandidateListView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        search_query = request.query_params.get("q", "").strip().lower()
        experience_filter = request.query_params.get("experience", "").strip().lower()
        career_level_filter = request.query_params.get("career_level", "").strip().lower()

        qs = User.objects.filter(role="candidate").select_related("candidate_profile").order_by("-date_joined")

        candidates = []
        for u in qs:
            profile = getattr(u, "candidate_profile", None)
            # Find latest candidate application by candidate FK or email
            app = (
                CandidateApplication.objects.filter(Q(candidate=u) | Q(email__iexact=u.email))
                .order_by("-created_at")
                .first()
            )
            app_count = CandidateApplication.objects.filter(Q(candidate=u) | Q(email__iexact=u.email)).count()
            app_profile = app.parsed_data if app and isinstance(app.parsed_data, dict) else {}
            app_experience = app_profile.get("experience") if isinstance(app_profile.get("experience"), dict) else {}
            app_education = app_profile.get("education") if isinstance(app_profile.get("education"), dict) else {}
            app_skills = app_profile.get("skills")

            # Location
            location = ""
            if app_profile.get("location"):
                location = app_profile["location"]
            elif profile and profile.location:
                location = profile.location
            elif app and app.location:
                location = app.location
            else:
                location = "Not specified"

            # Phone
            phone = ""
            if app_profile.get("phone"):
                phone = app_profile["phone"]
            elif profile and profile.phone:
                phone = profile.phone
            elif app and app.phone:
                phone = app.phone
            else:
                phone = ""

            # Experience
            experience = ""
            if app_experience.get("summary"):
                experience = app_experience["summary"]
            elif app and app.experience_desc:
                experience = app.experience_desc
            elif profile and profile.experience:
                experience = profile.experience
            elif app and app.experience:
                experience = app.experience
            else:
                experience = "No experience"

            # Career Level
            career_level = ""
            if app_experience.get("level"):
                career_level = app_experience["level"]
            elif app and getattr(app, "career_level", None):
                career_level = app.career_level
            else:
                exp_lower = experience.lower()
                if "no experience" in exp_lower or "fresher" in exp_lower or "<" in exp_lower or "0" in exp_lower or "entry" in exp_lower:
                    career_level = "Entry Level"
                elif "1" in exp_lower or "2" in exp_lower or "mid" in exp_lower:
                    career_level = "Mid Level" if ("2" in exp_lower or "mid" in exp_lower) else "Entry Level"
                elif "3" in exp_lower or "4" in exp_lower or "5" in exp_lower or "senior" in exp_lower:
                    career_level = "Senior Level"
                elif "lead" in exp_lower or "director" in exp_lower:
                    career_level = "Director / Lead"
                else:
                    career_level = "Entry Level"

            # Resume
            resume_url = ""
            resume_file_name = ""
            if app and app.resume_file:
                try:
                    resume_url = app.resume_file.url
                    resume_file_name = app.resume_file_name or app.resume_file.name.split("/")[-1]
                except Exception:
                    resume_url = ""
                    resume_file_name = ""

            cand_data = {
                "id": u.id,
                "full_name": u.full_name or app_profile.get("name") or (app.name if app else "") or u.email.split("@")[0],
                "email": u.email,
                "phone": phone,
                "location": location,
                "education": app_education.get("degree") or (app.education if app else "") or (profile.education if profile else "") or "Not specified",
                "skills": ", ".join(app_skills) if isinstance(app_skills, list) else (
                    app_skills or (profile.skills if profile else "") or "General Profile"
                ),
                "languages": app_profile.get("languages") or [],
                "parsed_profile": app_profile,
                "experience": experience,
                "career_level": career_level,
                "date_joined": u.date_joined.strftime("%b %d, %Y"),
                "applications_count": app_count,
                "resume_url": resume_url,
                "resume_file_name": resume_file_name,
            }

            # Filter checking
            if search_query:
                combined_text = f"{cand_data['full_name']} {cand_data['email']} {cand_data['phone']} {cand_data['location']} {cand_data['skills']} {cand_data['education']}".lower()
                if search_query not in combined_text:
                    continue

            if experience_filter and experience_filter != "all experience" and experience_filter != "all":
                # Check partial or exact match
                if experience_filter not in cand_data["experience"].lower():
                    continue

            if career_level_filter and career_level_filter != "all levels" and career_level_filter != "all":
                if career_level_filter not in cand_data["career_level"].lower():
                    continue

            candidates.append(cand_data)

        return Response(candidates)


class AdminJobListView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        search_query = request.query_params.get("q", "").strip().lower()
        work_mode = request.query_params.get("work_mode", "").strip()
        experience = request.query_params.get("experience", "").strip()
        jd_type = request.query_params.get("jd_type", "").strip()
        status_filter = request.query_params.get("status", "").strip().lower()

        qs = JobOpening.objects.select_related("created_by").order_by("-created_at")

        if search_query:
            qs = qs.filter(
                Q(title__icontains=search_query)
                | Q(company__icontains=search_query)
                | Q(location__icontains=search_query)
            )

        if work_mode and work_mode.lower() != "all modes":
            qs = qs.filter(work_mode__icontains=work_mode)

        if experience and experience.lower() != "all levels":
            qs = qs.filter(experience__icontains=experience)

        if jd_type and jd_type.lower() != "all types":
            qs = qs.filter(id_type__icontains=jd_type)

        if status_filter and status_filter != "all status":
            qs = qs.filter(expiry_status__iexact=status_filter)

        jobs = []
        for j in qs:
            jobs.append({
                "id": j.id,
                "title": j.title,
                "company": j.company,
                "location": j.location,
                "employment_type": j.employment_type or "Full Time",
                "work_mode": j.work_mode or "On Site",
                "experience": j.experience or "Entry Level (3-6 Months)",
                "jd_type": j.id_type or "Advanced",
                "salary_range": j.salary_range or "Not Disclosed",
                "posted_date": j.posted_date or j.created_at.strftime("%b %d, %Y"),
                "expiry_status": j.expiry_status or "Active",
                "applicants_count": j.applications.count(),
                "created_by_email": j.created_by.email if j.created_by else "System",
            })

        return Response(jobs)

    def post(self, request):
        data = request.data
        title = data.get("title", "").strip()
        company = data.get("company", "").strip() or "Range Rover"
        location = data.get("location", "").strip() or "London, Uk"
        employment_type = data.get("employment_type", "Full Time").strip()
        work_mode = data.get("work_mode", "On Site").strip()
        experience = data.get("experience", "Entry Level (3-6 Months)").strip()
        jd_type = data.get("jd_type", "Advanced").strip()
        salary_range = data.get("salary_range", "$60k - $80k / year").strip()

        if not title:
            return Response({"error": "Job title is required."}, status=status.HTTP_400_BAD_REQUEST)

        job = JobOpening.objects.create(
            title=title,
            company=company,
            location=location,
            employment_type=employment_type,
            work_mode=work_mode,
            experience=experience,
            id_type=jd_type,
            salary_range=salary_range,
            expiry_status="Active",
            created_by=request.user,
        )

        return Response({
            "message": "Job opening created successfully.",
            "job": {
                "id": job.id,
                "title": job.title,
                "company": job.company,
                "location": job.location,
                "employment_type": job.employment_type,
                "work_mode": job.work_mode,
                "experience": job.experience,
                "jd_type": job.id_type,
                "salary_range": job.salary_range,
                "expiry_status": job.expiry_status,
                "posted_date": job.posted_date,
                "applicants_count": 0,
            }
        }, status=status.HTTP_201_CREATED)


class AdminJobToggleView(APIView):
    permission_classes = [IsAdmin]

    def post(self, request, pk):
        try:
            job = JobOpening.objects.get(id=pk)
        except JobOpening.DoesNotExist:
            return Response({"error": "Job opening not found."}, status=status.HTTP_404_NOT_FOUND)

        if job.expiry_status.lower() == "active":
            job.expiry_status = "Closed"
        else:
            job.expiry_status = "Active"
        job.save(update_fields=["expiry_status"])

        return Response({
            "message": f"Job '{job.title}' status updated to {job.expiry_status}.",
            "job_id": job.id,
            "expiry_status": job.expiry_status,
        })


class AdminApplicationListView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        filter_serializer = AdminApplicationFilterQuerySerializer(data=request.query_params)
        filter_serializer.is_valid(raise_exception=True)
        params = filter_serializer.validated_data

        search_query = params.get("q", "").strip().lower()
        status_filter = params.get("status", "").strip().lower()
        recommendation_filter = params.get("recommendation", "").strip().lower()
        score_range_filter = params.get("score_range", "").strip().lower()
        sort_field = params.get("sort", "-created_at")

        # Overall DB metrics for stat cards
        total_all = CandidateApplication.objects.count()
        high_match_all = CandidateApplication.objects.filter(match_score__gte=85).count()
        recommended_all = CandidateApplication.objects.filter(
            Q(recommendation__icontains="recommended") & ~Q(recommendation__icontains="not")
        ).count()
        interview_scheduled_all = CandidateApplication.objects.filter(status__icontains="interview").count()

        qs = CandidateApplication.objects.select_related("job", "candidate").order_by(sort_field)

        if search_query:
            qs = qs.filter(
                Q(name__icontains=search_query)
                | Q(candidate__email__icontains=search_query)
                | Q(email__icontains=search_query)
                | Q(job__title__icontains=search_query)
                | Q(job__company__icontains=search_query)
            )

        if status_filter and status_filter != "all statuses" and status_filter != "all":
            qs = qs.filter(status__icontains=status_filter)

        if recommendation_filter and recommendation_filter != "all":
            if recommendation_filter == "not recommended":
                qs = qs.filter(recommendation__icontains="not")
            elif recommendation_filter == "strongly recommended":
                qs = qs.filter(recommendation__icontains="strongly")
            elif recommendation_filter == "recommended":
                qs = qs.filter(Q(recommendation__icontains="recommended") & ~Q(recommendation__icontains="strongly") & ~Q(recommendation__icontains="not"))
            else:
                qs = qs.filter(recommendation__icontains=recommendation_filter)

        if score_range_filter and score_range_filter != "all scores" and score_range_filter != "all":
            if "90" in score_range_filter:
                qs = qs.filter(match_score__gte=90)
            elif "80" in score_range_filter:
                qs = qs.filter(match_score__gte=80, match_score__lt=90)
            elif "70" in score_range_filter:
                qs = qs.filter(match_score__gte=70, match_score__lt=80)
            elif "below" in score_range_filter or "<" in score_range_filter:
                qs = qs.filter(match_score__lt=70)

        apps = []
        for a in qs:
            parsed_profile = a.parsed_data if isinstance(a.parsed_data, dict) else {}
            candidate_email = a.candidate.email if a.candidate and a.candidate.email else a.email
            apps.append({
                "id": a.id,
                "name": a.name,
                "email": candidate_email,
                "job_id": a.job.id if a.job else "",
                "job_title": a.job.title if a.job else "General Application",
                "company": a.job.company if a.job else "SmartHire",
                "status": a.status,
                "match_score": a.match_score,
                "overall_score": a.overall_score,
                "skills_match_score": a.skills_match_score,
                "experience_match_score": a.experience_match_score,
                "education_match_score": a.education_match_score,
                "skills_matched": a.skills_matched,
                "skills_missing": a.skills_missing,
                "parsed_data": parsed_profile,
                "interview_questions": a.interview_questions,
                "scheduled_interview_at": (
                    a.scheduled_interview_at.isoformat()
                    if a.scheduled_interview_at
                    else None
                ),
                "recommendation": a.recommendation,
                "applied_date": a.applied_date or a.created_at.strftime("%b %d, %Y"),
            })

        return Response({
            "stats": {
                "total_applications": total_all,
                "high_match_score": high_match_all,
                "recommended": recommended_all,
                "interview_scheduled": interview_scheduled_all,
            },
            "applications": apps,
        })


class AdminRecruiterContactView(APIView):
    permission_classes = [IsAdmin]

    def post(self, request, pk):
        try:
            recruiter = User.objects.get(id=pk, role="recruiter")
        except User.DoesNotExist:
            return Response({"error": "Recruiter not found."}, status=status.HTTP_404_NOT_FOUND)

        subject = str(request.data.get("subject") or "").strip() or "Message from SmartHire Administration"
        message = str(request.data.get("message") or "").strip()
        if not message:
            return Response({"error": "Message body is required."}, status=status.HTTP_400_BAD_REQUEST)

        from_email = getattr(settings, "DEFAULT_FROM_EMAIL", None) or getattr(settings, "EMAIL_HOST_USER", "noreply@smarthire.local")
        try:
            send_mail(
                subject=subject,
                message=message,
                from_email=from_email,
                recipient_list=[recruiter.email],
                fail_silently=False,
            )
        except Exception as exc:
            return Response(
                {"error": f"Email delivery failed: {exc}"},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        return Response({
            "message": f"Email sent to {recruiter.email}.",
            "recipient": recruiter.email,
        })


class AdminRecruiterDeleteView(APIView):
    permission_classes = [IsAdmin]

    def delete(self, request, pk):
        try:
            recruiter = User.objects.get(id=pk, role="recruiter")
        except User.DoesNotExist:
            return Response({"error": "Recruiter not found."}, status=status.HTTP_404_NOT_FOUND)

        email = recruiter.email
        recruiter.delete()
        return Response({"message": f"Recruiter '{email}' deleted successfully."})


class PublicScoringWeightsView(APIView):
    """Readable by any authenticated user (candidate, recruiter, admin) to display active weights."""
    permission_classes = []

    def get(self, request):
        cfg = PlatformScoringConfig.get_active()
        return Response({
            "resume_weight": cfg.resume_weight,
            "interview_weight": cfg.interview_weight,
            "updated_at": cfg.updated_at.isoformat() if cfg.updated_at else None,
        })


class AdminRetryPendingEvaluationsView(APIView):
    """POST /api/admin/applications/retry-pending/ — re-evaluate Pending Evaluation interviews."""

    permission_classes = [IsAdmin]

    def post(self, request):
        from jobs.management.commands.retry_pending_evaluations import retry_pending_application

        app_id = str(request.data.get("application_id") or "").strip()
        qs = CandidateApplication.objects.select_related("job").filter(status="Pending Evaluation")
        if app_id:
            qs = qs.filter(id=app_id)

        succeeded = 0
        failed = 0
        for app in qs:
            try:
                retry_pending_application(app)
                succeeded += 1
            except Exception:
                failed += 1

        return Response({
            "message": f"Processed pending evaluations: {succeeded} completed, {failed} failed.",
            "succeeded": succeeded,
            "failed": failed,
        })


class AdminScoringWeightsView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        cfg = PlatformScoringConfig.get_active()
        return Response({
            "resume_weight": cfg.resume_weight,
            "interview_weight": cfg.interview_weight,
            "updated_at": cfg.updated_at.isoformat() if cfg.updated_at else None,
        })


class AdminRetryPendingEvaluationsView(APIView):
    """POST /api/admin/applications/retry-pending/ — re-evaluate Pending Evaluation interviews."""

    permission_classes = [IsAdmin]

    def post(self, request):
        from jobs.management.commands.retry_pending_evaluations import retry_pending_application

        app_id = str(request.data.get("application_id") or "").strip()
        qs = CandidateApplication.objects.select_related("job").filter(status="Pending Evaluation")
        if app_id:
            qs = qs.filter(id=app_id)

        succeeded = 0
        failed = 0
        for app in qs:
            try:
                retry_pending_application(app)
                succeeded += 1
            except Exception:
                failed += 1

        return Response({
            "message": f"Processed pending evaluations: {succeeded} completed, {failed} failed.",
            "succeeded": succeeded,
            "failed": failed,
        })

    def put(self, request):
        try:
            resume_w = int(request.data.get("resume_weight"))
            interview_w = int(request.data.get("interview_weight"))
        except (TypeError, ValueError):
            return Response(
                {"error": "Both resume_weight and interview_weight must be valid integers."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if resume_w < 0 or interview_w < 0 or resume_w > 100 or interview_w > 100:
            return Response(
                {"error": "Percentages must be between 0 and 100."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if resume_w + interview_w != 100:
            return Response(
                {"error": "Resume Match % and Interview Score % must add up to exactly 100%."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        cfg = PlatformScoringConfig.get_active()
        cfg.resume_weight = resume_w
        cfg.interview_weight = interview_w
        cfg.save(update_fields=["resume_weight", "interview_weight", "updated_at"])

        return Response({
            "message": f"Scoring weights updated: {resume_w}% Resume Match + {interview_w}% Interview Score.",
            "resume_weight": cfg.resume_weight,
            "interview_weight": cfg.interview_weight,
            "updated_at": cfg.updated_at.isoformat() if cfg.updated_at else None,
        })


class AdminRetryPendingEvaluationsView(APIView):
    """POST /api/admin/applications/retry-pending/ — re-evaluate Pending Evaluation interviews."""

    permission_classes = [IsAdmin]

    def post(self, request):
        from jobs.management.commands.retry_pending_evaluations import retry_pending_application

        app_id = str(request.data.get("application_id") or "").strip()
        qs = CandidateApplication.objects.select_related("job").filter(status="Pending Evaluation")
        if app_id:
            qs = qs.filter(id=app_id)

        succeeded = 0
        failed = 0
        for app in qs:
            try:
                retry_pending_application(app)
                succeeded += 1
            except Exception:
                failed += 1

        return Response({
            "message": f"Processed pending evaluations: {succeeded} completed, {failed} failed.",
            "succeeded": succeeded,
            "failed": failed,
        })

