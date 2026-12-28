from django.urls import path
from .views import (
    RegisterView,
    LoginView,
    CookieTokenRefreshView,
    LogoutView,
    ForgotPasswordView,
    ResetPasswordConfirmView,
    CurrentUserView,
    CsrfTokenView,
    SetRoleView,
    SocialCodeExchangeView,
    SocialCompleteRedirectView,
    SocialTokenView,
    EmailVerificationView,
    ResendEmailVerificationView,
    CandidateProfileView,
    RecruiterProfileView,
    ProfilePictureUploadView,
)
from .admin_views import PublicScoringWeightsView

urlpatterns = [
    path("register/", RegisterView.as_view(), name="register"),
    path("login/", LoginView.as_view(), name="login"),
    path("logout/", LogoutView.as_view(), name="logout"),
    path("forgot-password/", ForgotPasswordView.as_view(), name="forgot_password"),
    path("reset-password/", ResetPasswordConfirmView.as_view(), name="reset_password"),
    path("me/", CurrentUserView.as_view(), name="current_user"),
    path("role/", SetRoleView.as_view(), name="set_role"),
    path("csrf/", CsrfTokenView.as_view(), name="csrf_token"),
    path("verify-email/", EmailVerificationView.as_view(), name="verify_email"),
    path(
        "resend-verification/",
        ResendEmailVerificationView.as_view(),
        name="resend_email_verification",
    ),
    path("social/complete/", SocialCompleteRedirectView.as_view(), name="social_complete"),
    path("social/exchange/", SocialCodeExchangeView.as_view(), name="social_exchange"),
    path("social/token/", SocialTokenView.as_view(), name="social_token"),
    path(
        "profile/candidate/",
        CandidateProfileView.as_view(),
        name="candidate-profile",
    ),
    path(
        "profile/recruiter/",
        RecruiterProfileView.as_view(),
        name="recruiter-profile",
    ),
    path(
        "profile/avatar/",
        ProfilePictureUploadView.as_view(),
        name="profile-avatar-upload",
    ),
    path("scoring-weights/", PublicScoringWeightsView.as_view(), name="public_scoring_weights"),
    path("token/refresh/", CookieTokenRefreshView.as_view(), name="token_refresh"),
]