"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { authenticatedFetch, getStoredUser } from "@/lib/auth";
import {
  RetellDidInterviewBridge,
  type BridgeTranscriptItem,
  type StartInterviewSessionPayload,
} from "@/lib/retellDidBridge";

type Question = { id: string; order: number; text: string };

type Session = {
  applicationId: string;
  jobTitle: string;
  company: string;
  candidateName?: string;
  alreadyCompleted?: boolean;
  status?: string;
  overallScore?: number;
  matchScore?: number;
  skillsMatchScore?: number;
  experienceMatchScore?: number;
  educationMatchScore?: number;
  recommendation?: string;
  eligibility?: string;
  aiFeedback?: string;
  retellCallId?: string;
  didSessionId?: string;
  retellRecordingUrl?: string;
  questions: Question[];
  savedAnswers: Array<{
    id?: string;
    sender?: "ai" | "candidate";
    questionId?: string;
    text?: string;
    transcript?: string;
    timestamp?: string;
    submittedAt?: string;
    isQuestion?: boolean;
    questionOrder?: number;
  }>;
};

type ChatMessage = {
  id: string;
  sender: "ai" | "candidate";
  text: string;
  timestamp: string;
  isQuestion?: boolean;
  questionOrder?: number;
};

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function InterviewRoomPage() {
  const { id } = useParams<{ id: string }>();
  const user = getStoredUser();

  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [interviewStarted, setInterviewStarted] = useState(false);
  const [interviewCompleted, setInterviewCompleted] = useState(false);
  const [startingSession, setStartingSession] = useState(false);
  const [evaluatingResults, setEvaluatingResults] = useState(false);
  const [conversationError, setConversationError] = useState("");

  // Live Retell + D-ID + Audio Bridge states
  const [retellStatus, setRetellStatus] = useState<"idle" | "connecting" | "live" | "ended">("idle");
  const [didStatus, setDidStatus] = useState<"idle" | "connecting" | "connected" | "avatar_ready" | "disconnected">("idle");
  const [bridgeStatus, setBridgeStatus] = useState<"idle" | "connecting" | "streaming" | "closed" | "error">("idle");
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [micMuted, setMicMuted] = useState(false);

  // Interview timer
  const [durationSeconds, setDurationSeconds] = useState(600);
  const [remainingSeconds, setRemainingSeconds] = useState(600);

  // Chat / Live Retell Transcript feed
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const chatMessagesRef = useRef<ChatMessage[]>([]);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Refs for hardware, avatar video, and Retell-to-D-ID bridge
  const [cameraError, setCameraError] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [micPermissionGranted, setMicPermissionGranted] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const avatarVideoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const bridgeRef = useRef<RetellDidInterviewBridge | null>(null);
  const startPayloadRef = useRef<StartInterviewSessionPayload | null>(null);
  const endingRef = useRef(false);
  const lastSavedTranscriptRef = useRef("");
  const transcriptSaveTimerRef = useRef<number | null>(null);
  const capturedScreenshotsRef = useRef<Array<{ id: string; timestamp: string; label: string; imageUrl: string }>>([]);

  const captureCandidateScreenshot = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      return;
    }
    if (capturedScreenshotsRef.current.length >= 5) {
      return;
    }
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 320;
      canvas.height = 240;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageUrl = canvas.toDataURL("image/jpeg", 0.65);
      if (!imageUrl || imageUrl.length < 100) return;
      const nextIndex = capturedScreenshotsRef.current.length + 1;
      capturedScreenshotsRef.current.push({
        id: `shot-${Date.now()}-${nextIndex}`,
        label: `Screenshot ${nextIndex}`,
        timestamp: new Date().toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
        imageUrl,
      });
    } catch {
      // Ignore canvas capture errors
    }
  }, []);

  useEffect(() => {
    if (!interviewStarted || interviewCompleted) return;
    const initialTimer = window.setTimeout(() => {
      captureCandidateScreenshot();
    }, 3000);
    const interval = window.setInterval(() => {
      captureCandidateScreenshot();
    }, 15000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, [interviewStarted, interviewCompleted, captureCandidateScreenshot]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  // Acquire webcam preview (and validate mic permission upfront without holding mic lock)
  const initMedia = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Camera/Microphone API is not supported on this browser.");
        return null;
      }

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }

      // Check mic permission once, then stop audio track so Retell WebRTC owns the mic cleanly
      try {
        const permStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        permStream.getTracks().forEach((t) => t.stop());
        setMicPermissionGranted(true);
      } catch {
        setMicPermissionGranted(false);
        setCameraError("Microphone permission is required for the Retell AI voice interview.");
      }

      let videoStream: MediaStream;
      try {
        videoStream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
          audio: false,
        });
      } catch {
        videoStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      streamRef.current = videoStream;
      setCameraActive(true);
      setCameraError("");

      if (videoRef.current) {
        videoRef.current.srcObject = videoStream;
        videoRef.current.play().catch(() => {});
      }
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = videoStream;
        previewVideoRef.current.play().catch(() => {});
      }

      return videoStream;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Camera access denied.";
      console.warn("Media init error:", msg);
      setCameraError("Camera and microphone permission required. Please allow access in browser.");
      setCameraActive(false);
      return null;
    }
  }, []);

  useEffect(() => {
    if (interviewStarted && videoRef.current && streamRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
      }
      videoRef.current.play().catch(() => {});
    }
  }, [interviewStarted]);

  // Load initial application & interview approval / completion state
  const loadSession = useCallback(async () => {
    try {
      const res = await authenticatedFetch(`/api/applications/${id}/interview/session/`);
      if (res.ok) {
        const data: Session = await res.json();
        setSession(data);
        const mappedMessages: ChatMessage[] = Array.isArray(data.savedAnswers)
          ? data.savedAnswers.map((item, idx) => ({
              id: item.id || item.questionId || `saved-${idx}`,
              sender: item.sender === "ai" ? "ai" : "candidate",
              text: item.text || item.transcript || "",
              timestamp: item.timestamp || item.submittedAt || "",
              isQuestion: item.isQuestion,
              questionOrder: item.questionOrder,
            }))
          : [];
        chatMessagesRef.current = mappedMessages;
        setChatMessages(mappedMessages);
        if (
          data.alreadyCompleted ||
          data.status === "Interview Completed" ||
          (typeof data.overallScore === "number" && data.overallScore > 0)
        ) {
          setInterviewCompleted(true);
        }
        return;
      }

      try {
        const errData = await res.json();
        if (errData?.alreadyCompleted || errData?.status === "Interview Completed") {
          setSession((prev) => ({ ...(prev || {}), ...errData, alreadyCompleted: true }));
          setInterviewCompleted(true);
          return;
        }
        setSessionError(
          errData?.code === "interview_approval_pending"
            ? "Your application is waiting for the recruiter to approve an interview."
            : errData?.detail || "The interview is not available for this application."
        );
      } catch {
        setSessionError("The interview is not available for this application.");
      }
    } catch {
      setSessionError("Could not connect to the interview service. Please try again later.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadSession(), 0);
    return () => window.clearTimeout(timer);
  }, [loadSession]);

  useEffect(() => {
    if (!interviewStarted && !interviewCompleted) {
      const frame = window.requestAnimationFrame(() => void initMedia());
      return () => window.cancelAnimationFrame(frame);
    }
  }, [interviewStarted, interviewCompleted, initMedia]);

  // Cleanup connections and streams on unmount
  useEffect(() => {
    return () => {
      void bridgeRef.current?.disconnect();
      bridgeRef.current = null;
      if (transcriptSaveTimerRef.current !== null) {
        window.clearTimeout(transcriptSaveTimerRef.current);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  // Persist transcript turns incrementally when new utterances arrive from Retell
  const persistTranscriptTurns = useCallback(
    (items: BridgeTranscriptItem[]) => {
      const transcript = JSON.stringify(items);
      if (transcript === lastSavedTranscriptRef.current) return;
      if (transcriptSaveTimerRef.current !== null) {
        window.clearTimeout(transcriptSaveTimerRef.current);
      }
      transcriptSaveTimerRef.current = window.setTimeout(async () => {
        try {
          const response = await authenticatedFetch("/api/interviews/save-answer/", {
            method: "POST",
            body: JSON.stringify({
              application_id: id,
              transcript: items,
            }),
          });
          if (response.ok) lastSavedTranscriptRef.current = transcript;
        } catch {
          // Non-fatal incremental save; finalized transcript is saved again on end.
        } finally {
          transcriptSaveTimerRef.current = null;
        }
      }, 400);
    },
    [id]
  );

  // End interview, close Retell & D-ID sessions, fetch finalized transcript & trigger Gemini evaluation
  const finishInterview = useCallback(async () => {
    if (endingRef.current || interviewCompleted) return;
    endingRef.current = true;
    setEvaluatingResults(true);
    setConversationError("");
    if (transcriptSaveTimerRef.current !== null) {
      window.clearTimeout(transcriptSaveTimerRef.current);
      transcriptSaveTimerRef.current = null;
    }

    const liveTranscript = bridgeRef.current?.getTranscript();
    const transcriptToSend =
      liveTranscript && liveTranscript.length > 0 ? liveTranscript : chatMessagesRef.current;

    await bridgeRef.current?.disconnect();
    bridgeRef.current = null;

    // Capture a final screenshot before stopping the webcam stream if fewer than 5 were taken
    captureCandidateScreenshot();

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    try {
      const res = await authenticatedFetch("/api/interviews/end/", {
        method: "POST",
        timeoutMs: 35_000,
        body: JSON.stringify({
          application_id: id,
          retell_call_id: startPayloadRef.current?.retell?.call_id || session?.retellCallId || "",
          transcript: transcriptToSend,
          screenshots: capturedScreenshotsRef.current,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setConversationError(data?.detail || "The interview could not be finalized. Please retry.");
        endingRef.current = false;
        return;
      }

      const app = data.application;
      const ev = data.evaluation;
      const savedTranscript: ChatMessage[] = Array.isArray(app?.transcript)
        ? app.transcript.map((item: { id?: string; sender?: string; text?: string; timestamp?: string }, idx: number) => ({
            id: item.id || `final-${idx}`,
            sender: item.sender === "ai" ? "ai" : "candidate",
            text: item.text || "",
            timestamp: item.timestamp || "",
          }))
        : transcriptToSend;

      chatMessagesRef.current = savedTranscript;
      setChatMessages(savedTranscript);

      if (app || ev) {
        setSession((prev) =>
          prev
            ? {
                ...prev,
                status: app?.status || "Interview Completed",
                alreadyCompleted: true,
                overallScore: app?.overallScore ?? ev?.overall_score,
                skillsMatchScore: app?.skillsMatchScore ?? ev?.skills_match_score,
                experienceMatchScore: app?.experienceMatchScore ?? ev?.experience_match_score,
                educationMatchScore: app?.educationMatchScore ?? ev?.education_match_score,
                recommendation: app?.recommendation ?? ev?.recommendation,
                eligibility: app?.eligibility ?? ev?.eligibility,
                aiFeedback: app?.aiFeedback ?? ev?.ai_feedback,
                retellRecordingUrl: app?.retellRecordingUrl || data?.retellRecordingUrl || "",
              }
            : prev
        );
      }

      setInterviewCompleted(true);
    } catch (error) {
      setConversationError(
        error instanceof Error ? error.message : "The interview could not be finalized. Please try again."
      );
      endingRef.current = false;
    } finally {
      setEvaluatingResults(false);
    }
  }, [id, interviewCompleted, session?.retellCallId]);

  // Countdown timer while interview is live
  useEffect(() => {
    if (!interviewStarted || interviewCompleted) return;
    const interval = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          void finishInterview();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [interviewStarted, interviewCompleted, finishInterview]);

  // Start Interview: create Retell Web Call + D-ID Echo Session, connect LiveKit + Audio Bridge
  const handleStartInterview = async () => {
    if (session?.alreadyCompleted || session?.status === "Interview Completed" || interviewCompleted) {
      setInterviewCompleted(true);
      return;
    }
    if (startingSession) return;

    setStartingSession(true);
    setConversationError("");

    try {
      await initMedia();

      const startRes = await authenticatedFetch("/api/interviews/start/", {
        method: "POST",
        timeoutMs: 35_000,
        body: JSON.stringify({ application_id: id }),
      });
      const payload = await startRes.json();
      if (!startRes.ok) {
        throw new Error(payload?.detail || "Could not start Retell AI and D-ID interview session.");
      }

      const typedPayload = payload as StartInterviewSessionPayload;
      startPayloadRef.current = typedPayload;

      if (typedPayload.totalSeconds) {
        setDurationSeconds(typedPayload.totalSeconds);
        setRemainingSeconds(typedPayload.totalSeconds);
      }

      setInterviewStarted(true);
      setRetellStatus("connecting");
      setDidStatus("connecting");
      setBridgeStatus("connecting");

      // Wait a tick for <video ref={avatarVideoRef}> to mount in the live room view
      await new Promise((resolve) => window.setTimeout(resolve, 60));

      const bridge = new RetellDidInterviewBridge({
        onRetellStatus: (s) => setRetellStatus(s),
        onDidStatus: (s) => setDidStatus(s),
        onBridgeStatus: (s) => setBridgeStatus(s),
        onAgentTalking: (talking) => setAiSpeaking(talking),
        onAudioLevel: (rms) => setAudioLevel(rms),
        onTranscriptUpdate: (items) => {
          chatMessagesRef.current = items;
          setChatMessages(items);
          void persistTranscriptTurns(items);
        },
        onCallEnded: () => {
          if (!endingRef.current) {
            void finishInterview();
          }
        },
        onError: (msg) => {
          setConversationError(msg);
        },
      });

      bridgeRef.current = bridge;
      await bridge.connect(typedPayload, avatarVideoRef.current);
    } catch (error) {
      setConversationError(
        error instanceof Error ? error.message : "Failed to initialize live Retell + D-ID interview."
      );
      await bridgeRef.current?.disconnect();
      bridgeRef.current = null;
    } finally {
      setStartingSession(false);
    }
  };

  const toggleMicMute = () => {
    if (!bridgeRef.current) return;
    if (micMuted) {
      bridgeRef.current.unmuteMic();
      setMicMuted(false);
    } else {
      bridgeRef.current.muteMic();
      setMicMuted(true);
    }
  };

  // Fallback live transcript sync via Retell get-call (works in both D-ID Echo & Voice-Only modes)
  useEffect(() => {
    if (!interviewStarted || interviewCompleted || !id) return;
    let active = true;
    const syncTranscript = async () => {
      try {
        const res = await authenticatedFetch(`/api/interviews/${id}/status/?live=1`);
        if (!res.ok || !active) return;
        const data = await res.json();
        const liveList = Array.isArray(data.liveTranscript) ? data.liveTranscript : [];
        if (liveList.length > 0 && active) {
          const prev = chatMessagesRef.current;
          const prevLast = prev[prev.length - 1]?.text || "";
          const nextLast = liveList[liveList.length - 1]?.text || "";
          if (liveList.length !== prev.length || nextLast !== prevLast) {
            chatMessagesRef.current = liveList;
            setChatMessages(liveList);
          }
        }
      } catch {
        // Ignore transient network errors during live poll
      }
    };
    const timer = window.setInterval(() => {
      void syncTranscript();
    }, 2000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [id, interviewStarted, interviewCompleted]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[65vh]">
        <div className="flex flex-col items-center gap-4 p-8 rounded-2xl bg-white dark:bg-[#111c34] border border-slate-200 dark:border-slate-800 shadow-xl">
          <div className="w-10 h-10 border-3 border-sky-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-slate-500 dark:text-slate-300 font-semibold tracking-wide">
            Loading interview room...
          </p>
        </div>
      </div>
    );
  }

  if (sessionError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-[#0f172a]">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Interview unavailable</h1>
          <p role="alert" className="mt-3 text-sm text-slate-600 dark:text-slate-300">{sessionError}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-[#234E4B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#193B39] transition cursor-pointer"
            >
              Retry
            </button>
            <Link href={`/candidate/applications/${id}`} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold dark:border-slate-700">
              Application details
            </Link>
            <Link href="/candidate/applications" className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white">
              My applications
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Pre-Interview Preparation Screen
  if (!interviewStarted && !interviewCompleted) {
    return (
      <div className="max-w-4xl mx-auto py-6 px-4 text-slate-800 dark:text-slate-100">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#0f172a] sm:p-9">
          <div className="text-center space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-[11px] font-semibold text-sky-700 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-300">
              Live Voice &amp; Video Interview · Retell AI + D-ID Avatar
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Interview preparation
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-xl mx-auto">
              Position: <span className="font-semibold text-slate-800 dark:text-slate-200">{session?.jobTitle || "Software Engineer"}</span> at{" "}
              <span className="font-semibold text-slate-800 dark:text-slate-200">{session?.company || "We Connect"}</span>
            </p>
          </div>

          {conversationError && (
            <div role="alert" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              <span>{conversationError}</span>
              <button
                type="button"
                onClick={() => void handleStartInterview()}
                disabled={startingSession}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50 transition cursor-pointer"
              >
                {startingSession ? "Retrying..." : "Retry"}
              </button>
            </div>
          )}

          <div className="mt-7 grid grid-cols-1 items-center gap-6 md:grid-cols-2">
            <div className="relative flex min-h-[260px] flex-col items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-950 p-4">
              <video
                ref={previewVideoRef}
                autoPlay
                playsInline
                muted
                onLoadedMetadata={() => previewVideoRef.current?.play().catch(() => {})}
                className={`w-full h-[220px] object-cover rounded-xl border border-slate-800 ${
                  cameraActive ? "block" : "hidden"
                }`}
              />

              {!cameraActive && (
                <div className="flex flex-col items-center justify-center text-center p-6 space-y-3">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-lg font-semibold text-slate-300">
                    AV
                  </div>
                  <div className="text-xs font-semibold text-white">Camera and microphone</div>
                  <p className="text-[11px] text-slate-400 max-w-[240px]">
                    {cameraError || "Please allow webcam and microphone access before starting your live interview."}
                  </p>
                  <button
                    type="button"
                    onClick={() => void initMedia()}
                    className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition shadow-md cursor-pointer"
                  >
                    Allow Camera &amp; Mic Access
                  </button>
                </div>
              )}

              <div className="w-full flex items-center justify-between mt-3 text-[11px] font-semibold">
                <span className={`inline-flex items-center gap-1.5 ${cameraActive ? "text-emerald-400" : "text-amber-400"}`}>
                  <span className={`w-2 h-2 rounded-full ${cameraActive ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`} />
                  {cameraActive ? "Camera Ready" : "Camera Off"}
                </span>
                <span className={micPermissionGranted ? "text-emerald-400" : "text-amber-400"}>
                  {micPermissionGranted ? "Microphone Ready" : "Mic Permission Needed"}
                </span>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#131f37]">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">Natural voice conversation</div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  Your live interviewer will greet you, ask role-specific technical and behavioral questions, and listen to your spoken answers in real time.
                </p>
              </div>

              <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#131f37]">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">Audio &amp; visual synchronization</div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  Ensure your speakers or headphones are unmuted and speak clearly into your microphone. You will hear a single interviewer voice.
                </p>
              </div>

              <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#131f37]">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">One attempt policy</div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  Your full interview transcript and performance evaluation are permanently saved upon completion.
                </p>
              </div>
            </div>
          </div>

          <div className="text-center pt-5">
            <button
              type="button"
              onClick={() => void handleStartInterview()}
              disabled={startingSession}
              className="w-full rounded-xl bg-sky-700 px-10 py-3 text-sm font-semibold text-white transition hover:bg-sky-800 disabled:opacity-60 sm:w-auto cursor-pointer"
            >
              {startingSession ? "Starting Retell & D-ID Session..." : "Start Interview"}
            </button>
            <p className="text-[11px] text-slate-400 mt-2">
              Once finished, this interview cannot be restarted.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Completed Interview Evaluation Screen
  if (interviewCompleted) {
    const overallScore = session?.overallScore !== undefined ? session.overallScore : 15;
    const skillsMatch = session?.skillsMatchScore !== undefined ? session.skillsMatchScore : 10;
    const expMatch = session?.experienceMatchScore !== undefined ? session.experienceMatchScore : 10;
    const eduMatch = session?.educationMatchScore !== undefined ? session.educationMatchScore : 50;
    const recommendation =
      session?.recommendation ||
      (overallScore >= 70 ? "Recommended" : overallScore >= 50 ? "Conditional" : "Not Recommended");

    const isPassing = overallScore >= 60;
    const isUnsuccessful = overallScore < 50;

    return (
      <div className="max-w-4xl mx-auto py-8 px-4 text-slate-800 dark:text-slate-100 space-y-6">
        <div
          className={`rounded-3xl border p-6 sm:p-8 shadow-2xl relative overflow-hidden bg-white dark:bg-[#0f172a] ${
            isUnsuccessful ? "border-amber-500/40" : isPassing ? "border-emerald-500/40" : "border-sky-500/40"
          }`}
        >
          <div className="flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
            <div
              className={`w-20 h-20 rounded-2xl flex items-center justify-center text-3xl shrink-0 shadow-inner border ${
                isUnsuccessful
                  ? "bg-amber-500/15 border-amber-500/30 text-amber-500"
                  : isPassing
                  ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-500"
                  : "bg-sky-500/15 border-sky-500/30 text-sky-500"
              }`}
            >
              {isUnsuccessful ? "!" : "✓"}
            </div>

            <div className="flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <span
                  className={`px-3 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                    isUnsuccessful
                      ? "bg-amber-500/10 border-amber-500/30 text-amber-500"
                      : "bg-emerald-500/10 border-emerald-500/30 text-emerald-500"
                  }`}
                >
                  Interview completed
                </span>
                <span
                  className={`px-3 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                    isUnsuccessful
                      ? "bg-red-500/10 border-red-500/30 text-red-500"
                      : "bg-[#0E8A85]/15 border-[#4FB3AD]/35 text-[#4FB3AD]"
                  }`}
                >
                  {recommendation}
                </span>
              </div>

              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                {isUnsuccessful ? "Interview Evaluation Completed" : "Interview Successfully Completed"}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Position: <span className="font-semibold text-slate-700 dark:text-slate-300">{session?.jobTitle || "Software Engineer"}</span> at{" "}
                <span className="font-semibold text-slate-700 dark:text-slate-300">{session?.company || "We Connect"}</span>
              </p>
            </div>

            <div className="text-center sm:text-right shrink-0">
              <div
                className={`text-4xl font-extrabold font-mono tracking-tight ${
                  isUnsuccessful ? "text-amber-500" : isPassing ? "text-emerald-500" : "text-sky-500"
                }`}
              >
                {evaluatingResults ? "..." : `${overallScore}%`}
              </div>
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">
                Overall score
              </div>
            </div>
          </div>

          <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2 justify-center sm:justify-start">
            <span>
              {isUnsuccessful
                ? "Evaluation generated from your Retell interview responses. Sessions cannot be retaken."
                : "This interview has been evaluated by Gemini AI and archived. Candidates cannot retake completed interviews."}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] p-6 shadow-md space-y-5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Compatibility Breakdown</h3>
            <div className="space-y-4 pt-1">
              {[
                { label: "Overall Interview Score", value: overallScore, bar: overallScore < 50 ? "bg-amber-500" : "bg-emerald-500", text: overallScore < 50 ? "text-amber-500" : "text-emerald-500" },
                { label: "Technical Depth & Skills Match", value: skillsMatch, bar: skillsMatch < 50 ? "bg-amber-500" : "bg-emerald-500", text: skillsMatch < 50 ? "text-amber-500" : "text-emerald-500" },
                { label: "Articulation & Experience Match", value: expMatch, bar: expMatch < 50 ? "bg-amber-500" : "bg-sky-500", text: expMatch < 50 ? "text-amber-500" : "text-sky-500" },
                { label: "Education & Qualifications Match", value: eduMatch, bar: "bg-emerald-500", text: "text-emerald-500" },
              ].map((row) => (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-700 dark:text-slate-300">{row.label}</span>
                    <span className={`font-mono font-bold ${row.text}`}>{row.value}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className={`h-full rounded-full transition-all duration-700 ${row.bar}`} style={{ width: `${Math.max(5, row.value)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] p-6 shadow-md flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">AI Evaluation Feedback</h4>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#131f37] border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-normal">
                &quot;{session?.aiFeedback || "Candidate interview completed."}&quot;
              </div>
            </div>

            <div className="pt-2 flex items-center gap-3">
              <Link
                href={`/candidate/applications/${id}`}
                className="flex-1 py-3 px-4 rounded-2xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold text-center transition shadow-lg cursor-pointer"
              >
                ← Back to Application Details
              </Link>
              <Link
                href="/candidate/applications"
                className="py-3 px-4 rounded-2xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-center transition"
              >
                My Applications
              </Link>
            </div>
          </div>
        </div>

        {chatMessages.length > 0 && (
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] p-6 shadow-md space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Interview conversation transcript</h3>
            <div className="space-y-3 max-h-[360px] overflow-y-auto pr-2 custom-table-scrollbar">
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-3.5 rounded-2xl text-xs leading-relaxed ${
                    msg.sender === "ai"
                      ? "bg-sky-50 dark:bg-sky-950/40 text-sky-900 dark:text-sky-200 border border-sky-200 dark:border-sky-800/60"
                      : "bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
                  }`}
                >
                  <div className="font-bold text-[10px] text-slate-400 mb-1 flex items-center justify-between">
                    <span>{msg.sender === "ai" ? "AI Interviewer (Retell + D-ID)" : "You"}</span>
                    <span>{msg.timestamp}</span>
                  </div>
                  <div className="font-medium">{msg.text}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Live Retell AI + D-ID Expressive V4 Echo Avatar Interview Room
  const isConnecting =
    startingSession ||
    retellStatus === "connecting" ||
    didStatus === "connecting" ||
    bridgeStatus === "connecting";

  const avatarThumb = startPayloadRef.current?.did?.preview_thumbnail;
  const elapsedSeconds = Math.max(0, durationSeconds - remainingSeconds);

  return (
    <div className="mx-auto flex min-h-[calc(100vh-90px)] max-w-7xl flex-col gap-4 px-3 py-4 text-slate-800 dark:text-slate-200 sm:px-5">
      {/* Top Status & Control Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-[#0f172a] sm:px-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-bold text-slate-900 dark:text-white sm:text-base">
              {session?.jobTitle || "AI Technical Interview"}
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {evaluatingResults ? "Evaluating..." : isConnecting ? "Connecting..." : "Live Interview"}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {session?.company || "We Connect"} · Retell Voice + D-ID Expressive Avatar
          </p>
        </div>

        {/* Connection Diagnostics + Timer + Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="hidden md:flex items-center gap-2 text-[11px] font-medium">
            <span className={`px-2.5 py-1 rounded-lg border ${retellStatus === "live" ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300" : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"}`}>
              Retell: {retellStatus}
            </span>
            <span className={`px-2.5 py-1 rounded-lg border ${didStatus === "avatar_ready" ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300" : "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300"}`}>
              D-ID: {didStatus === "avatar_ready" ? "Synced" : didStatus}
            </span>
            <span className={`px-2.5 py-1 rounded-lg border ${bridgeStatus === "streaming" ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300" : "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"}`}>
              Bridge: {bridgeStatus}
            </span>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
            {formatClock(remainingSeconds)} <span className="text-[10px] font-normal text-slate-400">({formatClock(elapsedSeconds)})</span>
          </div>

          <button
            type="button"
            onClick={toggleMicMute}
            className={`rounded-lg border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
              micMuted
                ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            }`}
          >
            {micMuted ? "Mic Muted" : "Mic Active"}
          </button>

          <button
            type="button"
            onClick={() => void finishInterview()}
            disabled={evaluatingResults}
            className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-50 cursor-pointer"
          >
            {evaluatingResults ? "Evaluating..." : "End Interview"}
          </button>
        </div>
      </header>

      {conversationError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          <span>{conversationError}</span>
          <button
            type="button"
            onClick={() => void finishInterview()}
            disabled={evaluatingResults}
            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50 transition cursor-pointer"
          >
            {evaluatingResults ? "Retrying..." : "Retry Finalize"}
          </button>
        </div>
      )}

      {/* Main 3-Column Horizontal Interview Stage: D-ID Avatar | Candidate Video | Live Chat */}
      <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Column 1: D-ID Expressive Avatar Agent */}
        <section className="flex h-[440px] lg:h-[540px] flex-col rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-[#0f172a]">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-sky-500 text-xs font-bold">
                1
              </span>
              <div className="truncate">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white leading-tight truncate">
                  AI Interviewer
                </h2>
                <p className="text-[10px] text-slate-400 truncate">D-ID Avatar · Retell Voice</p>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold shrink-0 ${
                aiSpeaking
                  ? "bg-sky-500/15 text-sky-600 dark:text-sky-400"
                  : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  aiSpeaking ? "bg-sky-500 animate-ping" : "bg-emerald-500"
                }`}
              />
              {aiSpeaking ? "Speaking" : "Listening"}
            </span>
          </div>

          <div
            className={`relative mt-3 flex-1 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-900 border transition-all flex items-center justify-center ${
              aiSpeaking
                ? "border-sky-500/70 ring-2 ring-sky-500/25"
                : "border-slate-200 dark:border-slate-800"
            }`}
          >
            {/* D-ID Echo Video Track ONLY (Audio muted so ONLY Retell AI voice is heard) */}
            <video
              ref={avatarVideoRef}
              autoPlay
              playsInline
              muted
              poster={avatarThumb}
              className="h-full w-full object-cover object-top"
            />

            {startPayloadRef.current?.did?.mode === "fallback" ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#0f172a] to-[#1e293b] p-6 text-center space-y-4">
                <div
                  className={`relative flex h-24 w-24 items-center justify-center rounded-full border-2 transition-all ${
                    aiSpeaking
                      ? "border-sky-400 bg-sky-500/20 shadow-[0_0_30px_rgba(56,189,248,0.45)] scale-105"
                      : "border-slate-600 bg-slate-800/80"
                  }`}
                >
                  <svg className="h-11 w-11 text-sky-400" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
                  </svg>
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">Retell AI Voice Interviewer</div>
                  <p className="text-[11px] text-slate-400 mt-1 max-w-xs">
                    {aiSpeaking ? "Speaking now..." : "Listening to your response..."}
                  </p>
                </div>
                <span className="rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-[10px] font-medium text-amber-300">
                  D-ID Avatar Unavailable · Voice Interview Active
                </span>
              </div>
            ) : (
              didStatus !== "avatar_ready" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 p-6 text-center space-y-3">
                  <div className="w-9 h-9 border-3 border-sky-500 border-t-transparent rounded-full animate-spin" />
                  <div className="text-xs font-semibold text-white">
                    {evaluatingResults
                      ? "Finalizing interview evaluation..."
                      : "Connecting D-ID Avatar & Retell Bridge..."}
                  </div>
                  <p className="text-[11px] text-slate-400 max-w-xs">
                    Synchronizing live Retell voice stream with D-ID Expressive V4 lip-sync.
                  </p>
                </div>
              )
            )}

            <div className="absolute bottom-2.5 left-2.5 flex items-center gap-2 rounded-lg bg-slate-950/75 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
              <span
                className={`h-2 w-2 rounded-full ${
                  aiSpeaking || audioLevel > 0.01 ? "bg-sky-400 animate-pulse" : "bg-emerald-400"
                }`}
              />
              <span>{aiSpeaking ? "Lip-Sync Active" : "Avatar Synced"}</span>
            </div>
          </div>
        </section>

        {/* Column 2: Candidate Live Video */}
        <section className="flex h-[440px] lg:h-[540px] flex-col rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-[#0f172a]">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#0E8A85]/15 text-[#4FB3AD] text-xs font-bold">
                2
              </span>
              <div className="truncate">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white leading-tight truncate">
                  Candidate Video
                </h2>
                <p className="text-[10px] text-slate-400 truncate">
                  {session?.candidateName || user?.full_name || "You"}
                </p>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold shrink-0 ${
                micMuted
                  ? "bg-amber-500/15 text-amber-500"
                  : "bg-emerald-500/15 text-emerald-500"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  micMuted ? "bg-amber-500" : "bg-emerald-500 animate-pulse"
                }`}
              />
              {micMuted ? "Mic Muted" : "Mic Live"}
            </span>
          </div>

          <div className="relative mt-3 flex-1 rounded-xl overflow-hidden bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              onLoadedMetadata={() => videoRef.current?.play().catch(() => {})}
              className="h-full w-full object-cover scale-x-[-1]"
            />

            {!cameraActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950 text-center p-6 space-y-2">
                <div className="flex h-14 w-14 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-sm font-bold text-slate-300">
                  CAM
                </div>
                <div className="text-xs font-semibold text-slate-200">Camera Off</div>
                <p className="text-[11px] text-slate-400 max-w-[200px]">
                  {cameraError || "Enable your camera to display your live video feed."}
                </p>
              </div>
            )}

            <div className="absolute bottom-2.5 left-2.5 flex items-center gap-2 rounded-lg bg-slate-950/75 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
              <span className={`h-2 w-2 rounded-full ${cameraActive ? "bg-emerald-400" : "bg-amber-400"}`} />
              <span>{cameraActive ? "Camera Active" : "Camera Unavailable"}</span>
            </div>
          </div>
        </section>

        {/* Column 3: Live Retell AI Chat / Transcript */}
        <section className="flex h-[440px] lg:h-[540px] flex-col rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-[#0f172a]">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 text-xs font-bold">
                3
              </span>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">
                  Live Chat
                </h2>
                <p className="text-[10px] text-slate-400">Retell AI Real-Time Transcript</p>
              </div>
            </div>
            <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {chatMessages.length} turns
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-3 py-3 pr-1 my-1 custom-table-scrollbar">
            {chatMessages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center p-6 text-xs text-slate-400 space-y-2">
                <p className="font-medium text-slate-500 dark:text-slate-300">
                  Live Retell AI conversation will stream here in real time.
                </p>
                <p className="text-[11px]">
                  Speak naturally into your microphone when the interviewer greets you.
                </p>
              </div>
            ) : (
              chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.sender === "ai" ? "items-start" : "items-end"}`}
                >
                  <div className="mb-1 flex items-center gap-1.5 px-1 text-[10px] text-slate-400">
                    <span>{msg.sender === "ai" ? "Retell Interviewer" : "You"}</span>
                    {msg.timestamp && (
                      <>
                        <span>•</span>
                        <span>{msg.timestamp}</span>
                      </>
                    )}
                  </div>
                  <div
                    className={`p-3 rounded-2xl max-w-[92%] text-xs leading-relaxed ${
                      msg.sender === "ai"
                        ? "bg-sky-50 dark:bg-sky-950/40 text-sky-900 dark:text-sky-200 border border-sky-200 dark:border-sky-800/60 rounded-tl-xs"
                        : "bg-sky-700 text-white rounded-tr-xs shadow-sm"
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))
            )}
            <div ref={chatBottomRef} />
          </div>

          <div className="border-t border-slate-100 pt-2.5 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Voice mode active (Retell AI)</span>
            <span className={micMuted ? "text-amber-400 font-medium" : "text-emerald-400 font-medium"}>
              {micMuted ? "Mic muted" : "Listening"}
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
