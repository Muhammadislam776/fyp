"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { authenticatedFetch } from "@/lib/auth";

type Application = {
  id: string;
  appliedJobId?: string;
  appliedJobTitle?: string;
  company?: string;
  location?: string;
  appliedDate?: string;
  status?: string;
  matchScore?: number;
  overallScore?: number;
  skillAnalysisText?: string;
  educationAnalysis?: string;
};

export default function ResultsPage() {
  const [completed, setCompleted] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">AI Interview Results</h1>
        <p className="text-xs text-slate-500 mt-1">
          Review automated scoring, performance breakdown, and recruiter evaluation feedback.
        </p>
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="h-40 rounded-2xl bg-slate-100 animate-pulse" />
        </div>
      ) : completed.length === 0 ? (
        <div className="rounded-2xl border border-[#ebeef4] bg-white p-12 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E6F4F3] text-[#0B6E6E]">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
          </div>
          <h3 className="mt-4 text-base font-bold text-slate-900">No evaluation results yet</h3>
          <p className="mt-1 text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
            Once you finish an AI automated interview, your evaluation report, scores, and feedback will be published here.
          </p>
          <Link
            href="/candidate/interviews"
            className="mt-5 inline-block rounded-lg bg-[#0B6E6E] px-6 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#095858] transition"
          >
            Check Scheduled Interviews
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {completed.map((item) => (
            <div key={item.id} className="rounded-2xl border border-[#ebeef4] bg-white p-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <span className="inline-block rounded-md bg-[#f0fdf4] text-[#16a34a] border border-[#dcfce7] px-2.5 py-0.5 text-[11px] font-semibold mb-1">
                    Evaluation Completed
                  </span>
                  <h3 className="text-base font-bold text-slate-900">{item.appliedJobTitle}</h3>
                  <p className="text-xs text-slate-500">{item.company} &middot; Applied {item.appliedDate}</p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-[10px] text-slate-400 font-semibold uppercase">Overall AI Score</p>
                    <p className="text-2xl font-extrabold text-[#0B6E6E]">{item.overallScore || 70}%</p>
                  </div>
                </div>
              </div>

              {item.skillAnalysisText && (
                <div className="mt-4 p-4 rounded-xl bg-[#f8f9fd] border border-slate-100">
                  <p className="text-xs font-bold text-slate-800 mb-1">AI Evaluation Summary</p>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.skillAnalysisText}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
