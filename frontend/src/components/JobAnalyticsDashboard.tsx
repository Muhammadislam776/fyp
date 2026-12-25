"use client";

import React, { useMemo, useState } from "react";
import type { CandidateApplication, JobOpening } from "@/lib/interviewData";

interface JobAnalyticsDashboardProps {
  job: JobOpening;
  applications: CandidateApplication[];
  onBack: () => void;
  onShare: (job: JobOpening) => void;
  onEditJob: (job: JobOpening) => void;
  onDownloadCsv: (job: JobOpening) => void;
  onOpenCandidate: (application: CandidateApplication) => void;
}

function getScoreBadgeClass(score: number) {
  if (score >= 80) return "bg-[#D1FAE5] text-[#065F46] dark:bg-emerald-950/50 dark:text-emerald-300";
  if (score > 65) return "bg-[#CCE9E7] text-[#095858] dark:bg-teal-950/50 dark:text-teal-300";
  if (score > 50) return "bg-[#FEF3C7] text-[#92400E] dark:bg-amber-950/50 dark:text-amber-300";
  return "bg-[#FEE2E2] text-[#991B1B] dark:bg-rose-950/50 dark:text-rose-300";
}

export default function JobAnalyticsDashboard({
  job,
  applications,
  onBack,
  onShare,
  onEditJob,
  onDownloadCsv,
  onOpenCandidate,
}: JobAnalyticsDashboardProps) {
  const [search, setSearch] = useState("");
  const [recFilter, setRecFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  const stats = useMemo(() => {
    const total = applications.length;
    const rejected = applications.filter((c) => {
      const s = (c.status || "").toLowerCase();
      const r = (c.recommendation || "").toLowerCase();
      return ["rejected", "interview declined", "not eligible"].includes(s) || r.includes("not recommended");
    }).length;
    const conditional = applications.filter((c) =>
      (c.recommendation || "").toLowerCase().includes("conditional")
    ).length;
    const recommended = applications.filter((c) => {
      const r = (c.recommendation || "").toLowerCase();
      return r.includes("recommend") && !r.includes("not") && !r.includes("strongly") && !r.includes("highly");
    }).length;
    const highlyRecommended = applications.filter((c) => {
      const r = (c.recommendation || "").toLowerCase();
      return r.includes("strongly") || r.includes("highly recommended");
    }).length;

    const completed = applications.filter((c) => c.status === "Interview Completed" || (c.overallScore ?? 0) > 0);
    const scheduled = applications.filter((c) => c.status === "Interview Scheduled").length;
    const pendingDecision = applications.filter(
      (c) =>
        !c.recruiterApprovedInterview &&
        (c.matchScore ?? 0) > 50 &&
        !["Not Eligible", "Interview Declined", "Rejected", "Interview Completed", "Interview In Progress"].includes(
          c.status || ""
        )
    ).length;

    const avgMatch = total
      ? Math.round(applications.reduce((acc, c) => acc + (c.matchScore ?? 0), 0) / total)
      : 0;
    const avgInterview = completed.length
      ? Math.round(completed.reduce((acc, c) => acc + (c.overallScore ?? 0), 0) / completed.length)
      : 0;

    return {
      total,
      rejected,
      conditional,
      recommended,
      highlyRecommended,
      completedCount: completed.length,
      scheduled,
      pendingDecision,
      avgMatch,
      avgInterview,
    };
  }, [applications]);

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications.filter((app) => {
      const matchesQ =
        !q ||
        (app.name || "").toLowerCase().includes(q) ||
        (app.accountEmail || app.email || "").toLowerCase().includes(q);
      const matchesRec =
        recFilter === "All" || (app.recommendation || "").toLowerCase() === recFilter.toLowerCase();
      const matchesStatus = statusFilter === "All" || (app.status || "") === statusFilter;
      return matchesQ && matchesRec && matchesStatus;
    });
  }, [applications, search, recFilter, statusFilter]);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Breadcrumb */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3E6B68] hover:text-[#234E4B] dark:text-slate-400 dark:hover:text-white transition cursor-pointer"
      >
        <span>← Job Openings</span>
        <span>/</span>
        <span className="font-bold text-[#234E4B] dark:text-white">{job.title}</span>
      </button>

      {/* Hero Header Card */}
      <div className="relative overflow-hidden rounded-2xl border border-[#DDD0CB] dark:border-slate-700 bg-white dark:bg-slate-800/90 p-5 sm:p-6 shadow-xs">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#234E4B] via-[#0E8A85] to-[#EC6745]" />
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#EC6745] to-[#D95636] text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-sm">
              {(job.company || "SH").slice(0, 3).toUpperCase()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-extrabold text-[#234E4B] dark:text-white tracking-tight">
                  {job.title}
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    job.expiryStatus === "Active"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                      : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      job.expiryStatus === "Active" ? "bg-emerald-500" : "bg-amber-500"
                    }`}
                  />
                  {job.expiryStatus || "Active"}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#5A827F] dark:text-slate-300 mt-1">
                <span className="font-semibold text-[#234E4B] dark:text-white">{job.company}</span> ·{" "}
                {job.location || "Remote"} · {job.workMode || "Remote"} · {job.employmentType || "Full Time"} ·{" "}
                {job.experience || "Entry Level"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onShare(job)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#234E4B]/25 bg-[#FAF6F4] px-3.5 py-2 text-xs font-bold text-[#234E4B] hover:bg-[#234E4B] hover:text-white transition cursor-pointer dark:border-teal-700 dark:bg-slate-700 dark:text-teal-200"
            >
              <span>Share Job</span>
            </button>
            <button
              type="button"
              onClick={() => onEditJob(job)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-[#234E4B] dark:text-slate-200 hover:bg-slate-50 transition cursor-pointer"
            >
              <span>Edit Job</span>
            </button>
            <button
              type="button"
              onClick={() => onDownloadCsv(job)}
              disabled={!applications.length}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#EC6745] hover:bg-[#D95636] px-4 py-2 text-xs font-bold text-white shadow-xs disabled:opacity-45 transition cursor-pointer"
            >
              <span>Download CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* 5 KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="rounded-2xl bg-gradient-to-br from-[#173735] to-[#0B6E6E] p-4 text-white shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">Total Applications</p>
          <p className="mt-1.5 text-3xl font-black tabular-nums">{stats.total}</p>
          <p className="mt-1 text-[11px] text-white/75">
            Avg Match: <span className="font-bold text-white">{stats.avgMatch}%</span>
          </p>
        </div>

        <div className="rounded-2xl border border-[#DDD0CB] dark:border-slate-700 bg-white dark:bg-slate-800 p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#5A827F]">Highly Recommended</p>
          <p className="mt-1.5 text-3xl font-black text-[#16A34A] tabular-nums">{stats.highlyRecommended}</p>
          <p className="mt-1 text-[11px] text-[#5A827F]">81% – 100% Priority</p>
        </div>

        <div className="rounded-2xl border border-[#DDD0CB] dark:border-slate-700 bg-white dark:bg-slate-800 p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#5A827F]">Recommended</p>
          <p className="mt-1.5 text-3xl font-black text-[#0B6E6E] dark:text-teal-400 tabular-nums">
            {stats.recommended}
          </p>
          <p className="mt-1 text-[11px] text-[#5A827F]">66% – 80% Eligible</p>
        </div>

        <div className="rounded-2xl border border-[#DDD0CB] dark:border-slate-700 bg-white dark:bg-slate-800 p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#5A827F]">Conditional</p>
          <p className="mt-1.5 text-3xl font-black text-[#D97706] tabular-nums">{stats.conditional}</p>
          <p className="mt-1 text-[11px] text-[#5A827F]">{stats.pendingDecision} awaiting decision</p>
        </div>

        <div className="rounded-2xl border border-[#DDD0CB] dark:border-slate-700 bg-white dark:bg-slate-800 p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#5A827F]">Not Recommended</p>
          <p className="mt-1.5 text-3xl font-black text-[#DC2626] tabular-nums">{stats.rejected}</p>
          <p className="mt-1 text-[11px] text-[#5A827F]">≤ 50% or Declined</p>
        </div>
      </div>

      {/* Mid Row: Pipeline Telemetry + Job Record Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Interview & Pipeline Metrics */}
        <div className="lg:col-span-5 rounded-2xl border border-[#DDD0CB] dark:border-slate-700 bg-white dark:bg-slate-800 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
            <div>
              <h2 className="text-sm font-bold text-[#234E4B] dark:text-white">Pipeline &amp; Interview Metrics</h2>
              <p className="text-[11px] text-[#5A827F]">Evaluation telemetry for this opening</p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E6F4F3] text-[#0B6E6E]">
              {stats.completedCount} Completed
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-[#FAF6F4] dark:bg-slate-900 p-3 border border-[#E5DCD6] dark:border-slate-700">
              <div className="text-[10px] font-bold uppercase text-[#5A827F]">Avg Match</div>
              <div className="mt-1 text-xl font-extrabold text-[#234E4B] dark:text-white tabular-nums">
                {stats.avgMatch}%
              </div>
            </div>
            <div className="rounded-xl bg-[#FAF6F4] dark:bg-slate-900 p-3 border border-[#E5DCD6] dark:border-slate-700">
              <div className="text-[10px] font-bold uppercase text-[#5A827F]">Avg Interview</div>
              <div className="mt-1 text-xl font-extrabold text-[#0B6E6E] dark:text-teal-300 tabular-nums">
                {stats.avgInterview}/100
              </div>
            </div>
            <div className="rounded-xl bg-[#FAF6F4] dark:bg-slate-900 p-3 border border-[#E5DCD6] dark:border-slate-700">
              <div className="text-[10px] font-bold uppercase text-[#5A827F]">Scheduled</div>
              <div className="mt-1 text-xl font-extrabold text-[#EC6745] tabular-nums">{stats.scheduled}</div>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            {[
              { label: "Highly Recommended", count: stats.highlyRecommended, color: "bg-[#16A34A]" },
              { label: "Recommended", count: stats.recommended, color: "bg-[#0B6E6E]" },
              { label: "Conditional", count: stats.conditional, color: "bg-[#F59E0B]" },
              { label: "Not Recommended / Declined", count: stats.rejected, color: "bg-[#DC2626]" },
            ].map((row) => {
              const pct = stats.total ? Math.round((row.count / stats.total) * 100) : 0;
              return (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#3E6B68] dark:text-slate-300">{row.label}</span>
                    <span className="font-bold text-[#234E4B] dark:text-white tabular-nums">
                      {row.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                    <div className={`h-full rounded-full ${row.color} transition-all`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Job Record & Requirements */}
        <div className="lg:col-span-7 rounded-2xl border border-[#DDD0CB] dark:border-slate-700 bg-white dark:bg-slate-800 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
            <div>
              <h2 className="text-sm font-bold text-[#234E4B] dark:text-white">Job Record &amp; Requirements</h2>
              <p className="text-[11px] text-[#5A827F]">Complete specification for this role</p>
            </div>
            <span className="text-[11px] font-semibold text-[#5A827F]">
              Posted: {job.postedDate || "Recently"}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl bg-[#FAF6F4] dark:bg-slate-900 p-3 border border-[#E5DCD6] dark:border-slate-700">
              <span className="text-[10px] font-bold uppercase text-[#5A827F] block">Department</span>
              <span className="font-bold text-[#234E4B] dark:text-white mt-0.5 block">
                {job.department || "Engineering"}
              </span>
            </div>
            <div className="rounded-xl bg-[#FAF6F4] dark:bg-slate-900 p-3 border border-[#E5DCD6] dark:border-slate-700">
              <span className="text-[10px] font-bold uppercase text-[#5A827F] block">Duration</span>
              <span className="font-bold text-[#234E4B] dark:text-white mt-0.5 block">
                {job.interviewDuration || "10 minutes"}
              </span>
            </div>
            <div className="rounded-xl bg-[#FAF6F4] dark:bg-slate-900 p-3 border border-[#E5DCD6] dark:border-slate-700">
              <span className="text-[10px] font-bold uppercase text-[#5A827F] block">Work Mode</span>
              <span className="font-bold text-[#234E4B] dark:text-white mt-0.5 block">
                {job.workMode || "Remote"}
              </span>
            </div>
            <div className="rounded-xl bg-[#FAF6F4] dark:bg-slate-900 p-3 border border-[#E5DCD6] dark:border-slate-700">
              <span className="text-[10px] font-bold uppercase text-[#5A827F] block">Expiry</span>
              <span className="font-bold text-[#234E4B] dark:text-white mt-0.5 block">
                {job.expiryDate || "Open"}
              </span>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold text-[#234E4B] dark:text-slate-200 mb-1.5">Required Skills</h3>
            <div className="flex flex-wrap gap-1.5">
              {(job.technicalSkills || []).length > 0 ? (
                job.technicalSkills!.map((skill) => (
                  <span
                    key={skill}
                    className="px-2.5 py-1 rounded-lg bg-[#E6F4F3] text-[#0B6E6E] dark:bg-teal-950/50 dark:text-teal-300 text-xs font-semibold"
                  >
                    {skill}
                  </span>
                ))
              ) : (
                <span className="text-xs text-[#5A827F]">No specific technical skills listed.</span>
              )}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold text-[#234E4B] dark:text-slate-200 mb-1">Role Description</h3>
            <p className="text-xs text-[#3E6B68] dark:text-slate-300 leading-relaxed line-clamp-4 whitespace-pre-wrap">
              {job.description || "No description has been added for this role."}
            </p>
          </div>
        </div>
      </div>

      {/* Candidate Applications Table for this Job */}
      <div className="rounded-2xl border border-[#DDD0CB] dark:border-slate-700 bg-white dark:bg-slate-800 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#234E4B] dark:text-white">
              Candidate Applications ({filteredApps.length})
            </h2>
            <p className="text-xs text-[#5A827F]">Complete record of every applicant for {job.title}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              placeholder="Search candidate..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#FAF6F4] dark:bg-slate-900 px-3 py-2 text-xs outline-none focus:border-[#234E4B]"
            />
            <select
              value={recFilter}
              onChange={(e) => setRecFilter(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#FAF6F4] dark:bg-slate-900 px-3 py-2 text-xs outline-none"
            >
              <option value="All">All Recommendations</option>
              <option value="Highly Recommended">Highly Recommended</option>
              <option value="Recommended">Recommended</option>
              <option value="Conditional">Conditional</option>
              <option value="Not Recommended">Not Recommended</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#FAF6F4] dark:bg-slate-900 px-3 py-2 text-xs outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Pending Interview Approval">Pending Approval</option>
              <option value="Interview Approved">Interview Approved</option>
              <option value="Interview Scheduled">Interview Scheduled</option>
              <option value="Interview Completed">Interview Completed</option>
              <option value="Not Eligible">Not Eligible</option>
              <option value="Interview Declined">Interview Declined</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
          <table className="w-full min-w-[900px] text-left text-xs">
            <thead className="bg-[#FAF6F4] dark:bg-slate-900 text-[11px] font-bold uppercase text-[#5A827F]">
              <tr>
                <th className="px-4 py-3">Candidate</th>
                <th className="px-4 py-3">Applied</th>
                <th className="px-4 py-3">Resume Match</th>
                <th className="px-4 py-3">Breakdown (S/E/Ed)</th>
                <th className="px-4 py-3">Recommendation</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Interview</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
              {filteredApps.map((app) => (
                <tr key={app.id} className="hover:bg-[#FAF6F4]/70 dark:hover:bg-slate-700/40 transition">
                  <td className="px-4 py-3">
                    <p className="font-bold text-[#234E4B] dark:text-white">{app.name}</p>
                    <p className="text-[11px] text-[#5A827F]">{app.accountEmail || app.email}</p>
                  </td>
                  <td className="px-4 py-3 text-[#3E6B68] dark:text-slate-300">
                    {app.appliedDate || "Recently"}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-1 rounded-md font-bold ${getScoreBadgeClass(app.matchScore ?? 0)}`}>
                      {app.matchScore ?? 0}%
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[11px] text-[#5A827F] tabular-nums">
                    {app.skillsMatchScore ?? 0}% / {app.experienceMatchScore ?? 0}% / {app.educationMatchScore ?? 0}%
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#234E4B] dark:text-slate-200">
                    {app.recommendation || "Unrated"}
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-700 text-[#234E4B] dark:text-slate-200 font-semibold text-[11px]">
                      {app.status || "Application submitted"}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-bold text-[#234E4B] dark:text-white tabular-nums">
                    {app.overallScore ?? 0}/100
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenCandidate(app)}
                      className="rounded-lg border border-[#234E4B]/30 px-3 py-1.5 font-bold text-[#234E4B] hover:bg-[#234E4B] hover:text-white dark:border-teal-600 dark:text-teal-300 transition cursor-pointer"
                    >
                      View Review
                    </button>
                  </td>
                </tr>
              ))}
              {filteredApps.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-[#5A827F]">
                    {applications.length === 0
                      ? "No candidates have applied to this job yet."
                      : "No candidates match your current filters."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
