"use client";

import { useCallback, useEffect, useState } from "react";
import { authenticatedFetch } from "@/lib/auth";

type Job = {
  id: string;
  title: string;
  company: string;
  location: string;
  employment_type: string;
  work_mode: string;
  experience: string;
  jd_type: string;
  salary_range: string;
  posted_date: string;
  expiry_status: string;
  applicants_count: number;
  created_by_email: string;
};

export default function AdminJobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");

  // Filters State
  const [searchQuery, setSearchQuery] = useState("");
  const [workModeFilter, setWorkModeFilter] = useState("All Modes");
  const [experienceFilter, setExperienceFilter] = useState("All Levels");
  const [jdTypeFilter, setJdTypeFilter] = useState("All Types");
  const [expiryStatusFilter, setExpiryStatusFilter] = useState("All Status");

  // Pagination State
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  // Create Job Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [newJob, setNewJob] = useState({
    title: "",
    company: "Range Rover",
    location: "London, Uk",
    employment_type: "Full Time",
    work_mode: "On Site",
    experience: "Entry Level (3-6 Months)",
    jd_type: "Advanced",
    salary_range: "£45k - £60k / year",
  });

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      if (workModeFilter !== "All Modes") params.set("work_mode", workModeFilter);
      if (experienceFilter !== "All Levels") params.set("experience", experienceFilter);
      if (jdTypeFilter !== "All Types") params.set("jd_type", jdTypeFilter);
      if (expiryStatusFilter !== "All Status") params.set("status", expiryStatusFilter);

      const res = await authenticatedFetch(`/api/admin/jobs/?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setJobs(Array.isArray(data) ? data : []);
      }
    } catch {
      // Keep resilient
    } finally {
      setLoading(false);
    }
  }, [searchQuery, workModeFilter, experienceFilter, jdTypeFilter, expiryStatusFilter]);

  useEffect(() => {
    void fetchJobs();
  }, [fetchJobs]);

  function handleClearFilters() {
    setSearchQuery("");
    setWorkModeFilter("All Modes");
    setExperienceFilter("All Levels");
    setJdTypeFilter("All Types");
    setExpiryStatusFilter("All Status");
    setCurrentPage(1);
  }

  async function handleToggle(id: string, currentStatus: string) {
    try {
      const res = await authenticatedFetch(`/api/admin/jobs/${id}/toggle/`, {
        method: "POST",
      });
      if (res.ok) {
        const data = await res.json();
        setToast(`Job status updated to ${data.expiry_status}.`);
        setJobs((prev) =>
          prev.map((j) =>
            j.id === id ? { ...j, expiry_status: data.expiry_status } : j
          )
        );
      }
    } catch {
      setToast("Failed to toggle job status.");
    }
  }

  async function handleCreateJob(e: React.FormEvent) {
    e.preventDefault();
    if (!newJob.title.trim()) {
      alert("Please enter a job title.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await authenticatedFetch("/api/admin/jobs/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newJob),
      });
      if (res.ok) {
        const data = await res.json();
        setToast(`Job opening '${newJob.title}' created successfully.`);
        if (data.job) {
          setJobs((prev) => [data.job, ...prev]);
        }
        setIsModalOpen(false);
        setNewJob({
          title: "",
          company: "Range Rover",
          location: "London, Uk",
          employment_type: "Full Time",
          work_mode: "On Site",
          experience: "Entry Level (3-6 Months)",
          jd_type: "Advanced",
          salary_range: "£45k - £60k / year",
        });
      } else {
        alert("Failed to create job.");
      }
    } catch {
      alert("Error creating job opening.");
    } finally {
      setSubmitting(false);
    }
  }

  // Client-side pagination slice
  const totalJobs = jobs.length;
  const totalPages = Math.max(1, Math.ceil(totalJobs / rowsPerPage));
  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = Math.min(startIndex + rowsPerPage, totalJobs);
  const paginatedJobs = jobs.slice(startIndex, endIndex);

  return (
    <div className="space-y-5 pb-16 font-sans">
      {/* ── Page Header matching Reference Image ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-slate-800 dark:text-slate-100">
            Job Openings
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Organisation: <span className="font-semibold text-slate-700 dark:text-slate-300">AiDigitech</span>
          </p>
        </div>

        {/* Create Job Button */}
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-bold transition shadow-xs cursor-pointer active:scale-95"
        >
          <span className="text-base font-black leading-none">+</span>
          <span>Create Job</span>
        </button>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 dark:bg-blue-950/40 px-4 py-3 text-xs font-bold text-[#0284c7] dark:text-blue-300 flex items-center justify-between shadow-xs animate-in fade-in">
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
              placeholder="Search jobs..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2.5 pl-10 pr-4 text-xs text-slate-800 dark:text-slate-200 outline-none focus:border-[#0284c7] transition"
            />
          </div>

          {/* Filter 1: Work Mode with floating label */}
          <div className="relative min-w-[140px]">
            <label className="absolute -top-2 left-3 bg-white dark:bg-slate-800 px-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400 z-10">
              Work Mode
            </label>
            <select
              value={workModeFilter}
              onChange={(e) => {
                setWorkModeFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2.5 px-3 text-xs text-slate-700 dark:text-slate-200 font-medium outline-none focus:border-[#0284c7] cursor-pointer appearance-none transition pr-8"
            >
              <option value="All Modes">All Modes</option>
              <option value="On Site">On Site</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
            </select>
            <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400">
              ▼
            </span>
          </div>

          {/* Filter 2: Experience Level with floating label */}
          <div className="relative min-w-[155px]">
            <label className="absolute -top-2 left-3 bg-white dark:bg-slate-800 px-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400 z-10">
              Experience Level
            </label>
            <select
              value={experienceFilter}
              onChange={(e) => {
                setExperienceFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2.5 px-3 text-xs text-slate-700 dark:text-slate-200 font-medium outline-none focus:border-[#0284c7] cursor-pointer appearance-none transition pr-8"
            >
              <option value="All Levels">All Levels</option>
              <option value="Entry Level">Entry Level (3–6 Months)</option>
              <option value="Mid Level">Mid Level (1–3 Years)</option>
              <option value="Senior Level">Senior Level (3–5 Years)</option>
              <option value="Lead">Lead / Director</option>
            </select>
            <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400">
              ▼
            </span>
          </div>

          {/* Filter 3: JD Type with floating label */}
          <div className="relative min-w-[130px]">
            <label className="absolute -top-2 left-3 bg-white dark:bg-slate-800 px-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400 z-10">
              JD Type
            </label>
            <select
              value={jdTypeFilter}
              onChange={(e) => {
                setJdTypeFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2.5 px-3 text-xs text-slate-700 dark:text-slate-200 font-medium outline-none focus:border-[#0284c7] cursor-pointer appearance-none transition pr-8"
            >
              <option value="All Types">All Types</option>
              <option value="Advanced">Advanced</option>
              <option value="Standard">Standard</option>
              <option value="Technical">Technical</option>
            </select>
            <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400">
              ▼
            </span>
          </div>

          {/* Filter 4: Expiry Status with floating label */}
          <div className="relative min-w-[135px]">
            <label className="absolute -top-2 left-3 bg-white dark:bg-slate-800 px-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400 z-10">
              Expiry Status
            </label>
            <select
              value={expiryStatusFilter}
              onChange={(e) => {
                setExpiryStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2.5 px-3 text-xs text-slate-700 dark:text-slate-200 font-medium outline-none focus:border-[#0284c7] cursor-pointer appearance-none transition pr-8"
            >
              <option value="All Status">All Status</option>
              <option value="active">Active</option>
              <option value="closed">Closed</option>
              <option value="expired">Expired</option>
            </select>
            <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400">
              ▼
            </span>
          </div>

          {/* Clear Filters Button */}
          <button
            type="button"
            onClick={handleClearFilters}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#0284c7] text-[#0284c7] hover:bg-blue-50 dark:hover:bg-blue-950/40 text-xs font-bold transition shadow-xs cursor-pointer active:scale-95 shrink-0"
          >
            <span>✕</span>
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* ── Table Container ── */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
            <span className="w-6 h-6 border-2 border-[#0284c7] border-t-transparent rounded-full animate-spin" />
            <span>Loading job postings...</span>
          </div>
        ) : jobs.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">No jobs found matching filters</p>
            <p className="text-xs text-slate-400 mt-1">Try resetting filters or searching a different term.</p>
            <button
              type="button"
              onClick={handleClearFilters}
              className="mt-4 px-4 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[980px]">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-700/80 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider bg-slate-50/50 dark:bg-slate-900/40">
                  <th className="py-3.5 pl-6 pr-4">Company</th>
                  <th className="py-3.5 px-4">Job Title</th>
                  <th className="py-3.5 px-4">Location</th>
                  <th className="py-3.5 px-4">Employment Type</th>
                  <th className="py-3.5 px-4">Work Mode</th>
                  <th className="py-3.5 px-4">Experience</th>
                  <th className="py-3.5 px-4">JD Type</th>
                  <th className="py-3.5 pl-4 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 text-xs">
                {paginatedJobs.map((job) => {
                  const isActive = job.expiry_status?.toLowerCase() === "active";
                  const initial = job.company ? job.company[0].toUpperCase() : "J";

                  return (
                    <tr
                      key={job.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-700/40 transition-colors"
                    >
                      {/* Company Avatar + Name */}
                      <td className="py-4 pl-6 pr-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#1b6ca8] text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-xs">
                            {initial}
                          </div>
                          <span className="font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            {job.company}
                          </span>
                        </div>
                      </td>

                      {/* Job Title */}
                      <td className="py-4 px-4">
                        <span className="font-bold text-slate-800 dark:text-slate-100">
                          {job.title}
                        </span>
                      </td>

                      {/* Location with Pin Icon */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#0284c7"
                            strokeWidth="2.5"
                            className="shrink-0"
                          >
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                            <circle cx="12" cy="10" r="3" />
                          </svg>
                          <span>{job.location}</span>
                        </div>
                      </td>

                      {/* Employment Type badge */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className="inline-block rounded-md border border-slate-200 dark:border-slate-700 px-3 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-50/80 dark:bg-slate-900/60">
                          {job.employment_type}
                        </span>
                      </td>

                      {/* Work Mode badge */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className="inline-block rounded-md border border-slate-200 dark:border-slate-700 px-3 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-50/80 dark:bg-slate-900/60">
                          {job.work_mode}
                        </span>
                      </td>

                      {/* Experience badge with Cyan Border */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className="inline-block rounded-lg border border-cyan-400 text-cyan-600 dark:text-cyan-400 bg-cyan-50/50 dark:bg-cyan-950/40 px-3 py-1 text-[11px] font-semibold">
                          {job.experience}
                        </span>
                      </td>

                      {/* JD Type badge with Blue Border */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className="inline-block rounded-lg border border-blue-400 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/40 px-3 py-1 text-[11px] font-semibold">
                          {job.jd_type}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-4 pl-4 pr-6 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              isActive
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                                : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                            }`}
                          >
                            {job.expiry_status}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleToggle(job.id, job.expiry_status)}
                            className={`rounded-lg border px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                              isActive
                                ? "border-amber-200 text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300"
                                : "border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300"
                            }`}
                          >
                            {isActive ? "Close Job" : "Re-activate"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ── Pagination Footer matching Reference Image ── */}
        {!loading && jobs.length > 0 && (
          <div className="border-t border-slate-100 dark:border-slate-700/80 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <span>Rows per page:</span>
              <select
                value={rowsPerPage}
                onChange={(e) => {
                  setRowsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs text-slate-700 dark:text-slate-200 outline-none cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>

            <div className="flex items-center gap-4">
              <span>
                {startIndex + 1}-{endIndex} of {totalJobs}
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition"
                >
                  ‹
                </button>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition"
                >
                  ›
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Create Job Modal ── */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Create New Job Opening
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateJob} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Job Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Graphic Designer, Software Engineer"
                  value={newJob.title}
                  onChange={(e) => setNewJob({ ...newJob, title: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 px-3 text-xs text-slate-800 dark:text-slate-200 outline-none focus:border-[#0284c7]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Company
                  </label>
                  <input
                    type="text"
                    value={newJob.company}
                    onChange={(e) => setNewJob({ ...newJob, company: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 px-3 text-xs text-slate-800 dark:text-slate-200 outline-none focus:border-[#0284c7]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    value={newJob.location}
                    onChange={(e) => setNewJob({ ...newJob, location: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 px-3 text-xs text-slate-800 dark:text-slate-200 outline-none focus:border-[#0284c7]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Employment
                  </label>
                  <select
                    value={newJob.employment_type}
                    onChange={(e) => setNewJob({ ...newJob, employment_type: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 px-2 text-xs text-slate-800 dark:text-slate-200 outline-none"
                  >
                    <option value="Full Time">Full Time</option>
                    <option value="Part Time">Part Time</option>
                    <option value="Contract">Contract</option>
                    <option value="Internship">Internship</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Work Mode
                  </label>
                  <select
                    value={newJob.work_mode}
                    onChange={(e) => setNewJob({ ...newJob, work_mode: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 px-2 text-xs text-slate-800 dark:text-slate-200 outline-none"
                  >
                    <option value="On Site">On Site</option>
                    <option value="Remote">Remote</option>
                    <option value="Hybrid">Hybrid</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    JD Type
                  </label>
                  <select
                    value={newJob.jd_type}
                    onChange={(e) => setNewJob({ ...newJob, jd_type: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 px-2 text-xs text-slate-800 dark:text-slate-200 outline-none"
                  >
                    <option value="Advanced">Advanced</option>
                    <option value="Standard">Standard</option>
                    <option value="Technical">Technical</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Experience Level
                  </label>
                  <select
                    value={newJob.experience}
                    onChange={(e) => setNewJob({ ...newJob, experience: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 px-2 text-xs text-slate-800 dark:text-slate-200 outline-none"
                  >
                    <option value="Entry Level (3-6 Months)">Entry Level (3-6 Months)</option>
                    <option value="Mid Level (1-3 Years)">Mid Level (1-3 Years)</option>
                    <option value="Senior Level (3-5 Years)">Senior Level (3-5 Years)</option>
                    <option value="Lead / Director">Lead / Director</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Salary Range
                  </label>
                  <input
                    type="text"
                    value={newJob.salary_range}
                    onChange={(e) => setNewJob({ ...newJob, salary_range: e.target.value })}
                    placeholder="e.g. $60k - $80k / year"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 px-3 text-xs text-slate-800 dark:text-slate-200 outline-none focus:border-[#0284c7]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-bold transition shadow-xs disabled:opacity-60"
                >
                  {submitting ? "Creating..." : "Create Job"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
