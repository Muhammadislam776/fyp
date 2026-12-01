from urllib.parse import urlencode, urlparse
from django.conf import settings
from django.contrib.auth import logout
from django.core.signing import BadSignature, SignatureExpired, TimestampSigner
from django.http import HttpResponseRedirect
from django.http.request import validate_host
from django.middleware.csrf import get_token
from django.utils import timezone
from django.utils.http import url_has_allowed_host_and_scheme
from rest_framework import generics, status
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.authentication import SessionAuthentication
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.exceptions import TokenError
from .serializers import (
    CandidateProfileSerializer,
    RegisterSerializer,
    EmailTokenObtainPairSerializer,
    RecruiterProfileSerializer,
)
from .models import CandidateProfile, RecruiterProfile, User
from .permissions import IsCandidate, IsApprovedRecruiter
from .recruiter_rules import is_company_email


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]


class LoginView(TokenObtainPairView):
    serializer_class = EmailTokenObtainPairSerializer


class LogoutView(APIView):
    # AllowAny so logout works even if the access token has expired
    permission_classes = [AllowAny]

    def post(self, request):
        refresh_token = request.data.get("refresh")
        if not refresh_token:
            return Response(
                {"detail": "Refresh token is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            token = RefreshToken(refresh_token)
            token.blacklist()
            logout(request)
            return Response(
                {"detail": "Logout successful."},
                status=status.HTTP_200_OK,
            )
        except TokenError:
            return Response(
                {"detail": "Invalid or expired refresh token."},
                status=status.HTTP_400_BAD_REQUEST,
            )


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


class SocialTokenView(APIView):
    authentication_classes = [SessionAuthentication]
    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh = RefreshToken.for_user(request.user)
        return Response({
            "access": str(refresh.access_token),
            "refresh": str(refresh),
        })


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
        return Response({
            "access": str(refresh.access_token),
            "refresh": str(refresh),
        })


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

