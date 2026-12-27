import logging
import math
import signal
import sys
import threading
import uuid
from typing import Any

from django.conf import settings
from django.http import JsonResponse
from rest_framework import status
from rest_framework.exceptions import (
    APIException,
    AuthenticationFailed,
    NotAuthenticated,
    NotFound,
    PermissionDenied,
    Throttled,
    ValidationError as DRFValidationError,
)
from rest_framework.views import exception_handler as drf_exception_handler

logger = logging.getLogger(__name__)


class AppError(Exception):
    """Base application error rendered as { success: false, error: { ... } }."""

    status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
    code = "internal_error"
    default_message = "An unexpected error occurred."

    def __init__(
        self,
        message: str | None = None,
        *,
        code: str | None = None,
        status_code: int | None = None,
        details: Any = None,
    ):
        self.message = message or self.default_message
        if code:
            self.code = code
        if status_code is not None:
            self.status_code = status_code
        self.details = details
        super().__init__(self.message)


class ValidationAppError(AppError):
    status_code = status.HTTP_400_BAD_REQUEST
    code = "validation_error"
    default_message = "Invalid request data."


class AuthAppError(AppError):
    status_code = status.HTTP_401_UNAUTHORIZED
    code = "authentication_failed"
    default_message = "Authentication credentials were not provided or are invalid."


class ForbiddenAppError(AppError):
    status_code = status.HTTP_403_FORBIDDEN
    code = "forbidden"
    default_message = "You do not have permission to perform this action."


class NotFoundAppError(AppError):
    status_code = status.HTTP_404_NOT_FOUND
    code = "not_found"
    default_message = "Requested resource was not found."


class ConflictAppError(AppError):
    status_code = status.HTTP_409_CONFLICT
    code = "conflict"
    default_message = "Resource conflict."


class ExternalServiceAppError(AppError):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    code = "external_service_unavailable"
    default_message = "An upstream AI or media service is temporarily unavailable."


def get_request_id(request=None) -> str:
    if request is not None:
        rid = getattr(request, "request_id", None)
        if rid:
            return str(rid)
        meta = getattr(request, "META", {}) or {}
        incoming = str(meta.get("HTTP_X_REQUEST_ID") or "").strip()
        if incoming:
            return incoming[:64]
    return str(uuid.uuid4())


def build_error_payload(
    *,
    code: str,
    message: str,
    request_id: str,
    details: Any = None,
    trace_id: str | None = None,
) -> dict[str, Any]:
    error_obj: dict[str, Any] = {
        "code": code,
        "message": message,
        "requestId": request_id,
    }
    if details is not None:
        error_obj["details"] = details
    if trace_id:
        error_obj["traceId"] = trace_id
    return {
        "success": False,
        "error": error_obj,
        "detail": message,  # compatibility field for existing DRF clients
    }


def _extract_message_and_details(data: Any) -> tuple[str, Any]:
    if isinstance(data, dict):
        if "detail" in data:
            return str(data["detail"]), {k: v for k, v in data.items() if k != "detail"} or None
        first_key = next(iter(data), None)
        if first_key is not None:
            first_val = data[first_key]
            if isinstance(first_val, list) and first_val:
                return f"{first_key}: {first_val[0]}", data
            return f"{first_key}: {first_val}", data
    if isinstance(data, list) and data:
        return str(data[0]), data
    return str(data or "Request failed."), None


def global_exception_handler(exc, context):
    """
    Global DRF exception handler returning:
    { success: false, error: { code, message, details?, requestId, traceId? } }
    without leaking stack traces in production.
    """
    request = context.get("request")
    request_id = get_request_id(request)
    trace_id = getattr(request, "trace_id", None) if request is not None else None

    if isinstance(exc, AppError):
        payload = build_error_payload(
            code=exc.code,
            message=exc.message,
            request_id=request_id,
            details=exc.details if (settings.DEBUG or exc.status_code < 500) else None,
            trace_id=trace_id,
        )
        from rest_framework.response import Response
        return Response(payload, status=exc.status_code)

    response = drf_exception_handler(exc, context)
    if response is not None:
        if isinstance(exc, Throttled):
            wait_seconds = max(1, int(math.ceil(exc.wait))) if exc.wait else 60
            response["Retry-After"] = str(wait_seconds)
            payload = build_error_payload(
                code="rate_limit_exceeded",
                message=f"Too many requests. Please retry after {wait_seconds} seconds.",
                request_id=request_id,
                details={"retry_after": wait_seconds},
                trace_id=trace_id,
            )
            payload["retry_after"] = wait_seconds
            response.data = payload
            return response

        code = getattr(exc, "default_code", "api_error")
        if isinstance(exc, DRFValidationError):
            code = "validation_error"
        elif isinstance(exc, (NotAuthenticated, AuthenticationFailed)):
            code = "authentication_failed"
        elif isinstance(exc, PermissionDenied):
            code = "forbidden"
        elif isinstance(exc, NotFound):
            code = "not_found"
        elif isinstance(exc, APIException):
            code = str(getattr(exc, "default_code", "api_error"))

        msg, details = _extract_message_and_details(response.data)
        response.data = build_error_payload(
            code=code,
            message=msg,
            request_id=request_id,
            details=details,
            trace_id=trace_id,
        )
        return response

    # Unhandled exception inside an API view
    logger.exception("Unhandled API exception requestId=%s traceId=%s", request_id, trace_id)
    from rest_framework.response import Response

    msg = str(exc) if settings.DEBUG else "An internal server error occurred."
    return Response(
        build_error_payload(
            code="internal_error",
            message=msg,
            request_id=request_id,
            trace_id=trace_id,
        ),
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )


class RequestIdAndErrorMiddleware:
    """Attach requestId to every request/response and catch unhandled Django exceptions."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        request.request_id = get_request_id(request)
        try:
            response = self.get_response(request)
        except Exception as exc:
            logger.exception("Unhandled middleware exception requestId=%s", request.request_id)
            msg = str(exc) if settings.DEBUG else "An internal server error occurred."
            response = JsonResponse(
                build_error_payload(
                    code="internal_error",
                    message=msg,
                    request_id=request.request_id,
                    trace_id=getattr(request, "trace_id", None),
                ),
                status=500,
            )
        response["X-Request-Id"] = request.request_id
        return response


def json_404_handler(request, exception=None):
    rid = get_request_id(request)
    return JsonResponse(
        build_error_payload(
            code="not_found",
            message=f"Endpoint '{request.path}' was not found.",
            request_id=rid,
            trace_id=getattr(request, "trace_id", None),
        ),
        status=404,
    )


def json_500_handler(request):
    rid = get_request_id(request)
    return JsonResponse(
        build_error_payload(
            code="internal_error",
            message="An internal server error occurred.",
            request_id=rid,
            trace_id=getattr(request, "trace_id", None),
        ),
        status=500,
    )


_hooks_installed = False


def install_process_error_handlers() -> None:
    """Install uncaught exception hooks and graceful shutdown signal handlers."""
    global _hooks_installed
    if _hooks_installed:
        return
    _hooks_installed = True

    def _handle_uncaught(exc_type, exc_value, exc_tb):
        if issubclass(exc_type, KeyboardInterrupt):
            sys.__excepthook__(exc_type, exc_value, exc_tb)
            return
        logger.critical("Uncaught process exception", exc_info=(exc_type, exc_value, exc_tb))

    def _handle_thread_uncaught(args):
        logger.critical(
            "Uncaught thread exception in %s",
            getattr(args.thread, "name", "unknown"),
            exc_info=(args.exc_type, args.exc_value, args.exc_traceback),
        )

    sys.excepthook = _handle_uncaught
    if hasattr(threading, "excepthook"):
        threading.excepthook = _handle_thread_uncaught

    def _graceful_shutdown(signum, frame):
        logger.info("Received signal %s; shutting down gracefully.", signum)
        raise SystemExit(0)

    if threading.current_thread() is threading.main_thread():
        for sig_name in ("SIGTERM", "SIGINT"):
            sig = getattr(signal, sig_name, None)
            if sig is not None:
                try:
                    signal.signal(sig, _graceful_shutdown)
                except (ValueError, OSError):
                    pass
