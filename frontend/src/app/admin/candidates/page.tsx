"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { authenticatedFetch } from "@/lib/auth";

type ResumeEntry = {
  title?: string;
  company?: string;
  dates?: string;
  description?: string;
  details?: string;
  degree?: string;
  institute?: string;
  name?: string;
  skills?: string[];
};

type ResumeProfile = {
  skills?: string[];
  languages?: string[];
  experience?: { title?: string; summary?: string; level?: string };
  education?: { degree?: string; institute?: string };
  work_experience?: ResumeEntry[];
  education_history?: ResumeEntry[];
  projects?: ResumeEntry[];
  certifications?: string[];
};

type Candidate = {
  id: number | string;
  full_name: string;
  email: string;
  phone: string;
  location: string;
  education: string;
  skills: string;
  experience: string;
  career_level: string;
  date_joined: string;
  applications_count: number;
  resume_url?: string;
  resume_file_name?: string;
  languages?: string[];
  parsed_profile?: ResumeProfile;
};

export default function AdminCandidatesPage() {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");

  // Filter States
  const [searchQuery, setSearchQuery] = useState("");
  const [experienceFilter, setExperienceFilter] = useState("All Experience");
  const [careerLevelFilter, setCareerLevelFilter] = useState("All Levels");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");

  // Pagination States
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  // Resume Modal State
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);

  const fetchCandidates = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      if (experienceFilter !== "All Experience") params.set("experience", experienceFilter);
      if (careerLevelFilter !== "All Levels") params.set("career_level", careerLevelFilter);

      const res = await authenticatedFetch(`/api/admin/candidates/?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setCandidates(Array.isArray(data) ? data : []);
      }
    } catch {
      // Keep resilient
    } finally {
      setLoading(false);
    }
  }, [searchQuery, experienceFilter, careerLevelFilter]);

  useEffect(() => {
    void fetchCandidates();
  }, [fetchCandidates]);

  function handleClearFilters() {
    setSearchQuery("");
    setExperienceFilter("All Experience");
    setCareerLevelFilter("All Levels");
    setCurrentPage(1);
    setToast("Filters reset to default.");
    setTimeout(() => setToast(""), 3000);
  }

  // Sorted candidates
  const sortedCandidates = useMemo(() => {
    return [...candidates].sort((a, b) => {
      const dateA = new Date(a.date_joined).getTime() || 0;
      const dateB = new Date(b.date_joined).getTime() || 0;
      return sortOrder === "desc" ? dateB - dateA : dateA - dateB;
    });
  }, [candidates, sortOrder]);

  // Pagination slice
  const totalCandidates = sortedCandidates.length;
  const totalPages = Math.max(1, Math.ceil(totalCandidates / rowsPerPage));
  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = Math.min(startIndex + rowsPerPage, totalCandidates);
  const paginatedCandidates = sortedCandidates.slice(startIndex, endIndex);

  return (
    <div className="space-y-5 pb-16 font-sans">
      {/* ── Top Header matching Reference UI ── */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-slate-800 dark:text-slate-100">
            Candidates
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Organisation: <span className="font-semibold text-slate-700 dark:text-slate-300">SmartHire</span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage and review all candidate profiles
          </p>
        </div>

        {/* Clear Filters Button (Top Right as in Reference Image) */}
        <button
          type="button"
          onClick={handleClearFilters}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#0284c7] text-[#0284c7] hover:bg-sky-50 dark:hover:bg-sky-950/40 text-xs font-bold transition shadow-xs cursor-pointer active:scale-95 shrink-0 self-start sm:self-auto"
        >
          <span className="text-sm font-semibold">✕</span>
          <span>Clear Filters</span>
        </button>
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
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* Search Box */}
          <div className="relative md:col-span-6">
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
              placeholder="Search candidates..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2.5 pl-10 pr-4 text-xs text-slate-800 dark:text-slate-200 outline-none focus:border-[#0284c7] transition"
            />
          </div>

          {/* Filter 1: Experience with Floating Label */}
          <div className="relative md:col-span-3">
            <label className="absolute -top-2 left-3 bg-white dark:bg-slate-800 px-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400 z-10">
              Experience
            </label>
            <select
              value={experienceFilter}
              onChange={(e) => {
                setExperienceFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2.5 px-3 text-xs text-slate-700 dark:text-slate-200 font-medium outline-none focus:border-[#0284c7] cursor-pointer appearance-none transition pr-8"
            >
              <option value="All Experience">All Experience</option>
              <option value="No experience">No experience</option>
              <option value="Less than 1 Year">Less than 1 Year</option>
              <option value="1–2 Years">1–2 Years</option>
              <option value="2–3 Years">2–3 Years</option>
              <option value="3–5 Years">3–5 Years</option>
              <option value="5+ Years">5+ Years</option>
            </select>
            <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 text-[10px]">
              ▼
            </span>
          </div>

          {/* Filter 2: Career Level with Floating Label */}
          <div className="relative md:col-span-3">
            <label className="absolute -top-2 left-3 bg-white dark:bg-slate-800 px-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400 z-10">
              Career Level
            </label>
            <select
              value={careerLevelFilter}
              onChange={(e) => {
                setCareerLevelFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2.5 px-3 text-xs text-slate-700 dark:text-slate-200 font-medium outline-none focus:border-[#0284c7] cursor-pointer appearance-none transition pr-8"
            >
              <option value="All Levels">All Levels</option>
              <option value="Entry Level">Entry Level</option>
              <option value="Mid Level">Mid Level</option>
              <option value="Senior Level">Senior Level</option>
              <option value="Director / Lead">Director / Lead</option>
            </select>
            <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 text-[10px]">
              ▼
            </span>
          </div>
        </div>
      </div>

      {/* ── Subtitle Count Indicator ── */}
      <div className="flex items-center justify-between px-1">
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Showing {paginatedCandidates.length} candidate{paginatedCandidates.length === 1 ? "" : "s"}
        </p>
      </div>

      {/* ── Candidates Table ── */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
            <span className="w-6 h-6 border-2 border-[#0284c7] border-t-transparent rounded-full animate-spin" />
            <span>Loading candidates...</span>
          </div>
        ) : candidates.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">No candidates found</p>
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
                  <th className="py-3.5 px-4">Contact</th>
                  <th className="py-3.5 px-4">Location</th>
                  <th className="py-3.5 px-4">Experience</th>
                  <th className="py-3.5 px-4">Career Level</th>
                  <th
                    className="py-3.5 px-4 cursor-pointer select-none hover:text-[#0284c7] transition"
                    onClick={() => setSortOrder((prev) => (prev === "desc" ? "asc" : "desc"))}
                  >
                    <span className="inline-flex items-center gap-1">
                      <span>Added</span>
                      <span>{sortOrder === "desc" ? "↓" : "↑"}</span>
                    </span>
                  </th>
                  <th className="py-3.5 pl-4 pr-6 text-right">Resume</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 text-xs">
                {paginatedCandidates.map((cand) => (
                  <tr
                    key={cand.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-700/40 transition-colors"
                  >
                    {/* Candidate Name with Blue Accent Bar */}
                    <td className="py-4 pl-6 pr-4">
                      <div className="flex items-center gap-3">
                        <div className="w-1.5 h-8 rounded-full bg-[#0284c7] shrink-0" />
                        <div>
                          <span className="font-bold text-slate-800 dark:text-slate-100 text-sm block">
                            {cand.full_name}
                          </span>
                          {cand.applications_count > 0 && (
                            <span className="text-[10px] text-slate-400">
                              {cand.applications_count} application{cand.applications_count > 1 ? "s" : ""}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Contact (Email + Phone) */}
                    <td className="py-4 px-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                          <svg
                            className="w-3.5 h-3.5 text-slate-400 shrink-0"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <rect width="20" height="16" x="2" y="4" rx="2" />
                            <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                          </svg>
                          <span className="truncate max-w-[200px]">{cand.email}</span>
                        </div>
                        {cand.phone && (
                          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-[11px]">
                            <svg
                              className="w-3.5 h-3.5 text-slate-400 shrink-0"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                            >
                              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                            </svg>
                            <span>{cand.phone}</span>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Location with Pin Icon */}
                    <td className="py-4 px-4">
                      <div className="flex items-start gap-1.5 text-slate-600 dark:text-slate-300">
                        <svg
                          className="w-3.5 h-3.5 text-[#0284c7] shrink-0 mt-0.5"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                        >
                          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 0 5z" />
                        </svg>
                        <span className="font-medium whitespace-pre-line leading-tight">
                          {cand.location || "Dubai South, Uae"}
                        </span>
                      </div>
                    </td>

                    {/* Experience */}
                    <td className="py-4 px-4 text-slate-600 dark:text-slate-300 font-medium">
                      {cand.experience || "No experience"}
                    </td>

                    {/* Career Level Pill */}
                    <td className="py-4 px-4">
                      <span className="inline-block px-3 py-1 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200">
                        {cand.career_level || "Entry Level"}
                      </span>
                    </td>

                    {/* Added Date */}
                    <td className="py-4 px-4 text-slate-600 dark:text-slate-400 font-medium whitespace-nowrap">
                      {cand.date_joined}
                    </td>

                    {/* Resume Action Button */}
                    <td className="py-4 pl-4 pr-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedCandidate(cand)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0284c7] text-[#0284c7] hover:bg-[#0284c7] hover:text-white dark:hover:bg-[#0284c7] dark:hover:text-white text-xs font-semibold transition cursor-pointer active:scale-95"
                      >
                        <svg
                          className="w-3.5 h-3.5"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <polyline points="14 2 14 8 20 8" />
                          <line x1="16" y1="13" x2="8" y2="13" />
                          <line x1="16" y1="17" x2="8" y2="17" />
                          <polyline points="10 9 9 9 8 9" />
                        </svg>
                        <span>View Resume</span>
                      </button>
                    </td>
                  </tr>
                ))}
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
              {totalCandidates === 0
                ? "0-0 of 0"
                : `${startIndex + 1}-${endIndex} of ${totalCandidates}`}
            </span>
          </div>

          {/* Prev / Next Page Controls */}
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

      {/* ── Candidate Resume / Profile Modal ── */}
      {selectedCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 w-full max-w-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-900/40">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#0284c7] text-white flex items-center justify-center font-bold text-base shadow-xs">
                  {selectedCandidate.full_name ? selectedCandidate.full_name[0].toUpperCase() : "C"}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                    {selectedCandidate.full_name}
                  </h3>
                  <p className="text-xs text-slate-400">Candidate Profile & Resume Details</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCandidate(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Contact Information */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700/60 text-xs">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Email Address</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5 break-all">
                    {selectedCandidate.email}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Contact Number</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                    {selectedCandidate.phone || "Not specified"}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Location</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                    {selectedCandidate.location || "Dubai South, Uae"}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Career Level</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                    {selectedCandidate.career_level || "Entry Level"}
                  </p>
                </div>
              </div>

              {/* Experience & Education */}
              <div className="space-y-3">
                <div className="p-4 rounded-2xl border border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Work Experience</span>
                  <p className="text-xs text-slate-700 dark:text-slate-200 mt-1 font-medium">
                    {selectedCandidate.experience || "No experience recorded."}
                  </p>
                </div>

                <div className="p-4 rounded-2xl border border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Education</span>
                  <p className="text-xs text-slate-700 dark:text-slate-200 mt-1 font-medium">
                    {selectedCandidate.education || "Not specified"}
                  </p>
                </div>

                {selectedCandidate.skills && (
                  <div className="p-4 rounded-2xl border border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800">
                    <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-2">
                      Skills
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedCandidate.skills.split(",").map((sk, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-100 dark:border-sky-800 text-[#0284c7] dark:text-sky-300 text-[11px] font-semibold"
                        >
                          {sk.trim()}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {selectedCandidate.languages && selectedCandidate.languages.length > 0 && (
                  <div className="p-4 rounded-2xl border border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800">
                    <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-2">
                      Languages
                    </span>
                    <p className="text-xs text-slate-700 dark:text-slate-200">
                      {selectedCandidate.languages.join(", ")}
                    </p>
                  </div>
                )}

                {selectedCandidate.parsed_profile?.work_experience?.length ? (
                  <div className="p-4 rounded-2xl border border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800">
                    <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-2">
                      Resume Experience
                    </span>
                    <div className="space-y-3">
                      {selectedCandidate.parsed_profile.work_experience.map((item, index) => (
                        <div key={`${item.company || item.title || "experience"}-${index}`}>
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {[item.title, item.company].filter(Boolean).join(" · ") || "Experience"}
                          </p>
                          {(item.dates || item.description || item.details) && (
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                              {[item.dates, item.description, item.details].filter(Boolean).join(" — ")}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {selectedCandidate.parsed_profile?.education_history?.length ? (
                  <div className="p-4 rounded-2xl border border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800">
                    <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-2">
                      Education History
                    </span>
                    <div className="space-y-2">
                      {selectedCandidate.parsed_profile.education_history.map((item, index) => (
                        <p key={`${item.institute || item.degree || "education"}-${index}`} className="text-xs text-slate-700 dark:text-slate-200">
                          {[item.degree, item.institute, item.dates, item.details].filter(Boolean).join(" · ")}
                        </p>
                      ))}
                    </div>
                  </div>
                ) : null}

                {selectedCandidate.parsed_profile?.projects?.length ? (
                  <div className="p-4 rounded-2xl border border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800">
                    <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-2">
                      Projects
                    </span>
                    <div className="space-y-2">
                      {selectedCandidate.parsed_profile.projects.map((item, index) => (
                        <p key={`${item.name || "project"}-${index}`} className="text-xs text-slate-700 dark:text-slate-200">
                          <span className="font-semibold">{item.name || "Project"}</span>
                          {item.description ? ` — ${item.description}` : ""}
                        </p>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Resume File Download / View Section */}
              <div className="p-4 rounded-2xl border border-sky-100 dark:border-sky-900/40 bg-sky-50/50 dark:bg-sky-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-sky-200 dark:border-sky-800 flex items-center justify-center text-[#0284c7]">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {selectedCandidate.resume_file_name || `${selectedCandidate.full_name}_Resume.pdf`}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {selectedCandidate.resume_url ? "Attached Document File" : "Generated Candidate CV Profile"}
                    </p>
                  </div>
                </div>

                {selectedCandidate.resume_url ? (
                  <a
                    href={selectedCandidate.resume_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-bold transition shadow-xs text-center cursor-pointer active:scale-95 shrink-0"
                  >
                    Open Document ↗
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      alert(`Viewing generated profile CV for ${selectedCandidate.full_name}`);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-bold transition shadow-xs text-center cursor-pointer active:scale-95 shrink-0"
                  >
                    View Full Profile
                  </button>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 border-t border-slate-100 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-900/40 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedCandidate(null)}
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
