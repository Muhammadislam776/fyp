from django.contrib import admin
from .models import (
    JobOpening,
    CandidateApplication,
    InterviewAnswer,
    JobTitle,
    Location,
    JobPost,
    CandidateInfo,
    ApplicationQuestionnaire,
    VoluntaryDisclosure,
    Application,
    Interview,
    InterviewQuestion,
    InterviewTranscript,
    InterviewResult,
    InterviewResultImage,
    InterviewInvitation,
    DIDEchoSession,
    Plan,
    PlanFeature,
    OrganizationSubscription,
    ApiKey,
)

@admin.register(JobOpening)
class JobOpeningAdmin(admin.ModelAdmin):
    list_display = ("title", "company", "department", "employment_type", "expiry_status", "posted_date")
    search_fields = ("title", "company", "department")
    list_filter = ("employment_type", "work_mode", "expiry_status")


@admin.register(CandidateApplication)
class CandidateApplicationAdmin(admin.ModelAdmin):
    list_display = ("name", "email", "job", "status", "match_score", "overall_score", "applied_date")
    search_fields = ("name", "email", "job__title")
    list_filter = ("status", "recommendation", "eligibility")


@admin.register(InterviewAnswer)
class InterviewAnswerAdmin(admin.ModelAdmin):
    list_display = ("application", "question_id", "upload_status", "created_at")
    search_fields = ("application__name", "question_id")
    list_filter = ("upload_status",)


@admin.register(JobTitle)
class JobTitleAdmin(admin.ModelAdmin):
    list_display = ("title", "department", "seniority")
    search_fields = ("title", "department")
    list_filter = ("seniority", "department")


@admin.register(Location)
class LocationAdmin(admin.ModelAdmin):
    list_display = ("area", "country")
    search_fields = ("area", "country")
    list_filter = ("country",)


@admin.register(JobPost)
class JobPostAdmin(admin.ModelAdmin):
    list_display = ("job_title", "company_name", "department", "employment_type", "is_active", "created_at")
    search_fields = ("job_title", "company_name", "department")
    list_filter = ("employment_type", "work_mode", "is_active")


@admin.register(CandidateInfo)
class CandidateInfoAdmin(admin.ModelAdmin):
    list_display = ("name", "email", "organization_id", "phone", "location", "created_at")
    search_fields = ("name", "email", "organization_id")


@admin.register(ApplicationQuestionnaire)
class ApplicationQuestionnaireAdmin(admin.ModelAdmin):
    list_display = ("id", "organization_id", "right_to_work_uk_ie", "communication_preference", "created_at")
    list_filter = ("right_to_work_uk_ie", "communication_preference")


@admin.register(VoluntaryDisclosure)
class VoluntaryDisclosureAdmin(admin.ModelAdmin):
    list_display = ("id", "organization_id", "age_band", "disability", "ethnicity_group", "sex", "created_at")
    list_filter = ("age_band", "disability", "ethnicity_group", "sex")


@admin.register(Application)
class ApplicationAdmin(admin.ModelAdmin):
    list_display = ("candidate", "job_post", "status", "similarity_score", "recommendation", "applied_at")
    search_fields = ("candidate__name", "candidate__email", "job_post__job_title")
    list_filter = ("status", "recommendation")


@admin.register(Interview)
class InterviewAdmin(admin.ModelAdmin):
    list_display = ("application", "status", "scheduled_start", "scheduled_end", "start_time", "end_time")
    list_filter = ("status",)


@admin.register(InterviewQuestion)
class InterviewQuestionAdmin(admin.ModelAdmin):
    list_display = ("interview", "order", "question_text", "answered_at")
    list_filter = ("order",)


@admin.register(InterviewTranscript)
class InterviewTranscriptAdmin(admin.ModelAdmin):
    list_display = ("interview", "created_at")


@admin.register(InterviewResult)
class InterviewResultAdmin(admin.ModelAdmin):
    list_display = ("interview", "overall_score", "recommendation", "created_at")
    list_filter = ("recommendation",)


@admin.register(InterviewResultImage)
class InterviewResultImageAdmin(admin.ModelAdmin):
    list_display = ("result", "uploaded_at")


@admin.register(InterviewInvitation)
class InterviewInvitationAdmin(admin.ModelAdmin):
    list_display = ("interview", "token", "is_active", "expires_at", "used_at")
    list_filter = ("is_active",)


@admin.register(DIDEchoSession)
class DIDEchoSessionAdmin(admin.ModelAdmin):
    list_display = ("interview", "session_id", "expires_at", "created_at")


@admin.register(Plan)
class PlanAdmin(admin.ModelAdmin):
    list_display = ("name", "price_cents", "billing_cycle", "status")
    list_filter = ("billing_cycle", "status")


@admin.register(PlanFeature)
class PlanFeatureAdmin(admin.ModelAdmin):
    list_display = ("plan", "feature_key", "feature_value")
    list_filter = ("plan",)


@admin.register(OrganizationSubscription)
class OrganizationSubscriptionAdmin(admin.ModelAdmin):
    list_display = ("organization_id", "plan", "is_active", "start_date", "end_date")
    list_filter = ("is_active", "plan")


@admin.register(ApiKey)
class ApiKeyAdmin(admin.ModelAdmin):
    list_display = ("organization", "key", "is_active", "created_at", "expires_at")
    list_filter = ("is_active",)
