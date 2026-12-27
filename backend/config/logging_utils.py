import contextvars
import datetime as dt
import json
import logging
import re
import time
from typing import Any

_request_id_var: contextvars.ContextVar[str] = contextvars.ContextVar("request_id", default="-")
_trace_id_var: contextvars.ContextVar[str] = contextvars.ContextVar("trace_id", default="-")

REDACTED = "[REDACTED]"

_SENSITIVE_KEY_RE = re.compile(
    r"(?i)(password|passwd|secret|token|api[_-]?key|authorization|cookie|resume[_-]?(?:text|file|data)|cv[_-]?text)\s*([:=])\s*([^\s,;\"'}]+|\"[^\"]*\"|'[^']*')"
)
_BEARER_RE = re.compile(r"(?i)\bBearer\s+[A-Za-z0-9\-._~+/]+=*")
_API_KEY_PREFIX_RE = re.compile(r"\b(?:AIza[0-9A-Za-z\-_]{16,}|sk_(?:live|test)_[0-9A-Za-z]{12,}|ghp_[0-9A-Za-z]{16,})")

SENSITIVE_DICT_KEYS = {
    "password",
    "confirm_password",
    "new_password",
    "token",
    "access",
    "refresh",
    "access_token",
    "refresh_token",
    "api_key",
    "apikey",
    "secret",
    "cookie",
    "cookies",
    "authorization",
    "resume_text",
    "resume_file",
    "resume_data",
}


def set_log_context(*, request_id: str | None = None, trace_id: str | None = None) -> None:
    if request_id is not None:
        _request_id_var.set(request_id)
    if trace_id is not None:
        _trace_id_var.set(trace_id)


def get_log_request_id() -> str:
    return _request_id_var.get()


def get_log_trace_id() -> str:
    return _trace_id_var.get()


def redact_text(value: str) -> str:
    if not value:
        return value
    cleaned = _BEARER_RE.sub(f"Bearer {REDACTED}", value)
    cleaned = _API_KEY_PREFIX_RE.sub(REDACTED, cleaned)
    cleaned = _SENSITIVE_KEY_RE.sub(rf"\1\2{REDACTED}", cleaned)
    return cleaned


def redact_dict(data: Any) -> Any:
    if isinstance(data, dict):
        return {
            k: (REDACTED if str(k).lower() in SENSITIVE_DICT_KEYS else redact_dict(v))
            for k, v in data.items()
        }
    if isinstance(data, list):
        return [redact_dict(item) for item in data]
    if isinstance(data, str):
        return redact_text(data)
    return data


class RequestContextFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        if not hasattr(record, "requestId"):
            record.requestId = _request_id_var.get()
        if not hasattr(record, "traceId"):
            record.traceId = _trace_id_var.get()
        return True


class JsonLogFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, Any] = {
            "timestamp": dt.datetime.fromtimestamp(record.created, tz=dt.timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "requestId": getattr(record, "requestId", _request_id_var.get()),
            "traceId": getattr(record, "traceId", _trace_id_var.get()),
            "message": redact_text(record.getMessage()),
        }
        for extra_key in ("method", "route", "status", "durationMs", "userId"):
            if hasattr(record, extra_key):
                payload[extra_key] = getattr(record, extra_key)
        if record.exc_info:
            payload["exception"] = redact_text(self.formatException(record.exc_info))
        return json.dumps(payload, default=str)


class DevPrettyFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        ts = dt.datetime.fromtimestamp(record.created, tz=dt.timezone.utc).strftime("%H:%M:%S")
        rid = getattr(record, "requestId", _request_id_var.get())
        tid = getattr(record, "traceId", _trace_id_var.get())
        msg = redact_text(record.getMessage())
        base = f"[{ts}] {record.levelname:<7} req={rid} trace={tid} {record.name}: {msg}"
        if record.exc_info:
            base += "\n" + redact_text(self.formatException(record.exc_info))
        return base


_http_logger = logging.getLogger("smarthire.http")


class RequestLoggingMiddleware:
    """Log method, route, status, durationMs, and userId without logging request bodies."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        start = time.monotonic()
        set_log_context(
            request_id=getattr(request, "request_id", "-"),
            trace_id=getattr(request, "trace_id", "-"),
        )
        response = self.get_response(request)
        duration_ms = round((time.monotonic() - start) * 1000, 2)
        user = getattr(request, "user", None)
        user_id = getattr(user, "id", None) if getattr(user, "is_authenticated", False) else None
        _http_logger.info(
            "%s %s -> %s (%.2fms)",
            request.method,
            request.path,
            response.status_code,
            duration_ms,
            extra={
                "method": request.method,
                "route": request.path,
                "status": response.status_code,
                "durationMs": duration_ms,
                "userId": user_id,
                "requestId": getattr(request, "request_id", "-"),
                "traceId": getattr(request, "trace_id", "-"),
            },
        )
        return response
