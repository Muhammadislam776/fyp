"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { authenticatedFetch } from "@/lib/auth";

export type Job = {
  id: string;
  title: string;
  company: string;
  location: string;
  salaryRange?: string;
  employmentType?: string;
  workMode?: string;
  experience?: string;
  technicalSkills?: string[];
  postedDate?: string;
  expiryStatus?: string;
  matchScore?: number;
};

export default function CandidateJobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState("");
  const [filterEmployment, setFilterEmployment] = useState("All Types");
  const [filterWorkMode, setFilterWorkMode] = useState("All Modes");
  const [filterExperience, setFilterExperience] = useState("All Levels");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");

  // Pagination state
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Ref to lock scroll inside table container only
  const tableContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = tableContainerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      // Strictly prevent outer page from scrolling when cursor is over the table
      e.preventDefault();
      e.stopPropagation();

      // Scroll the table vertically
      el.scrollTop += e.deltaY;
      // Scroll the table horizontally if horizontal delta exists (e.g. trackpads or shift-wheel)
      if (e.deltaX) {
        el.scrollLeft += e.deltaX;
      }
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", handleWheel);
    };
  }, []);

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authenticatedFetch("/api/jobs/");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          setJobs(data);
          return;
        }
      }
    } catch {
      // fallback
    } finally {
      setLoading(false);
    }
    setJobs([]);
  }, []);

  useEffect(() => {
    void fetchJobs();
  }, [fetchJobs]);

  const handleClear = () => {
    setKeyword("");
    setFilterEmployment("All Types");
    setFilterWorkMode("All Modes");
    setFilterExperience("All Levels");
    setCurrentPage(1);
  };

  // Client-side filtering
  const filteredJobs = jobs.filter((job) => {
    if (keyword.trim()) {
      const q = keyword.toLowerCase();
      const haystack = `${job.title} ${job.company} ${job.location}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    if (filterEmployment !== "All Types") {
      if (!(job.employmentType || "").toLowerCase().includes(filterEmployment.toLowerCase())) return false;
    }
    if (filterWorkMode !== "All Modes") {
      if (!(job.workMode || "").toLowerCase().includes(filterWorkMode.toLowerCase())) return false;
    }
    if (filterExperience !== "All Levels") {
      if (!(job.experience || "").toLowerCase().includes(filterExperience.toLowerCase())) return false;
    }
    return true;
  });

  // Sort by postedDate
  const sortedJobs = [...filteredJobs].sort((a, b) => {
    if (sortOrder === "desc") {
      return (b.postedDate || "").localeCompare(a.postedDate || "");
    }
    return (a.postedDate || "").localeCompare(b.postedDate || "");
  });

  // Dynamic counts for cards
  const totalJobsCount = sortedJobs.length;
  const remoteCount = sortedJobs.filter((j) => (j.workMode || "").toLowerCase().includes("remote")).length;
  const fullTimeCount = sortedJobs.filter((j) => (j.employmentType || "").toLowerCase().includes("full")).length;
  const entryLevelCount = sortedJobs.filter((j) => {
    const exp = (j.experience || "").toLowerCase();
    return exp.includes("entry") || exp.includes("fresher") || exp.includes("intern");
  }).length;

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(totalJobsCount / rowsPerPage));
  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = Math.min(startIndex + rowsPerPage, totalJobsCount);
  const paginatedJobs = sortedJobs.slice(startIndex, endIndex);

  const employmentTypes = ["Full Time", "Part Time", "Contract", "Internship"];
  const workModes = ["Remote", "On Site", "Hybrid"];
  const experienceLevels = ["Entry Level", "Mid Level", "Senior Level"];

  return (
    <div className="space-y-2 pb-2 text-slate-800 dark:text-slate-200">
      {/* ================= UPPER SECTION (STATIC / PERMANENT DISPLAY) ================= */}
      <div className="space-y-2 sticky top-0 z-20 bg-[#f3f4f8] dark:bg-[#0b1120] pt-0.5 pb-2">
        {/* Organization Brand */}
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-sky-950/80 border border-sky-800/50 dark:bg-sky-900/40 flex items-center justify-center shrink-0 text-sky-400">
            <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
          <div>
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 dark:text-white leading-tight">
              AIDIGITECH
            </h2>
            <p className="text-[9px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 leading-none">
              <span>🏢 Organization Portal</span>
              <span>•</span>
              <span>💼 Job Board</span>
            </p>
          </div>
        </div>

        {/* Page Title & Subtitle */}
        <div>
          <h1 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
            Job Opportunities
          </h1>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            Discover positions that match your skills and career goals
          </p>
        </div>

        {/* Filters Bar Card */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131c2e] p-2 shadow-xs">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {/* Search Input */}
            <div className="relative flex-1">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2.5 text-slate-400">
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </span>
              <input
                type="text"
                value={keyword}
                onChange={(e) => {
                  setKeyword(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search jobs..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0e1626] py-1.5 pl-8 pr-3 text-[11px] text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-sky-500 transition"
              />
            </div>

            {/* Employment Dropdown */}
            <div className="relative min-w-[120px]">
              <div className="absolute -top-1.5 left-2 px-1 text-[9px] font-medium bg-white dark:bg-[#131c2e] text-slate-500 dark:text-slate-400 z-10">
                Employment
              </div>
              <select
                value={filterEmployment}
                onChange={(e) => {
                  setFilterEmployment(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full appearance-none rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0e1626] py-1.5 pl-2.5 pr-6 text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 cursor-pointer"
              >
                <option value="All Types">All Types</option>
                {employmentTypes.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <div className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>

            {/* Work Mode Dropdown */}
            <div className="relative min-w-[120px]">
              <div className="absolute -top-1.5 left-2 px-1 text-[9px] font-medium bg-white dark:bg-[#131c2e] text-slate-500 dark:text-slate-400 z-10">
                Work Mode
              </div>
              <select
                value={filterWorkMode}
                onChange={(e) => {
                  setFilterWorkMode(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full appearance-none rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0e1626] py-1.5 pl-2.5 pr-6 text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 cursor-pointer"
              >
                <option value="All Modes">All Modes</option>
                {workModes.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
              <div className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>

            {/* Experience Dropdown */}
            <div className="relative min-w-[120px]">
              <div className="absolute -top-1.5 left-2 px-1 text-[9px] font-medium bg-white dark:bg-[#131c2e] text-slate-500 dark:text-slate-400 z-10">
                Experience
              </div>
              <select
                value={filterExperience}
                onChange={(e) => {
                  setFilterExperience(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full appearance-none rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0e1626] py-1.5 pl-2.5 pr-6 text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 cursor-pointer"
              >
                <option value="All Levels">All Levels</option>
                {experienceLevels.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
              <div className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>

            {/* Clear Button */}
            <button
              type="button"
              onClick={handleClear}
              className="flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-red-500 hover:border-red-400 dark:hover:text-red-400 transition cursor-pointer shrink-0"
            >
              <span className="text-xs">✕</span>
              <span>Clear</span>
            </button>
          </div>
        </div>

        {/* 4 Cards — Slim / Reduced Length as requested */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {/* Card 1: Total Jobs */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131c2e] px-3 py-1 shadow-xs">
            <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Jobs</div>
            <div className="text-sm sm:text-base font-bold text-sky-500 dark:text-sky-400 mt-0.5 leading-none">
              {totalJobsCount}
            </div>
          </div>

          {/* Card 2: Remote */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131c2e] px-3 py-1 shadow-xs">
            <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Remote</div>
            <div className="text-sm sm:text-base font-bold text-slate-700 dark:text-slate-300 mt-0.5 leading-none">
              {remoteCount}
            </div>
          </div>

          {/* Card 3: Full Time */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131c2e] px-3 py-1 shadow-xs">
            <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Full Time</div>
            <div className="text-sm sm:text-base font-bold text-emerald-500 dark:text-emerald-400 mt-0.5 leading-none">
              {fullTimeCount}
            </div>
          </div>

          {/* Card 4: Entry Level */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131c2e] px-3 py-1 shadow-xs">
            <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Entry Level</div>
            <div className="text-sm sm:text-base font-bold text-sky-500 dark:text-sky-400 mt-0.5 leading-none">
              {entryLevelCount}
            </div>
          </div>
        </div>
      </div>

      {/* ================= JOBS TABLE CONTAINER WITH ITS OWN INDEPENDENT SCROLLBAR ================= */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131c2e] shadow-xs overflow-hidden">
        {/*
          Fixed height + overflow-y-scroll + overscroll-contain + custom-table-scrollbar
          Horizontal & Vertical Scrollbar with Arrow Buttons exactly as in the reference image.
          When cursor is inside, ONLY this table scrolls; upper section stays completely static.
        */}
        <div
          ref={tableContainerRef}
          style={{ overscrollBehavior: "contain" }}
          className="h-[275px] max-h-[275px] overflow-y-scroll overflow-x-auto custom-table-scrollbar"
        >
          <table className="w-full text-left border-collapse min-w-[960px]">
            {/* Sticky Table Header */}
            <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-[#11192a] border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-2.5 px-3.5">Company</th>
                <th className="py-2.5 px-3.5">Job Title</th>
                <th className="py-2.5 px-3.5">Location</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Mode</th>
                <th className="py-2.5 px-3">Experience</th>
                <th
                  className="py-2.5 px-3 cursor-pointer select-none hover:text-sky-500 transition"
                  onClick={() => setSortOrder(prev => prev === "desc" ? "asc" : "desc")}
                >
                  <div className="flex items-center gap-1">
                    <span>Posted</span>
                    <span>{sortOrder === "desc" ? "↓" : "↑"}</span>
                  </div>
                </th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 pl-3 pr-6 text-right">Action</th>
              </tr>
            </thead>

            {/* Table Body */}
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-[11px]">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-xs text-slate-400">
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-4 h-4 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
                      <span>Loading job opportunities...</span>
                    </div>
                  </td>
                </tr>
              ) : paginatedJobs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-xs text-slate-400">
                    No jobs found matching your filters.
                  </td>
                </tr>
              ) : (
                paginatedJobs.map((job) => {
                  const isExpiring = (job.expiryStatus || "").toLowerCase().includes("expir");
                  const isClosed = (job.expiryStatus || "").toLowerCase().includes("clos");

                  return (
                    <tr
                      key={job.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-[#182338]/60 transition-colors"
                    >
                      {/* Company with initial letter avatar */}
                      <td className="py-2.5 px-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-md bg-[#0284c7] text-white flex items-center justify-center font-bold text-[10px] shrink-0">
                            {job.company ? job.company[0].toUpperCase() : "B"}
                          </div>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {job.company || "BRDigitech"}
                          </span>
                        </div>
                      </td>

                      {/* Job Title */}
                      <td className="py-2.5 px-3.5 font-medium text-slate-900 dark:text-white whitespace-nowrap max-w-[240px] truncate" title={job.title}>
                        {job.title}
                      </td>

                      {/* Location with Red Map Pin */}
                      <td className="py-2.5 px-3.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                        <div className="flex items-center gap-1">
                          <span className="text-red-500 text-xs">📍</span>
                          <span>{job.location}</span>
                        </div>
                      </td>

                      {/* Employment Type */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="inline-block px-2.5 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 dark:bg-[#1a253a] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60">
                          {job.employmentType || "Full Time"}
                        </span>
                      </td>

                      {/* Work Mode */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="inline-block px-2.5 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 dark:bg-[#1a253a] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60">
                          {job.workMode || "Remote"}
                        </span>
                      </td>

                      {/* Experience Level Pill */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="inline-block px-2.5 py-0.5 rounded-md text-[10px] font-medium bg-cyan-50 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-400 border border-cyan-300 dark:border-cyan-700/60">
                          {job.experience || "Entry Level"}
                        </span>
                      </td>

                      {/* Posted Date */}
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-500 dark:text-slate-400">
                        {job.postedDate || "Nov 09, 2026"}
                      </td>

                      {/* Status */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {isClosed ? (
                          <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-medium bg-red-500/10 text-red-500 border border-red-500/30">
                            Closed
                          </span>
                        ) : isExpiring ? (
                          <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-medium bg-amber-500/10 text-amber-500 border border-amber-500/30">
                            Expiring soon
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-medium bg-emerald-500/10 text-emerald-500 border border-emerald-500/30">
                            Active
                          </span>
                        )}
                      </td>

                      {/* Action Button: View -> */}
                      <td className="py-2.5 pl-3 pr-6 whitespace-nowrap text-right">
                        <Link
                          href={`/candidate/jobs/${job.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white text-[11px] font-semibold transition shadow-xs active:scale-95 cursor-pointer"
                        >
                          <span>View</span>
                          <span>→</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ================= PAGINATION FOOTER (Rows per page: 10 v | 1-10 of 31 | < >) ================= */}
        <div className="flex items-center justify-end gap-5 px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 select-none bg-slate-50/50 dark:bg-[#11192a]/50">
          {/* Rows per page selector */}
          <div className="flex items-center gap-2">
            <span>Rows per page:</span>
            <div className="relative">
              <select
                value={rowsPerPage}
                onChange={(e) => {
                  setRowsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="appearance-none bg-transparent pr-4 pl-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300 focus:outline-none cursor-pointer"
              >
                <option value={5} className="dark:bg-[#131c2e]">5</option>
                <option value={10} className="dark:bg-[#131c2e]">10</option>
                <option value={20} className="dark:bg-[#131c2e]">20</option>
                <option value={50} className="dark:bg-[#131c2e]">50</option>
              </select>
              <span className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-slate-400 text-[9px]">
                ▼
              </span>
            </div>
          </div>

          {/* Range Display: 1-10 of 31 */}
          <div className="font-medium text-slate-700 dark:text-slate-300">
            {totalJobsCount === 0 ? "0-0 of 0" : `${startIndex + 1}–${endIndex} of ${totalJobsCount}`}
          </div>

          {/* Navigation Arrows: < > */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              className={`p-1 rounded-md transition cursor-pointer ${
                currentPage <= 1
                  ? "text-slate-300 dark:text-slate-600 cursor-not-allowed"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
              title="Previous Page"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages || totalJobsCount === 0}
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              className={`p-1 rounded-md transition cursor-pointer ${
                currentPage >= totalPages || totalJobsCount === 0
                  ? "text-slate-300 dark:text-slate-600 cursor-not-allowed"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
              title="Next Page"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
