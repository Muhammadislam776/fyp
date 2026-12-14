"use client";

import { Room, RoomEvent, Track, type RemoteTrack } from "livekit-client";
import { RetellClient, type WebCallSession } from "retell-client-js-sdk";
import {
  mergeRetellTranscriptTurns,
  type BridgeTranscriptItem,
  type RetellTranscriptTurn,
} from "./retellTranscript";

export type { BridgeTranscriptItem } from "./retellTranscript";

export type StartInterviewSessionPayload = {
  interviewId: string;
  applicationId: string;
  jobTitle: string;
  company: string;
  candidateName: string;
  status: string;
  durationMinutes: number;
  totalSeconds: number;
  retell: {
    call_id: string;
    access_token: string;
    transport?: "gateway" | "livekit";
    ice_servers?: RTCIceServer[];
    expires_at?: number;
    agent_id: string;
  };
  did: {
    mode?: "echo" | "fallback";
    fallback_reason?: string;
    session_id: string;
    session_url: string;
    livekit_url: string;
    session_token: string;
    expires_at: string;
    agent_id: string;
    presenter_type?: string;
    preview_thumbnail?: string;
    idle_video?: string;
  };
  bridge: {
    ws_path: string;
    token: string;
  } | null;
  transcript_monitor?: {
    ws_path: string;
    token: string;
  };
};

export type BridgeCallbacks = {
  onRetellStatus?: (status: "connecting" | "live" | "ended") => void;
  onDidStatus?: (status: "connecting" | "connected" | "avatar_ready" | "disconnected") => void;
  onBridgeStatus?: (status: "connecting" | "streaming" | "closed" | "error") => void;
  onAgentTalking?: (talking: boolean) => void;
  onAudioLevel?: (rms: number) => void;
  onTranscriptUpdate?: (items: BridgeTranscriptItem[]) => void;
  onCallEnded?: (reason?: string) => void;
  onError?: (message: string) => void;
};

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

function toWebSocketBase(httpBase: string): string {
  if (httpBase.startsWith("https://")) return httpBase.replace("https://", "wss://");
  if (httpBase.startsWith("http://")) return httpBase.replace("http://", "ws://");
  return httpBase;
}

export class RetellDidInterviewBridge {
  private callbacks: BridgeCallbacks;
  private retellSession: WebCallSession | null = null;
  private didRoom: Room | null = null;
  private bridgeSocket: WebSocket | null = null;
  private transcriptSocket: WebSocket | null = null;
  private audioWorkletNode: AudioWorkletNode | null = null;
  private scriptProcessorNode: ScriptProcessorNode | null = null;
  private silentGainNode: GainNode | null = null;
  private attachedAvatarTrack: RemoteTrack | null = null;
  private audioTapAttached = false;
  private disconnected = false;
  private transcriptItems: BridgeTranscriptItem[] = [];

  constructor(callbacks: BridgeCallbacks) {
    this.callbacks = callbacks;
  }

  public async connect(
    payload: StartInterviewSessionPayload,
    avatarVideoElement: HTMLVideoElement | null
  ): Promise<void> {
    this.disconnected = false;

    if (payload.bridge && payload.did?.mode !== "fallback") {
      // 1 & 2. Connect Django ASGI Audio Bridge and D-ID Expressive V4 LiveKit room in parallel
      this.callbacks.onBridgeStatus?.("connecting");
      this.callbacks.onDidStatus?.("connecting");
      const wsUrl = `${toWebSocketBase(API_BASE)}${payload.bridge.ws_path}?token=${encodeURIComponent(
        payload.bridge.token
      )}`;

      await Promise.all([
        this.connectBridgeWebSocket(wsUrl),
        this.connectDidRoom(payload.did.livekit_url, payload.did.session_token, avatarVideoElement),
      ]);
    } else {
      this.callbacks.onBridgeStatus?.("closed");
      this.callbacks.onDidStatus?.("disconnected");
    }

    // 3. Connect Retell Web Call through backend-provisioned credentials (NO Retell API key in browser)
    this.callbacks.onRetellStatus?.("connecting");
    await this.connectRetellCall(payload);
    if (!payload.bridge && payload.transcript_monitor) {
      this.connectTranscriptMonitor(payload.transcript_monitor);
    }
  }

  private connectBridgeWebSocket(wsUrl: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      ws.binaryType = "arraybuffer";
      this.bridgeSocket = ws;

      let settled = false;
      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error("Timed out connecting to Django D-ID audio bridge WebSocket."));
        }
      }, 15000);

      ws.onopen = () => {
        // Wait for livekit_connected acknowledgement from Django bridge
      };

      ws.onmessage = (event) => {
        if (typeof event.data !== "string") return;
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "livekit_connected") {
            this.callbacks.onBridgeStatus?.("streaming");
            if (msg.avatar_ready) {
              this.callbacks.onDidStatus?.("avatar_ready");
            }
            if (!settled) {
              settled = true;
              window.clearTimeout(timer);
              resolve();
            }
          } else if (msg.type === "avatar_ready") {
            this.callbacks.onDidStatus?.("avatar_ready");
          } else if (msg.type === "bridge_error") {
            const detail = msg.detail || "Audio bridge error.";
            this.callbacks.onBridgeStatus?.("error");
            this.callbacks.onError?.(detail);
            if (!settled) {
              settled = true;
              window.clearTimeout(timer);
              reject(new Error(detail));
            }
          } else if (msg.type === "retell_monitor") {
            this.handleRetellMonitorPayload(msg.payload);
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => {
        this.callbacks.onBridgeStatus?.("error");
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          reject(new Error("Audio bridge WebSocket connection failed. Ensure ASGI/Daphne server is running."));
        }
      };

      ws.onclose = () => {
        if (!this.disconnected) {
          this.callbacks.onBridgeStatus?.("closed");
        }
      };
    });
  }

  private async connectDidRoom(
    livekitUrl: string,
    sessionToken: string,
    avatarVideoElement: HTMLVideoElement | null
  ): Promise<void> {
    const room = new Room();
    this.didRoom = room;

    room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
      if (track.kind === Track.Kind.Video && avatarVideoElement) {
        this.attachedAvatarTrack = track;
        track.attach(avatarVideoElement);
        avatarVideoElement.muted = true;
        avatarVideoElement.play().catch(() => {});
        this.callbacks.onDidStatus?.("avatar_ready");
      }
      // Explicitly ignore Track.Kind.Audio from D-ID so ONLY Retell AI's voice is audible.
    });

    room.on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack) => {
      if (track.kind === Track.Kind.Video && avatarVideoElement) {
        track.detach(avatarVideoElement);
      }
    });

    room.on(RoomEvent.Disconnected, () => {
      if (!this.disconnected) {
        this.callbacks.onDidStatus?.("disconnected");
      }
    });

    await room.connect(livekitUrl, sessionToken);
    this.callbacks.onDidStatus?.("connected");
  }

  private async connectRetellCall(payload: StartInterviewSessionPayload): Promise<void> {
    // Route SDK createWebCall / stopCall requests through our pre-authenticated Django result
    const backendFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof Request ? input.url : String(input);
      if (url.includes("/v3/create-web-call")) {
        return new Response(
          JSON.stringify({
            call_id: payload.retell.call_id,
            access_token: payload.retell.access_token,
            transport: payload.retell.transport || "gateway",
            ice_servers: payload.retell.ice_servers || [],
            expires_at: payload.retell.expires_at || Date.now() + 600_000,
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/v2/stop-call/")) {
        return new Response("", { status: 204 });
      }
      return window.fetch(input, init);
    };

    const client = new RetellClient({
      key: "backend-managed",
      fetch: backendFetch,
    });

    const session = client.createWebCall({
      agent_id: payload.retell.agent_id,
      audio: {
        emitRawAudioSamples: true,
      },
      hooks: {
        onStatus: (status) => {
          const mappedStatus: "connecting" | "live" | "ended" =
            status === "live" || status === "ended" ? status : "connecting";
          this.callbacks.onRetellStatus?.(mappedStatus);
          if (status === "live") {
            void this.tryAttachRetellAudioTap();
          }
        },
        onAudio: () => {
          if (!this.audioTapAttached) {
            void this.tryAttachRetellAudioTap();
          }
        },
        onError: (err) => {
          const message = err instanceof Error ? err.message : String(err || "Retell call error.");
          this.callbacks.onError?.(message);
        },
        onEnd: (ev) => {
          if (!this.disconnected) {
            this.callbacks.onRetellStatus?.("ended");
            this.callbacks.onCallEnded?.(ev?.disconnection_reason);
          }
        },
      },
    });

    this.retellSession = session;

    session.on("agent_start_talking", () => {
      this.callbacks.onAgentTalking?.(true);
      this.sendBridgeControl("agent_start_talking");
    });

    session.on("agent_stop_talking", () => {
      this.callbacks.onAgentTalking?.(false);
      this.sendBridgeControl("agent_stop_talking");
    });

    await session.ready;
    await session.startAudioPlayback().catch(() => {});
    await this.tryAttachRetellAudioTap();
  }

  private connectTranscriptMonitor(monitor: { ws_path: string; token: string }): void {
    const wsUrl = `${toWebSocketBase(API_BASE)}${monitor.ws_path}?token=${encodeURIComponent(
      monitor.token
    )}`;
    let socket: WebSocket;
    try {
      socket = new WebSocket(wsUrl);
    } catch {
      this.callbacks.onError?.(
        "Live transcript connection failed. The interview can continue and the final transcript will be saved."
      );
      return;
    }
    this.transcriptSocket = socket;

    socket.onmessage = (event) => {
      if (typeof event.data !== "string") return;
      try {
        const message = JSON.parse(event.data);
        if (message.type === "retell_monitor") {
          this.handleRetellMonitorPayload(message.payload);
        } else if (message.type === "transcript_error") {
          this.callbacks.onError?.(
            message.detail ||
              "Live transcript is unavailable. The interview can continue and the final transcript will be saved."
          );
        }
      } catch {
        // Ignore malformed monitor messages.
      }
    };

    socket.onerror = () => {
      this.callbacks.onError?.(
        "Live transcript connection failed. The interview can continue and the final transcript will be saved."
      );
    };
  }

  private async tryAttachRetellAudioTap(): Promise<void> {
    if (this.audioTapAttached || this.disconnected) return;
    const analyser = this.retellSession?.analyzerComponent?.analyser;
    if (!analyser) return;

    this.audioTapAttached = true;
    const ctx = analyser.context as AudioContext;
    if (ctx.state === "suspended") {
      await ctx.resume().catch(() => {});
    }

    const silentGain = ctx.createGain();
    silentGain.gain.value = 0;
    silentGain.connect(ctx.destination);
    this.silentGainNode = silentGain;

    try {
      if (ctx.audioWorklet) {
        await ctx.audioWorklet.addModule("/audio/pcm-bridge-processor.js");
        if (this.disconnected) return;
        const worklet = new AudioWorkletNode(ctx, "pcm-bridge-processor", {
          processorOptions: { targetSampleRate: 24000 },
        });
        worklet.port.onmessage = (event) => {
          const data = event.data as { pcm?: ArrayBuffer; rms?: number };
          if (typeof data?.rms === "number") {
            this.callbacks.onAudioLevel?.(data.rms);
          }
          if (data?.pcm && this.bridgeSocket?.readyState === WebSocket.OPEN) {
            this.bridgeSocket.send(data.pcm);
          }
        };
        analyser.connect(worklet);
        worklet.connect(silentGain);
        this.audioWorkletNode = worklet;
        return;
      }
    } catch (err) {
      console.warn("AudioWorklet fallback to ScriptProcessorNode:", err);
    }

    // Fallback for browsers without AudioWorklet support
    const processor = ctx.createScriptProcessor(2048, 1, 1);
    const ratio = ctx.sampleRate / 24000;
    let srcPos = 0;
    processor.onaudioprocess = (ev) => {
      if (this.disconnected || this.bridgeSocket?.readyState !== WebSocket.OPEN) return;
      const input = ev.inputBuffer.getChannelData(0);
      const outSamples: number[] = [];
      while (srcPos < input.length) {
        const idx = Math.floor(srcPos);
        const clamped = Math.max(-1, Math.min(1, input[idx]));
        outSamples.push(clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff);
        srcPos += ratio;
      }
      srcPos -= input.length;
      if (outSamples.length > 0) {
        const pcm = new Int16Array(outSamples);
        this.bridgeSocket.send(pcm.buffer);
      }
    };
    analyser.connect(processor);
    processor.connect(silentGain);
    this.scriptProcessorNode = processor;
  }

  private handleRetellMonitorPayload(payload: unknown): void {
    if (!payload || typeof payload !== "object") return;
    const obj = payload as {
      type?: string;
      transcripts?: RetellTranscriptTurn[];
      transcript?: RetellTranscriptTurn[];
      transcript_object?: RetellTranscriptTurn[];
    };

    if (obj.type === "call_ended") {
      this.callbacks.onCallEnded?.("retell_ended");
      return;
    }

    const sourceList: RetellTranscriptTurn[] = Array.isArray(obj.transcripts)
      ? obj.transcripts
      : Array.isArray(obj.transcript)
      ? obj.transcript
      : Array.isArray(obj.transcript_object)
      ? obj.transcript_object
      : [];

    if (sourceList.length > 0) {
      this.emitTranscriptTurns(sourceList);
    }
  }

  private emitTranscriptTurns(sourceList: RetellTranscriptTurn[]): void {
    if (!Array.isArray(sourceList) || sourceList.length === 0) return;
    this.transcriptItems = mergeRetellTranscriptTurns(this.transcriptItems, sourceList);
    this.callbacks.onTranscriptUpdate?.(this.transcriptItems);
  }

  private sendBridgeControl(type: "agent_start_talking" | "agent_stop_talking" | "interrupt"): void {
    if (this.bridgeSocket?.readyState === WebSocket.OPEN) {
      this.bridgeSocket.send(JSON.stringify({ type }));
    }
  }

  public getTranscript(): BridgeTranscriptItem[] {
    return this.transcriptItems;
  }

  public muteMic(): void {
    this.retellSession?.mute();
  }

  public unmuteMic(): void {
    this.retellSession?.unmute();
  }

  public async disconnect(): Promise<void> {
    if (this.disconnected) return;
    this.disconnected = true;

    try {
      this.audioWorkletNode?.port.close();
      this.audioWorkletNode?.disconnect();
    } catch {}
    try {
      this.scriptProcessorNode?.disconnect();
    } catch {}
    try {
      this.silentGainNode?.disconnect();
    } catch {}
    this.audioWorkletNode = null;
    this.scriptProcessorNode = null;
    this.silentGainNode = null;

    try {
      await this.retellSession?.end();
    } catch {}
    this.retellSession = null;

    try {
      if (this.attachedAvatarTrack) {
        this.attachedAvatarTrack.detach();
      }
      await this.didRoom?.disconnect();
    } catch {}
    this.attachedAvatarTrack = null;
    this.didRoom = null;

    try {
      this.bridgeSocket?.close();
    } catch {}
    this.bridgeSocket = null;
    try {
      this.transcriptSocket?.close();
    } catch {}
    this.transcriptSocket = null;
  }
}
