import math
from rest_framework.exceptions import Throttled
from rest_framework.throttling import SimpleRateThrottle
from rest_framework.views import exception_handler


class _ClientIPThrottle(SimpleRateThrottle):
    """Throttle by client IP (respecting REST_FRAMEWORK['NUM_PROXIES'] via get_ident)."""

    def get_cache_key(self, request, view):
        ident = self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": ident}


class LoginRateThrottle(_ClientIPThrottle):
    scope = "login"


class RegisterRateThrottle(_ClientIPThrottle):
    scope = "register"


class EmailVerificationRateThrottle(_ClientIPThrottle):
    scope = "email_verification"


class PasswordResetRateThrottle(_ClientIPThrottle):
    scope = "password_reset"


class AIInterviewRateThrottle(SimpleRateThrottle):
    scope = "ai_interview"

    def get_cache_key(self, request, view):
        if request.user and request.user.is_authenticated:
            ident = f"user-{request.user.pk}"
        else:
            ident = self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": ident}


def custom_exception_handler(exc, context):
    """
    Ensure HTTP 429 responses always include a Retry-After header and a clear
    JSON message while preserving DRF's default handling for other exceptions.
    """
    response = exception_handler(exc, context)
    if response is not None and isinstance(exc, Throttled):
        wait_seconds = max(1, int(math.ceil(exc.wait))) if exc.wait else 60
        response["Retry-After"] = str(wait_seconds)
        response.data = {
            "detail": f"Too many requests. Please retry after {wait_seconds} seconds.",
            "code": "rate_limit_exceeded",
            "retry_after": wait_seconds,
        }
    return response
