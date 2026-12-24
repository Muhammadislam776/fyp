"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { authenticatedFetch } from "@/lib/auth";

type TranscriptTurn = {
  id?: string;
  sender?: string;
  speaker?: string;
  text?: string;
  content?: string;
  timestamp?: string;
};

type ScreenshotItem =
  | string
  | { id?: string | number; image?: string; imageUrl?: string; timestamp?: string; label?: string };

type ApplicationResult = {
  id: string;
  name?: string;
  email?: string;
  appliedJobTitle?: string;
  company?: string;
  appliedDate?: string;
  interviewEndedAt?: string | null;
  status?: string;
  matchScore?: number;
  skillsMatchScore?: number;
  experienceMatchScore?: number;
  educationMatchScore?: number;
  overallScore?: number;
  recommendation?: string;
  aiFeedback?: string;
  skillAnalysisText?: string;
  transcript?: TranscriptTurn[];
  screenshots?: ScreenshotItem[];
};

export default function ResultsPage() {
  const [completed, setCompleted] = useState<ApplicationResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedTranscriptId, setExpandedTranscriptId] = useState<string | null>(null);
  const [enlargedShot, setEnlargedShot] = useState<{ src: string; label: string } | null>(null);

  const fetchResults = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authenticatedFetch("/api/applications/");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          const comp = data.filter(
            (app) =>
              (app.status || "").toLowerCase().includes("completed") ||
              (typeof app.overallScore === "number" && app.overallScore > 0)
          );
          setCompleted(comp);
          if (comp.length > 0) {
            setExpandedTranscriptId(comp[0].id);
          }
        }
      }
    } catch {
      setCompleted([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchResults();
  }, [fetchResults]);

  const handleDownloadTranscript = (item: ApplicationResult) => {
    const lines = [
      `SmartHire — Candidate Interview Result`,
      `======================================`,
      `Position: ${item.appliedJobTitle || ""} at ${item.company || ""}`,
      `Overall Score: ${item.overallScore ?? 0}/100`,
      `Recommendation: ${item.recommendation || "Evaluated"}`,
      ``,
      `AI Evaluation Feedback:`,
      `${item.aiFeedback || item.skillAnalysisText || "Completed"}`,
      ``,
      `Conversation Transcript:`,
      `------------------------`,
    ];
    (item.transcript || []).forEach((t, idx) => {
      const speaker = t.speaker || t.sender || "Speaker";
      const ts = t.timestamp ? ` [${t.timestamp}]` : "";
      lines.push(`${idx + 1}. ${speaker}${ts}: ${t.text || t.content || ""}`);
    });
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `interview-result-${item.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#234E4B] dark:text-white tracking-tight">
            AI Interview Results
          </h1>
          <p className="text-xs sm:text-sm text-[#3E6B68] dark:text-slate-300 mt-1">
            Review your interview scores, AI evaluation feedback, captured screenshots, and full conversation transcript.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="h-44 rounded-2xl bg-[#EAE0DC] dark:bg-slate-800 animate-pulse" />
        </div>
      ) : completed.length === 0 ? (
        <div className="rounded-2xl border border-[#DDD0CB] dark:border-slate-700 bg-[#FAF6F4] dark:bg-[#111C2E] p-12 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DCE8E6] text-[#234E4B]">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
          </div>
          <h3 className="mt-4 text-base font-bold text-[#234E4B] dark:text-white">No evaluation results yet</h3>
          <p className="mt-1 text-xs text-[#5A827F] max-w-sm mx-auto leading-relaxed">
            Once you complete an AI automated interview, your evaluation score, feedback, screenshots, and full chat transcript will appear here.
          </p>
          <Link
            href="/candidate/interviews"
            className="mt-5 inline-block rounded-lg bg-[#EC6745] px-6 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#D95636] transition"
          >
            Check Scheduled Interviews
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {completed.map((item) => {
            const score = item.overallScore ?? 0;
            const isExpanded = expandedTranscriptId === item.id;
            const transcript = item.transcript || [];
            const shots = item.screenshots || [];

            return (
              <section
                key={item.id}
                className="rounded-2xl border border-[#DDD0CB] dark:border-slate-700 bg-[#FAF6F4] dark:bg-[#111C2E] p-5 sm:p-6 shadow-sm space-y-5 transition-all duration-200 hover:shadow-md"
              >
                {/* Header Summary */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#DDD0CB] dark:border-slate-700">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span className="inline-block rounded-md bg-[#DCE8E6] text-[#234E4B] px-2.5 py-0.5 text-[11px] font-bold">
                        Interview Completed
                      </span>
                      <span
                        className={`inline-block rounded-md px-2.5 py-0.5 text-[11px] font-bold ${
                          score <= 50
                            ? "bg-[#FEE2E2] text-[#991B1B]"
                            : score <= 65
                            ? "bg-[#FEF3C7] text-[#92400E]"
                            : "bg-[#D1FAE5] text-[#065F46]"
                        }`}
                      >
                        {item.recommendation || "Evaluated"}
                      </span>
                    </div>
                    <h2 className="text-lg font-extrabold text-[#234E4B] dark:text-white">{item.appliedJobTitle}</h2>
                    <p className="text-xs text-[#3E6B68] dark:text-slate-300">
                      {item.company} &middot; Applied {item.appliedDate}
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-left sm:text-right">
                      <p className="text-[10px] text-[#5A827F] font-bold uppercase tracking-wider">Interview Score</p>
                      <p className="text-3xl font-extrabold text-[#234E4B] dark:text-[#4FB3AD] tabular-nums">
                        {score}<span className="text-sm font-semibold text-[#5A827F]">/100</span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Score Breakdown Chips */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    ["Resume Match", `${item.matchScore ?? 0}%`],
                    ["Skills Match", `${item.skillsMatchScore ?? 0}%`],
                    ["Experience Match", `${item.experienceMatchScore ?? 0}%`],
                    ["Education Match", `${item.educationMatchScore ?? 0}%`],
                  ].map(([label, val]) => (
                    <div key={label} className="rounded-xl border border-[#DDD0CB] dark:border-slate-700 bg-white dark:bg-slate-900/50 p-3">
                      <div className="text-[10px] font-bold uppercase text-[#5A827F]">{label}</div>
                      <div className="text-base font-extrabold text-[#234E4B] dark:text-white mt-0.5 tabular-nums">{val}</div>
                    </div>
                  ))}
                </div>

                {/* Key Observations */}
                <div className="rounded-xl border border-[#DDD0CB] dark:border-slate-700 bg-white dark:bg-slate-900/50 p-4">
                  <p className="text-xs font-bold text-[#234E4B] dark:text-white mb-1">Key Observations &amp; AI Feedback</p>
                  <p className="text-xs sm:text-sm text-[#3E6B68] dark:text-slate-300 leading-relaxed">
                    {item.aiFeedback || item.skillAnalysisText || "Your interview evaluation has been recorded."}
                  </p>
                </div>

                {/* Captured Screenshots */}
                {shots.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-[#234E4B] dark:text-white">Captured Interview Screenshots</p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                      {shots.slice(0, 5).map((shot, idx) => {
                        const src = typeof shot === "string" ? shot : (shot.imageUrl || shot.image || "");
                        const label = typeof shot === "string" ? `Screenshot ${idx + 1}` : (shot.label || `Screenshot ${idx + 1}`);
                        if (!src) return null;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setEnlargedShot({ src, label })}
                            className="group relative aspect-video overflow-hidden rounded-xl border border-[#DDD0CB] dark:border-slate-700 bg-[#0B1726] cursor-pointer"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={src} alt={label} className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Actions & Transcript Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedTranscriptId(isExpanded ? null : item.id)}
                      className="rounded-lg border border-[#234E4B] px-3.5 py-2 text-xs font-semibold text-[#234E4B] dark:border-[#4FB3AD] dark:text-[#4FB3AD] hover:bg-[#234E4B] hover:text-white transition cursor-pointer"
                    >
                      {isExpanded ? "Hide Conversation" : `View Conversation (${transcript.length})`}
                    </button>
                    {transcript.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleDownloadTranscript(item)}
                        className="rounded-lg border border-[#C9B8B1] dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-[#234E4B] dark:text-slate-200 hover:bg-[#EAE0DC] transition cursor-pointer"
                      >
                        Download Transcript
                      </button>
                    )}
                  </div>
                  <Link
                    href={`/candidate/applications/${item.id}`}
                    className="text-xs font-bold text-[#EC6745] hover:underline"
                  >
                    Open Full Application &rarr;
                  </Link>
                </div>

                {/* Conversation Transcript Chat */}
                {isExpanded && (
                  <div className="rounded-xl border border-[#DDD0CB] dark:border-slate-700 bg-white dark:bg-slate-900/60 p-4 space-y-3 max-h-80 overflow-y-auto animate-in fade-in duration-200">
                    {transcript.length > 0 ? (
                      transcript.map((turn, idx) => {
                        const speaker = turn.speaker || turn.sender || "Speaker";
                        const isAi = speaker.toLowerCase().includes("ai") || speaker.toLowerCase().includes("interviewer");
                        return (
                          <div key={idx} className={`flex items-start gap-2.5 ${isAi ? "justify-start" : "justify-end"}`}>
                            {isAi && (
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#DCE8E6] text-[#234E4B] text-[10px] font-bold">
                                AI
                              </span>
                            )}
                            <div className={`max-w-[82%] rounded-xl border px-3.5 py-2 text-xs ${isAi ? "border-[#E2E8F0] bg-[#FAF6F4] text-[#234E4B] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200" : "border-[#B6CFCB] bg-[#DCE8E6]/60 text-[#142E2C] dark:border-teal-800 dark:bg-teal-950/40 dark:text-slate-100"}`}>
                              <p className="leading-relaxed whitespace-pre-wrap">{turn.text || turn.content || ""}</p>
                              {turn.timestamp && <div className="mt-1 text-[10px] text-[#5A827F]">{turn.timestamp}</div>}
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <p className="text-xs text-[#5A827F]">No conversation transcript recorded for this interview.</p>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {enlargedShot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setEnlargedShot(null)}
        >
          <div className="max-w-2xl w-full rounded-2xl overflow-hidden bg-[#0B1726] border border-slate-700" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 text-white border-b border-slate-800">
              <span className="text-sm font-bold">{enlargedShot.label}</span>
              <button type="button" onClick={() => setEnlargedShot(null)} className="text-xs font-semibold text-slate-300 hover:text-white cursor-pointer">
                Close ✕
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={enlargedShot.src} alt={enlargedShot.label} className="w-full max-h-[75vh] object-contain bg-black" />
          </div>
        </div>
      )}
    </div>
  );
}
