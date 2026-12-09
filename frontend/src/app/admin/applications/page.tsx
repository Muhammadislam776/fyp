"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { authenticatedFetch } from "@/lib/auth";

type ApplicationResumeProfile = {
  skills?: string[];
  languages?: string[];
  experience?: { title?: string; summary?: string; level?: string };
  education?: { degree?: string; institute?: string };
  work_experience?: Array<{ title?: string; company?: string; dates?: string; description?: string; details?: string }>;
  education_history?: Array<{ degree?: string; institute?: string; dates?: string; details?: string }>;
  projects?: Array<{ name?: string; description?: string; skills?: string[] }>;
  certifications?: string[];
  match?: {
    method?: string;
    formula?: string;
    skills_matched?: string[];
    skills_missing?: string[];
  };
};

type ApplicationItem = {
  id: string;
  name: string;
  email: string;
  job_id: string;
  job_title: string;
  company: string;
  status: string;
  match_score: number;
  overall_score: number;
  skills_match_score: number;
  experience_match_score: number;
  education_match_score: number;
  skills_matched: string[];
  skills_missing: string[];
  parsed_data: ApplicationResumeProfile;
  interview_questions: string[];
  scheduled_interview_at: string | null;
  recommendation: string;
  applied_date: string;
};

type ApplicationStats = {
  total_applications: number;
  high_match_score: number;
  recommended: number;
  interview_scheduled: number;
};

export default function AdminApplicationsPage() {
  const [applications, setApplications] = useState<ApplicationItem[]>([]);
  const [stats, setStats] = useState<ApplicationStats>({
    total_applications: 0,
    high_match_score: 0,
    recommended: 0,
    interview_scheduled: 0,
  });
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");

  // Filters State matching Reference UI
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Statuses");
  const [recommendationFilter, setRecommendationFilter] = useState("All");
  const [scoreRangeFilter, setScoreRangeFilter] = useState("All Scores");

  // Pagination State
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  // Detail Modal State
  const [selectedApp, setSelectedApp] = useState<ApplicationItem | null>(null);

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      if (statusFilter !== "All Statuses") params.set("status", statusFilter);
      if (recommendationFilter !== "All") params.set("recommendation", recommendationFilter);
      if (scoreRangeFilter !== "All Scores") params.set("score_range", scoreRangeFilter);

      const res = await authenticatedFetch(`/api/admin/applications/?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data.applications && Array.isArray(data.applications)) {
          setApplications(data.applications);
          if (data.stats) setStats(data.stats);
        } else if (Array.isArray(data)) {
          setApplications(data);
        }
      }
    } catch {
      // Keep resilient
    } finally {
      setLoading(false);
    }
  }, [searchQuery, statusFilter, recommendationFilter, scoreRangeFilter]);

  useEffect(() => {
    void fetchApplications();
  }, [fetchApplications]);

  function handleClearFilters() {
    setSearchQuery("");
    setStatusFilter("All Statuses");
    setRecommendationFilter("All");
    setScoreRangeFilter("All Scores");
    setCurrentPage(1);
    setToast("Filters reset to default.");
    setTimeout(() => setToast(""), 3000);
  }

  // Pagination slice
  const totalApps = applications.length;
  const totalPages = Math.max(1, Math.ceil(totalApps / rowsPerPage));
  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = Math.min(startIndex + rowsPerPage, totalApps);
  const paginatedApps = useMemo(() => {
    return applications.slice(startIndex, endIndex);
  }, [applications, startIndex, endIndex]);

  return (
    <div className="space-y-6 pb-16 font-sans">
      {/* ── Top Header matching Reference UI ── */}
      <div>
        <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-slate-800 dark:text-slate-100">
          Candidate Applications
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Organisation: <span className="font-semibold text-slate-700 dark:text-slate-300">SmartHire</span>
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Review and manage all candidate applications
        </p>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="rounded-xl border border-sky-200 bg-sky-50 dark:bg-sky-950/40 px-4 py-3 text-xs font-bold text-[#0284c7] dark:text-sky-300 flex items-center justify-between shadow-xs animate-in fade-in">
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast("")}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-sm"
          >
            ✕
          </button>
        </div>
      )}

      {/* ── Filter Toolbar with Floating Labels (Exact match of Reference Image) ── */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search Box */}
          <div className="relative flex-1 min-w-[220px]">
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search applications..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2.5 pl-10 pr-4 text-xs text-slate-800 dark:text-slate-200 outline-none focus:border-[#0284c7] transition"
            />
          </div>

          {/* Filter 1: Status with Floating Label */}
          <div className="relative min-w-[145px]">
            <label className="absolute -top-2 left-3 bg-white dark:bg-slate-800 px-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400 z-10">
              Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2.5 px-3 text-xs text-slate-700 dark:text-slate-200 font-medium outline-none focus:border-[#0284c7] cursor-pointer appearance-none transition pr-8"
            >
              <option value="All Statuses">All Statuses</option>
              <option value="Interview Scheduled">Interview Scheduled</option>
              <option value="Under Review">Under Review</option>
              <option value="Interview Completed">Interview Completed</option>
              <option value="Shortlisted">Shortlisted</option>
              <option value="Rejected">Rejected</option>
              <option value="Hired">Hired</option>
            </select>
            <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 text-[10px]">
              ▼
            </span>
          </div>

          {/* Filter 2: Recommendation with Floating Label */}
          <div className="relative min-w-[140px]">
            <label className="absolute -top-2 left-3 bg-white dark:bg-slate-800 px-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400 z-10">
              Recommendation
            </label>
            <select
              value={recommendationFilter}
              onChange={(e) => {
                setRecommendationFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2.5 px-3 text-xs text-slate-700 dark:text-slate-200 font-medium outline-none focus:border-[#0284c7] cursor-pointer appearance-none transition pr-8"
            >
              <option value="All">All</option>
              <option value="Strongly Recommended">Strongly Recommended</option>
              <option value="Recommended">Recommended</option>
              <option value="Not Recommended">Not Recommended</option>
            </select>
            <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 text-[10px]">
              ▼
            </span>
          </div>

          {/* Filter 3: Score Range with Floating Label */}
          <div className="relative min-w-[135px]">
            <label className="absolute -top-2 left-3 bg-white dark:bg-slate-800 px-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400 z-10">
              Score Range
            </label>
            <select
              value={scoreRangeFilter}
              onChange={(e) => {
                setScoreRangeFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2.5 px-3 text-xs text-slate-700 dark:text-slate-200 font-medium outline-none focus:border-[#0284c7] cursor-pointer appearance-none transition pr-8"
            >
              <option value="All Scores">All Scores</option>
              <option value="90% and above">90% and above</option>
              <option value="80% - 89%">80% - 89%</option>
              <option value="70% - 79%">70% - 79%</option>
              <option value="Below 70%">Below 70%</option>
            </select>
            <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 text-[10px]">
              ▼
            </span>
          </div>

          {/* Clear Filters Button */}
          <button
            type="button"
            onClick={handleClearFilters}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#0284c7] text-[#0284c7] hover:bg-sky-50 dark:hover:bg-sky-950/40 text-xs font-bold transition shadow-xs cursor-pointer active:scale-95 shrink-0"
          >
            <span>✕</span>
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* ── 4 Stat Cards matching Reference UI ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Applications */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-5 shadow-xs">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Total Applications
          </p>
          <p className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 mt-2">
            {stats.total_applications || applications.length}
          </p>
        </div>

        {/* Card 2: High Match Score */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-5 shadow-xs">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            High Match Score
          </p>
          <p className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 mt-2">
            {stats.high_match_score}
          </p>
        </div>

        {/* Card 3: Recommended */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-5 shadow-xs">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Recommended
          </p>
          <p className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 mt-2">
            {stats.recommended}
          </p>
        </div>

        {/* Card 4: Interview Scheduled */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-5 shadow-xs">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Interview Scheduled
          </p>
          <p className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 mt-2">
            {stats.interview_scheduled}
          </p>
        </div>
      </div>

      {/* ── Applications Data Table ── */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
            <span className="w-6 h-6 border-2 border-[#0284c7] border-t-transparent rounded-full animate-spin" />
            <span>Loading applications...</span>
          </div>
        ) : applications.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">No applications found</p>
            <p className="text-xs text-slate-400 mt-1">Try resetting filters or adjusting search keywords.</p>
            <button
              type="button"
              onClick={handleClearFilters}
              className="mt-4 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[950px]">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-700/80 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider bg-slate-50/50 dark:bg-slate-900/40">
                  <th className="py-3.5 pl-6 pr-4">Candidate</th>
                  <th className="py-3.5 px-4">Job Title</th>
                  <th className="py-3.5 px-4">Company</th>
                  <th className="py-3.5 px-4 text-center">Match Score</th>
                  <th className="py-3.5 px-4">Recommendation</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 pl-4 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 text-xs">
                {paginatedApps.map((app) => {
                  const initial = app.name ? app.name[0].toUpperCase() : "C";
                  const isHighMatch = app.match_score >= 80;

                  return (
                    <tr
                      key={app.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-700/40 transition-colors"
                    >
                      {/* Candidate Avatar + Name & Email */}
                      <td className="py-4 pl-6 pr-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#1b6ca8] text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-xs">
                            {initial}
                          </div>
                          <div>
                            <span className="font-bold text-slate-800 dark:text-slate-100 block">
                              {app.name}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {app.email}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Job Title */}
                      <td className="py-4 px-4 font-semibold text-slate-800 dark:text-slate-200">
                        {app.job_title}
                      </td>

                      {/* Company */}
                      <td className="py-4 px-4 text-slate-600 dark:text-slate-300 font-medium">
                        {app.company}
                      </td>

                      {/* Match Score */}
                      <td className="py-4 px-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-md text-xs font-bold text-white ${
                            app.match_score >= 90
                              ? "bg-[#10b981]"
                              : app.match_score >= 75
                              ? "bg-emerald-500"
                              : app.match_score >= 50
                              ? "bg-amber-500"
                              : "bg-slate-400"
                          }`}
                        >
                          {app.match_score}%
                        </span>
                      </td>

                      {/* Recommendation */}
                      <td className="py-4 px-4">
                        {app.recommendation?.toLowerCase().includes("strongly") ? (
                          <span className="inline-block px-3 py-1 rounded-md text-xs font-bold text-white bg-[#10b981]">
                            Strongly Recommended
                          </span>
                        ) : app.recommendation?.toLowerCase().includes("not") ? (
                          <span className="inline-block px-3 py-1 rounded-md text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900">
                            Not Recommended
                          </span>
                        ) : (
                          <span className="inline-block px-3 py-1 rounded-md text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                            Recommended
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-4 px-4">
                        {app.status?.toLowerCase().includes("interview scheduled") ? (
                          <span className="inline-block px-3 py-1 rounded-full text-xs font-medium text-white bg-[#10b981]">
                            Interview Scheduled
                          </span>
                        ) : app.status?.toLowerCase().includes("under review") ? (
                          <span className="inline-block px-3 py-1 rounded-full text-xs font-medium text-sky-700 bg-sky-50 border border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900">
                            Under Review
                          </span>
                        ) : app.status?.toLowerCase().includes("completed") ? (
                          <span className="inline-block px-3 py-1 rounded-full text-xs font-medium text-[#095858] bg-[#CCE9E7] border border-[#4FB3AD]/40 dark:bg-[#0B6E6E]/25 dark:text-[#4FB3AD] dark:border-[#0E8A85]/40">
                            Interview Completed
                          </span>
                        ) : (
                          <span className="inline-block px-3 py-1 rounded-full text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 dark:bg-slate-700 dark:text-slate-200">
                            {app.status}
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-4 pl-4 pr-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedApp(app)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0284c7] text-[#0284c7] hover:bg-[#0284c7] hover:text-white dark:hover:bg-[#0284c7] dark:hover:text-white text-xs font-semibold transition cursor-pointer active:scale-95"
                        >
                          <span>View Details</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ── Footer Pagination matching Reference UI ── */}
        <div className="flex flex-col sm:flex-row items-center justify-end gap-6 px-6 py-3 border-t border-slate-100 dark:border-slate-700/80 text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800">
          {/* Rows per page */}
          <div className="flex items-center gap-2">
            <span>Rows per page:</span>
            <div className="relative">
              <select
                value={rowsPerPage}
                onChange={(e) => {
                  setRowsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-1 pl-2.5 pr-6 text-xs text-slate-700 dark:text-slate-200 font-medium outline-none focus:border-[#0284c7] cursor-pointer appearance-none"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
              <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2 text-slate-400 text-[9px]">
                ▼
              </span>
            </div>
          </div>

          {/* Current Page Range */}
          <div>
            <span>
              {totalApps === 0
                ? "0-0 of 0"
                : `${startIndex + 1}-${endIndex} of ${totalApps}`}
            </span>
          </div>

          {/* Prev / Next Controls */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              title="Previous Page"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              title="Next Page"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* ── Application Details Modal ── */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 w-full max-w-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-900/40">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#1b6ca8] text-white flex items-center justify-center font-bold text-base shadow-xs">
                  {selectedApp.name ? selectedApp.name[0].toUpperCase() : "C"}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                    {selectedApp.name}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Applied for {selectedApp.job_title} @ {selectedApp.company}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700/60 text-xs">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Candidate Email</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5 break-all">
                    {selectedApp.email}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Applied Date</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                    {selectedApp.applied_date}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Match Score</span>
                  <p className="font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 text-base">
                    {selectedApp.match_score}%
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Current Status</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                    {selectedApp.status}
                  </p>
                </div>
                {selectedApp.scheduled_interview_at && (
                  <div className="col-span-2">
                    <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Interview Schedule</span>
                    <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                      {new Date(selectedApp.scheduled_interview_at).toLocaleString()}
                    </p>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-2xl border border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Match Score Breakdown</span>
                <div className="grid grid-cols-3 gap-3 mt-2 text-xs">
                  <p className="text-slate-700 dark:text-slate-200">Skills <strong>{selectedApp.skills_match_score}%</strong></p>
                  <p className="text-slate-700 dark:text-slate-200">Experience <strong>{selectedApp.experience_match_score}%</strong></p>
                  <p className="text-slate-700 dark:text-slate-200">Education <strong>{selectedApp.education_match_score}%</strong></p>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                  {selectedApp.parsed_data?.match?.formula || "Overall score uses 40% skills, 35% experience, and 25% education."}
                  {selectedApp.parsed_data?.match?.method ? ` Scoring method: ${selectedApp.parsed_data.match.method}.` : ""}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Matched skills: {selectedApp.skills_matched?.join(", ") || "None"}.
                  {" "}Missing skills: {selectedApp.skills_missing?.join(", ") || "None"}.
                </p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800 space-y-3">
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Resume Profile</span>
                <div className="text-xs text-slate-700 dark:text-slate-200 space-y-1">
                  <p><strong>Experience:</strong> {selectedApp.parsed_data?.experience?.title || "Not specified"}{selectedApp.parsed_data?.experience?.summary ? ` — ${selectedApp.parsed_data.experience.summary}` : ""}</p>
                  <p><strong>Education:</strong> {selectedApp.parsed_data?.education?.degree || "Not specified"}{selectedApp.parsed_data?.education?.institute ? ` — ${selectedApp.parsed_data.education.institute}` : ""}</p>
                  <p><strong>Languages:</strong> {selectedApp.parsed_data?.languages?.join(", ") || "Not specified"}</p>
                  <p><strong>Skills:</strong> {selectedApp.parsed_data?.skills?.join(", ") || "Not specified"}</p>
                </div>
                {selectedApp.parsed_data?.work_experience?.length ? (
                  <div className="space-y-2">
                    {selectedApp.parsed_data.work_experience.map((item, index) => (
                      <p key={`work-${index}`} className="text-xs text-slate-600 dark:text-slate-300">
                        {[item.title, item.company, item.dates, item.description || item.details].filter(Boolean).join(" · ")}
                      </p>
                    ))}
                  </div>
                ) : null}
                {selectedApp.parsed_data?.education_history?.length ? (
                  <div className="space-y-1">
                    {selectedApp.parsed_data.education_history.map((item, index) => (
                      <p key={`education-${index}`} className="text-xs text-slate-600 dark:text-slate-300">
                        {[item.degree, item.institute, item.dates, item.details].filter(Boolean).join(" · ")}
                      </p>
                    ))}
                  </div>
                ) : null}
                {selectedApp.parsed_data?.projects?.length ? (
                  <div className="space-y-1">
                    {selectedApp.parsed_data.projects.map((item, index) => (
                      <p key={`project-${index}`} className="text-xs text-slate-600 dark:text-slate-300">
                        <strong>{item.name || "Project"}</strong>{item.description ? ` — ${item.description}` : ""}
                      </p>
                    ))}
                  </div>
                ) : null}
              </div>

              {selectedApp.interview_questions?.length > 0 && (
                <div className="p-4 rounded-2xl border border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Generated Interview Questions</span>
                  <ol className="list-decimal pl-5 mt-2 space-y-1.5 text-xs text-slate-700 dark:text-slate-200">
                    {selectedApp.interview_questions.map((question, index) => (
                      <li key={`question-${index}`}>{question}</li>
                    ))}
                  </ol>
                </div>
              )}

              <div className="p-4 rounded-2xl border border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">AI Recommendation</span>
                <p className="text-xs text-slate-700 dark:text-slate-200 mt-1 font-semibold">
                  {selectedApp.recommendation}
                </p>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 border-t border-slate-100 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-900/40 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 text-xs font-bold transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
