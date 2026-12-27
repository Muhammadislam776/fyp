import logging
import random
import time
from typing import Any

import requests
from django.conf import settings

logger = logging.getLogger(__name__)

TRANSIENT_STATUS_CODES = {429, 502, 503, 504}


def compute_backoff_seconds(attempt: int, base_delay: float = 0.4) -> float:
    """Exponential backoff with full jitter."""
    ceiling = base_delay * (2 ** max(0, attempt))
    return ceiling + random.uniform(0.0, ceiling * 0.35)


def request_with_retry(
    method: str,
    url: str,
    *,
    timeout: float | None = None,
    max_retries: int | None = None,
    idempotent: bool | None = None,
    **kwargs: Any,
) -> requests.Response:
    """
    Execute an outgoing HTTP request with an explicit timeout and limited
    exponential-backoff + jitter retries for idempotent calls only.
    """
    effective_timeout = timeout if timeout is not None else float(
        getattr(settings, "OUTGOING_HTTP_TIMEOUT_SECONDS", 15)
    )
    is_idempotent = (
        idempotent
        if idempotent is not None
        else method.upper() in {"GET", "HEAD", "OPTIONS", "PUT", "DELETE"}
    )
    retries = (
        int(max_retries if max_retries is not None else getattr(settings, "HTTP_MAX_RETRIES", 2))
        if is_idempotent
        else 0
    )

    last_exc: Exception | None = None
    for attempt in range(retries + 1):
        try:
            resp = requests.request(method=method, url=url, timeout=effective_timeout, **kwargs)
            if is_idempotent and resp.status_code in TRANSIENT_STATUS_CODES and attempt < retries:
                delay = compute_backoff_seconds(attempt)
                logger.warning(
                    "Transient %s from %s (attempt %s/%s), retrying in %.2fs",
                    resp.status_code,
                    url,
                    attempt + 1,
                    retries + 1,
                    delay,
                )
                time.sleep(delay)
                continue
            return resp
        except (requests.Timeout, requests.ConnectionError) as exc:
            last_exc = exc
            if is_idempotent and attempt < retries:
                delay = compute_backoff_seconds(attempt)
                logger.warning(
                    "Network/timeout error calling %s (attempt %s/%s): %s; retrying in %.2fs",
                    url,
                    attempt + 1,
                    retries + 1,
                    exc,
                    delay,
                )
                time.sleep(delay)
                continue
            raise

    if last_exc is not None:
        raise last_exc
    raise RuntimeError(f"Request to {url} failed unexpectedly.")
