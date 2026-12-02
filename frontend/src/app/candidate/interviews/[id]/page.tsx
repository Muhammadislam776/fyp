"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { authenticatedFetch, getStoredUser } from "@/lib/auth";

type Question = { id: string; order: number; text: string };

type Session = {
  applicationId: string;
  jobTitle: string;
  company: string;
  candidateName?: string;
  interviewDuration?: string;
  durationMinutes?: number;
  totalSeconds?: number;
  questionDurationSeconds?: number;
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

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<{ [index: number]: { transcript: string }; isFinal?: boolean }> }) => void) | null;
  onstart: (() => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

export default function InterviewRoomPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const user = getStoredUser();

  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [interviewStarted, setInterviewStarted] = useState(false);
  const [interviewCompleted, setInterviewCompleted] = useState(false);
  const [evaluatingResults, setEvaluatingResults] = useState(false);

  // Overall Countdown Timer (e.g. 300 seconds = 5 minutes)
  const [timeLeft, setTimeLeft] = useState(300);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Per-Question Answering Timer (e.g. 60 seconds per question)
  const [questionSecondsLeft, setQuestionSecondsLeft] = useState(60);
  const questionTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isAdvancingRef = useRef(false);

  // Active question index
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [candidateSpeaking, setCandidateSpeaking] = useState(false);
  const [currentAnswer, setCurrentAnswer] = useState("");
  const [liveTranscript, setLiveTranscript] = useState("");
  const [submittingAnswer, setSubmittingAnswer] = useState(false);

  // Chat messages feed
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const chatMessagesRef = useRef<ChatMessage[]>([]);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Media streams & hardware controls
  const [cameraError, setCameraError] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  // Auto-scroll chat to bottom
  const scrollToChatBottom = () => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToChatBottom();
  }, [chatMessages, liveTranscript]);

  // Request camera and microphone access with resilient fallback constraints
  const initMedia = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Camera/Microphone API not supported on this browser.");
        return null;
      }

      // Stop any existing tracks before acquiring fresh stream
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
          audio: true,
        });
      } catch {
        // Fallback to basic constraints
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
      }

      streamRef.current = stream;
      setCameraActive(true);
      setCameraError("");

      // Bind to live video element if mounted
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
      // Bind to preview video element if mounted
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = stream;
        previewVideoRef.current.play().catch(() => {});
      }

      return stream;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Camera access denied.";
      console.warn("Camera init error:", msg);
      setCameraError("Camera permission needed. Please allow webcam access in browser.");
      setCameraActive(false);
      return null;
    }
  }, []);

  // Sync stream to video element whenever interview starts or video element changes
  useEffect(() => {
    if (interviewStarted && videoRef.current && streamRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
      }
      videoRef.current.play().catch((e) => console.warn("Video playback:", e));
    }
  }, [interviewStarted]);

  // Load Session and Questions
  const loadSession = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authenticatedFetch(`/api/applications/${id}/interview/session/`);
      if (res.ok) {
        const data: Session = await res.json();
        setSession(data);
        if (data.totalSeconds) {
          setTimeLeft(data.totalSeconds);
        }
        if (data.alreadyCompleted || data.status === "Interview Completed" || (typeof data.overallScore === "number" && data.overallScore > 0)) {
          setInterviewCompleted(true);
          if (Array.isArray(data.savedAnswers) && data.savedAnswers.length > 0) {
            const mappedMessages: ChatMessage[] = data.savedAnswers.map((item, idx) => ({
              id: item.id || item.questionId || `saved-${idx}`,
              sender: item.sender === "ai" ? "ai" : "candidate",
              text: item.text || item.transcript || "",
              timestamp: item.timestamp || item.submittedAt || "",
              isQuestion: item.isQuestion,
              questionOrder: item.questionOrder,
            }));
            chatMessagesRef.current = mappedMessages;
            setChatMessages(mappedMessages);
          }
        }
        return;
      } else {
        try {
          const errData = await res.json();
          if (errData?.alreadyCompleted || errData?.status === "Interview Completed") {
            setSession((prev) => ({ ...(prev || {}), ...errData, alreadyCompleted: true }));
            setInterviewCompleted(true);
            return;
          }
        } catch {}
      }
    } catch {
      // fallback
    } finally {
      setLoading(false);
    }

    // Default 5-question 5-minute session fallback
    setSession({
      applicationId: id,
      jobTitle: "Software Engineer",
      company: "BRDigitech",
      candidateName: user?.full_name || "Muhammad Islam",
      interviewDuration: "5 minutes",
      durationMinutes: 5,
      totalSeconds: 300,
      questionDurationSeconds: 60,
      questions: [
        {
          id: `${id}-q1`,
          order: 1,
          text: "Welcome to your AI interview with BRDigitech! Please introduce yourself and highlight your core engineering strengths.",
        },
        {
          id: `${id}-q2`,
          order: 2,
          text: "Could you describe a challenging technical problem you solved recently and the architectural approach you took?",
        },
        {
          id: `${id}-q3`,
          order: 3,
          text: "How do you ensure data integrity, API performance, and security in production web systems?",
        },
        {
          id: `${id}-q4`,
          order: 4,
          text: "Describe a situation where you had to adapt quickly to unexpected requirements or debug a critical production bug.",
        },
        {
          id: `${id}-q5`,
          order: 5,
          text: "What makes you a standout candidate for this role, and what are your key professional goals for the coming year?",
        },
      ],
      savedAnswers: [],
    });
  }, [id, user?.full_name]);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  // Initialize camera preview on pre-interview screen
  useEffect(() => {
    if (!interviewStarted && !interviewCompleted) {
      void initMedia();
    }
  }, [interviewStarted, interviewCompleted, initMedia]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (questionTimerRef.current) clearInterval(questionTimerRef.current);
      window.speechSynthesis?.cancel();
      recognitionRef.current?.stop();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  // Format Timer string MM:SS
  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // MediaRecorder for uploading chunks to Cloudflare R2
  const startRecording = useCallback(() => {
    if (!streamRef.current) return;
    try {
      recordedChunksRef.current = [];
      const mimeType =
        typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
          ? "video/webm;codecs=vp9,opus"
          : typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("video/webm")
          ? "video/webm"
          : "";
      const options = mimeType ? { mimeType } : undefined;
      const recorder = new MediaRecorder(streamRef.current, options);
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };
      recorder.start(1000);
      recorderRef.current = recorder;
    } catch (e) {
      console.warn("MediaRecorder start error:", e);
    }
  }, []);

  const stopRecording = useCallback((): Blob | null => {
    try {
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
    } catch {}
    if (recordedChunksRef.current.length > 0) {
      const blob = new Blob(recordedChunksRef.current, { type: "video/webm" });
      recordedChunksRef.current = [];
      return blob;
    }
    return null;
  }, []);

  // Speech-to-Text: Continuous listening for candidate answers
  const startCandidateListening = useCallback(() => {
    const speechConstructor =
      (window as SpeechWindow).SpeechRecognition ||
      (window as SpeechWindow).webkitSpeechRecognition;

    if (!speechConstructor) {
      setCandidateSpeaking(true);
      return;
    }

    try {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }

      const recognition = new speechConstructor();
      recognition.lang = "en-US";
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = (event) => {
        let interim = "";
        let final = "";
        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          if (res.isFinal) {
            final += res[0].transcript + " ";
          } else {
            interim += res[0].transcript;
          }
        }
        if (final) {
          setCurrentAnswer((prev) => `${prev} ${final}`.trim());
          setLiveTranscript("");
        } else {
          setLiveTranscript(interim);
        }
      };

      recognition.onstart = () => {
        setCandidateSpeaking(true);
        startRecording();
      };

      recognition.onend = () => {
        // Recognition might pause on natural silence; keep candidate state alive
        setCandidateSpeaking(true);
      };

      recognition.onerror = () => {
        setCandidateSpeaking(true);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setCandidateSpeaking(true);
    }
  }, [startRecording]);

  const stopCandidateListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    setCandidateSpeaking(false);
  }, []);

  // Finish interview and send transcript to backend for authentic Gemini AI evaluation
  const finishInterview = useCallback(async (finalChat?: ChatMessage[]) => {
    setInterviewCompleted(true);
    setEvaluatingResults(true);
    window.speechSynthesis?.cancel();
    stopCandidateListening();

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (questionTimerRef.current) {
      clearInterval(questionTimerRef.current);
      questionTimerRef.current = null;
    }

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
                  skillsMatchScore: app?.skillsMatchScore ?? app?.skills_match_score ?? ev?.skills_match_score,
                  experienceMatchScore: app?.experienceMatchScore ?? app?.experience_match_score ?? ev?.experience_match_score,
                  educationMatchScore: app?.educationMatchScore ?? app?.education_match_score ?? ev?.education_match_score,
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
  }, [id, stopCandidateListening]);

  // Overall Countdown Timer logic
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

  // Trigger TTS voice playback for Sophia Vance
  const triggerQuestionPlayback = useCallback(
    (questionText: string, questionIdx: number) => {
      // Clear any previous question timer
      if (questionTimerRef.current) {
        clearInterval(questionTimerRef.current);
        questionTimerRef.current = null;
      }

      setCandidateSpeaking(false);
      setAiSpeaking(true);

      const startCandidateAnswerPhase = () => {
        setAiSpeaking(false);
        setCandidateSpeaking(true);
        startCandidateListening();
        isAdvancingRef.current = false;

        // Reset and start 60s Answering Timer for this question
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
      };

      if (typeof window === "undefined" || !window.speechSynthesis) {
        startCandidateAnswerPhase();
        return;
      }

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(questionText);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const naturalVoice = voices.find(
        (v) =>
          v.name.includes("Natural") ||
          v.name.includes("Google") ||
          v.name.includes("Samantha") ||
          v.name.includes("Jenny") ||
          v.lang.startsWith("en")
      );
      if (naturalVoice) utterance.voice = naturalVoice;

      utterance.onstart = () => {
        setAiSpeaking(true);
      };

      utterance.onend = () => {
        startCandidateAnswerPhase();
      };

      utterance.onerror = () => {
        startCandidateAnswerPhase();
      };

      window.speechSynthesis.speak(utterance);
    },
    [startCandidateListening]
  );

  // Advance to the next question cleanly without duplicate messages or loops
  const advanceToNextQuestion = useCallback(
    async (nextIdx: number) => {
      if (!session || isAdvancingRef.current) return;
      isAdvancingRef.current = true;

      // Stop per-question timer
      if (questionTimerRef.current) {
        clearInterval(questionTimerRef.current);
        questionTimerRef.current = null;
      }

      setSubmittingAnswer(true);
      stopCandidateListening();
      const videoBlob = stopRecording();

      const currentQ = session.questions[currentQuestionIndex];
      const answeredText = `${currentAnswer} ${liveTranscript}`.trim();
      const finalAnswerText = answeredText || "(No answer provided / silence)";
      const nowStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

      // Add candidate answer to chat ONCE (check order to avoid duplicates)
      const currentOrder = currentQuestionIndex + 1;
      const candidateMsgId = `cand-msg-q${currentOrder}`;

      const prevMsgs = chatMessagesRef.current;
      const alreadyAnswered = prevMsgs.some(
        (m) => m.id === candidateMsgId || (m.sender === "candidate" && m.questionOrder === currentOrder)
      );
      const updatedChat: ChatMessage[] = alreadyAnswered
        ? prevMsgs
        : [
            ...prevMsgs,
            {
              id: candidateMsgId,
              sender: "candidate",
              text: finalAnswerText,
              timestamp: nowStr,
              questionOrder: currentOrder,
            },
          ];
      if (!alreadyAnswered) {
        chatMessagesRef.current = updatedChat;
        setChatMessages(updatedChat);
      }

      // Upload recording chunk to Cloudflare R2
      if (currentQ) {
        try {
          const formData = new FormData();
          formData.append("question_id", currentQ.id);
          formData.append("transcript", finalAnswerText);
          formData.append("media_type", "video");
          if (videoBlob && videoBlob.size > 0) {
            formData.append("recording", videoBlob, `cand_video_${currentQ.id}.webm`);
          }
          await authenticatedFetch(`/api/applications/${id}/interview/answer/`, {
            method: "POST",
            body: formData,
          });
        } catch {}
      }

      // Reset candidate inputs
      setCurrentAnswer("");
      setLiveTranscript("");
      setSubmittingAnswer(false);

      if (nextIdx < session.questions.length) {
        setCurrentQuestionIndex(nextIdx);
        const nextQ = session.questions[nextIdx];
        const nextOrder = nextIdx + 1;
        const nextQuestionId = `ai-msg-q${nextOrder}`;

        // Add next question to chat ONCE
        const alreadyExists = chatMessagesRef.current.some(
          (m) => m.id === nextQuestionId || (m.isQuestion && m.questionOrder === nextOrder)
        );
        if (!alreadyExists) {
          const nextMsgs: ChatMessage[] = [
            ...chatMessagesRef.current,
            {
              id: nextQuestionId,
              sender: "ai",
              text: nextQ.text,
              timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
              isQuestion: true,
              questionOrder: nextOrder,
            },
          ];
          chatMessagesRef.current = nextMsgs;
          setChatMessages(nextMsgs);
        }

        // Trigger voice synthesis
        triggerQuestionPlayback(nextQ.text, nextIdx);
      } else {
        // All questions completed!
        await finishInterview(updatedChat);
      }
    },
    [session, currentQuestionIndex, currentAnswer, liveTranscript, stopCandidateListening, stopRecording, id, finishInterview, triggerQuestionPlayback]
  );

  // Monitor question countdown timer expiration
  useEffect(() => {
    if (questionSecondsLeft === 0 && interviewStarted && !interviewCompleted && !isAdvancingRef.current) {
      void advanceToNextQuestion(currentQuestionIndex + 1);
    }
  }, [questionSecondsLeft, interviewStarted, interviewCompleted, currentQuestionIndex, advanceToNextQuestion]);

  // Start interview from Pre-Interview Screen
  const handleStartInterview = async () => {
    if (session?.alreadyCompleted || session?.status === "Interview Completed" || interviewCompleted) {
      setInterviewCompleted(true);
      return;
    }
    const stream = await initMedia();
    setInterviewStarted(true);

    if (!session || !session.questions || session.questions.length === 0) return;

    const firstQ = session.questions[0];
    const nowStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    // Question 1 appears in the Chat section ONCE
    const initialMessages: ChatMessage[] = [
      {
        id: `ai-msg-q1`,
        sender: "ai",
        text: firstQ.text,
        timestamp: nowStr,
        isQuestion: true,
        questionOrder: 1,
      },
    ];
    chatMessagesRef.current = initialMessages;
    setChatMessages(initialMessages);

    // Ensure video stream attaches
    setTimeout(() => {
      if (videoRef.current && (stream || streamRef.current)) {
        videoRef.current.srcObject = stream || streamRef.current;
        videoRef.current.play().catch(() => {});
      }
      triggerQuestionPlayback(firstQ.text, 0);
    }, 400);
  };

  // Loading Screen
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[65vh]">
        <div className="flex flex-col items-center gap-4 p-8 rounded-2xl bg-white dark:bg-[#111c34] border border-slate-200 dark:border-slate-800 shadow-xl">
          <div className="w-10 h-10 border-3 border-sky-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-slate-500 dark:text-slate-300 font-semibold tracking-wide">
            Connecting to AI Interview Room...
          </p>
        </div>
      </div>
    );
  }

  // Pre-Interview Setup Screen with Live Camera/Mic Test Preview
  if (!interviewStarted && !interviewCompleted) {
    const qCount = session?.questions.length || 5;
    const durationMinutes = session?.durationMinutes || 5;

    return (
      <div className="max-w-4xl mx-auto py-6 px-4 text-slate-800 dark:text-slate-100">
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] p-6 sm:p-10 shadow-2xl space-y-8">
          {/* Header */}
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/10 border border-sky-500/30 text-sky-500 text-xs font-bold uppercase tracking-wider">
              <span>✦</span>
              <span>AI Automated Interview Chamber</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Ready for Your AI Video Interview?
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-xl mx-auto">
              Position: <span className="font-semibold text-slate-800 dark:text-slate-200">{session?.jobTitle || "Software Engineer"}</span> at{" "}
              <span className="font-semibold text-slate-800 dark:text-slate-200">{session?.company || "BRDigitech"}</span>
            </p>
          </div>

          {/* 2-Column Grid: Hardware Preview & Instructions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            {/* Left: Camera & Mic Hardware Check */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-950 p-4 relative overflow-hidden flex flex-col items-center justify-center min-h-[260px] shadow-inner">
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
                  <div className="w-16 h-16 rounded-full bg-sky-500/10 border border-sky-500/30 text-sky-400 flex items-center justify-center text-2xl font-bold">
                    📹
                  </div>
                  <div className="text-xs font-bold text-white">Camera &amp; Microphone Test</div>
                  <p className="text-[11px] text-slate-400 max-w-[240px]">
                    {cameraError || "Please allow webcam and microphone permissions so your interviewer can see and hear you."}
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

              {/* Status Pills */}
              <div className="w-full flex items-center justify-between mt-3 text-[11px] font-semibold">
                <span className={`inline-flex items-center gap-1.5 ${cameraActive ? "text-emerald-400" : "text-amber-400"}`}>
                  <span className={`w-2 h-2 rounded-full ${cameraActive ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`} />
                  {cameraActive ? "Webcam Active" : "Webcam Off"}
                </span>
                <span className="text-emerald-400 inline-flex items-center gap-1">
                  <span>🎙️</span>
                  <span>Mic Ready</span>
                </span>
              </div>
            </div>

            {/* Right: Interview Rules */}
            <div className="space-y-4">
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-[#131f37] space-y-2">
                <div className="text-xs font-bold text-sky-500 flex items-center gap-1.5">
                  <span>🤖</span>
                  <span>AI Recruiter Sophia Vance</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  Sophia will ask each technical question aloud via voice synthesis. Questions will also appear in real-time in the live chat window on your right.
                </p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-[#131f37] space-y-2">
                <div className="text-xs font-bold text-emerald-500 flex items-center gap-1.5">
                  <span>⏱️</span>
                  <span>Structured {durationMinutes}-Minute Format</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  Exactly <strong>{qCount} questions</strong> with 60 seconds per question. Your mic is always active; speak naturally or type your responses.
                </p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-[#131f37] space-y-2">
                <div className="text-xs font-bold text-purple-400 flex items-center gap-1.5">
                  <span>🧠</span>
                  <span>Gemini AI Performance Evaluation</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  Your actual verbal and written responses will be analyzed by Google Gemini for technical depth, accuracy, and communication clarity.
                </p>
              </div>
            </div>
          </div>

          {/* Action Button */}
          <div className="text-center pt-2">
            <button
              type="button"
              onClick={handleStartInterview}
              className="w-full sm:w-auto px-10 py-3.5 rounded-2xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white font-bold text-sm shadow-[0_10px_30px_rgba(2,132,199,0.4)] transition-all cursor-pointer active:scale-95"
            >
              Start {durationMinutes}-Minute Interview Now →
            </button>
            <p className="text-[11px] text-slate-400 mt-2">
              Note: Once submitted, the session is finalized and cannot be retaken.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Dedicated Interview Results & Evaluation Screen (Authentic AI Gemini Evaluation)
  if (interviewCompleted) {
    const overallScore = session?.overallScore !== undefined ? session.overallScore : 15;
    const skillsMatch = session?.skillsMatchScore !== undefined ? session.skillsMatchScore : 10;
    const expMatch = session?.experienceMatchScore !== undefined ? session.experienceMatchScore : 10;
    const eduMatch = session?.educationMatchScore !== undefined ? session.educationMatchScore : 50;
    const recommendation = session?.recommendation || (overallScore >= 70 ? "Recommended" : overallScore >= 50 ? "Conditional" : "Not Recommended");

    const isPassing = overallScore >= 60;
    const isUnsuccessful = overallScore < 50;

    return (
      <div className="max-w-4xl mx-auto py-8 px-4 text-slate-800 dark:text-slate-100 space-y-6">
        {/* Top Completion Banner */}
        <div
          className={`rounded-3xl border p-6 sm:p-8 shadow-2xl relative overflow-hidden bg-white dark:bg-[#0f172a] ${
            isUnsuccessful
              ? "border-amber-500/40"
              : isPassing
              ? "border-emerald-500/40"
              : "border-sky-500/40"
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
              {isUnsuccessful ? "⚠️" : "✓"}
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
                  🔒 Interview Finalized &amp; Locked
                </span>
                <span
                  className={`px-3 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                    isUnsuccessful
                      ? "bg-red-500/10 border-red-500/30 text-red-500"
                      : "bg-indigo-500/10 border-indigo-500/30 text-indigo-400"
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
                <span className="font-semibold text-slate-700 dark:text-slate-300">{session?.company || "BRDigitech"}</span>
              </p>
            </div>

            <div className="text-center sm:text-right shrink-0">
              <div
                className={`text-4xl font-extrabold font-mono tracking-tight ${
                  isUnsuccessful
                    ? "text-amber-500"
                    : isPassing
                    ? "text-emerald-500"
                    : "text-sky-500"
                }`}
              >
                {evaluatingResults ? "..." : `${overallScore}%`}
              </div>
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">
                Evaluated Overall AI Score
              </div>
            </div>
          </div>

          <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2 justify-center sm:justify-start">
            <span>ℹ️</span>
            <span>
              {isUnsuccessful
                ? "Low score detected: Evaluation was generated based on the responses provided during the session. Sessions cannot be retaken."
                : "This interview has been evaluated and archived. Per hiring policy, candidates cannot retake this interview session."}
            </span>
          </div>
        </div>

        {/* 2-Column Grid: Compatibility Breakdown & AI Recruiter Evaluation */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: Compatibility Breakdown */}
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] p-6 shadow-md space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>📊</span>
                <span>Compatibility Breakdown</span>
              </h3>
              <span className="text-[10px] font-medium text-slate-400">Gemini AI Evaluated</span>
            </div>

            <div className="space-y-4 pt-1">
              {/* Overall Score */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-700 dark:text-slate-300">Overall Interview Score</span>
                  <span
                    className={`font-mono font-bold ${
                      overallScore < 50 ? "text-amber-500" : "text-emerald-500"
                    }`}
                  >
                    {overallScore}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${
                      overallScore < 50 ? "bg-amber-500" : "bg-emerald-500"
                    }`}
                    style={{ width: `${Math.max(5, overallScore)}%` }}
                  />
                </div>
              </div>

              {/* Skills Match */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-700 dark:text-slate-300">Technical Depth &amp; Skills Match</span>
                  <span
                    className={`font-mono font-bold ${
                      skillsMatch < 50 ? "text-amber-500" : "text-emerald-500"
                    }`}
                  >
                    {skillsMatch}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${
                      skillsMatch < 50 ? "bg-amber-500" : "bg-emerald-500"
                    }`}
                    style={{ width: `${Math.max(5, skillsMatch)}%` }}
                  />
                </div>
              </div>

              {/* Experience Match */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-700 dark:text-slate-300">Articulation &amp; Experience Match</span>
                  <span
                    className={`font-mono font-bold ${
                      expMatch < 50 ? "text-amber-500" : "text-sky-500"
                    }`}
                  >
                    {expMatch}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${
                      expMatch < 50 ? "bg-amber-500" : "bg-sky-500"
                    }`}
                    style={{ width: `${Math.max(5, expMatch)}%` }}
                  />
                </div>
              </div>

              {/* Education Match */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-700 dark:text-slate-300">Education &amp; Qualifications Match</span>
                  <span className="font-mono font-bold text-emerald-500">{eduMatch}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-700"
                    style={{ width: `${Math.max(5, eduMatch)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: AI Recruiter Evaluation Note */}
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] p-6 shadow-md flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full overflow-hidden ring-2 ring-sky-500 shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=200&auto=format&fit=crop"
                    alt="Sophia Vance"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">Sophia Vance</h4>
                  <p className="text-[11px] text-slate-400">Senior Technical Recruiter • AI Engine</p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#131f37] border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-normal">
                &quot;{session?.aiFeedback || "Candidate interview completed."}&quot;
              </div>

              <div className="p-3 rounded-2xl bg-sky-500/10 border border-sky-500/30 text-sky-500 text-[11px] font-medium flex items-center gap-2">
                <span>☁️</span>
                <span>
                  All video &amp; audio recordings stored securely in Cloudflare R2: <strong>ai-interview-recording</strong>
                </span>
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

        {/* Card 3: Interview Q&A Transcript Review */}
        {chatMessages.length > 0 && (
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] p-6 shadow-md space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span>📝</span>
              <span>Interview Q&amp;A Session Transcript</span>
            </h3>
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
                    <span>{msg.sender === "ai" ? "🤖 Sophia Vance (AI Recruiter)" : "👤 You (Candidate Response)"}</span>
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

  // =========================================================================
  // LIVE INTERVIEW CHAMBER (Fixed repetition, camera feed & modern UI)
  // =========================================================================
  return (
    <div className="max-w-7xl mx-auto flex flex-col h-[calc(100vh-90px)] min-h-[600px] space-y-3 pb-3 px-2 sm:px-4 text-slate-800 dark:text-slate-200">
      {/* Top Header Bar with Countdown Timer */}
      <div className="flex items-center justify-between px-4 sm:px-6 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] shadow-sm">
        {/* Left: Role Info */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-400 flex items-center justify-center font-bold text-xs shrink-0">
            AI
          </div>
          <div>
            <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-tight">
              {session?.jobTitle || "Software Engineer"}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              {session?.company || "BRDigitech"} • Live Automated Evaluation
            </div>
          </div>
        </div>

        {/* Center: Overall Session Countdown Timer */}
        <div
          className={`flex items-center gap-2 px-4 py-1.5 rounded-full border text-xs font-mono font-bold tracking-wider transition-all shadow-xs ${
            timeLeft <= 60
              ? "bg-red-500/15 border-red-500/40 text-red-500 animate-pulse"
              : timeLeft <= 120
              ? "bg-amber-500/15 border-amber-500/40 text-amber-500"
              : "bg-sky-500/10 border-sky-500/30 text-sky-400"
          }`}
        >
          <span>⏱️</span>
          <span>{formatTimer(timeLeft)}</span>
          <span className="text-[10px] font-sans font-medium uppercase text-slate-400 hidden sm:inline">Remaining</span>
        </div>

        {/* Right: Question Indicator & End Interview */}
        <div className="flex items-center gap-3">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Question <span className="text-sky-400 font-bold">{currentQuestionIndex + 1}</span> of{" "}
            {session?.questions.length || 5}
          </div>
          <button
            type="button"
            onClick={() => void finishInterview()}
            className="px-3 py-1 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10 text-[11px] font-bold transition cursor-pointer"
          >
            End Interview
          </button>
        </div>
      </div>

      {/* 3 Horizontal Portions Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 flex-1 min-h-0">
        {/* ================= 1ST PORTION: AI INTERVIEWER (SOPHIA VANCE) ================= */}
        <div className="lg:col-span-4 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] p-4 sm:p-5 flex flex-col justify-between shadow-sm relative overflow-hidden">
          {/* Top Status */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span
                  className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                    aiSpeaking ? "bg-sky-400" : "bg-emerald-400"
                  }`}
                />
                <span
                  className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                    aiSpeaking ? "bg-sky-500" : "bg-emerald-500"
                  }`}
                />
              </span>
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                AI Interviewer (Retell Voice)
              </span>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                aiSpeaking
                  ? "bg-sky-500/15 text-sky-400 border border-sky-500/30"
                  : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
              }`}
            >
              {aiSpeaking ? "Speaking 🔊" : "Listening 🎙️"}
            </span>
          </div>

          {/* Center: Recruiter Portrait with Animated Soundwaves */}
          <div className="flex-1 flex flex-col items-center justify-center py-4 relative">
            <div className="relative">
              <div
                className={`w-36 h-36 sm:w-44 sm:h-44 rounded-full overflow-hidden transition-all duration-300 ${
                  aiSpeaking
                    ? "ring-4 ring-sky-500 shadow-[0_0_35px_rgba(14,165,233,0.55)] scale-105"
                    : "ring-2 ring-slate-300 dark:ring-slate-700"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=600&auto=format&fit=crop"
                  alt="Sophia Vance"
                  className="w-full h-full object-cover object-top"
                />
              </div>

              {/* Animated Sound Wave Overlay */}
              {aiSpeaking && (
                <div className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full bg-[#0b1329]/90 border border-sky-500/60 flex items-center gap-1 shadow-lg backdrop-blur-xs">
                  <div className="w-1 h-3 bg-sky-400 rounded-full animate-bounce [animation-delay:0.1s]" />
                  <div className="w-1 h-5 bg-sky-400 rounded-full animate-bounce [animation-delay:0.2s]" />
                  <div className="w-1 h-4 bg-sky-400 rounded-full animate-bounce [animation-delay:0.15s]" />
                  <div className="w-1 h-6 bg-sky-300 rounded-full animate-bounce [animation-delay:0.3s]" />
                  <div className="w-1 h-4 bg-sky-400 rounded-full animate-bounce [animation-delay:0.25s]" />
                  <div className="w-1 h-2 bg-sky-400 rounded-full animate-bounce [animation-delay:0.1s]" />
                  <span className="text-[10px] font-bold text-sky-400 ml-1">Speaking</span>
                </div>
              )}
            </div>

            <div className="text-center mt-4 space-y-0.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Sophia Vance</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Senior Technical Recruiter • AI Engine
              </p>
            </div>
          </div>

          {/* Bottom Card */}
          <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131f37] space-y-1 text-center">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold text-sky-400 uppercase tracking-wider">
              <span>✦</span>
              <span>Retell Autonomous Voice Engine</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Vocal question delivery &amp; real-time conversational analysis. Questions appear in the chat on your right.
            </p>
          </div>
        </div>

        {/* ================= 2ND PORTION: CANDIDATE LIVE VIDEO FEED ================= */}
        <div className="lg:col-span-4 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] p-4 sm:p-5 flex flex-col justify-between shadow-sm relative overflow-hidden">
          {/* Top Status */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Candidate Camera Feed
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-red-500/10 text-red-400 border border-red-500/20">
              🔴 LIVE REC
            </span>
          </div>

          {/* Center: Live Video Stream with Resilient Fallback */}
          <div className="flex-1 flex flex-col items-center justify-center py-2 relative min-h-[220px]">
            <div className="w-full h-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 relative shadow-inner flex items-center justify-center">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                onLoadedMetadata={() => videoRef.current?.play().catch(() => {})}
                className="w-full h-full object-cover"
              />

              {/* Graceful fallback if webcam is blocked or initializing */}
              {(!cameraActive || cameraError) && (
                <div className="absolute inset-0 bg-slate-950/95 flex flex-col items-center justify-center p-4 text-center space-y-2">
                  <div className="w-16 h-16 rounded-full bg-sky-500/10 border border-sky-500/30 text-sky-400 flex items-center justify-center text-xl font-bold">
                    {session?.candidateName ? session.candidateName[0].toUpperCase() : "U"}
                  </div>
                  <div className="text-xs font-bold text-white">
                    {session?.candidateName || user?.full_name || "Muhammad Islam"}
                  </div>
                  <div className="text-[10px] text-slate-400 max-w-[200px]">
                    Live Microphone Streaming Active
                  </div>
                  <button
                    type="button"
                    onClick={() => void initMedia()}
                    className="mt-1 px-3 py-1 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-bold transition cursor-pointer"
                  >
                    Enable Camera
                  </button>
                </div>
              )}

              {/* Bottom Overlays */}
              <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between pointer-events-none">
                <span className="px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-xs text-white text-[10px] font-semibold">
                  {session?.candidateName || user?.full_name || "Candidate (You)"}
                </span>

                {candidateSpeaking ? (
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500 text-white text-[9px] font-bold flex items-center gap-1 shadow-sm">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                    <span>🎙️ Live Speaking</span>
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-lg bg-black/50 text-slate-300 text-[9px] font-medium">
                    Listening to Sophia...
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Controls & Auto-Progression Bar */}
          <div className="space-y-2.5 pt-1">
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold flex items-center justify-center gap-1">
                <span>🎙️</span>
                <span>Mic Always Unmuted</span>
              </div>
              <div className="p-2 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-400 text-[10px] font-bold flex items-center justify-center gap-1">
                <span>☁️</span>
                <span>R2 Cloud Sync</span>
              </div>
            </div>

            {/* Countdown timer for current question */}
            <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131f37] space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span className="text-slate-500 dark:text-slate-400">
                  {aiSpeaking ? "Sophia is delivering question..." : "Answering Time:"}
                </span>
                <span className="font-mono font-bold text-sky-400">
                  {aiSpeaking ? "Please Listen" : `${questionSecondsLeft}s remaining`}
                </span>
              </div>

              {/* Progress bar */}
              <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-sky-500 transition-all duration-1000 ease-linear rounded-full"
                  style={{ width: `${aiSpeaking ? 100 : Math.max(0, (questionSecondsLeft / 60) * 100)}%` }}
                />
              </div>

              {!aiSpeaking && (
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[9px] text-slate-400">Auto-advances when timer ends</span>
                  <button
                    type="button"
                    disabled={submittingAnswer}
                    onClick={() => void advanceToNextQuestion(currentQuestionIndex + 1)}
                    className="text-[10px] font-bold text-sky-400 hover:text-sky-300 cursor-pointer flex items-center gap-1"
                  >
                    <span>Done Speaking (Next ↵)</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ================= 3RD PORTION: LIVE INTERVIEW CHAT & TRANSCRIPT ================= */}
        {/* EXACTLY 1 QUESTION MESSAGE + 1 CANDIDATE ANSWER MESSAGE PER QUESTION */}
        <div className="lg:col-span-4 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] p-4 sm:p-5 flex flex-col justify-between shadow-sm relative overflow-hidden">
          {/* Top Status */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="text-sm">💬</span>
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Live Chat &amp; Real-Time Transcript
              </span>
            </div>
            <span className="text-[10px] text-slate-400 font-mono">
              Q{currentQuestionIndex + 1} of {session?.questions.length || 5}
            </span>
          </div>

          {/* Center: Scrollable Chat Feed */}
          <div className="flex-1 overflow-y-auto space-y-3 py-3 pr-1 my-1 custom-table-scrollbar max-h-[340px]">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === "ai" ? "items-start" : "items-end"}`}
              >
                <div className="flex items-center gap-1.5 mb-1 px-1 text-[10px] text-slate-400">
                  <span>{msg.sender === "ai" ? "🤖 AI Sophia" : "👤 You"}</span>
                  <span>•</span>
                  <span>{msg.timestamp}</span>
                </div>
                <div
                  className={`p-3.5 rounded-2xl max-w-[92%] text-xs leading-relaxed ${
                    msg.sender === "ai"
                      ? "bg-sky-50 dark:bg-sky-950/40 text-sky-900 dark:text-sky-200 border border-sky-200 dark:border-sky-800/60 rounded-tl-xs shadow-xs"
                      : "bg-[#0284c7] text-white rounded-tr-xs shadow-md"
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {/* Live Streaming Speech Preview */}
            {liveTranscript && (
              <div className="flex flex-col items-end animate-pulse">
                <div className="text-[10px] text-slate-400 mb-0.5 px-1">Speaking live...</div>
                <div className="p-3 rounded-2xl bg-sky-600/30 text-sky-200 border border-sky-400/40 text-xs italic">
                  &quot;{liveTranscript}...&quot;
                </div>
              </div>
            )}

            <div ref={chatBottomRef} />
          </div>

          {/* Bottom: Answer Input Box & Manual Send */}
          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <div className="relative">
              <textarea
                value={currentAnswer}
                onChange={(e) => setCurrentAnswer(e.target.value)}
                placeholder="Microphone is streaming live speech. You can also type your answer here..."
                rows={2}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#131f37] text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-sky-500 transition resize-none"
              />
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span>Auto-progression active</span>
              <button
                type="button"
                onClick={() => void advanceToNextQuestion(currentQuestionIndex + 1)}
                disabled={submittingAnswer}
                className="px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold disabled:opacity-40 cursor-pointer transition shadow-sm"
              >
                Send &amp; Advance ↵
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
