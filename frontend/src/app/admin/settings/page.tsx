"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { authenticatedFetch, getStoredUser, type AuthUser } from "@/lib/auth";

export default function AdminSettingsPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [resumeWeight, setResumeWeight] = useState<number>(40);
  const [interviewWeight, setInterviewWeight] = useState<number>(60);
  const [savingWeights, setSavingWeights] = useState(false);
  const [weightsError, setWeightsError] = useState("");

  useEffect(() => {
    setUser(getStoredUser());
    void (async () => {
      try {
        const res = await authenticatedFetch("/api/admin/scoring-weights/");
        if (res.ok) {
          const data = await res.json();
          if (typeof data.resume_weight === "number" && typeof data.interview_weight === "number") {
            setResumeWeight(data.resume_weight);
            setInterviewWeight(data.interview_weight);
          }
        }
      } catch {
        // keep defaults
      }
    })();
  }, []);

  const triggerToast = (msg: string) => {
    setSaveToast(msg);
    window.setTimeout(() => setSaveToast(null), 3000);
  };

  async function handleSaveWeights(e: React.FormEvent) {
    e.preventDefault();
    setWeightsError("");
    if (resumeWeight + interviewWeight !== 100) {
      setWeightsError("Resume Match % and Interview Score % must equal 100%.");
      return;
    }
    setSavingWeights(true);
    try {
      const res = await authenticatedFetch("/api/admin/scoring-weights/", {
        method: "PUT",
        body: JSON.stringify({
          resume_weight: resumeWeight,
          interview_weight: interviewWeight,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setWeightsError(data?.error || "Could not update scoring weights.");
        return;
      }
      triggerToast(`Scoring weights updated: ${resumeWeight}% Resume + ${interviewWeight}% Interview`);
    } catch {
      setWeightsError("Server unreachable while saving scoring weights.");
    } finally {
      setSavingWeights(false);
    }
  }

  return (
    <div className="space-y-6 pb-16 max-w-6xl animate-in fade-in duration-300">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#234E4B]">
            Scoring &amp; System Settings
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#5A827F]">
            Configure platform evaluation weightage, administrator access controls, and recruiter governance policies.
          </p>
        </div>
        <span className="self-start sm:self-auto inline-flex items-center gap-2 rounded-full border border-[#DDD0CB] bg-[#FAF6F4] px-3.5 py-1.5 text-xs font-bold text-[#234E4B] shadow-xs">
          <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
          <span>Policy Engine Active</span>
        </span>
      </div>

      {/* Save Confirmation Toast */}
      {saveToast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-2xl bg-[#234E4B] text-white px-5 py-3 text-xs font-bold shadow-2xl border border-[#1B3D3B] animate-in fade-in slide-in-from-bottom-3 duration-200">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          <span>{saveToast}</span>
        </div>
      )}

      {/* Card 1: Overall Performance Score Weightage */}
      <section className="relative overflow-hidden rounded-3xl border border-[#DDD0CB] bg-white p-6 sm:p-7 shadow-xs hover:shadow-md transition-all duration-300 space-y-5">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#234E4B] via-[#0E8A85] to-[#EC6745]" />
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE0DC] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E6F4F3] text-[#0B6E6E] flex items-center justify-center shrink-0">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 20V10M18 20V4M6 20v-4" />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#234E4B]">
                Overall Performance Score Weightage
              </h2>
              <p className="text-xs text-[#5A827F] mt-0.5">
                Define how Resume Match % and Interview Score % combine into the final Overall Score across Recruiter and Candidate portals.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#E6F4F3] dark:bg-[#1A273D] text-[#095858] dark:text-[#4FB3AD] border border-transparent dark:border-[#22324A] px-3.5 py-1 text-xs font-extrabold tabular-nums">
            Total Weight: {resumeWeight + interviewWeight}%
          </span>
        </div>

        <form onSubmit={handleSaveWeights} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-[#E5DCD6] dark:border-[#22324A] bg-[#FAF6F4] dark:bg-[#1A273D] p-4 space-y-3 hover:border-[#234E4B]/40 transition">
              <div className="flex items-center justify-between">
                <label htmlFor="resume-weight" className="text-xs font-bold text-[#234E4B] dark:text-slate-100">
                  Resume Match Weight (%)
                </label>
                <span className="text-base font-black text-[#0B6E6E] dark:text-[#4FB3AD] tabular-nums">{resumeWeight}%</span>
              </div>
              <input
                id="resume-weight"
                type="range"
                min={0}
                max={100}
                step={5}
                value={resumeWeight}
                onChange={(e) => {
                  const val = Math.min(100, Math.max(0, Number(e.target.value)));
                  setResumeWeight(val);
                  setInterviewWeight(100 - val);
                }}
                className="w-full accent-[#234E4B] cursor-pointer"
              />
              <input
                type="number"
                min={0}
                max={100}
                value={resumeWeight}
                onChange={(e) => {
                  const val = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                  setResumeWeight(val);
                  setInterviewWeight(100 - val);
                }}
                className="w-full rounded-xl border border-[#DDD0CB] bg-white px-3.5 py-2 text-xs font-bold text-[#234E4B] outline-none focus:border-[#234E4B]"
              />
            </div>

            <div className="rounded-2xl border border-[#E5DCD6] dark:border-[#22324A] bg-[#FAF6F4] dark:bg-[#1A273D] p-4 space-y-3 hover:border-[#EC6745]/50 transition">
              <div className="flex items-center justify-between">
                <label htmlFor="interview-weight" className="text-xs font-bold text-[#234E4B] dark:text-slate-100">
                  Interview Score Weight (%)
                </label>
                <span className="text-base font-black text-[#EC6745] tabular-nums">{interviewWeight}%</span>
              </div>
              <input
                id="interview-weight"
                type="range"
                min={0}
                max={100}
                step={5}
                value={interviewWeight}
                onChange={(e) => {
                  const val = Math.min(100, Math.max(0, Number(e.target.value)));
                  setInterviewWeight(val);
                  setResumeWeight(100 - val);
                }}
                className="w-full accent-[#EC6745] cursor-pointer"
              />
              <input
                type="number"
                min={0}
                max={100}
                value={interviewWeight}
                onChange={(e) => {
                  const val = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                  setInterviewWeight(val);
                  setResumeWeight(100 - val);
                }}
                className="w-full rounded-xl border border-[#DDD0CB] bg-white px-3.5 py-2 text-xs font-bold text-[#234E4B] outline-none focus:border-[#EC6745]"
              />
            </div>
          </div>

          {weightsError && (
            <p role="alert" className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-semibold text-rose-700">
              {weightsError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="rounded-xl bg-[#FAF6F4] dark:bg-[#1A273D] border border-[#E5DCD6] dark:border-[#22324A] px-3.5 py-2 text-[11px] font-medium text-[#3E6B68] dark:text-slate-300">
              Active Formula:{" "}
              <code className="font-bold text-[#234E4B] dark:text-white">
                round({resumeWeight}% × Resume Match + {interviewWeight}% × Interview Score)
              </code>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setResumeWeight(40);
                  setInterviewWeight(60);
                  setWeightsError("");
                }}
                className="rounded-xl border border-[#DDD0CB] bg-white px-4 py-2 text-xs font-semibold text-[#234E4B] hover:bg-[#FAF6F4] transition cursor-pointer"
              >
                Reset (40 / 60)
              </button>
              <button
                type="submit"
                disabled={savingWeights}
                className="rounded-xl bg-[#EC6745] hover:bg-[#D95636] px-5 py-2 text-xs font-bold text-white shadow-xs disabled:opacity-50 transition cursor-pointer"
              >
                {savingWeights ? "Saving..." : "Save Scoring Weights"}
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* 2-Column Governance Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 2: Master Administrator Account */}
        <section className="rounded-3xl border border-[#DDD0CB] bg-white p-6 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 space-y-4">
          <div className="flex items-center gap-3.5 border-b border-[#EAE0DC] dark:border-[#22324A] pb-4">
            <div className="w-11 h-11 rounded-2xl bg-[#234E4B] text-white flex items-center justify-center font-extrabold text-sm shadow-xs shrink-0">
              AD
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#234E4B] dark:text-white">Master Administrator Account</h2>
              <p className="text-xs text-[#5A827F] dark:text-slate-300">Strict single-admin policy enforced across database and APIs.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-[#E5DCD6] dark:border-[#22324A] bg-[#FAF6F4] dark:bg-[#1A273D] p-3.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A827F] dark:text-slate-400 block">Admin Email</span>
              <span className="mt-1 block text-xs font-extrabold text-[#234E4B] dark:text-white break-all">
                {user?.email || "admin@example.com"}
              </span>
            </div>
            <div className="rounded-2xl border border-[#E5DCD6] dark:border-[#22324A] bg-[#FAF6F4] dark:bg-[#1A273D] p-3.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A827F] dark:text-slate-400 block">Access Role</span>
              <span className="mt-1 block text-xs font-extrabold text-[#234E4B] dark:text-white">
                Fixed Master Admin (Superuser)
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/40 p-3.5 text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed">
            <strong>Security Guarantee:</strong> Only one designated administrator account (<code className="font-bold">admin@example.com</code>) exists. Public registration and role selection endpoints strictly prohibit privilege escalation.
          </div>
        </section>

        {/* Card 3: Recruiter Gatekeeping & Approval Policy */}
        <section className="rounded-3xl border border-[#DDD0CB] bg-white p-6 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-[#EAE0DC] dark:border-[#22324A] pb-4">
              <div>
                <h2 className="text-base font-extrabold text-[#234E4B] dark:text-white">Recruiter Gatekeeping &amp; Approval Policy</h2>
                <p className="text-xs text-[#5A827F] dark:text-slate-300">Controlled onboarding workflow for employer accounts.</p>
              </div>
              <Link
                href="/admin/recruiters"
                className="rounded-xl bg-[#E6F4F3] dark:bg-[#1A273D] px-3 py-1.5 text-xs font-bold text-[#0B6E6E] dark:text-[#4FB3AD] hover:bg-[#0B6E6E] hover:text-white transition shrink-0"
              >
                Manage →
              </Link>
            </div>

            <ol className="space-y-3 text-xs text-[#3E6B68] dark:text-slate-300">
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FEF3C7] text-[#92400E] font-extrabold text-[11px]">
                  1
                </span>
                <div>
                  <strong className="text-[#234E4B] dark:text-white">Pending Status:</strong> Newly registered recruiter accounts enter <code className="rounded bg-[#FAF6F4] dark:bg-[#1A273D] px-1.5 py-0.5 font-semibold text-[#234E4B] dark:text-amber-300">pending</code> review by default.
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FEF3C7] text-[#92400E] font-extrabold text-[11px]">
                  2
                </span>
                <div>
                  <strong className="text-[#234E4B]">Access Lockout:</strong> Pending recruiters cannot publish jobs or view candidate resumes until verified.
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#D1FAE5] text-[#065F46] font-extrabold text-[11px]">
                  3
                </span>
                <div>
                  <strong className="text-[#234E4B]">Admin Approval:</strong> Clicking <strong>Approve</strong> grants full hiring and interview management access immediately.
                </div>
              </li>
            </ol>
          </div>
        </section>
      </div>

      {/* Card 4: Evaluation & Eligibility Tiers Reference */}
      <section className="rounded-3xl border border-[#DDD0CB] bg-white p-6 shadow-xs hover:shadow-md transition-all duration-300 space-y-4">
        <div className="border-b border-[#EAE0DC] dark:border-[#22324A] pb-3.5">
          <h2 className="text-base font-extrabold text-[#234E4B] dark:text-white">Automated Interview Eligibility Tiers</h2>
          <p className="text-xs text-[#5A827F] dark:text-slate-300">
            Standardized thresholds governing candidate screening and interview routing.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            {
              range: "0% – 50%",
              tier: "Not Recommended",
              rule: "Not eligible — no interview conducted.",
              badge: "bg-[#FEE2E2] text-[#991B1B]",
            },
            {
              range: "51% – 65%",
              tier: "Conditional",
              rule: "Sent to Recruiter for manual approval.",
              badge: "bg-[#FEF3C7] text-[#92400E]",
            },
            {
              range: "66% – 80%",
              tier: "Recommended",
              rule: "Automatically approved for interview.",
              badge: "bg-[#CCE9E7] text-[#095858]",
            },
            {
              range: "81% – 100%",
              tier: "Highly Recommended",
              rule: "Priority auto-approval for interview.",
              badge: "bg-[#D1FAE5] text-[#065F46]",
            },
          ].map((item) => (
            <div
              key={item.tier}
              className="rounded-2xl border border-[#E5DCD6] dark:border-[#22324A] bg-[#FAF6F4] dark:bg-[#1A273D] p-4 space-y-2 hover:-translate-y-0.5 hover:shadow-sm transition-all"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-black text-[#234E4B] dark:text-white tabular-nums">{item.range}</span>
                <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${item.badge}`}>{item.tier}</span>
              </div>
              <p className="text-xs text-[#3E6B68] dark:text-slate-300 leading-relaxed">{item.rule}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
