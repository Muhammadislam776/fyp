import base64
import hashlib
import logging
import secrets
from datetime import timedelta
from typing import Any

import requests
from cryptography.fernet import Fernet
from django.conf import settings
from django.utils import timezone

from config.telemetry import start_span
from .http_client import request_with_retry
from .models import DIDEchoSession

logger = logging.getLogger(__name__)

DID_API_BASE = "https://api.d-id.com"


class DIDServiceError(Exception):
    """Raised when D-ID agent validation or Echo session creation fails."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.status_code = status_code


def _did_headers() -> dict[str, str]:
    api_key = (getattr(settings, "DID_API_KEY", "") or "").strip()
    if not api_key:
        raise DIDServiceError("DID_API_KEY is not configured on the server.", status_code=503)
    return {
        "Authorization": f"Basic {api_key}",
        "Content-Type": "application/json",
        "accept": "application/json",
    }


def get_did_agent_id() -> str:
    agent_id = (getattr(settings, "DID_AGENT_ID", "") or "").strip()
    if not agent_id:
        raise DIDServiceError("DID_AGENT_ID is not configured on the server.", status_code=503)
    return agent_id


def _fernet() -> Fernet:
    digest = hashlib.sha256(settings.SECRET_KEY.encode("utf-8")).digest()
    return Fernet(base64.urlsafe_b64encode(digest))


def encrypt_echo_token(raw_token: str) -> str:
    return _fernet().encrypt(raw_token.encode("utf-8")).decode("utf-8")


def decrypt_echo_token(encrypted_token: str) -> str:
    return _fernet().decrypt(encrypted_token.encode("utf-8")).decode("utf-8")


def hash_bridge_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def inspect_did_agent(agent_id: str | None = None) -> dict[str, Any]:
    """
    Inspect the existing D-ID agent and verify whether it is an Expressive V4 agent
    compatible with D-ID Echo Sessions.
    """
    target_id = agent_id or get_did_agent_id()
    try:
        resp = request_with_retry(
            "GET",
            f"{DID_API_BASE}/agents/{target_id}",
            headers=_did_headers(),
            timeout=float(getattr(settings, "DID_TIMEOUT_SECONDS", 15)),
            idempotent=True,
        )
    except requests.RequestException as exc:
        raise DIDServiceError(f"D-ID agent lookup timed out or failed: {exc}", status_code=504) from exc
    if not resp.ok:
        raise DIDServiceError(
            f"D-ID agent lookup failed ({resp.status_code}): {resp.text[:300]}",
            status_code=resp.status_code,
        )
    data = resp.json()
    presenter = data.get("presenter") or {}
    presenter_type = str(presenter.get("type") or "").lower()
    if presenter_type != "expressive":
        raise DIDServiceError(
            f"D-ID agent {target_id} has presenter.type='{presenter_type}', which does not support Echo audio streaming. "
            "D-ID Echo Sessions require an Expressive V4 agent (presenter.type='expressive').",
            status_code=422,
        )
    return {
        "id": data.get("id"),
        "preview_name": data.get("preview_name"),
        "status": data.get("status"),
        "presenter_type": presenter_type,
        "presenter_id": presenter.get("presenter_id"),
        "preview_thumbnail": data.get("preview_thumbnail"),
        "idle_video": presenter.get("idle_video"),
    }


def extract_livekit_url(session_url: str) -> str:
    """
    D-ID returns session_url like 'wss://<livekit-host>/room/agent-...'.
    LiveKit SDK connects to the host portion before '/room/'.
    """
    if "/room/" in session_url:
        return session_url.split("/room/", 1)[0]
    return session_url


def create_did_echo_session(application, retell_call_id: str = "") -> dict[str, Any]:
    """
    Create a D-ID Agents V2 Echo Session for the existing Expressive V4 agent.
    Keeps `echo_token` encrypted on the server and returns only browser-safe credentials.
    """
    agent_id = get_did_agent_id()
    agent_info = inspect_did_agent(agent_id)

    try:
        with start_span("did.create_echo_session", {"application.id": str(application.id)}):
            resp = request_with_retry(
                "POST",
                f"{DID_API_BASE}/v2/agents/{agent_id}/sessions",
                headers=_did_headers(),
                json={"session_type": "echo"},
                timeout=float(getattr(settings, "DID_TIMEOUT_SECONDS", 15)),
                idempotent=False,
            )
    except requests.RequestException as exc:
        raise DIDServiceError(f"D-ID Echo session creation timed out or failed: {exc}", status_code=504) from exc
    if not resp.ok:
        raise DIDServiceError(
            f"Failed to create D-ID Echo session ({resp.status_code}): {resp.text[:400]}",
            status_code=resp.status_code,
        )
    payload = resp.json()
    session_id = payload.get("id", "")
    session_url = payload.get("session_url", "")
    session_token = payload.get("session_token", "")
    echo_token = payload.get("echo_token", "")

    if not (session_id and session_url and session_token and echo_token):
        raise DIDServiceError("D-ID Echo session response was incomplete.", status_code=502)

    raw_bridge_token = secrets.token_urlsafe(32)
    expires_at = timezone.now() + timedelta(minutes=30)

    # Mark any older open sessions for this application as superseded
    DIDEchoSession.objects.filter(
        candidate_application=application,
        status__in=["created", "connected"],
    ).update(status="closed")

    DIDEchoSession.objects.create(
        organization_id="default_org",
        candidate_application=application,
        retell_call_id=retell_call_id or application.retell_call_id or "",
        session_id=session_id,
        session_url=session_url,
        encrypted_echo_token=encrypt_echo_token(echo_token),
        bridge_token_hash=hash_bridge_token(raw_bridge_token),
        status="created",
        expires_at=expires_at,
    )

    return {
        "session_id": session_id,
        "session_url": session_url,
        "livekit_url": extract_livekit_url(session_url),
        "session_token": session_token,
        "bridge_token": raw_bridge_token,
        "expires_at": expires_at.isoformat(),
        "agent_id": agent_id,
        "presenter_type": agent_info.get("presenter_type"),
        "preview_thumbnail": agent_info.get("preview_thumbnail"),
        "idle_video": agent_info.get("idle_video"),
    }


def close_did_echo_sessions_for_application(application) -> int:
    """Mark active DIDEchoSession records for this application as closed."""
    return DIDEchoSession.objects.filter(
        candidate_application=application,
        status__in=["created", "connected"],
    ).update(status="closed")
