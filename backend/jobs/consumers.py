import asyncio
import contextlib
import json
import logging
import struct
from urllib.parse import parse_qs

import websockets
from asgiref.sync import sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer
from django.conf import settings
from django.core import signing
from django.utils import timezone
from livekit import rtc

from .did_service import decrypt_echo_token, extract_livekit_url, hash_bridge_token
from .models import CandidateApplication, DIDEchoSession

logger = logging.getLogger(__name__)

PCM_SAMPLE_RATE = 24000
PCM_CHANNELS = 1
SILENCE_RMS_THRESHOLD = 180  # ~0.0055 of int16 full-scale
SILENCE_CLOSE_SECONDS = 0.28


def _pcm16_rms(pcm_bytes: bytes) -> float:
    count = len(pcm_bytes) // 2
    if count <= 0:
        return 0.0
    samples = struct.unpack(f"<{count}h", pcm_bytes[: count * 2])
    mean_sq = sum(s * s for s in samples) / count
    return mean_sq ** 0.5


class DIDAudioBridgeConsumer(AsyncWebsocketConsumer):
    """
    ASGI WebSocket bridge that:
    1. Authenticates the candidate's short-lived `bridge_token` against `DIDEchoSession`.
    2. Connects to D-ID's LiveKit room using the server-only decrypted `echo_token`.
    3. Receives contiguous `pcm16` (24kHz mono) audio frames captured from Retell AI
       and streams them onto `did.audio-stream` so the D-ID Expressive V4 avatar lip-syncs
       to Retell's exact generated voice.
    4. Relays live Retell transcript updates via `wss://api.retellai.com/v2/monitor-call/{call_id}`
       using the server-side `RETELL_API_KEY`.
    """

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.session_id: str = ""
        self.echo_session: DIDEchoSession | None = None
        self.lk_room: rtc.Room | None = None
        self.avatar_ready = asyncio.Event()
        self.avatar_identities: list[str] = []
        self.active_writer = None
        self.utterance_counter = 0
        self.last_speech_at = 0.0
        self.agent_is_talking = False
        self.silence_task: asyncio.Task | None = None
        self.monitor_task: asyncio.Task | None = None
        self.stream_lock = asyncio.Lock()
        self.closed = False

    async def connect(self):
        self.session_id = self.scope["url_route"]["kwargs"]["session_id"]
        query_params = parse_qs(self.scope.get("query_string", b"").decode("utf-8"))
        raw_token = (query_params.get("token") or [""])[0].strip()

        if not raw_token:
            await self.close(code=4401)
            return

        token_hash = hash_bridge_token(raw_token)
        session = await sync_to_async(
            lambda: DIDEchoSession.objects.select_related("candidate_application")
            .filter(session_id=self.session_id, bridge_token_hash=token_hash)
            .first()
        )()

        if not session or session.status == "closed" or session.expires_at <= timezone.now():
            await self.close(code=4403)
            return

        self.echo_session = session
        await self.accept()

        try:
            echo_token = decrypt_echo_token(session.encrypted_echo_token)
            livekit_url = extract_livekit_url(session.session_url)

            room = rtc.Room()
            self.lk_room = room

            def _on_track_subscribed(track, publication, participant):
                self._capture_avatar_identity(participant)
                self.avatar_ready.set()

            def _on_participant_connected(participant):
                self._capture_avatar_identity(participant)

            def _on_data_received(packet: rtc.DataPacket):
                try:
                    msg = json.loads(packet.data.decode("utf-8"))
                    if msg.get("subject") == "input/rejected":
                        logger.warning("D-ID Echo rejected input: %s", msg)
                except Exception:
                    pass

            room.on("track_subscribed", _on_track_subscribed)
            room.on("participant_connected", _on_participant_connected)
            room.on("data_received", _on_data_received)

            await room.connect(livekit_url, echo_token)

            for participant in room.remote_participants.values():
                self._capture_avatar_identity(participant)
                if participant.track_publications:
                    self.avatar_ready.set()

            await sync_to_async(self._mark_session_status)("connected")
            await self.send(text_data=json.dumps({
                "type": "livekit_connected",
                "session_id": self.session_id,
                "avatar_ready": self.avatar_ready.is_set(),
            }))

            asyncio.create_task(self._wait_and_notify_avatar_ready())
            self.silence_task = asyncio.create_task(self._silence_watcher())
            if session.retell_call_id:
                self.monitor_task = asyncio.create_task(
                    self._relay_retell_transcript(session.retell_call_id)
                )
        except Exception as exc:
            logger.exception("Failed to connect D-ID Echo LiveKit bridge: %s", exc)
            await self.send(text_data=json.dumps({
                "type": "bridge_error",
                "detail": str(exc),
            }))
            await self.close(code=4500)

    def _capture_avatar_identity(self, participant):
        ident = getattr(participant, "identity", "")
        kind = getattr(participant, "kind", None)
        if ident and (
            kind == rtc.ParticipantKind.PARTICIPANT_KIND_AGENT
            or ident.startswith("agent")
        ):
            if ident not in self.avatar_identities:
                self.avatar_identities.append(ident)

    def _mark_session_status(self, new_status: str):
        if self.echo_session:
            self.echo_session.status = new_status
            self.echo_session.save(update_fields=["status"])

    async def _wait_and_notify_avatar_ready(self):
        try:
            await asyncio.wait_for(self.avatar_ready.wait(), timeout=20.0)
            if not self.closed:
                await self.send(text_data=json.dumps({
                    "type": "avatar_ready",
                    "identities": self.avatar_identities,
                }))
        except asyncio.TimeoutError:
            if not self.closed:
                await self.send(text_data=json.dumps({
                    "type": "bridge_warning",
                    "detail": "Timed out waiting for D-ID avatar track subscription.",
                }))
        except Exception:
            pass

    async def _ensure_utterance_stream(self, interrupt: bool = False):
        if not self.lk_room or not self.avatar_ready.is_set():
            return None
        if self.active_writer is not None:
            return self.active_writer

        self.utterance_counter += 1
        attributes = {
            "format": "pcm16",
            "sample_rate": str(PCM_SAMPLE_RATE),
            "channels": str(PCM_CHANNELS),
        }
        if interrupt:
            attributes["interrupt"] = "true"

        kwargs = {
            "name": f"retell-utterance-{self.utterance_counter}",
            "topic": "did.audio-stream",
            "attributes": attributes,
        }
        if self.avatar_identities:
            kwargs["destination_identities"] = self.avatar_identities

        self.active_writer = await self.lk_room.local_participant.stream_bytes(**kwargs)
        return self.active_writer

    async def _close_utterance_stream(self):
        if self.active_writer is not None:
            writer = self.active_writer
            self.active_writer = None
            try:
                await writer.aclose()
            except Exception as exc:
                logger.debug("Closing D-ID audio stream: %s", exc)

    async def _silence_watcher(self):
        loop = asyncio.get_running_loop()
        while not self.closed:
            await asyncio.sleep(0.15)
            async with self.stream_lock:
                if (
                    self.active_writer is not None
                    and not self.agent_is_talking
                    and (loop.time() - self.last_speech_at) >= SILENCE_CLOSE_SECONDS
                ):
                    await self._close_utterance_stream()

    async def _relay_retell_transcript(self, call_id: str):
        """
        Subscribes to Retell's server-side monitor WebSocket with RETELL_API_KEY
        and forwards real-time transcripts to the frontend over this same socket.
        """
        api_key = (getattr(settings, "RETELL_API_KEY", "") or "").strip()
        if not api_key:
            return
        ws_url = f"wss://api.retellai.com/v2/monitor-call/{call_id}"
        headers = {"Authorization": f"Bearer {api_key}"}

        # Retell monitor WebSocket accepts connections once the WebRTC call becomes `ongoing`.
        for _ in range(15):
            if self.closed:
                return
            try:
                async with websockets.connect(ws_url, additional_headers=headers) as ws:
                    async for raw in ws:
                        if self.closed:
                            return
                        try:
                            payload = json.loads(raw)
                        except Exception:
                            continue
                        msg_type = payload.get("type")
                        has_transcript = (
                            "transcript" in payload
                            or "transcripts" in payload
                            or "transcript_object" in payload
                        )
                        if msg_type in {"transcript", "update", "call_ended"} or has_transcript:
                            await self.send(text_data=json.dumps({
                                "type": "retell_monitor",
                                "payload": payload,
                            }))
                    return
            except Exception:
                await asyncio.sleep(1.2)

    async def receive(self, text_data=None, bytes_data=None):
        if bytes_data:
            if not self.avatar_ready.is_set() or not self.lk_room:
                return
            rms = _pcm16_rms(bytes_data)
            now = asyncio.get_running_loop().time()
            async with self.stream_lock:
                if self.agent_is_talking or rms >= SILENCE_RMS_THRESHOLD:
                    self.last_speech_at = now
                    writer = await self._ensure_utterance_stream()
                    if writer is not None:
                        try:
                            await writer.write(bytes_data)
                        except Exception as exc:
                            logger.warning("Failed writing PCM16 to D-ID Echo: %s", exc)
                            self.active_writer = None
                elif self.active_writer is not None and (now - self.last_speech_at) < SILENCE_CLOSE_SECONDS:
                    # Keep brief natural inter-word silence inside the active utterance stream
                    try:
                        await self.active_writer.write(bytes_data)
                    except Exception:
                        self.active_writer = None
            return

        if text_data:
            try:
                data = json.loads(text_data)
            except Exception:
                return
            msg_type = data.get("type")
            async with self.stream_lock:
                if msg_type == "agent_start_talking":
                    self.agent_is_talking = True
                    self.last_speech_at = asyncio.get_running_loop().time()
                    await self._ensure_utterance_stream()
                elif msg_type == "agent_stop_talking":
                    self.agent_is_talking = False
                    await self._close_utterance_stream()
                elif msg_type == "interrupt":
                    self.agent_is_talking = False
                    await self._close_utterance_stream()
                    if self.lk_room and self.avatar_ready.is_set():
                        try:
                            await self.lk_room.local_participant.send_text("{}", topic="did.interrupt")
                        except Exception:
                            pass

    async def disconnect(self, close_code):
        self.closed = True
        for task in (self.silence_task, self.monitor_task):
            if task:
                task.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await task
        async with self.stream_lock:
            await self._close_utterance_stream()
        if self.lk_room:
            with contextlib.suppress(Exception):
                await self.lk_room.disconnect()
            self.lk_room = None
        await sync_to_async(self._mark_session_status)("closed")


class RetellTranscriptMonitorConsumer(AsyncWebsocketConsumer):
    """Relay Retell live transcript events to the candidate who started the call."""

    async def connect(self):
        query_params = parse_qs(self.scope.get("query_string", b"").decode("utf-8"))
        raw_token = (query_params.get("token") or [""])[0].strip()
        try:
            claims = signing.loads(
                raw_token,
                salt="jobs.retell_transcript",
                max_age=300,
            )
        except signing.BadSignature:
            await self.close(code=4401)
            return

        if not isinstance(claims, dict):
            await self.close(code=4401)
            return

        self.call_id = str(claims.get("call_id") or "")
        application_id = str(claims.get("application_id") or "")
        candidate_id = claims.get("candidate_id")
        if not self.call_id or not application_id or candidate_id is None:
            await self.close(code=4401)
            return

        application_is_active = await sync_to_async(
            lambda: CandidateApplication.objects.filter(
                id=application_id,
                candidate_id=candidate_id,
                retell_call_id=self.call_id,
                status="Interview In Progress",
            ).exists()
        )()
        if not application_is_active:
            await self.close(code=4403)
            return

        self.closed = False
        self.monitor_task = None
        await self.accept()
        self.monitor_task = asyncio.create_task(self._relay_transcript())

    async def _relay_transcript(self):
        api_key = (getattr(settings, "RETELL_API_KEY", "") or "").strip()
        if not api_key:
            await self.send(text_data=json.dumps({
                "type": "transcript_error",
                "detail": "Live transcript is unavailable because Retell server credentials are not configured.",
            }))
            return

        ws_url = f"https://api.retellai.com/v2/monitor-call/{self.call_id}".replace(
            "https://", "wss://", 1
        )
        headers = {"Authorization": f"Bearer {api_key}"}
        event_types = {"transcript_snapshot", "transcript_updated", "call_ended"}

        for attempt in range(30):
            if self.closed:
                return
            try:
                async with websockets.connect(
                    ws_url,
                    additional_headers=headers,
                    open_timeout=8,
                ) as monitor:
                    async for raw in monitor:
                        if self.closed:
                            return
                        try:
                            payload = json.loads(raw)
                        except (TypeError, json.JSONDecodeError):
                            continue
                        if payload.get("type") not in event_types:
                            continue
                        await self.send(text_data=json.dumps({
                            "type": "retell_monitor",
                            "payload": payload,
                        }))
                        if payload.get("type") == "call_ended":
                            return
            except Exception:
                logger.warning(
                    "Retell live transcript connection attempt %d failed for call %s",
                    attempt + 1,
                    self.call_id,
                    exc_info=True,
                )
            if not self.closed:
                await asyncio.sleep(1)

        if not self.closed:
            await self.send(text_data=json.dumps({
                "type": "transcript_error",
                "detail": "Could not connect to Retell's live transcript stream. The final transcript will still be saved.",
            }))

    async def disconnect(self, close_code):
        self.closed = True
        if self.monitor_task:
            self.monitor_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self.monitor_task
