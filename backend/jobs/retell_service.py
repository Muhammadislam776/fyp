import logging
from typing import Any

import requests
from django.conf import settings

from config.telemetry import start_span
from .http_client import request_with_retry

logger = logging.getLogger(__name__)

RETELL_API_BASE = "https://api.retellai.com"


class RetellServiceError(Exception):
    """Raised when the Retell AI REST API returns an error or is misconfigured."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.status_code = status_code


def _retell_headers() -> dict[str, str]:
    api_key = (getattr(settings, "RETELL_API_KEY", "") or "").strip()
    if not api_key:
        raise RetellServiceError("RETELL_API_KEY is not configured on the server.", status_code=503)
    return {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }


def get_retell_agent_id() -> str:
    agent_id = (getattr(settings, "RETELL_AGENT_ID", "") or "").strip()
    if not agent_id:
        raise RetellServiceError("RETELL_AGENT_ID is not configured on the server.", status_code=503)
    return agent_id


def verify_retell_agent(agent_id: str | None = None) -> dict[str, Any]:
    """Fetch existing Retell agent metadata without creating or mutating any agent."""
    target_agent_id = agent_id or get_retell_agent_id()
    try:
        resp = request_with_retry(
            "GET",
            f"{RETELL_API_BASE}/get-agent/{target_agent_id}",
            headers=_retell_headers(),
            timeout=float(getattr(settings, "RETELL_TIMEOUT_SECONDS", 15)),
            idempotent=True,
        )
    except requests.RequestException as exc:
        raise RetellServiceError(f"Retell agent lookup timed out or failed: {exc}", status_code=504) from exc
    if not resp.ok:
        raise RetellServiceError(
            f"Retell agent lookup failed ({resp.status_code}): {resp.text[:300]}",
            status_code=resp.status_code,
        )
    return resp.json()


def build_dynamic_variables(application) -> dict[str, str]:
    """Build dynamic prompt variables matching the Retell LLM template."""
    job = application.job
    skills = list(application.skills_matched or []) + list(job.technical_skills or [])
    unique_skills: list[str] = []
    for item in skills:
        text = str(item).strip()
        if text and text not in unique_skills:
            unique_skills.append(text)
    if not unique_skills:
        unique_skills = ["Software Engineering", "Problem Solving"]

    candidate_name = (
        (application.candidate.get_full_name() if application.candidate else "")
        or application.name
        or "Candidate"
    )
    return {
        "candidate_name": str(candidate_name),
        "job_role": str(job.title or "Software Engineer"),
        "experience_level": str(job.experience or application.career_level or "Entry Level"),
        "resume_skills": ", ".join(unique_skills[:10]),
        "company_name": str(job.company or "We Connect"),
        "interview_language": str(application.interview_language or "English"),
    }


def create_retell_web_call(application) -> dict[str, Any]:
    """
    Create a Retell v3 Web Call using the existing RETELL_AGENT_ID and server-side RETELL_API_KEY.
    Returns call_id, access_token, transport, ice_servers, expires_at.
    """
    agent_id = get_retell_agent_id()
    payload = {
        "agent_id": agent_id,
        "retell_llm_dynamic_variables": build_dynamic_variables(application),
        "metadata": {
            "application_id": str(application.id),
            "candidate_id": str(application.candidate_id or ""),
            "job_id": str(application.job_id or ""),
        },
    }
    try:
        with start_span("retell.create_web_call", {"application.id": str(application.id)}):
            resp = request_with_retry(
                "POST",
                f"{RETELL_API_BASE}/v3/create-web-call",
                headers=_retell_headers(),
                json=payload,
                timeout=float(getattr(settings, "RETELL_TIMEOUT_SECONDS", 15)),
                idempotent=False,
            )
    except requests.RequestException as exc:
        raise RetellServiceError(f"Retell web call creation timed out or failed: {exc}", status_code=504) from exc
    if not resp.ok:
        raise RetellServiceError(
            f"Failed to create Retell web call ({resp.status_code}): {resp.text[:400]}",
            status_code=resp.status_code,
        )
    data = resp.json()
    return {
        "call_id": data.get("call_id", ""),
        "access_token": data.get("access_token", ""),
        "transport": data.get("transport", "gateway"),
        "ice_servers": data.get("ice_servers") or [],
        "expires_at": data.get("expires_at"),
        "agent_id": agent_id,
    }


def get_retell_call(call_id: str) -> dict[str, Any]:
    """Retrieve finalized call details, transcript_object, and recording_url from Retell."""
    if not call_id:
        raise RetellServiceError("call_id is required.", status_code=400)
    try:
        with start_span("retell.get_call", {"retell.call_id": str(call_id)}):
            resp = request_with_retry(
                "GET",
                f"{RETELL_API_BASE}/v2/get-call/{call_id}",
                headers=_retell_headers(),
                timeout=float(getattr(settings, "RETELL_TIMEOUT_SECONDS", 15)),
                idempotent=True,
            )
    except requests.RequestException as exc:
        raise RetellServiceError(f"Retell call retrieval timed out or failed: {exc}", status_code=504) from exc
    if not resp.ok:
        raise RetellServiceError(
            f"Failed to retrieve Retell call ({resp.status_code}): {resp.text[:300]}",
            status_code=resp.status_code,
        )
    return resp.json()


def stop_retell_call(call_id: str) -> bool:
    """Stop an active Retell web call cleanly; ignores already-ended calls."""
    if not call_id:
        return False
    try:
        resp = request_with_retry(
            "POST",
            f"{RETELL_API_BASE}/v2/stop-call/{call_id}",
            headers=_retell_headers(),
            timeout=min(10.0, float(getattr(settings, "RETELL_TIMEOUT_SECONDS", 15))),
            idempotent=True,
        )
        if resp.status_code in (200, 204, 404):
            return True
        logger.warning("Retell stop-call %s returned %s: %s", call_id, resp.status_code, resp.text[:200])
        return False
    except Exception as exc:
        logger.warning("Retell stop-call %s failed: %s", call_id, exc)
        return False


def normalize_retell_transcript(call_data: dict[str, Any], application_id: str) -> list[dict[str, Any]]:
    """
    Convert Retell's `transcript_object` (or plain `transcript`) into the app's standard
    `[{id, sender, text, timestamp, isQuestion}]` format for persistence and Gemini evaluation.
    """
    normalized: list[dict[str, Any]] = []
    utterances = call_data.get("transcript_object") or []
    if isinstance(utterances, list) and utterances:
        for idx, item in enumerate(utterances):
            if not isinstance(item, dict):
                continue
            role = (item.get("role") or "").lower()
            content = (item.get("content") or "").strip()
            if not content or role not in {"agent", "user"}:
                continue
            sender = "ai" if role == "agent" else "candidate"
            words = item.get("words") or []
            ts_label = ""
            if isinstance(words, list) and words and isinstance(words[0], dict):
                sec = words[0].get("start")
                if isinstance(sec, (int, float)):
                    mins = int(sec // 60)
                    rem = int(sec % 60)
                    ts_label = f"{mins:02d}:{rem:02d}"
            normalized.append({
                "id": f"{application_id}-retell-{idx + 1}",
                "sender": sender,
                "text": content,
                "timestamp": ts_label,
                "isQuestion": sender == "ai",
            })
        if normalized:
            return normalized

    raw_text = (call_data.get("transcript") or "").strip()
    if raw_text:
        for idx, line in enumerate(raw_text.splitlines()):
            line = line.strip()
            if not line:
                continue
            if line.lower().startswith("agent:"):
                normalized.append({
                    "id": f"{application_id}-retell-{idx + 1}",
                    "sender": "ai",
                    "text": line.split(":", 1)[1].strip(),
                    "timestamp": "",
                    "isQuestion": True,
                })
            elif line.lower().startswith("user:"):
                normalized.append({
                    "id": f"{application_id}-retell-{idx + 1}",
                    "sender": "candidate",
                    "text": line.split(":", 1)[1].strip(),
                    "timestamp": "",
                    "isQuestion": False,
                })
    return normalized
