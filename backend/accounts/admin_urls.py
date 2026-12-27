from django.urls import path
from .admin_views import (
    AdminDashboardView,
    AdminRecruiterListView,
    AdminRecruiterApproveView,
    AdminRecruiterRejectView,
    AdminRecruiterContactView,
    AdminRecruiterDeleteView,
    AdminScoringWeightsView,
    AdminCandidateListView,
    AdminJobListView,
    AdminJobToggleView,
    AdminApplicationListView,
    AdminRetryPendingEvaluationsView,
)

urlpatterns = [
    path("dashboard/", AdminDashboardView.as_view(), name="admin_dashboard"),
    path("recruiters/", AdminRecruiterListView.as_view(), name="admin_recruiters"),
    path("recruiters/<int:pk>/approve/", AdminRecruiterApproveView.as_view(), name="admin_approve_recruiter"),
    path("recruiters/<int:pk>/reject/", AdminRecruiterRejectView.as_view(), name="admin_reject_recruiter"),
    path("recruiters/<int:pk>/contact/", AdminRecruiterContactView.as_view(), name="admin_contact_recruiter"),
    path("recruiters/<int:pk>/delete/", AdminRecruiterDeleteView.as_view(), name="admin_delete_recruiter"),
    path("scoring-weights/", AdminScoringWeightsView.as_view(), name="admin_scoring_weights"),
    path("candidates/", AdminCandidateListView.as_view(), name="admin_candidates"),
    path("jobs/", AdminJobListView.as_view(), name="admin_jobs"),
    path("jobs/<str:pk>/toggle/", AdminJobToggleView.as_view(), name="admin_toggle_job"),
    path("applications/", AdminApplicationListView.as_view(), name="admin_applications"),
    path("applications/retry-pending/", AdminRetryPendingEvaluationsView.as_view(), name="admin_retry_pending_evaluations"),
]
