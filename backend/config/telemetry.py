import logging
import os
import re
import uuid
from contextlib import contextmanager

from config.logging_utils import set_log_context

logger = logging.getLogger(__name__)

_TRACEPARENT_RE = re.compile(r"^00-([0-9a-f]{32})-([0-9a-f]{16})-[0-9a-f]{2}$")
_OTEL_INITIALIZED = False
_TRACER = None


def init_telemetry() -> None:
    """Initialize OpenTelemetry SDK, OTLP exporter, and auto-instrumentors when available."""
    global _OTEL_INITIALIZED, _TRACER
    if _OTEL_INITIALIZED:
        return
    _OTEL_INITIALIZED = True

    if os.getenv("OTEL_ENABLED", "false").lower() not in ("1", "true", "yes"):
        return

    try:
        from opentelemetry import trace
        from opentelemetry.sdk.resources import Resource
        from opentelemetry.sdk.trace import TracerProvider
        from opentelemetry.sdk.trace.export import BatchSpanProcessor
        from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter

        service_name = os.getenv("OTEL_SERVICE_NAME", "smarthire-backend")
        endpoint = os.getenv("OTEL_EXPORTER_OTLP_ENDPOINT", "http://localhost:4318/v1/traces")
        resource = Resource.create({"service.name": service_name})
        provider = TracerProvider(resource=resource)
        provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter(endpoint=endpoint)))
        trace.set_tracer_provider(provider)
        _TRACER = trace.get_tracer(service_name)

        # Optional auto-instrumentation (Django, requests, psycopg, redis)
        for mod_name, cls_name in [
            ("opentelemetry.instrumentation.django", "DjangoInstrumentor"),
            ("opentelemetry.instrumentation.requests", "RequestsInstrumentor"),
            ("opentelemetry.instrumentation.psycopg", "PsycopgInstrumentor"),
            ("opentelemetry.instrumentation.redis", "RedisInstrumentor"),
        ]:
            try:
                mod = __import__(mod_name, fromlist=[cls_name])
                getattr(mod, cls_name)().instrument()
            except Exception:
                pass
        logger.info("OpenTelemetry initialized service=%s endpoint=%s", service_name, endpoint)
    except Exception as exc:
        logger.warning("OpenTelemetry packages not active; using W3C traceparent fallback: %s", exc)


@contextmanager
def start_span(name: str, attributes: dict[str, str | int | float | bool] | None = None):
    """Create a custom OpenTelemetry span (or a no-op span when OTel SDK is disabled)."""
    if _TRACER is not None:
        with _TRACER.start_as_current_span(name) as span:
            if attributes:
                for k, v in attributes.items():
                    span.set_attribute(k, v)
            yield span
    else:
        yield None


def extract_or_create_trace_id(request) -> tuple[str, str]:
    """Parse incoming W3C `traceparent` header or generate a new 32-hex traceId."""
    raw = str(request.META.get("HTTP_TRACEPARENT") or "").strip().lower()
    match = _TRACEPARENT_RE.match(raw)
    if match:
        trace_id = match.group(1)
        return trace_id, raw
    trace_id = uuid.uuid4().hex
    span_id = uuid.uuid4().hex[:16]
    return trace_id, f"00-{trace_id}-{span_id}-01"


class TraceContextMiddleware:
    """Propagate W3C traceparent traceId into request, logs, error payloads, and response headers."""

    def __init__(self, get_response):
        self.get_response = get_response
        init_telemetry()

    def __call__(self, request):
        trace_id, traceparent = extract_or_create_trace_id(request)
        request.trace_id = trace_id
        set_log_context(trace_id=trace_id)

        with start_span(
            f"HTTP {request.method} {request.path}",
            attributes={"http.method": request.method, "http.target": request.path, "trace.id": trace_id},
        ):
            response = self.get_response(request)

        response["X-Trace-Id"] = trace_id
        response["traceparent"] = traceparent
        return response
