"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { authenticatedFetch, getStoredUser } from "@/lib/auth";

type Question = { id: string; order: number; text: string; topic?: string };

type Session = {
  applicationId: string;
  jobTitle: string;
  company: string;
  workMode?: string;
  location?: string;
  candidateName?: string;
  interviewDuration?: string;
  durationMinutes?: number;
  totalSeconds?: number;
  questionDurationSeconds?: number;
  targetQuestionCount?: number;
  conversational?: boolean;
  openingMessage?: string;
  topics?: string[];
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
    turnType?: string;
  }>;
};

type ChatMessage = {
  id: string;
  sender: "ai" | "candidate";
  text: string;
  timestamp: string;
  isQuestion?: boolean;
  questionOrder?: number;
  turnType?: string;
};

type SpeechRecognitionResultEvent = {
  resultIndex?: number;
  results: ArrayLike<{ [index: number]: { transcript: string }; isFinal?: boolean }>;
};

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onstart: (() => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  webkitAudioContext?: typeof AudioContext;
};

function nowTimeStr() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatTimer(seconds: number) {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

/** Local fallback if network/mock demo mode cannot reach /interview/turn/ */
export default function InterviewRoomPage() {
  const { id } = useParams<{ id: string }>();

  const [candidateFallbackName, setCandidateFallbackName] = useState("Candidate");
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [interviewStarted, setInterviewStarted] = useState(false);
  const [interviewCompleted, setInterviewCompleted] = useState(false);
  const [evaluatingResults, setEvaluatingResults] = useState(false);

  // Timers
  const [timeLeft, setTimeLeft] = useState(300);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const [questionSecondsLeft, setQuestionSecondsLeft] = useState(60);
  const questionTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Conversational state
  const [currentTopicIndex, setCurrentTopicIndex] = useState(0);
  const [currentTopicLabel, setCurrentTopicLabel] = useState("Introduction & Motivation");
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [turnError, setTurnError] = useState("");
  const [candidateSpeaking, setCandidateSpeaking] = useState(false);
  const [currentAnswer, setCurrentAnswer] = useState("");
  const [liveTranscript, setLiveTranscript] = useState("");
  const [captionsEnabled, setCaptionsEnabled] = useState(true);
  const [autoSendEnabled, setAutoSendEnabled] = useState(true);
  const [autoSendCountdown, setAutoSendCountdown] = useState<number | null>(null);

  // Chat messages + refs for async-safe callbacks
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const chatMessagesRef = useRef<ChatMessage[]>([]);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Hardware & media controls
  const [cameraError, setCameraError] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraMuted, setCameraMuted] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [micLevel, setMicLevel] = useState(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const ttsSafetyTimerRef = useRef<NodeJS.Timeout | null>(null);
  const autoSendTimerRef = useRef<NodeJS.Timeout | null>(null);
  const autoSendTickRef = useRef<NodeJS.Timeout | null>(null);

  // Refs synced to latest values for event callbacks
  const isProcessingTurnRef = useRef(false);
  const shouldListenRef = useRef(false);
  const isManualTypingRef = useRef(false);
  const lastSophiaTextRef = useRef("");
  const currentTopicIndexRef = useRef(0);
  const sessionRef = useRef<Session | null>(null);
  const currentAnswerRef = useRef("");
  const liveTranscriptRef = useRef("");
  const micMutedRef = useRef(false);

  useEffect(() => {
    micMutedRef.current = micMuted;
  }, [micMuted]);

  useEffect(() => {
    currentTopicIndexRef.current = currentTopicIndex;
  }, [currentTopicIndex]);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    currentAnswerRef.current = currentAnswer;
  }, [currentAnswer]);

  useEffect(() => {
    liveTranscriptRef.current = liveTranscript;
  }, [liveTranscript]);

  // Auto-scroll chat feed
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, liveTranscript, isThinking]);

  const stopAudioMeter = useCallback(() => {
    if (meterIntervalRef.current) {
      clearInterval(meterIntervalRef.current);
      meterIntervalRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicLevel(0);
  }, []);

  const startAudioMeter = useCallback(
    (stream: MediaStream) => {
      stopAudioMeter();
      try {
        const AudioCtx = window.AudioContext || (window as SpeechWindow).webkitAudioContext;
        if (!AudioCtx || stream.getAudioTracks().length === 0) return;

        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        audioCtxRef.current = ctx;

        meterIntervalRef.current = setInterval(() => {
          const audioTrack = stream.getAudioTracks()[0];
          if (!audioTrack || !audioTrack.enabled) {
            setMicLevel(0);
            return;
          }
          analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const avg = sum / dataArray.length;
          setMicLevel(Math.min(100, Math.round((avg / 64) * 100)));
        }, 80);
      } catch {
        // AudioContext unsupported or blocked; continue gracefully
      }
    },
    [stopAudioMeter]
  );

  // Acquire webcam + microphone stream
  const initMedia = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Camera and microphone APIs are not supported in this browser.");
        return null;
      }

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
      }

      streamRef.current = stream;
      setCameraActive(true);
      setCameraMuted(false);
      setMicMuted(false);
      setCameraError("");
      startAudioMeter(stream);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = stream;
        previewVideoRef.current.play().catch(() => {});
      }

      return stream;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Camera access denied.";
      console.warn("Media init error:", msg);
      setCameraError("Camera and microphone permission is required to join the interview.");
      setCameraActive(false);
      return null;
    }
  }, [startAudioMeter]);

  // Attach video stream whenever view switches or camera unmutes
  useEffect(() => {
    if (!streamRef.current) return;
    if (interviewStarted && videoRef.current && videoRef.current.srcObject !== streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
    if (!interviewStarted && previewVideoRef.current && previewVideoRef.current.srcObject !== streamRef.current) {
      previewVideoRef.current.srcObject = streamRef.current;
      previewVideoRef.current.play().catch(() => {});
    }
  }, [interviewStarted, cameraActive, cameraMuted]);

  // Load interview session
  const loadSession = useCallback(async () => {
    const storedUser = getStoredUser();
    const fallbackName = storedUser?.full_name || "Candidate";

    try {
      setSessionError("");
      const res = await authenticatedFetch(`/api/applications/${id}/interview/session/`);
      setCandidateFallbackName(fallbackName);
      if (res.ok) {
        const data: Session = await res.json();
        setSession(data);
        if (data.totalSeconds) setTimeLeft(data.totalSeconds);
        if (data.topics && data.topics.length > 0) setCurrentTopicLabel(data.topics[0]);

        if (
          data.alreadyCompleted ||
          data.status === "Interview Completed" ||
          (typeof data.overallScore === "number" && data.overallScore > 0)
        ) {
          setInterviewCompleted(true);
          if (Array.isArray(data.savedAnswers) && data.savedAnswers.length > 0) {
            const mappedMessages: ChatMessage[] = data.savedAnswers.map((item, idx) => ({
              id: item.id || item.questionId || `saved-${idx}`,
              sender: item.sender === "ai" ? "ai" : "candidate",
              text: item.text || item.transcript || "",
              timestamp: item.timestamp || item.submittedAt || "",
              isQuestion: item.isQuestion,
              questionOrder: item.questionOrder,
              turnType: item.turnType,
            }));
            chatMessagesRef.current = mappedMessages;
            setChatMessages(mappedMessages);
          }
        }
        return;
      }
      const errorData = await res.json().catch(() => ({}));
      if (errorData?.alreadyCompleted || errorData?.status === "Interview Completed") {
        setSession((prev) => ({ ...(prev || {}), ...errorData, alreadyCompleted: true }));
        setInterviewCompleted(true);
        return;
      }
      setSessionError(
        typeof errorData.detail === "string"
          ? errorData.detail
          : "We couldn't load this interview. Please try again."
      );
    } catch {
      setCandidateFallbackName(fallbackName);
      setSessionError("We couldn't connect to the interview service. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  // Initialize camera preview in the pre-interview green room
  useEffect(() => {
    if (loading || !session || interviewStarted || interviewCompleted) return;
    let cancelled = false;
    void (async () => {
      if (!cancelled) {
        await initMedia();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loading, session, interviewStarted, interviewCompleted, initMedia]);

  // Cleanup everything on unmount
  useEffect(() => {
    return () => {
      shouldListenRef.current = false;
      if (timerRef.current) clearInterval(timerRef.current);
      if (questionTimerRef.current) clearInterval(questionTimerRef.current);
      if (ttsSafetyTimerRef.current) clearTimeout(ttsSafetyTimerRef.current);
      if (autoSendTimerRef.current) clearTimeout(autoSendTimerRef.current);
      if (autoSendTickRef.current) clearInterval(autoSendTickRef.current);
      if (typeof window !== "undefined") window.speechSynthesis?.cancel();
      try {
        recognitionRef.current?.stop();
      } catch {}
      stopAudioMeter();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, [stopAudioMeter]);

  // MediaRecorder segment management
  const startRecording = useCallback(() => {
    if (!streamRef.current) return;
    try {
      if (recorderRef.current && recorderRef.current.state !== "inactive") return;
      recordedChunksRef.current = [];
      const mimeType =
        typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
          ? "video/webm;codecs=vp9,opus"
          : typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("video/webm")
          ? "video/webm"
          : "";
      const recorder = new MediaRecorder(streamRef.current, mimeType ? { mimeType } : undefined);
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };
      recorder.start(1000);
      recorderRef.current = recorder;
    } catch (e) {
      console.warn("MediaRecorder start warning:", e);
    }
  }, []);

  const stopRecording = useCallback((): Blob | null => {
    try {
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
    } catch {}
    recorderRef.current = null;
    if (recordedChunksRef.current.length > 0) {
      const blob = new Blob(recordedChunksRef.current, { type: "video/webm" });
      recordedChunksRef.current = [];
      return blob;
    }
    return null;
  }, []);

  const clearAutoSendTimers = useCallback(() => {
    if (autoSendTimerRef.current) {
      clearTimeout(autoSendTimerRef.current);
      autoSendTimerRef.current = null;
    }
    if (autoSendTickRef.current) {
      clearInterval(autoSendTickRef.current);
      autoSendTickRef.current = null;
    }
    setAutoSendCountdown(null);
  }, []);

  // Speech recognition controls (only active while candidate should speak)
  const stopCandidateListening = useCallback(() => {
    shouldListenRef.current = false;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    setCandidateSpeaking(false);
  }, []);

  const startCandidateListening = useCallback(() => {
    if (micMutedRef.current) {
      setCandidateSpeaking(false);
      return;
    }
    shouldListenRef.current = true;

    const speechConstructor =
      (window as SpeechWindow).SpeechRecognition || (window as SpeechWindow).webkitSpeechRecognition;

    if (!speechConstructor) {
      setCandidateSpeaking(true);
      return;
    }

    try {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.stop();
        } catch {}
      }

      const recognition = new speechConstructor();
      recognition.lang = "en-US";
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = (event: SpeechRecognitionResultEvent) => {
        let interim = "";
        let finalChunk = "";
        const startIdx = typeof event.resultIndex === "number" ? event.resultIndex : 0;

        for (let i = startIdx; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res[0]?.transcript || "";
          if (res.isFinal) {
            finalChunk += text + " ";
          } else {
            interim += text;
          }
        }

        if (finalChunk.trim()) {
          isManualTypingRef.current = false;
          setCurrentAnswer((prev) => `${prev} ${finalChunk.trim()}`.trim());
          setLiveTranscript("");
        } else {
          isManualTypingRef.current = false;
          setLiveTranscript(interim.trim());
        }
      };

      recognition.onstart = () => {
        setCandidateSpeaking(true);
        startRecording();
      };

      recognition.onend = () => {
        // Chrome stops continuous recognition after pauses; restart seamlessly while turn is active
        if (shouldListenRef.current && !micMutedRef.current) {
          setTimeout(() => {
            if (shouldListenRef.current && !micMutedRef.current) {
              try {
                recognition.start();
              } catch {}
            }
          }, 150);
        } else {
          setCandidateSpeaking(false);
        }
      };

      recognition.onerror = () => {
        setCandidateSpeaking(shouldListenRef.current && !micMutedRef.current);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setCandidateSpeaking(true);
    }
  }, [startRecording]);

  // Finish interview & evaluate transcript with Gemini
  const finishInterview = useCallback(
    async (finalChat?: ChatMessage[]) => {
      shouldListenRef.current = false;
      clearAutoSendTimers();
      setInterviewCompleted(true);
      setEvaluatingResults(true);
      window.speechSynthesis?.cancel();
      if (ttsSafetyTimerRef.current) clearTimeout(ttsSafetyTimerRef.current);
      stopCandidateListening();

      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (questionTimerRef.current) {
        clearInterval(questionTimerRef.current);
        questionTimerRef.current = null;
      }

      stopRecording();
      stopAudioMeter();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }

      const transcriptToSend = finalChat || chatMessagesRef.current;

      try {
        const res = await authenticatedFetch(`/api/applications/${id}/interview/`, {
          method: "POST",
          body: JSON.stringify({
            transcript: transcriptToSend,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          const app = data.application;
          const ev = data.evaluation;
          if (app || ev) {
            setSession((prev) =>
              prev
                ? {
                    ...prev,
                    status: app?.status || "Interview Completed",
                    alreadyCompleted: true,
                    overallScore: app?.overallScore ?? app?.overall_score ?? ev?.overall_score,
                    skillsMatchScore:
                      app?.skillsMatchScore ?? app?.skills_match_score ?? ev?.skills_match_score,
                    experienceMatchScore:
                      app?.experienceMatchScore ?? app?.experience_match_score ?? ev?.experience_match_score,
                    educationMatchScore:
                      app?.educationMatchScore ?? app?.education_match_score ?? ev?.education_match_score,
                    recommendation: app?.recommendation ?? ev?.recommendation,
                    eligibility: app?.eligibility ?? ev?.eligibility,
                    aiFeedback: app?.aiFeedback ?? app?.ai_feedback ?? ev?.ai_feedback,
                  }
                : prev
            );
          }
        }
      } catch (e) {
        console.error("Failed to complete interview:", e);
      } finally {
        setEvaluatingResults(false);
      }
    },
    [id, clearAutoSendTimers, stopCandidateListening, stopRecording, stopAudioMeter]
  );

  // Start candidate's answering window + mic listening + 60s topic timer
  const startCandidateAnswerPhase = useCallback(() => {
    setAiSpeaking(false);
    startCandidateListening();
    startRecording();
    isProcessingTurnRef.current = false;

    setQuestionSecondsLeft(60);
    if (questionTimerRef.current) clearInterval(questionTimerRef.current);

    questionTimerRef.current = setInterval(() => {
      setQuestionSecondsLeft((prev) => {
        if (prev <= 1) {
          if (questionTimerRef.current) {
            clearInterval(questionTimerRef.current);
            questionTimerRef.current = null;
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [startCandidateListening, startRecording]);

  // Speak Sophia's response aloud (pausing mic to prevent echo)
  const triggerSophiaPlayback = useCallback(
    (spokenText: string, onComplete?: () => void) => {
      lastSophiaTextRef.current = spokenText;
      clearAutoSendTimers();
      stopCandidateListening();

      if (questionTimerRef.current) {
        clearInterval(questionTimerRef.current);
        questionTimerRef.current = null;
      }
      if (ttsSafetyTimerRef.current) {
        clearTimeout(ttsSafetyTimerRef.current);
        ttsSafetyTimerRef.current = null;
      }

      setCandidateSpeaking(false);
      setAiSpeaking(true);

      let finished = false;
      const finishPlayback = () => {
        if (finished) return;
        finished = true;
        if (ttsSafetyTimerRef.current) {
          clearTimeout(ttsSafetyTimerRef.current);
          ttsSafetyTimerRef.current = null;
        }
        setAiSpeaking(false);
        if (onComplete) {
          onComplete();
        } else {
          startCandidateAnswerPhase();
        }
      };

      if (typeof window === "undefined" || !window.speechSynthesis) {
        finishPlayback();
        return;
      }

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(spokenText);
      utterance.rate = 1.02;
      utterance.pitch = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const naturalVoice =
        voices.find(
          (v) =>
            v.lang.startsWith("en") &&
            (v.name.includes("Aria") ||
              v.name.includes("Jenny") ||
              v.name.includes("Natural") ||
              v.name.includes("Samantha") ||
              v.name.includes("Google US English"))
        ) || voices.find((v) => v.lang.startsWith("en"));
      if (naturalVoice) utterance.voice = naturalVoice;

      utterance.onstart = () => setAiSpeaking(true);
      utterance.onend = finishPlayback;
      utterance.onerror = finishPlayback;
      utteranceRef.current = utterance;

      // Safety timeout in case a browser stalls speechSynthesis.onend
      const wordCount = Math.max(4, spokenText.split(/\s+/).length);
      ttsSafetyTimerRef.current = setTimeout(finishPlayback, Math.min(24000, Math.max(4500, wordCount * 620)));

      window.speechSynthesis.speak(utterance);
    },
    [clearAutoSendTimers, stopCandidateListening, startCandidateAnswerPhase]
  );

  // Interrupt Sophia if candidate wants to reply right away
  const handleInterruptSophia = useCallback(() => {
    if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    if (ttsSafetyTimerRef.current) {
      clearTimeout(ttsSafetyTimerRef.current);
      ttsSafetyTimerRef.current = null;
    }
    startCandidateAnswerPhase();
  }, [startCandidateAnswerPhase]);

  // Send a natural conversational turn to Sophia (handles clarifications, questions, and answers)
  const sendCandidateTurn = useCallback(
    async (overrideText?: string, isTimeoutSkip = false) => {
      const currentSession = sessionRef.current;
      if (!currentSession || isProcessingTurnRef.current || interviewCompleted) return;

      const combinedText = (
        overrideText !== undefined ? overrideText : `${currentAnswerRef.current} ${liveTranscriptRef.current}`
      ).trim();

      if (!combinedText && !isTimeoutSkip) return;

      isProcessingTurnRef.current = true;
      setTurnError("");
      clearAutoSendTimers();
      stopCandidateListening();

      if (questionTimerRef.current) {
        clearInterval(questionTimerRef.current);
        questionTimerRef.current = null;
      }

      const finalUserText = combinedText || "(No answer provided / silence)";
      const topicIdx = currentTopicIndexRef.current;
      const totalTopics = currentSession.targetQuestionCount || 5;
      const msgId = `cand-turn-${Date.now()}`;

      const candidateBubble: ChatMessage = {
        id: msgId,
        sender: "candidate",
        text: finalUserText,
        timestamp: nowTimeStr(),
        questionOrder: topicIdx + 1,
      };

      const historyWithUser = [...chatMessagesRef.current, candidateBubble];
      chatMessagesRef.current = historyWithUser;
      setChatMessages(historyWithUser);
      setCurrentAnswer("");
      setLiveTranscript("");
      isManualTypingRef.current = false;
      setIsThinking(true);

      let turnResult: {
        reply: string;
        turnType: string;
        advanceStage: boolean;
        nextTopicIndex: number;
        shouldComplete: boolean;
        topicLabel: string;
      };

      try {
        const res = await authenticatedFetch(`/api/applications/${id}/interview/turn/`, {
          method: "POST",
          body: JSON.stringify({
            message: finalUserText,
            conversation: historyWithUser,
            topic_index: topicIdx,
            total_topics: totalTopics,
          }),
        });
        if (!res.ok) {
          const errorData = await res.json().catch(() => ({}));
          throw new Error(
            typeof errorData.detail === "string"
              ? errorData.detail
              : "The AI interviewer could not respond. Please try again."
          );
        }
        turnResult = await res.json();
      } catch (error) {
        const restoredHistory = chatMessagesRef.current.filter((message) => message.id !== msgId);
        chatMessagesRef.current = restoredHistory;
        setChatMessages(restoredHistory);
        currentAnswerRef.current = finalUserText;
        setCurrentAnswer(finalUserText);
        setTurnError(
          error instanceof Error
            ? error.message
            : "The AI interviewer could not respond. Please try again."
        );
        setIsThinking(false);
        startCandidateAnswerPhase();
        return;
      }

      // Tag candidate bubble with AI-classified turnType so evaluation ignores clarifications/meta-questions
      const taggedHistory = chatMessagesRef.current.map((m) =>
        m.id === msgId ? { ...m, turnType: turnResult.turnType } : m
      );

      // Upload stage video clip when an actual interview stage is completed
      if (turnResult.advanceStage) {
        const videoBlob = stopRecording();
        const completedQuestionId = `${id}-q${topicIdx + 1}`;
        void (async () => {
          try {
            const formData = new FormData();
            formData.append("question_id", completedQuestionId);
            formData.append("transcript", finalUserText);
            formData.append("media_type", "video");
            if (videoBlob && videoBlob.size > 0) {
              formData.append("recording", videoBlob, `cand_video_${completedQuestionId}.webm`);
            }
            await authenticatedFetch(`/api/applications/${id}/interview/answer/`, {
              method: "POST",
              body: formData,
            });
          } catch {}
        })();

        setCurrentTopicIndex(Math.min(turnResult.nextTopicIndex, totalTopics - 1));
        if (turnResult.topicLabel) {
          setCurrentTopicLabel(turnResult.topicLabel);
        }
      }

      const sophiaBubble: ChatMessage = {
        id: `ai-turn-${Date.now()}`,
        sender: "ai",
        text: turnResult.reply,
        timestamp: nowTimeStr(),
        isQuestion:
          (turnResult.advanceStage || turnResult.turnType === "follow_up") &&
          !turnResult.shouldComplete,
        questionOrder: turnResult.nextTopicIndex + 1,
        turnType: turnResult.turnType,
      };

      const nextHistory = [...taggedHistory, sophiaBubble];
      chatMessagesRef.current = nextHistory;
      setChatMessages(nextHistory);
      setIsThinking(false);

      if (turnResult.shouldComplete) {
        triggerSophiaPlayback(turnResult.reply, () => {
          void finishInterview(chatMessagesRef.current);
        });
      } else {
        triggerSophiaPlayback(turnResult.reply);
      }
    },
    [
      id,
      interviewCompleted,
      clearAutoSendTimers,
      stopCandidateListening,
      stopRecording,
      startCandidateAnswerPhase,
      triggerSophiaPlayback,
      finishInterview,
    ]
  );

  // Hands-free voice auto-send after ~3s of silence when user finishes speaking a phrase
  const canAutoSend =
    interviewStarted &&
    !interviewCompleted &&
    !aiSpeaking &&
    !isThinking &&
    !micMuted &&
    autoSendEnabled &&
    liveTranscript.trim().length === 0 &&
    currentAnswer.trim().length > 0;

  useEffect(() => {
    if (autoSendTimerRef.current) {
      clearTimeout(autoSendTimerRef.current);
      autoSendTimerRef.current = null;
    }
    if (autoSendTickRef.current) {
      clearInterval(autoSendTickRef.current);
      autoSendTickRef.current = null;
    }

    if (!canAutoSend || isManualTypingRef.current) {
      return;
    }

    let remaining = 3;
    autoSendTickRef.current = setInterval(() => {
      remaining = Math.max(1, remaining - 1);
      setAutoSendCountdown(remaining);
    }, 1000);

    autoSendTimerRef.current = setTimeout(() => {
      clearAutoSendTimers();
      void sendCandidateTurn();
    }, 3000);

    return () => {
      if (autoSendTimerRef.current) {
        clearTimeout(autoSendTimerRef.current);
        autoSendTimerRef.current = null;
      }
      if (autoSendTickRef.current) {
        clearInterval(autoSendTickRef.current);
        autoSendTickRef.current = null;
      }
    };
  }, [canAutoSend, currentAnswer, clearAutoSendTimers, sendCandidateTurn]);

  // Overall session countdown timer
  useEffect(() => {
    if (!interviewStarted || interviewCompleted) return;

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          timerRef.current = null;
          void finishInterview();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [interviewStarted, interviewCompleted, finishInterview]);

  // Topic timeout handler (if user sits silently for 60s, nudge/advance)
  useEffect(() => {
    if (
      questionSecondsLeft === 0 &&
      interviewStarted &&
      !interviewCompleted &&
      !aiSpeaking &&
      !isThinking &&
      !isProcessingTurnRef.current
    ) {
      void sendCandidateTurn(undefined, true);
    }
  }, [questionSecondsLeft, interviewStarted, interviewCompleted, aiSpeaking, isThinking, sendCandidateTurn]);

  // Toggle mic hardware track
  const toggleMic = useCallback(() => {
    const stream = streamRef.current;
    const nextMuted = !micMutedRef.current;
    micMutedRef.current = nextMuted;
    if (stream) {
      stream.getAudioTracks().forEach((t) => {
        t.enabled = !nextMuted;
      });
    }
    setMicMuted(nextMuted);
    if (nextMuted) {
      clearAutoSendTimers();
      stopCandidateListening();
    } else if (interviewStarted && !aiSpeaking && !isThinking) {
      startCandidateListening();
    }
  }, [interviewStarted, aiSpeaking, isThinking, clearAutoSendTimers, stopCandidateListening, startCandidateListening]);

  // Toggle camera hardware track
  const toggleCamera = useCallback(() => {
    const stream = streamRef.current;
    const nextMuted = !cameraMuted;
    if (stream) {
      stream.getVideoTracks().forEach((t) => {
        t.enabled = !nextMuted;
      });
    }
    setCameraMuted(nextMuted);
  }, [cameraMuted]);

  // Start live call from green room
  const handleStartInterview = async () => {
    if (session?.alreadyCompleted || session?.status === "Interview Completed" || interviewCompleted) {
      setInterviewCompleted(true);
      return;
    }

    const stream = streamRef.current || (await initMedia());
    setInterviewStarted(true);
    setCurrentTopicIndex(0);

    const openingText =
      session?.openingMessage ||
      session?.questions?.[0]?.text ||
      `Hi, I'm Sophia, your AI interviewer. Thanks for joining today! Could you introduce yourself and share what interests you about this ${session?.jobTitle || "role"}?`;

    const initialMessages: ChatMessage[] = [
      {
        id: "ai-msg-q1",
        sender: "ai",
        text: openingText,
        timestamp: nowTimeStr(),
        isQuestion: true,
        questionOrder: 1,
        turnType: "opening",
      },
    ];
    chatMessagesRef.current = initialMessages;
    setChatMessages(initialMessages);

    setTimeout(() => {
      if (videoRef.current && (stream || streamRef.current)) {
        videoRef.current.srcObject = stream || streamRef.current;
        videoRef.current.play().catch(() => {});
      }
      triggerSophiaPlayback(openingText);
    }, 350);
  };

  // =========================================================================
  // 1. LOADING SCREEN
  // =========================================================================
  if (loading) {
    return (
      <div className="min-h-screen bg-[#090d16] flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3.5 text-center">
          <div className="w-9 h-9 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-medium text-slate-400 tracking-wide">Connecting to interview room...</p>
        </div>
      </div>
    );
  }

  if (sessionError) {
    return (
      <div className="min-h-screen bg-[#090d16] text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0f1626] p-8 text-center shadow-2xl shadow-sky-950/30">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/20 bg-amber-400/10 text-amber-300">
            <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3m0 4h.01M10.3 3.86L1.82 18a2 2 0 001.7 3h16.96a2 2 0 001.7-3L13.7 3.86a2 2 0 00-3.4 0z" />
            </svg>
          </div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-300">
            Interview room
          </p>
          <h1 className="text-xl font-semibold text-white">We couldn&apos;t connect just yet</h1>
          <p role="alert" className="mt-3 text-sm leading-6 text-slate-400">
            {sessionError}
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void loadSession();
              }}
              className="flex-1 rounded-xl bg-sky-400 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-sky-300"
            >
              Try again
            </button>
            <Link
              href={`/candidate/applications/${id}`}
              className="flex-1 rounded-xl border border-white/10 px-4 py-3 text-sm font-medium text-slate-300 transition hover:bg-white/5"
            >
              Back to application
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. PRE-INTERVIEW GREEN ROOM (Google Meet / Zoom Lobby Style)
  // =========================================================================
  if (!interviewStarted && !interviewCompleted) {
    const durationMinutes = session?.durationMinutes || 5;
    const totalStages = session?.targetQuestionCount || 5;

    return (
      <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col">
        {/* Minimal top bar */}
        <header className="px-6 py-4 flex items-center justify-between border-b border-white/[0.06]">
          <Link
            href={`/candidate/applications/${id}`}
            className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-white transition"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            <span>Back to application</span>
          </Link>
          <span className="text-xs text-slate-400 font-medium">
            {session?.company || "Hiring Team"}
          </span>
        </header>

        <div className="flex-1 flex items-center justify-center px-4 py-8">
          <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left: Camera & Audio Check Tile */}
            <div className="lg:col-span-7 space-y-3">
              <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-[#111829] border border-white/[0.08] shadow-2xl flex items-center justify-center">
                <video
                  ref={previewVideoRef}
                  autoPlay
                  playsInline
                  muted
                  onLoadedMetadata={() => previewVideoRef.current?.play().catch(() => {})}
                  className={`w-full h-full object-cover -scale-x-100 ${
                    cameraActive && !cameraMuted ? "block" : "hidden"
                  }`}
                />

                {(!cameraActive || cameraMuted) && (
                  <div className="flex flex-col items-center justify-center text-center p-6 space-y-3">
                    <div className="w-16 h-16 rounded-full bg-slate-800 border border-white/10 text-slate-200 flex items-center justify-center text-xl font-semibold">
                      {(session?.candidateName || candidateFallbackName)[0]?.toUpperCase() || "C"}
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-white">
                        {cameraMuted ? "Camera is turned off" : "Camera access needed"}
                      </p>
                      <p className="text-xs text-slate-400 max-w-xs">
                        {cameraError || "Allow camera and microphone permissions to preview your video before joining."}
                      </p>
                    </div>
                    {!cameraActive && (
                      <button
                        type="button"
                        onClick={() => void initMedia()}
                        className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold transition cursor-pointer"
                      >
                        Allow camera &amp; microphone
                      </button>
                    )}
                  </div>
                )}

                {/* Bottom hardware controls overlay */}
                <div className="absolute bottom-3.5 left-3.5 right-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/60 backdrop-blur-md border border-white/10">
                    <div className="flex items-end gap-0.5 h-3.5">
                      {[0.25, 0.5, 0.8, 0.45].map((scale, idx) => (
                        <span
                          key={idx}
                          className={`w-1 rounded-full transition-all duration-100 ${
                            micMuted ? "bg-rose-400/60" : "bg-emerald-400"
                          }`}
                          style={{
                            height: micMuted ? "4px" : `${Math.max(4, Math.round((micLevel / 100) * 14 * scale + 3))}px`,
                          }}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] font-medium text-slate-200">
                      {micMuted ? "Mic muted" : cameraActive ? "Mic active" : "Checking mic"}
                    </span>
                  </div>

                  {cameraActive && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={toggleMic}
                        aria-label={micMuted ? "Unmute microphone" : "Mute microphone"}
                        className={`w-9 h-9 rounded-full flex items-center justify-center border transition cursor-pointer backdrop-blur-md ${
                          micMuted
                            ? "bg-rose-500/90 border-rose-400 text-white"
                            : "bg-black/60 border-white/15 text-white hover:bg-black/80"
                        }`}
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          {micMuted ? (
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 19L5 5m7-2a3 3 0 00-3 3v4m6 0V6a3 3 0 00-.78-2.02M19 10v2a7 7 0 01-1.41 4.2M12 19v3m-4 0h8M5 10v2a7 7 0 0010.75 5.9" />
                          ) : (
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3zm7 9v2a7 7 0 01-14 0v-2m7 9v3m-4 0h8" />
                          )}
                        </svg>
                      </button>

                      <button
                        type="button"
                        onClick={toggleCamera}
                        aria-label={cameraMuted ? "Turn on camera" : "Turn off camera"}
                        className={`w-9 h-9 rounded-full flex items-center justify-center border transition cursor-pointer backdrop-blur-md ${
                          cameraMuted
                            ? "bg-rose-500/90 border-rose-400 text-white"
                            : "bg-black/60 border-white/15 text-white hover:bg-black/80"
                        }`}
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          {cameraMuted ? (
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 8h6m4 10H5a2 2 0 01-2-2V8c0-.55.22-1.05.58-1.41" />
                          ) : (
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                          )}
                        </svg>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Ready to Join Details */}
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-sky-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span>Sophia · AI Interviewer is ready in the room</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  {session?.jobTitle || "Software Engineer"}
                </h1>
                <p className="text-sm text-slate-400">
                  {session?.company || "BRDigitech"}
                  {session?.workMode ? ` · ${session.workMode}` : ""}
                  {` · ~${durationMinutes} min conversation`}
                </p>
              </div>

              <div className="space-y-3 border-t border-b border-white/[0.08] py-5 text-xs text-slate-300 leading-relaxed">
                <div className="flex items-start gap-3">
                  <svg className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                  <p>
                    <span className="font-semibold text-white">Natural two-way conversation:</span> Sophia adapts across {totalStages} focus areas. You can ask for clarification or ask questions about the role anytime.
                  </p>
                </div>

                <div className="flex items-start gap-3">
                  <svg className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3zm7 9v2a7 7 0 01-14 0v-2m7 9v3" />
                  </svg>
                  <p>
                    <span className="font-semibold text-white">Speak naturally or type:</span> Pause briefly after speaking and your reply sends automatically, or use the chat box anytime.
                  </p>
                </div>

                <div className="flex items-start gap-3">
                  <svg className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  <p>
                    <span className="font-semibold text-white">Single-session interview:</span> Once completed and submitted, the session is finalized for recruiter review.
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleStartInterview}
                  className="w-full py-3.5 px-6 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition cursor-pointer shadow-lg shadow-sky-500/20 active:scale-[0.99]"
                >
                  Join Interview Now
                </button>
                <p className="text-[11px] text-slate-500 text-center">
                  Audio and video responses are recorded securely for hiring evaluation.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3. INTERVIEW EVALUATION COMPLETED SCREEN
  // =========================================================================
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
      <div className="min-h-screen bg-[#090d16] text-slate-100 py-10 px-4">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Top Completion Banner */}
          <div
            className={`rounded-2xl border p-6 sm:p-8 bg-[#0f1626] shadow-xl ${
              isUnsuccessful
                ? "border-amber-500/35"
                : isPassing
                ? "border-emerald-500/35"
                : "border-sky-500/35"
            }`}
          >
            <div className="flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
              <div
                className={`w-16 h-16 rounded-2xl flex items-center justify-center shrink-0 border ${
                  isUnsuccessful
                    ? "bg-amber-500/15 border-amber-500/30 text-amber-400"
                    : isPassing
                    ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
                    : "bg-sky-500/15 border-sky-500/30 text-sky-400"
                }`}
              >
                {isUnsuccessful ? (
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                ) : (
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </div>

              <div className="flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${
                      isUnsuccessful
                        ? "bg-amber-500/10 border-amber-500/30 text-amber-400"
                        : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                    }`}
                  >
                    Interview Finalized &amp; Locked
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${
                      isUnsuccessful
                        ? "bg-rose-500/10 border-rose-500/30 text-rose-400"
                        : "bg-sky-500/10 border-sky-500/30 text-sky-300"
                    }`}
                  >
                    {recommendation}
                  </span>
                </div>

                <h1 className="text-2xl font-bold text-white">
                  {isUnsuccessful ? "Interview Evaluation Completed" : "Interview Successfully Completed"}
                </h1>
                <p className="text-xs text-slate-400">
                  Position: <span className="font-semibold text-slate-200">{session?.jobTitle || "Software Engineer"}</span> at{" "}
                  <span className="font-semibold text-slate-200">{session?.company || "BRDigitech"}</span>
                </p>
              </div>

              <div className="text-center sm:text-right shrink-0">
                <div
                  className={`text-4xl font-bold font-mono tracking-tight ${
                    isUnsuccessful ? "text-amber-400" : isPassing ? "text-emerald-400" : "text-sky-400"
                  }`}
                >
                  {evaluatingResults ? "..." : `${overallScore}%`}
                </div>
                <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mt-0.5">
                  Overall Evaluation Score
                </div>
              </div>
            </div>

            <div className="mt-5 pt-3.5 border-t border-white/[0.07] text-[11px] text-slate-400">
              {isUnsuccessful
                ? "Evaluation was generated from your interview responses. Per hiring policy, completed sessions cannot be retaken."
                : "Your responses have been evaluated and archived for the hiring team. Per hiring policy, completed sessions cannot be retaken."}
            </div>
          </div>

          {/* 2-Column Grid: Breakdown & AI Interview Feedback */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-white/[0.08] bg-[#0f1626] p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Evaluation Breakdown</h3>
                <span className="text-[11px] text-slate-400">Automated Assessment</span>
              </div>

              <div className="space-y-4">
                {[
                  { label: "Overall Interview Score", val: overallScore, tone: overallScore < 50 ? "amber" : "emerald" },
                  { label: "Technical Depth & Skills", val: skillsMatch, tone: skillsMatch < 50 ? "amber" : "emerald" },
                  { label: "Articulation & Experience", val: expMatch, tone: expMatch < 50 ? "amber" : "sky" },
                  { label: "Education & Qualifications", val: eduMatch, tone: "emerald" },
                ].map((metric) => (
                  <div key={metric.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span className="text-slate-300">{metric.label}</span>
                      <span
                        className={`font-mono font-semibold ${
                          metric.tone === "amber"
                            ? "text-amber-400"
                            : metric.tone === "sky"
                            ? "text-sky-400"
                            : "text-emerald-400"
                        }`}
                      >
                        {metric.val}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${
                          metric.tone === "amber"
                            ? "bg-amber-500"
                            : metric.tone === "sky"
                            ? "bg-sky-500"
                            : "bg-emerald-500"
                        }`}
                        style={{ width: `${Math.max(4, metric.val)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0f1626] p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full overflow-hidden ring-1 ring-white/20 shrink-0">
                    <div className="w-full h-full rounded-full bg-gradient-to-br from-sky-400 via-indigo-500 to-violet-600 flex items-center justify-center text-white text-lg font-semibold">
                      S
                    </div>
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-white">Sophia · AI Interviewer</h4>
                    <p className="text-[11px] text-slate-400">Your conversational interview assistant</p>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#131c31] border border-white/[0.06] text-xs text-slate-300 leading-relaxed">
                  &ldquo;{session?.aiFeedback || "Candidate interview evaluation completed."}&rdquo;
                </div>
              </div>

              <div className="pt-2 flex items-center gap-3">
                <Link
                  href={`/candidate/applications/${id}`}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold text-center transition"
                >
                  Back to Application Details
                </Link>
                <Link
                  href="/candidate/applications"
                  className="py-2.5 px-4 rounded-xl border border-white/15 text-slate-300 hover:bg-white/5 text-xs font-medium text-center transition"
                >
                  My Applications
                </Link>
              </div>
            </div>
          </div>

          {/* Interview Transcript */}
          {chatMessages.length > 0 && (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0f1626] p-6 space-y-4">
              <h3 className="text-sm font-semibold text-white">Conversation Transcript</h3>
              <div className="space-y-3 max-h-[360px] overflow-y-auto pr-2">
                {chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-3.5 rounded-xl text-xs leading-relaxed ${
                      msg.sender === "ai"
                        ? "bg-[#131c31] text-slate-200 border border-white/[0.06]"
                        : "bg-sky-500/10 text-sky-100 border border-sky-500/20"
                    }`}
                  >
                    <div className="font-semibold text-[10px] text-slate-400 mb-1 flex items-center justify-between">
                      <span>{msg.sender === "ai" ? "Sophia · AI Interviewer" : "You"}</span>
                      <span>{msg.timestamp}</span>
                    </div>
                    <div>{msg.text}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 4. LIVE VIDEO CALL ROOM (Authentic 1-on-1 Conferencing Experience)
  // =========================================================================
  const totalStages = session?.targetQuestionCount || 5;
  const candidateDisplayName = session?.candidateName || candidateFallbackName;
  const lastSophiaMsg =
    [...chatMessages].reverse().find((m) => m.sender === "ai")?.text ||
    session?.openingMessage ||
    "";
  const displayedAutoSendCountdown = canAutoSend ? (autoSendCountdown ?? 3) : null;

  return (
    <div className="h-screen w-full bg-[#090d16] text-slate-100 flex flex-col overflow-hidden">
      {/* Top Call Bar */}
      <header className="h-14 px-4 sm:px-6 border-b border-white/[0.07] bg-[#0c1220]/90 flex items-center justify-between gap-4 shrink-0">
        {/* Left: Role & Recording Indicator */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-500/15 border border-rose-500/30 text-rose-400 text-[10px] font-semibold tracking-wider shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
            <span>REC</span>
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-semibold text-white truncate">
              {session?.jobTitle || "Software Engineer"}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {session?.company || "BRDigitech"}
            </div>
          </div>
        </div>

        {/* Center: Natural Stage Progress + Session Timer */}
        <div className="hidden md:flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.07]">
            <div className="flex items-center gap-1">
              {Array.from({ length: totalStages }).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    idx < currentTopicIndex
                      ? "w-4 bg-emerald-400"
                      : idx === currentTopicIndex
                      ? "w-6 bg-sky-400"
                      : "w-2.5 bg-slate-700"
                  }`}
                />
              ))}
            </div>
            <span className="text-[11px] text-slate-300 font-medium pl-1">
              {currentTopicLabel}
            </span>
          </div>

          <div
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-mono font-semibold tabular-nums ${
              timeLeft <= 60
                ? "bg-rose-500/15 border-rose-500/35 text-rose-400"
                : "bg-white/[0.04] border-white/[0.07] text-slate-200"
            }`}
          >
            <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            <span>{formatTimer(timeLeft)}</span>
          </div>
        </div>

        {/* Right: Mobile timer + End Call */}
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="md:hidden text-xs font-mono font-semibold text-slate-300 tabular-nums">
            {formatTimer(timeLeft)}
          </span>
          <button
            type="button"
            onClick={() => void finishInterview()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500 text-rose-400 hover:text-white border border-rose-500/30 text-xs font-semibold transition cursor-pointer"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16 8l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2M5 3a2 2 0 00-2 2v1c0 8.284 6.716 15 15 15h1a2 2 0 002-2v-3.28a1 1 0 00-.684-.948l-4.493-1.498a1 1 0 00-1.21.502l-1.13 2.257a11.042 11.042 0 01-5.516-5.517l2.257-1.128a1 1 0 00.502-1.21L9.228 3.683A1 1 0 008.279 3H5z" />
            </svg>
            <span>End Call</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 p-4">
        {/* LEFT/CENTER: 1-on-1 Video Stage + Bottom Call Dock */}
        <div className="lg:col-span-8 flex flex-col gap-3 min-h-0">
          {/* 2-Participant Video Grid */}
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* Tile 1: Sophia (AI Interviewer) */}
            <div
              className={`relative rounded-2xl overflow-hidden bg-[#10182b] border transition-all duration-300 flex flex-col justify-between min-h-[240px] ${
                aiSpeaking
                  ? "border-sky-400/70 shadow-[0_0_0_1px_rgba(56,189,248,0.25)]"
                  : "border-white/[0.08]"
              }`}
            >
              <div className="absolute inset-0 overflow-hidden bg-[radial-gradient(ellipse_at_50%_38%,rgba(56,189,248,0.2),transparent_42%),linear-gradient(145deg,#111b31,#10182b_56%,#090d16)]">
                <div className="absolute inset-0 opacity-30 bg-[linear-gradient(rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:32px_32px]" />
                <div className={`absolute left-1/2 top-[43%] -translate-x-1/2 -translate-y-1/2 w-36 h-36 rounded-full border border-sky-200/20 bg-gradient-to-br from-sky-400/20 via-indigo-500/20 to-violet-500/25 shadow-[0_0_80px_rgba(56,189,248,0.18)] flex items-center justify-center transition-transform duration-500 ${aiSpeaking ? "scale-105" : "scale-100"}`}>
                  <div className={`absolute inset-3 rounded-full border border-sky-100/20 ${aiSpeaking ? "animate-ping" : ""}`} />
                  <div className="w-20 h-20 rounded-full bg-gradient-to-br from-sky-300 via-indigo-400 to-violet-500 shadow-lg shadow-sky-500/20 flex items-center justify-center text-3xl font-semibold text-white">
                    S
                  </div>
                </div>
              </div>

              {/* Top row: Status pill */}
              <div className="relative z-10 p-3.5 flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-lg bg-black/50 backdrop-blur-md border border-white/10 text-[11px] font-medium text-slate-200">
                  Interviewer
                </span>

                <div
                  className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg backdrop-blur-md border text-[11px] font-medium ${
                    aiSpeaking
                      ? "bg-sky-500/20 border-sky-400/40 text-sky-300"
                      : isThinking
                      ? "bg-amber-500/20 border-amber-400/40 text-amber-300"
                      : "bg-black/50 border-white/10 text-emerald-300"
                  }`}
                >
                  {aiSpeaking ? (
                    <>
                      <span className="flex items-end gap-0.5 h-3">
                        <span className="w-0.5 h-2 bg-sky-400 rounded-full animate-pulse" />
                        <span className="w-0.5 h-3 bg-sky-300 rounded-full animate-pulse [animation-delay:120ms]" />
                        <span className="w-0.5 h-1.5 bg-sky-400 rounded-full animate-pulse [animation-delay:240ms]" />
                      </span>
                      <span>Speaking</span>
                    </>
                  ) : isThinking ? (
                    <>
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
                      <span>Thinking...</span>
                    </>
                  ) : (
                    <>
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      <span>Listening</span>
                    </>
                  )}
                </div>
              </div>

              {/* Bottom row: Live Subtitles + Nameplate */}
              <div className="relative z-10 p-3.5 space-y-2.5">
                {captionsEnabled && lastSophiaMsg && (
                  <div className="px-3.5 py-2.5 rounded-xl bg-black/65 backdrop-blur-md border border-white/10 text-xs text-slate-100 leading-relaxed line-clamp-4">
                    {lastSophiaMsg}
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-white">Sophia · AI Interviewer</div>
                    <div className="text-[11px] text-slate-300/80">Your conversational interview assistant</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Tile 2: Candidate Live Camera Feed */}
            <div
              className={`relative rounded-2xl overflow-hidden bg-[#0e1526] border transition-all duration-200 flex flex-col justify-between min-h-[240px] ${
                !micMuted && micLevel > 18
                  ? "border-emerald-400/70 shadow-[0_0_0_1px_rgba(52,211,153,0.25)]"
                  : "border-white/[0.08]"
              }`}
            >
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                onLoadedMetadata={() => videoRef.current?.play().catch(() => {})}
                className={`absolute inset-0 w-full h-full object-cover -scale-x-100 ${
                  cameraActive && !cameraMuted ? "block" : "hidden"
                }`}
              />

              {(!cameraActive || cameraMuted || cameraError) && (
                <div className="absolute inset-0 bg-[#0d1424] flex flex-col items-center justify-center p-4 text-center space-y-2.5">
                  <div className="w-16 h-16 rounded-full bg-slate-800 border border-white/10 text-slate-200 flex items-center justify-center text-xl font-semibold">
                    {candidateDisplayName[0]?.toUpperCase() || "Y"}
                  </div>
                  <div className="text-xs font-medium text-slate-300">
                    {cameraMuted ? "Camera paused" : "Camera unavailable"}
                  </div>
                  {!cameraActive && (
                    <button
                      type="button"
                      onClick={() => void initMedia()}
                      className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-semibold transition cursor-pointer"
                    >
                      Enable Camera
                    </button>
                  )}
                </div>
              )}

              <div className="relative z-10 p-3.5 flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-lg bg-black/50 backdrop-blur-md border border-white/10 text-[11px] font-medium text-slate-200">
                  You
                </span>

                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg backdrop-blur-md border text-[11px] font-medium ${
                    micMuted
                      ? "bg-rose-500/20 border-rose-400/40 text-rose-300"
                      : "bg-black/50 border-white/10 text-emerald-300"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      micMuted ? "bg-rose-400" : candidateSpeaking ? "bg-emerald-400 animate-pulse" : "bg-slate-400"
                    }`}
                  />
                  <span>{micMuted ? "Muted" : aiSpeaking ? "Mic standby" : "Mic live"}</span>
                </span>
              </div>

              <div className="relative z-10 p-3.5 flex items-end justify-between bg-gradient-to-t from-black/75 via-black/25 to-transparent">
                <div>
                  <div className="text-xs font-semibold text-white">{candidateDisplayName}</div>
                  <div className="text-[11px] text-slate-300/80">Candidate</div>
                </div>

                {/* Live Microphone Waveform Meter */}
                <div className="flex items-end gap-1 h-4 px-2.5 py-1 rounded-lg bg-black/45 backdrop-blur-md border border-white/10">
                  {[0.3, 0.7, 1.0, 0.6, 0.4].map((scale, i) => (
                    <span
                      key={i}
                      className={`w-1 rounded-full transition-all duration-75 ${
                        micMuted ? "bg-rose-400/60" : "bg-emerald-400"
                      }`}
                      style={{
                        height: micMuted ? "3px" : `${Math.max(3, Math.round((micLevel / 100) * 14 * scale + 2))}px`,
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Floating Call Control Dock */}
          <div className="flex items-center justify-center shrink-0">
            <div className="inline-flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-2xl bg-[#0f1626] border border-white/[0.08] shadow-xl">
              {/* Mic Toggle */}
              <button
                type="button"
                onClick={toggleMic}
                title={micMuted ? "Unmute microphone" : "Mute microphone"}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
                  micMuted
                    ? "bg-rose-500/20 text-rose-300 border border-rose-500/35 hover:bg-rose-500/30"
                    : "bg-white/[0.06] text-slate-200 border border-white/[0.06] hover:bg-white/[0.1]"
                }`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  {micMuted ? (
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 19L5 5m7-2a3 3 0 00-3 3v4m6 0V6a3 3 0 00-.78-2.02M19 10v2a7 7 0 01-1.41 4.2M12 19v3m-4 0h8M5 10v2a7 7 0 0010.75 5.9" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3zm7 9v2a7 7 0 01-14 0v-2m7 9v3m-4 0h8" />
                  )}
                </svg>
                <span>{micMuted ? "Unmute" : "Mute"}</span>
              </button>

              {/* Camera Toggle */}
              <button
                type="button"
                onClick={toggleCamera}
                title={cameraMuted ? "Turn camera on" : "Turn camera off"}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
                  cameraMuted
                    ? "bg-rose-500/20 text-rose-300 border border-rose-500/35 hover:bg-rose-500/30"
                    : "bg-white/[0.06] text-slate-200 border border-white/[0.06] hover:bg-white/[0.1]"
                }`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  {cameraMuted ? (
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 8h6m4 10H5a2 2 0 01-2-2V8c0-.55.22-1.05.58-1.41" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  )}
                </svg>
                <span>{cameraMuted ? "Start Video" : "Stop Video"}</span>
              </button>

              {/* Captions Toggle */}
              <button
                type="button"
                onClick={() => setCaptionsEnabled((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer border ${
                  captionsEnabled
                    ? "bg-sky-500/15 text-sky-300 border-sky-500/30"
                    : "bg-white/[0.04] text-slate-400 border-white/[0.06] hover:text-slate-200"
                }`}
              >
                <span>CC</span>
              </button>

              {/* Hands-Free Voice Auto-Send Toggle */}
              <button
                type="button"
                onClick={() => setAutoSendEnabled((v) => !v)}
                title="Automatically send your voice reply when you pause speaking"
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer border ${
                  autoSendEnabled
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                    : "bg-white/[0.04] text-slate-400 border-white/[0.06] hover:text-slate-200"
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${autoSendEnabled ? "bg-emerald-400" : "bg-slate-500"}`} />
                <span>Hands-free</span>
              </button>

              {/* Interrupt or Replay */}
              {aiSpeaking ? (
                <button
                  type="button"
                  onClick={handleInterruptSophia}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-400/35 text-xs font-medium transition cursor-pointer"
                >
                  <span>Speak Now</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!lastSophiaMsg || isThinking}
                  onClick={() => {
                    if (lastSophiaMsg) triggerSophiaPlayback(lastSophiaMsg);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 border border-white/[0.06] text-xs font-medium transition cursor-pointer disabled:opacity-40"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                  </svg>
                  <span>Replay</span>
                </button>
              )}

              {/* Skip Topic */}
              <button
                type="button"
                disabled={aiSpeaking || isThinking}
                onClick={() => void sendCandidateTurn(undefined, true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 border border-white/[0.06] text-xs font-medium transition cursor-pointer disabled:opacity-40"
              >
                <span>Next Topic</span>
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT: Live Conversation Drawer */}
        <aside className="lg:col-span-4 flex flex-col min-h-0 rounded-2xl bg-[#0f1626] border border-white/[0.08] overflow-hidden">
          {/* Drawer Header */}
          <div className="px-4 py-3 border-b border-white/[0.07] flex items-center justify-between gap-2 shrink-0">
            <div>
              <h2 className="text-xs font-semibold text-white">Conversation</h2>
              <p className="text-[11px] text-slate-400">
                Stage {Math.min(currentTopicIndex + 1, totalStages)} of {totalStages} · {currentTopicLabel}
              </p>
            </div>

            <div className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.07] text-[11px] font-mono text-slate-300 tabular-nums shrink-0">
              {aiSpeaking ? "AI speaking" : isThinking ? "Thinking..." : `${questionSecondsLeft}s`}
            </div>
          </div>

          {/* Messages Feed */}
          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3.5 space-y-3.5">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === "ai" ? "items-start" : "items-end"}`}
              >
                <div className="flex items-center gap-1.5 mb-1 px-1 text-[10px] text-slate-400">
                  <span className="font-medium text-slate-300">
                    {msg.sender === "ai" ? "Sophia · AI Interviewer" : "You"}
                  </span>
                  {msg.turnType === "clarification" && (
                    <span className="px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 text-[9px]">
                      Clarification
                    </span>
                  )}
                  {msg.turnType === "candidate_question" && (
                    <span className="px-1.5 py-0.2 rounded bg-indigo-500/15 text-indigo-300 text-[9px]">
                      Question
                    </span>
                  )}
                  {msg.turnType === "follow_up" && (
                    <span className="px-1.5 py-0.2 rounded bg-sky-500/15 text-sky-300 text-[9px]">
                      Follow-up
                    </span>
                  )}
                  <span>·</span>
                  <span>{msg.timestamp}</span>
                </div>

                <div
                  className={`px-3.5 py-2.5 rounded-2xl max-w-[90%] text-xs leading-relaxed ${
                    msg.sender === "ai"
                      ? "bg-[#162038] text-slate-100 border border-white/[0.07] rounded-tl-sm"
                      : "bg-sky-600 text-white rounded-tr-sm shadow-sm"
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {/* Live interim voice transcript */}
            {liveTranscript && (
              <div className="flex flex-col items-end">
                <div className="text-[10px] text-emerald-400 mb-1 px-1">Listening...</div>
                <div className="px-3.5 py-2 rounded-2xl rounded-tr-sm bg-sky-500/15 text-sky-100 border border-sky-400/30 text-xs italic max-w-[90%]">
                  {liveTranscript}
                </div>
              </div>
            )}

            {/* Sophia Thinking Bubble */}
            {isThinking && (
              <div className="flex flex-col items-start">
                <div className="text-[10px] text-slate-400 mb-1 px-1">Sophia · AI Interviewer</div>
                <div className="px-4 py-3 rounded-2xl rounded-tl-sm bg-[#162038] border border-white/[0.07] flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce" />
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:150ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:300ms]" />
                </div>
              </div>
            )}

            <div ref={chatBottomRef} />
          </div>

          {/* Input Composer */}
          <div className="p-3 border-t border-white/[0.07] bg-[#0c1220]/90 space-y-2 shrink-0">
            {turnError && (
              <p role="alert" className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-200">
                {turnError} Your response is still here; you can retry sending it.
              </p>
            )}
            {displayedAutoSendCountdown !== null && !isManualTypingRef.current ? (
              <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-300">
                <span>Sending in {displayedAutoSendCountdown}s… keep speaking or edit below</span>
                <button
                  type="button"
                  onClick={() => {
                    isManualTypingRef.current = true;
                    clearAutoSendTimers();
                  }}
                  className="font-semibold underline cursor-pointer ml-2"
                >
                  Pause
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                <span>Ask Sophia anything or give your answer</span>
                <span>Enter to send</span>
              </div>
            )}

            <div className="flex items-end gap-2">
              <textarea
                value={currentAnswer}
                onChange={(e) => {
                  isManualTypingRef.current = true;
                  clearAutoSendTimers();
                  setCurrentAnswer(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void sendCandidateTurn();
                  }
                }}
                placeholder="Speak naturally or type your response..."
                rows={2}
                className="flex-1 px-3 py-2 rounded-xl border border-white/10 bg-[#131c31] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-400 transition resize-none"
              />
              <button
                type="button"
                disabled={isThinking || (!currentAnswer.trim() && !liveTranscript.trim())}
                onClick={() => void sendCandidateTurn()}
                aria-label="Send message"
                className="h-10 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 shrink-0"
              >
                <span>Send</span>
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-7-7l7 7-7 7" />
                </svg>
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
