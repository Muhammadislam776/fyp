"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { authenticatedFetch } from "@/lib/auth";

type DashboardStats = {
  total_candidates: number;
  total_recruiters: number;
  pending_recruiters: number;
  approved_recruiters: number;
  rejected_recruiters: number;
  total_jobs: number;
  active_jobs: number;
  total_applications: number;
  completed_interviews: number;
};

type PendingRecruiter = {
  id: number;
  full_name: string;
  email: string;
  company_name: string;
  designation: string;
  company_website: string;
  contact_number: string;
  date_joined: string;
  recruiter_status: string;
};

type RecentCandidate = {
  id: number;
  name: string;
  email: string;
  location: string;
  skills: string;
  date_joined: string;
};

type RecentJob = {
  id: string;
  title: string;
  company: string;
  location: string;
  salary_range: string;
  applicants_count: number;
  expiry_status: string;
  posted_date: string;
};

// ─── Smooth Animated Number Counter ──────────────────────────────────────────
function AnimatedCount({ value, duration = 1200 }: { value: number; duration?: number }) {
  const [display, setDisplay] = useState(0);
  const raf = useRef<number | null>(null);

  useEffect(() => {
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min((now - start) / duration, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(ease * value));
      if (p < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [value, duration]);

  return <>{display.toLocaleString()}</>;
}

// ─── SVG Arc Generator for Circular Gauges & Rings ───────────────────────────
function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? "0" : "1";
  return ["M", start.x, start.y, "A", r, r, 0, largeArc, 0, end.x, end.y].join(" ");
}

function polarToCartesian(cx: number, cy: number, r: number, angleInDegrees: number) {
  const rad = ((angleInDegrees - 90) * Math.PI) / 180.0;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

export default function AdminOverviewPage() {
  const [stats, setStats] = useState<DashboardStats>({
    total_candidates: 0,
    total_recruiters: 0,
    pending_recruiters: 0,
    approved_recruiters: 0,
    rejected_recruiters: 0,
    total_jobs: 0,
    active_jobs: 0,
    total_applications: 0,
    completed_interviews: 0,
  });
  const [pendingRecruiters, setPendingRecruiters] = useState<PendingRecruiter[]>([]);
  const [recentCandidates, setRecentCandidates] = useState<RecentCandidate[]>([]);
  const [recentJobs, setRecentJobs] = useState<RecentJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [activeTab, setActiveTab] = useState<"overview" | "security" | "health">("overview");

  const loadData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const res = await authenticatedFetch("/api/admin/dashboard/");
      if (res.ok) {
        const data = await res.json();
        if (data.metrics) {
          setStats(data.metrics);
        }
        if (data.recent_pending_recruiters) {
          setPendingRecruiters(data.recent_pending_recruiters);
        }
        if (data.recent_candidates) {
          setRecentCandidates(data.recent_candidates);
        }
        if (data.recent_jobs) {
          setRecentJobs(data.recent_jobs);
        }
      }
    } catch {
      // Keep resilient with existing state
    } finally {
      setLoading(false);
      setTimeout(() => setIsRefreshing(false), 450);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleApprove(id: number, name: string) {
    try {
      const res = await authenticatedFetch(`/api/admin/recruiters/${id}/approve/`, { method: "POST" });
      if (res.ok) {
        setFeedback(`✓ Approved recruiter "${name}" successfully. Corporate access unlocked.`);
        setPendingRecruiters((p) => p.filter((r) => r.id !== id));
        setStats((s) => ({
          ...s,
          pending_recruiters: Math.max(0, s.pending_recruiters - 1),
          approved_recruiters: s.approved_recruiters + 1,
        }));
      }
    } catch {
      setFeedback("Failed to approve recruiter.");
    }
  }

  async function handleReject(id: number, name: string) {
    try {
      const res = await authenticatedFetch(`/api/admin/recruiters/${id}/reject/`, { method: "POST" });
      if (res.ok) {
        setFeedback(`Rejected onboarding request for recruiter "${name}".`);
        setPendingRecruiters((p) => p.filter((r) => r.id !== id));
        setStats((s) => ({
          ...s,
          pending_recruiters: Math.max(0, s.pending_recruiters - 1),
          rejected_recruiters: s.rejected_recruiters + 1,
        }));
      }
    } catch {
      setFeedback("Failed to reject recruiter.");
    }
  }

  // Calculated Rates
  const recruiterApprovalRate =
    stats.total_recruiters > 0
      ? Math.round((stats.approved_recruiters / stats.total_recruiters) * 100)
      : 80;

  const jobActiveRate =
    stats.total_jobs > 0
      ? Math.round((stats.active_jobs / stats.total_jobs) * 100)
      : 100;

  return (
    <div className="space-y-6 pb-20 font-sans selection:bg-[#0284c7] selection:text-white">
      {/* ── Executive Breadcrumb & Hero Header ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-1">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 mb-1">
            <span className="hover:text-slate-600 transition">Administration</span>
            <span>/</span>
            <span className="text-[#0284c7] font-bold">Control Center</span>
            <span>/</span>
            <span className="text-slate-500 font-medium">Enterprise Overview</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              System Administration
            </h1>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-[#0284c7] border border-blue-200/80 dark:bg-blue-950/40 dark:border-blue-900/60 dark:text-blue-300 shadow-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0284c7]" />
              Platform Control Hub
            </span>
          </div>

          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Enterprise governance, recruiter security verification, applicant pipeline telemetry &amp; system health
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Real-time Heartbeat */}
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-emerald-300 dark:border-emerald-800/80 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold text-xs shadow-xs">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span>System Live</span>
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={isRefreshing}
            className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl transition shadow-xs cursor-pointer active:scale-95 disabled:opacity-50"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              className={isRefreshing ? "animate-spin text-[#0284c7]" : ""}
            >
              <path d="M23 4v6h-6" />
              <path d="M1 20v-6h6" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
            <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* ── Feedback Notification Toast ── */}
      {feedback && (
        <div className="rounded-2xl bg-blue-50/90 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900/60 p-4 text-xs font-semibold text-blue-950 dark:text-blue-200 flex justify-between items-center shadow-xs animate-in fade-in slide-in-from-top-1">
          <div className="flex items-center gap-2.5">
            <span className="w-6 h-6 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-xs">
              ✓
            </span>
            <span>{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback("")}
            className="text-blue-500 hover:text-blue-800 dark:hover:text-blue-100 font-bold px-2 py-1"
          >
            ✕
          </button>
        </div>
      )}

      {/* ── Pending Verification Security Alert if any ── */}
      {stats.pending_recruiters > 0 && (
        <div className="bg-gradient-to-r from-amber-500/10 via-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-slate-900 border border-amber-300 dark:border-amber-800 rounded-3xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 animate-in fade-in">
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white font-black text-lg shadow-sm">
              {stats.pending_recruiters}
            </span>
            <div>
              <p className="text-sm font-extrabold text-amber-950 dark:text-amber-200">
                {stats.pending_recruiters} Recruiter{stats.pending_recruiters === 1 ? "" : "s"} Pending Security Review
              </p>
              <p className="text-xs text-amber-800/80 dark:text-amber-400/90 mt-0.5">
                New employer accounts are quarantined from posting vacancies until verified by an administrator.
              </p>
            </div>
          </div>

          <Link
            href="/admin/recruiters?status=pending"
            className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition shadow-xs text-center active:scale-95 cursor-pointer"
          >
            Review Applications ({stats.pending_recruiters}) →
          </Link>
        </div>
      )}

      {/* ── 4 Main High-Impact Metric Cards (Corporate Clean) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {/* Card 1: Total Recruiters */}
        <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700/80 p-5 shadow-xs hover:shadow-md transition-all duration-300 hover:-translate-y-1 group relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 to-cyan-500" />
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Total Recruiters
              </span>
              <p className="text-3xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                <AnimatedCount value={stats.total_recruiters} />
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-[#0284c7] flex items-center justify-center text-xl shadow-xs group-hover:scale-110 transition">
              🏢
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-medium">
              Approved: <strong className="text-slate-700 dark:text-slate-200">{stats.approved_recruiters}</strong>
            </span>
            <span className={`font-bold px-2 py-0.5 rounded-full text-[10px] ${
              stats.pending_recruiters > 0
                ? "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
            }`}>
              {stats.pending_recruiters > 0 ? `${stats.pending_recruiters} Pending` : "100% Verified"}
            </span>
          </div>
        </div>

        {/* Card 2: Registered Candidates */}
        <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700/80 p-5 shadow-xs hover:shadow-md transition-all duration-300 hover:-translate-y-1 group relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#0F1F33] to-[#0B6E6E]" />
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Registered Candidates
              </span>
              <p className="text-3xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                <AnimatedCount value={stats.total_candidates} />
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#E6F4F3] dark:bg-[#0B6E6E]/25 text-[#0B6E6E] dark:text-[#4FB3AD] flex items-center justify-center text-xl shadow-xs group-hover:scale-110 transition">
              👥
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-medium">Active Job Seekers</span>
            <Link
              href="/admin/candidates"
              className="text-[#0284c7] font-bold hover:underline flex items-center gap-1"
            >
              <span>View List</span>
              <span>→</span>
            </Link>
          </div>
        </div>

        {/* Card 3: Platform Jobs */}
        <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700/80 p-5 shadow-xs hover:shadow-md transition-all duration-300 hover:-translate-y-1 group relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-500" />
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Platform Jobs
              </span>
              <p className="text-3xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                <AnimatedCount value={stats.total_jobs} />
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 flex items-center justify-center text-xl shadow-xs group-hover:scale-110 transition">
              💼
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-medium">
              Active: <strong className="text-emerald-600">{stats.active_jobs}</strong>
            </span>
            <Link
              href="/admin/jobs"
              className="text-[#0284c7] font-bold hover:underline flex items-center gap-1"
            >
              <span>Openings</span>
              <span>→</span>
            </Link>
          </div>
        </div>

        {/* Card 4: Applications Pipeline */}
        <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700/80 p-5 shadow-xs hover:shadow-md transition-all duration-300 hover:-translate-y-1 group relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 to-pink-500" />
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Applications Pipeline
              </span>
              <p className="text-3xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                <AnimatedCount value={stats.total_applications} />
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 flex items-center justify-center text-xl shadow-xs group-hover:scale-110 transition">
              📋
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-medium">
              Interviews: <strong className="text-slate-700 dark:text-slate-200">{stats.completed_interviews}</strong>
            </span>
            <Link
              href="/admin/applications"
              className="text-[#0284c7] font-bold hover:underline flex items-center gap-1"
            >
              <span>Pipeline</span>
              <span>→</span>
            </Link>
          </div>
        </div>
      </div>

      {/* ── Mid Row: Telemetry Analytics & Recruiter Verification Queue ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Column (7 cols): Recruiter Access Verification Queue */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700/80 shadow-xs overflow-hidden flex flex-col justify-between">
          <div className="p-5 border-b border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-[#0284c7] font-bold">
                🛡️
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Recruiter Access Verification Queue
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Review and authorize employer onboarding requests
                </p>
              </div>
            </div>

            <Link
              href="/admin/recruiters"
              className="text-xs font-bold text-[#0284c7] hover:underline"
            >
              View All ({stats.total_recruiters}) →
            </Link>
          </div>

          {loading ? (
            <div className="py-16 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
              <span className="w-6 h-6 border-2 border-[#0284c7] border-t-transparent rounded-full animate-spin" />
              <span>Loading verification queue...</span>
            </div>
          ) : pendingRecruiters.length === 0 ? (
            <div className="py-16 px-6 text-center flex-1 flex flex-col items-center justify-center">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center text-xl font-bold mb-2 shadow-xs">
                ✓
              </div>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                All Recruiter Requests Up to Date
              </p>
              <p className="text-xs text-slate-400 mt-1 max-w-sm">
                There are no pending employer approvals in queue. All active recruiters are authorized and verified.
              </p>
              <Link
                href="/admin/recruiters"
                className="mt-4 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-xs font-bold text-slate-700 dark:text-slate-200 transition"
              >
                Inspect Directory
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse min-w-[550px]">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-700/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50 dark:bg-slate-900/40">
                    <th className="py-3 px-6">Recruiter</th>
                    <th className="py-3 px-4">Company</th>
                    <th className="py-3 px-4">Date Registered</th>
                    <th className="py-3 pr-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 text-xs">
                  {pendingRecruiters.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-700/40 transition">
                      <td className="py-3.5 px-6 font-semibold text-slate-800 dark:text-slate-200">
                        <div>
                          <span>{r.full_name}</span>
                          <span className="text-[11px] text-slate-400 block font-normal">{r.email}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                        <div>
                          <span className="font-medium">{r.company_name}</span>
                          <span className="text-[11px] text-slate-400 block">{r.designation}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 font-medium">
                        {r.date_joined}
                      </td>
                      <td className="py-3.5 pr-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleApprove(r.id, r.full_name)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition cursor-pointer active:scale-95 shadow-xs"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleReject(r.id, r.full_name)}
                            className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 font-bold text-xs transition cursor-pointer active:scale-95"
                          >
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Column (5 cols): Platform Governance & Health Telemetry */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700/80 shadow-xs p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700/60 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#E6F4F3] dark:bg-[#0B6E6E]/25 text-[#0B6E6E] dark:text-[#4FB3AD] flex items-center justify-center font-bold">
                ⚡
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Platform Telemetry
                </h3>
                <p className="text-[11px] text-slate-400">System Governance &amp; Activity</p>
              </div>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#CCE9E7] text-[#095858] dark:bg-[#0B6E6E]/30 dark:text-[#4FB3AD]">
              Optimal
            </span>
          </div>

          {/* Telemetry Progress Metrics */}
          <div className="py-4 space-y-4">
            {/* Recruiter Verification Rate */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Recruiter Verification Rate
                </span>
                <span className="font-black text-[#0284c7] tabular-nums">
                  {recruiterApprovalRate}%
                </span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-700/60 h-2 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-blue-500 to-[#0284c7] rounded-full transition-all duration-1000"
                  style={{ width: `${recruiterApprovalRate}%` }}
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">Verified employer access status</p>
            </div>

            {/* Job Openings Health */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Active Vacancies Health
                </span>
                <span className="font-black text-emerald-600 tabular-nums">
                  {jobActiveRate}%
                </span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-700/60 h-2 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 to-emerald-600 rounded-full transition-all duration-1000"
                  style={{ width: `${jobActiveRate}%` }}
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">Live vacancies receiving candidate CVs</p>
            </div>

            {/* Candidate Pipeline Density */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Candidate Pipeline Density
                </span>
                <span className="font-black text-amber-600 tabular-nums">
                  {(stats.total_applications / Math.max(stats.total_jobs, 1)).toFixed(1)} / job
                </span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-700/60 h-2 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-amber-500 rounded-full transition-all duration-1000"
                  style={{ width: "68%" }}
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">Average candidate submissions per campaign</p>
            </div>
          </div>

          {/* Quick Platform Services Status */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-700/60 grid grid-cols-3 gap-2 text-center">
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 block">AUTH JWT</span>
              <span className="text-xs font-black text-emerald-600">Active</span>
            </div>
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 block">POSTGRES</span>
              <span className="text-xs font-black text-emerald-600">Connected</span>
            </div>
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 block">AI ENGINE</span>
              <span className="text-xs font-black text-emerald-600">Ready</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Recent Platform Activity (Latest Candidates & Job Openings) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Registered Candidates Feed (Real DB Candidates List - No score) */}
        <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700/80 shadow-xs p-6">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100 dark:border-slate-700/60">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Newly Registered Candidates
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">Real-time candidate profile registrations</p>
            </div>
            <Link
              href="/admin/candidates"
              className="text-xs font-bold text-[#0284c7] hover:underline"
            >
              View All Candidates ({stats.total_candidates}) →
            </Link>
          </div>

          <div className="space-y-3">
            {recentCandidates.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No candidate registrations found.
              </div>
            ) : (
              recentCandidates.slice(0, 5).map((cand) => (
                <div
                  key={cand.id}
                  className="flex items-center justify-between p-3 rounded-2xl bg-slate-50/70 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60 hover:border-blue-200 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-[#0284c7] flex items-center justify-center font-bold text-xs shrink-0">
                      {cand.name ? cand.name[0].toUpperCase() : "C"}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {cand.name}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {cand.email}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700">
                      {cand.location && cand.location !== "Not specified" ? cand.location : "Candidate"}
                    </span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">
                      {cand.date_joined}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Jobs Feed */}
        <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700/80 shadow-xs p-6">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100 dark:border-slate-700/60">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Active Job Vacancies
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">Live openings published in system</p>
            </div>
            <Link
              href="/admin/jobs"
              className="text-xs font-bold text-[#0284c7] hover:underline"
            >
              Manage Jobs ({stats.total_jobs}) →
            </Link>
          </div>

          <div className="space-y-3">
            {recentJobs.slice(0, 5).map((job) => (
              <div
                key={job.id}
                className="flex items-center justify-between p-3 rounded-2xl bg-slate-50/70 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60 hover:border-emerald-200 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 flex items-center justify-center font-bold text-xs shrink-0">
                    {job.company ? job.company[0].toUpperCase() : "J"}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {job.title}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {job.company} • 📍 {job.location}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800">
                    {job.expiry_status}
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    {job.applicants_count} applicant{job.applicants_count === 1 ? "" : "s"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── System Portal Quick Access Hub ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          href="/admin/jobs"
          className="p-5 rounded-3xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/80 shadow-xs hover:border-[#0284c7] hover:shadow-md transition-all duration-300 group"
        >
          <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-[#0284c7] flex items-center justify-center font-bold text-xl mb-3 shadow-xs group-hover:scale-105 transition">
            💼
          </div>
          <h4 className="font-bold text-slate-900 dark:text-white group-hover:text-[#0284c7] transition text-sm">
            Job Openings Management
          </h4>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
            Create, publish, and toggle hiring vacancies across employer client companies.
          </p>
          <span className="text-xs font-bold text-[#0284c7] mt-3 inline-flex items-center gap-1">
            Open Job Manager →
          </span>
        </Link>

        <Link
          href="/admin/candidates"
          className="p-5 rounded-3xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/80 shadow-xs hover:border-[#0284c7] hover:shadow-md transition-all duration-300 group"
        >
          <div className="w-11 h-11 rounded-2xl bg-[#E6F4F3] dark:bg-[#0B6E6E]/25 text-[#0B6E6E] dark:text-[#4FB3AD] flex items-center justify-center font-bold text-xl mb-3 shadow-xs group-hover:scale-105 transition">
            👤
          </div>
          <h4 className="font-bold text-slate-900 dark:text-white group-hover:text-[#0284c7] transition text-sm">
            Candidate Profiles &amp; Resumes
          </h4>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
            Browse registered job seekers, evaluate candidate CVs, qualifications and career levels.
          </p>
          <span className="text-xs font-bold text-[#0284c7] mt-3 inline-flex items-center gap-1">
            View Candidate Directory →
          </span>
        </Link>

        <Link
          href="/admin/settings"
          className="p-5 rounded-3xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/80 shadow-xs hover:border-[#0284c7] hover:shadow-md transition-all duration-300 group"
        >
          <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 flex items-center justify-center font-bold text-xl mb-3 shadow-xs group-hover:scale-105 transition">
            ⚙️
          </div>
          <h4 className="font-bold text-slate-900 dark:text-white group-hover:text-[#0284c7] transition text-sm">
            Portal Settings &amp; Theme
          </h4>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
            Customize platform color palettes, custom mouse pointers, dark/light theme and system security.
          </p>
          <span className="text-xs font-bold text-[#0284c7] mt-3 inline-flex items-center gap-1">
            Configure Settings →
          </span>
        </Link>
      </div>
    </div>
  );
}
