import logging
import smtplib
from urllib.parse import urlencode, urlparse
from django.conf import settings
from django.contrib.auth import logout
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.cache import cache
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import BadHeaderError
from django.core.mail import send_mail
from django.core.signing import BadSignature, SignatureExpired, TimestampSigner
from django.db import transaction
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from django.http import HttpResponseRedirect
from django.http.request import validate_host
from django.middleware.csrf import get_token
from django.utils import timezone
from django.utils.http import url_has_allowed_host_and_scheme
from rest_framework import generics, status
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.authentication import SessionAuthentication
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from rest_framework_simplejwt.tokens import RefreshToken
from .cookies import clear_auth_cookies, set_auth_cookies
from config.throttling import (
    EmailVerificationRateThrottle,
    LoginRateThrottle,
    PasswordResetRateThrottle,
    RegisterRateThrottle,
)
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from .serializers import (
    CandidateProfileSerializer,
    RegisterSerializer,
    EmailTokenObtainPairSerializer,
    RecruiterProfileSerializer,
)
from .models import CandidateProfile, RecruiterProfile, User
from .permissions import IsCandidate, IsApprovedRecruiter
from .recruiter_rules import is_company_email

logger = logging.getLogger(__name__)


class EmailVerificationDeliveryError(Exception):
    """Raised when the app cannot deliver a verification email."""


def _send_email_verification(user: User) -> None:
    if (
        not settings.DEBUG
        and settings.EMAIL_BACKEND == "django.core.mail.backends.console.EmailBackend"
    ):
        raise EmailVerificationDeliveryError(
            "Email delivery is not configured for this environment."
        )

    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    verify_url = (
        f"{settings.FRONTEND_URL.rstrip('/')}/confirm-email"
        f"?uid={uid}&token={token}"
    )
    try:
        sent = send_mail(
            subject="Verify your SmartHire email address",
            message=(
                f"Hi {user.full_name or user.email},\n\n"
                "Please verify your email address to activate your SmartHire account:\n"
                f"{verify_url}\n\n"
                "If you did not create this account, you can ignore this email."
            ),
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=False,
        )
    except (BadHeaderError, OSError, smtplib.SMTPException) as exc:
        raise EmailVerificationDeliveryError(
            "The verification email could not be sent."
        ) from exc
    if sent != 1:
        raise EmailVerificationDeliveryError(
            "The verification email could not be sent."
        )


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]
    throttle_classes = [RegisterRateThrottle]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            with transaction.atomic():
                user = serializer.save(is_active=False)
                _send_email_verification(user)
        except EmailVerificationDeliveryError:
            logger.exception("Could not deliver account verification email.")
            return Response(
                {
                    "detail": (
                        "We could not send a verification email. Please try again "
                        "later or contact support."
                    )
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response(
            {
                "detail": (
                    "A verification link has been sent to your email. "
                    "Open it before signing in."
                ),
                "email": user.email,
            },
            status=status.HTTP_201_CREATED,
        )


LOGIN_MAX_ATTEMPTS = 5
LOGIN_LOCKOUT_SECONDS = 15 * 60


def _get_client_ip(request) -> str:
    xff = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if xff:
        return xff.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR", "unknown")


class LoginView(TokenObtainPairView):
    serializer_class = EmailTokenObtainPairSerializer
    throttle_classes = [LoginRateThrottle]

    def post(self, request, *args, **kwargs):
        ip = _get_client_ip(request)
        fail_key = f"login_fail:ip:{ip}"
        lock_key = f"login_lock:ip:{ip}"

        if cache.get(lock_key):
            return Response(
                {
                    "detail": "Too many failed login attempts. Please try again in 15 minutes.",
                    "code": "login_locked",
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        try:
            response = super().post(request, *args, **kwargs)
        except AuthenticationFailed:
            attempts = (cache.get(fail_key) or 0) + 1
            cache.set(fail_key, attempts, timeout=LOGIN_LOCKOUT_SECONDS)
            if attempts >= LOGIN_MAX_ATTEMPTS:
                cache.set(lock_key, True, timeout=LOGIN_LOCKOUT_SECONDS)
                return Response(
                    {
                        "detail": "Maximum 5 wrong login attempts reached. Blocked for 15 minutes.",
                        "code": "login_locked",
                    },
                    status=status.HTTP_429_TOO_MANY_REQUESTS,
                )
            remaining = LOGIN_MAX_ATTEMPTS - attempts
            return Response(
                {
                    "detail": f"Invalid email or password. {remaining} attempt(s) remaining before 15-minute block.",
                    "code": "invalid_credentials",
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )

        if response.status_code == status.HTTP_200_OK:
            cache.delete(fail_key)
            cache.delete(lock_key)
            access_tok = response.data.get("access", "")
            refresh_tok = response.data.get("refresh", "")
            if access_tok:
                set_auth_cookies(response, access_tok, refresh_tok or None)

        return response


class CookieTokenRefreshView(TokenRefreshView):
    """Rotate refresh token from HttpOnly cookie (or body fallback) and re-issue cookies."""

    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        refresh_cookie = getattr(settings, "JWT_REFRESH_COOKIE_NAME", "smarthire_refresh")
        data = request.data.copy() if hasattr(request.data, "copy") else dict(request.data or {})
        if not data.get("refresh") and request.COOKIES.get(refresh_cookie):
            data["refresh"] = request.COOKIES[refresh_cookie]
        serializer = self.get_serializer(data=data)
        try:
            serializer.is_valid(raise_exception=True)
        except TokenError as exc:
            raise InvalidToken(exc.args[0]) from exc

        validated = serializer.validated_data
        resp = Response(validated, status=status.HTTP_200_OK)
        set_auth_cookies(resp, validated.get("access", ""), validated.get("refresh"))
        return resp


class LogoutView(APIView):
    # AllowAny so logout works even if the access token has expired
    permission_classes = [AllowAny]

    def post(self, request):
        refresh_cookie = getattr(settings, "JWT_REFRESH_COOKIE_NAME", "smarthire_refresh")
        refresh_token = request.data.get("refresh") or request.COOKIES.get(refresh_cookie)
        if not refresh_token:
            resp = Response({"detail": "Logout successful."}, status=status.HTTP_200_OK)
            clear_auth_cookies(resp)
            logout(request)
            return resp
        try:
            token = RefreshToken(refresh_token)
            token.blacklist()
            logout(request)
            resp = Response(
                {"detail": "Logout successful."},
                status=status.HTTP_200_OK,
            )
            clear_auth_cookies(resp)
            return resp
        except TokenError:
            resp = Response(
                {"detail": "Invalid or expired refresh token."},
                status=status.HTTP_400_BAD_REQUEST,
            )
            clear_auth_cookies(resp)
            return resp


class CurrentUserView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        role = "admin" if (user.email.lower() == "admin@example.com" or user.is_superuser or user.role == "admin") else user.role
        return Response({
            "id": user.id,
            "full_name": user.full_name or ("System Administrator" if role == "admin" else ""),
            "email": user.email,
            "role": role,
            "recruiter_status": user.recruiter_status,
            "is_superuser": bool(user.is_superuser or role == "admin"),
        })


class CsrfTokenView(APIView):
    """Return a CSRF token in JSON so cross-origin SPAs (Vercel) can submit CSRF-protected requests."""

    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"csrfToken": get_token(request)})


class EmailVerificationView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [EmailVerificationRateThrottle]

    def post(self, request):
        uid = str(request.data.get("uid") or "").strip()
        token = str(request.data.get("token") or "").strip()
        if not uid or not token:
            return Response(
                {"detail": "The verification link is incomplete."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user_id = force_str(urlsafe_base64_decode(uid))
            user = User.objects.get(pk=user_id)
        except (TypeError, ValueError, User.DoesNotExist):
            return Response(
                {"detail": "This verification link is invalid or has expired."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not default_token_generator.check_token(user, token):
            return Response(
                {"detail": "This verification link is invalid or has expired."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not user.is_active:
            user.is_active = True
            update_fields = ["is_active"]
            if user.role == "recruiter" and user.recruiter_status == "none":
                user.recruiter_status = "pending"
                update_fields.append("recruiter_status")
            user.save(update_fields=update_fields)
        return Response(
            {"detail": "Email verified. You can now sign in."},
            status=status.HTTP_200_OK,
        )


class ResendEmailVerificationView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [RegisterRateThrottle]

    def post(self, request):
        email = str(request.data.get("email") or "").strip().lower()
        user = User.objects.filter(email__iexact=email, is_active=False).first()
        if user:
            try:
                _send_email_verification(user)
            except EmailVerificationDeliveryError:
                logger.exception("Could not resend account verification email.")
                return Response(
                    {
                        "detail": (
                            "We could not send a verification email. Please try again "
                            "later or contact support."
                        )
                    },
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
        return Response(
            {
                "detail": (
                    "If an unverified account exists for that address, "
                    "a verification link has been sent."
                )
            },
            status=status.HTTP_200_OK,
        )


class SocialTokenView(APIView):
    authentication_classes = [SessionAuthentication]
    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh = RefreshToken.for_user(request.user)
        resp = Response({
            "access": str(refresh.access_token),
            "refresh": str(refresh),
        })
        set_auth_cookies(resp, str(refresh.access_token), str(refresh))
        return resp


class SocialCompleteRedirectView(APIView):
    """
    First-party callback target after OAuth completes on the backend domain.
    Issues a short-lived signed exchange code in the redirect query string so the
    frontend SPA never depends on cross-site third-party cookies.
    """

    authentication_classes = [SessionAuthentication]
    permission_classes = [AllowAny]

    def _safe_frontend_callback(self, raw_next: str) -> str:
        fallback = f"{settings.FRONTEND_URL.rstrip('/')}/auth/callback"
        if not raw_next:
            return fallback
        parsed = urlparse(raw_next)
        frontend_host = urlparse(settings.FRONTEND_URL).netloc
        allowed_hosts = {
            h for h in (frontend_host, "airecruitmentsystem.vercel.app", ".vercel.app", "localhost:3000", "127.0.0.1:3000") if h
        }
        if parsed.netloc and validate_host(parsed.netloc, allowed_hosts):
            allowed_hosts.add(parsed.netloc)
        if url_has_allowed_host_and_scheme(raw_next, allowed_hosts=allowed_hosts, require_https=False):
            return raw_next
        return fallback

    def get(self, request):
        next_url = self._safe_frontend_callback(request.GET.get("next", ""))
        separator = "&" if "?" in next_url else "?"
        if request.user and request.user.is_authenticated:
            signer = TimestampSigner(salt="social-auth-exchange")
            signed_code = signer.sign(str(request.user.pk))
            return HttpResponseRedirect(f"{next_url}{separator}{urlencode({'code': signed_code})}")
        return HttpResponseRedirect(f"{next_url}{separator}{urlencode({'error': 'social'})}")


class SocialCodeExchangeView(APIView):
    """Exchanges a short-lived signed social auth code for JWT access/refresh tokens."""

    permission_classes = [AllowAny]

    def post(self, request):
        code = (request.data.get("code") or "").strip()
        if not code:
            return Response({"detail": "Exchange code is required."}, status=status.HTTP_400_BAD_REQUEST)
        signer = TimestampSigner(salt="social-auth-exchange")
        try:
            user_pk = signer.unsign(code, max_age=120)
            user = User.objects.get(pk=user_pk, is_active=True)
        except (BadSignature, SignatureExpired, User.DoesNotExist):
            return Response({"detail": "Invalid or expired social exchange code."}, status=status.HTTP_401_UNAUTHORIZED)
        refresh = RefreshToken.for_user(user)
        resp = Response({
            "access": str(refresh.access_token),
            "refresh": str(refresh),
        })
        set_auth_cookies(resp, str(refresh.access_token), str(refresh))
        return resp


class SetRoleView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        role = request.data.get("role")
        if role not in {"candidate", "recruiter"}:
            return Response(
                {"detail": "Role must be candidate or recruiter."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        user = request.user
        if user.role is not None:
            return Response(
                {"detail": "Your account role has already been selected."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if role == "recruiter" and not is_company_email(user.email):
            return Response(
                {
                    "detail": (
                        "Recruiter accounts require a company email address. "
                        "Please sign in with your work email or continue as a candidate."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )
        user.role = role
        update_fields = ["role"]
        if role == "recruiter":
            user.recruiter_status = "pending"
            update_fields.append("recruiter_status")
        else:
            user.recruiter_status = "none"
            update_fields.append("recruiter_status")
        user.save(update_fields=update_fields)
        return Response({
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role,
            "recruiter_status": user.recruiter_status,
        })


class CandidateProfileView(APIView):
    permission_classes = [IsCandidate]

    def _profile(self, request):
        if request.user.role != "candidate":
            return None
        profile, _ = CandidateProfile.objects.get_or_create(user=request.user)
        return profile

    def get(self, request):
        profile = self._profile(request)
        if profile is None:
            return Response(
                {"detail": "Candidate account required."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return Response(CandidateProfileSerializer(profile).data)

    def put(self, request):
        profile = self._profile(request)
        if profile is None:
            return Response(
                {"detail": "Candidate account required."},
                status=status.HTTP_403_FORBIDDEN,
            )
        serializer = CandidateProfileSerializer(
            profile,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class RecruiterProfileView(APIView):
    permission_classes = [IsApprovedRecruiter]

    def _profile(self, request):
        if request.user.role != "recruiter":
            return None
        profile, _ = RecruiterProfile.objects.get_or_create(user=request.user)
        return profile

    def get(self, request):
        profile = self._profile(request)
        if profile is None:
            return Response(
                {"detail": "Recruiter account required."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return Response(RecruiterProfileSerializer(profile).data)

    def put(self, request):
        profile = self._profile(request)
        if profile is None:
            return Response(
                {"detail": "Recruiter account required."},
                status=status.HTTP_403_FORBIDDEN,
            )
        serializer = RecruiterProfileSerializer(
            profile,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


# Backward compatibility aliases
CustomTokenObtainPairView = LoginView


class ProfilePictureUploadView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        from jobs.r2 import upload_profile_picture, generate_presigned_url
        uploaded_image = request.FILES.get("avatar") or request.FILES.get("picture") or request.FILES.get("file")
        if not uploaded_image:
            return Response({"error": "No image file provided."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            res = upload_profile_picture(user_id=request.user.id, uploaded_file=uploaded_image)
            key = res.get("key", "")
            url = generate_presigned_url(key)

            if request.user.role == "candidate":
                profile, _ = CandidateProfile.objects.get_or_create(user=request.user)
                profile.avatar_r2_key = key
                profile.avatar_url = url
                profile.save()
            elif request.user.role == "recruiter":
                profile, _ = RecruiterProfile.objects.get_or_create(user=request.user)
                profile.avatar_r2_key = key
                profile.avatar_url = url
                profile.save()

            return Response({
                "message": "Profile picture uploaded successfully to Cloudflare R2.",
                "avatar_r2_key": key,
                "avatar_url": url,
            }, status=status.HTTP_200_OK)
        except Exception as exc:
            return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)


def _get_reset_frontend_url() -> str:
    configured = getattr(settings, "FRONTEND_URL", "http://localhost:3000").rstrip("/")
    if "localhost" not in configured and "127.0.0.1" not in configured:
        return configured
    import socket
    try:
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sock.connect(("8.8.8.8", 80))
        lan_ip = sock.getsockname()[0]
        sock.close()
        if lan_ip and not lan_ip.startswith("127."):
            return f"http://{lan_ip}:3000"
    except Exception:
        pass
    return configured


class ForgotPasswordView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [PasswordResetRateThrottle]

    def post(self, request):
        email = str(request.data.get("email") or "").strip().lower()
        if not email:
            return Response(
                {"detail": "Email address is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if not user:
            return Response(
                {
                    "detail": "This email is not registered. Please sign up or register first before resetting your password.",
                    "code": "email_not_registered",
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)
        frontend_url = _get_reset_frontend_url()
        reset_link = f"{frontend_url}/reset-password?uid={uid}&token={token}"
        display_name = user.full_name or user.email

        subject = "SmartHire — Reset Your Password"
        text_message = (
            f"Hi {display_name},\n\n"
            f"We received a request to reset your SmartHire account password.\n"
            f"Reset Password: {reset_link}\n\n"
            f"If you did not request this, you can safely ignore this email.\n"
            f"— SmartHire Team"
        )
        html_message = f"""
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background-color:#F3ECE9;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#234E4B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F3ECE9;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#FAF6F4;border:1px solid #DDD0CB;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background-color:#234E4B;padding:24px 28px;text-align:left;">
              <div style="font-size:20px;font-weight:800;letter-spacing:-0.3px;color:#F3ECE9;">
                Smart<span style="color:#EC6745;">Hire</span>
              </div>
              <div style="font-size:12px;color:#F3ECE9;opacity:0.8;margin-top:4px;">
                Account Security &amp; Password Recovery
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h2 style="margin:0 0 12px 0;font-size:20px;font-weight:700;color:#234E4B;">
                Reset Your Password
              </h2>
              <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#3E6B68;">
                Hi <strong style="color:#234E4B;">{display_name}</strong>,
              </p>
              <p style="margin:0 0 24px 0;font-size:14px;line-height:1.6;color:#3E6B68;">
                We received a request to reset the password for your SmartHire account. Tap the button below to choose a new password and regain access.
              </p>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 auto 24px auto;">
                <tr>
                  <td align="center" style="border-radius:10px;background-color:#EC6745;">
                    <a href="{reset_link}" target="_blank" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:10px;">
                      Reset Password
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:0;font-size:12px;line-height:1.5;color:#5A827F;">
                If you did not request a password reset, you can safely ignore this email. This link will expire automatically for your security.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#EAE0DC;padding:14px 28px;text-align:center;font-size:11px;color:#3E6B68;">
              &copy; SmartHire &middot; Intelligent Recruitment Platform
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
"""

        try:
            send_mail(
                subject=subject,
                message=text_message,
                from_email=getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@smarthire.local"),
                recipient_list=[user.email],
                html_message=html_message,
                fail_silently=False,
            )
        except Exception as exc:
            return Response(
                {"detail": f"Unable to send reset email: {exc}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        return Response(
            {
                "detail": "Password reset email sent! Open your inbox and tap the 'Reset Password' button.",
            },
            status=status.HTTP_200_OK,
        )


class ResetPasswordConfirmView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [PasswordResetRateThrottle]

    def post(self, request):
        uid = str(request.data.get("uid") or "").strip()
        token = str(request.data.get("token") or "").strip()
        new_password = str(request.data.get("new_password") or "")
        confirm_password = str(request.data.get("confirm_password") or "")

        if not uid or not token:
            return Response(
                {"detail": "Invalid or missing password reset link parameters."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not new_password or len(new_password) < 8:
            return Response(
                {"detail": "Password must be at least 8 characters long."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if new_password != confirm_password:
            return Response(
                {"detail": "Passwords do not match."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user_id = force_str(urlsafe_base64_decode(uid))
            user = User.objects.get(pk=user_id, is_active=True)
        except Exception:
            return Response(
                {"detail": "Invalid password reset link."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not default_token_generator.check_token(user, token):
            return Response(
                {"detail": "This password reset link is invalid or has expired."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            validate_password(new_password, user)
        except DjangoValidationError as exc:
            return Response(
                {"detail": " ".join(exc.messages)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.set_password(new_password)
        user.save(update_fields=["password"])

        ip = _get_client_ip(request)
        for host_ip in {ip, "127.0.0.1", "localhost", "unknown"}:
            cache.delete(f"login_fail:ip:{host_ip}")
            cache.delete(f"login_lock:ip:{host_ip}")

        return Response(
            {"detail": "Password has been reset successfully. You can now sign in."},
            status=status.HTTP_200_OK,
        )

