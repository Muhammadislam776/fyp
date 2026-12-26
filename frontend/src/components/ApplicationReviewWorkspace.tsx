"use client";

import React, { useRef, useState } from "react";
import type { CandidateApplication } from "@/lib/interviewData";
import {
  computeOverallPerformanceScore,
  DEFAULT_SCORING_WEIGHTS,
  type ScoringWeights,
} from "@/lib/scoringWeights";

interface ApplicationReviewWorkspaceProps {
  candidate: CandidateApplication;
  activeTab: "analysis" | "details" | "job" | "results";
  onTabChange: (tab: "analysis" | "details" | "job" | "results") => void;
  onClose: () => void;
  onDownloadTranscript: (cand: CandidateApplication) => void;
  onPreviewScreenshot: (shot: { url: string; label: string }) => void;
  onApprove: (cand: CandidateApplication) => void;
  onDecline: (cand: CandidateApplication) => void;
  onConductAnyway: (cand: CandidateApplication) => void;
  onSchedule?: (cand: CandidateApplication) => void;
  isSubmitting: boolean;
  scheduleSuccessMsg?: string;
  formError?: string;
  scoringWeights?: ScoringWeights;
}

export default function ApplicationReviewWorkspace({
  candidate,
  activeTab,
  onTabChange,
  onClose,
  onDownloadTranscript,
  onPreviewScreenshot,
  onApprove,
  onDecline,
  onConductAnyway,
  onSchedule,
  isSubmitting,
  scheduleSuccessMsg,
  formError,
  scoringWeights = DEFAULT_SCORING_WEIGHTS,
}: ApplicationReviewWorkspaceProps) {
  const [showSkillsAnalysis, setShowSkillsAnalysis] = useState(true);
  const [showExperienceAnalysis, setShowExperienceAnalysis] = useState(true);
  const [showEducationAnalysis, setShowEducationAnalysis] = useState(true);
  const [showFullObservations, setShowFullObservations] = useState(false);
  const transcriptContainerRef = useRef<HTMLDivElement | null>(null);

  const matchScore = candidate.matchScore ?? 0;
  const skillsScore = candidate.skillsMatchScore ?? 0;
  const expScore = candidate.experienceMatchScore ?? 0;
  const eduScore = candidate.educationMatchScore ?? 0;
  const overallScore = candidate.overallScore ?? 0;
  const isInterviewDone =
    candidate.status === "Interview Completed" ||
    (typeof candidate.overallScore === "number" && candidate.overallScore > 0);
  const combinedOverallScore = isInterviewDone
    ? computeOverallPerformanceScore(matchScore, overallScore, scoringWeights)
    : matchScore;
  const displayEmail = candidate.accountEmail || candidate.email;

  const headingTextClass = "text-[#0F172A] dark:text-[#E8EEF5]";
  const bodyTextClass = "text-[#334155] dark:text-[#CBD5E1]";
  const subTextClass = "text-[#64748B] dark:text-[#94A3B8]";
  const cardBgClass = "bg-white border-[#E2E8F0] dark:bg-[#111C2E] dark:border-[#22324A]";
  const subCardBgClass = "bg-[#F8FAFC] border-[#E2E8F0] dark:bg-[#0F1F33] dark:border-[#22324A]";
  const borderDividerClass = "border-[#E2E8F0] dark:border-[#22324A]";

  const jobResponsibilities = candidate.jobResponsibilities?.length
    ? candidate.jobResponsibilities
    : [
        "Develop, test, and deploy web applications with high quality code.",
        "Collaborate closely with team members and understand project requirements.",
        "Contribute to the full software development lifecycle.",
      ];
  const jobRequiredQualifications = candidate.jobRequiredQualifications?.length
    ? candidate.jobRequiredQualifications
    : ["Relevant practical experience or degree in related technical field.", "Solid understanding of programming fundamentals and system design."];
  const jobPreferredQualifications = candidate.jobPreferredQualifications?.length
    ? candidate.jobPreferredQualifications
    : ["Familiarity with cloud platforms and modern development workflows."];
  const jobBenefits = candidate.jobBenefits?.length
    ? candidate.jobBenefits
    : ["Supportive remote work culture with competitive compensation and growth opportunities."];

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Header (exact match with Candidate Application screen) */}
      <div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-white transition cursor-pointer mb-2"
        >
          <span>← Applications</span>
          <span>/</span>
          <span className="font-semibold text-[#0F172A] dark:text-white">{candidate.name}</span>
        </button>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${headingTextClass}`}>
              {candidate.name}
            </h1>
            <p className={`text-xs sm:text-sm mt-1 ${bodyTextClass}`}>
              Application for {candidate.appliedJobTitle || "Position"}
              {candidate.company ? ` at ${candidate.company}` : ""}
            </p>
            <p className={`text-xs mt-0.5 ${subTextClass}`}>
              Organisation: <span className="font-semibold text-[#0F172A] dark:text-white">SmartHire</span>
              {displayEmail ? ` • ${displayEmail}` : ""}
            </p>
          </div>
        </div>

        {/* Status Badges */}
        <div className="flex flex-wrap items-center gap-2 mt-4">
          <span
            className={`px-3 py-1 rounded-md text-xs font-semibold shadow-xs ${
              matchScore >= 80
                ? "bg-[#D1FAE5] text-[#065F46]"
                : matchScore > 50
                ? "bg-[#FEF3C7] text-[#92400E]"
                : "bg-[#FEE2E2] text-[#991B1B]"
            }`}
          >
            Match Score: {matchScore}%
          </span>

          <span
            className={`px-3 py-1 rounded-md text-xs font-semibold shadow-xs ${
              matchScore <= 50
                ? "bg-[#FEE2E2] text-[#991B1B]"
                : matchScore <= 65
                ? "bg-[#FEF3C7] text-[#92400E]"
                : matchScore <= 80
                ? "bg-[#CCE9E7] text-[#095858]"
                : "bg-[#D1FAE5] text-[#065F46]"
            }`}
          >
            {candidate.recommendation ||
              (matchScore <= 50
                ? "Not Recommended"
                : matchScore <= 65
                ? "Conditional"
                : matchScore <= 80
                ? "Recommended"
                : "Highly Recommended")}
          </span>

          <span
            className={`px-3 py-1 rounded-md text-xs font-semibold shadow-xs ${
              candidate.status === "Interview Declined" || candidate.status === "Rejected"
                ? "bg-[#FEE2E2] text-[#991B1B]"
                : candidate.recruiterApprovedInterview
                ? "bg-[#DCFCE7] text-[#166534]"
                : matchScore <= 50
                ? "bg-[#FEE2E2] text-[#991B1B]"
                : "bg-[#FEF3C7] text-[#92400E]"
            }`}
          >
            {candidate.eligibility ||
              (candidate.recruiterApprovedInterview
                ? "Eligible (Approved by Recruiter)"
                : candidate.status === "Interview Declined"
                ? "Not Eligible (Declined)"
                : "Pending Decision")}
          </span>

          <span className="px-3 py-1 rounded-md text-xs font-semibold bg-[#E0F2FE] text-[#075985] shadow-xs">
            Interview: {(candidate.status || "awaiting recruiter decision").toLowerCase()}
          </span>
        </div>
      </div>

      {scheduleSuccessMsg && (
        <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-200 font-semibold text-xs">
          {scheduleSuccessMsg}
        </div>
      )}
      {formError && (
        <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 border border-rose-200 font-medium">
          {formError}
        </p>
      )}

      {/* Main 2-Column Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (Tabs + Details) */}
        <div className={`lg:col-span-8 border rounded-2xl p-6 shadow-xs backdrop-blur-sm transition-colors duration-200 ${cardBgClass}`}>
          {/* Tabs Navigation */}
          <div className={`flex flex-wrap items-center gap-6 sm:gap-8 border-b pb-4 mb-6 ${borderDividerClass}`}>
            <button
              type="button"
              onClick={() => onTabChange("analysis")}
              className={`flex items-center gap-2 text-xs sm:text-sm font-semibold transition-all relative pb-2 cursor-pointer ${
                activeTab === "analysis"
                  ? "text-[#0B6E6E] dark:text-[#4FB3AD]"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 17l6-6 4 4 8-8" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 7h4v4" />
              </svg>
              <span>Analysis</span>
              {activeTab === "analysis" && (
                <div className="absolute bottom-[-17px] left-0 right-0 h-[2.5px] bg-[#0B6E6E] dark:bg-[#4FB3AD] rounded-full" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onTabChange("details")}
              className={`flex items-center gap-2 text-xs sm:text-sm font-semibold transition-all relative pb-2 cursor-pointer ${
                activeTab === "details"
                  ? "text-[#0B6E6E] dark:text-[#4FB3AD]"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              <span>Candidate Details</span>
              {activeTab === "details" && (
                <div className="absolute bottom-[-17px] left-0 right-0 h-[2.5px] bg-[#0B6E6E] dark:bg-[#4FB3AD] rounded-full" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onTabChange("job")}
              className={`flex items-center gap-2 text-xs sm:text-sm font-semibold transition-all relative pb-2 cursor-pointer ${
                activeTab === "job"
                  ? "text-[#0B6E6E] dark:text-[#4FB3AD]"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              <span>Job Details</span>
              {activeTab === "job" && (
                <div className="absolute bottom-[-17px] left-0 right-0 h-[2.5px] bg-[#0B6E6E] dark:bg-[#4FB3AD] rounded-full" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onTabChange("results")}
              className={`flex items-center gap-2 text-xs sm:text-sm font-semibold transition-all relative pb-2 cursor-pointer ${
                activeTab === "results"
                  ? "text-[#0B6E6E] dark:text-[#4FB3AD]"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              <span>Results</span>
              {activeTab === "results" && (
                <div className="absolute bottom-[-17px] left-0 right-0 h-[2.5px] bg-[#0B6E6E] dark:bg-[#4FB3AD] rounded-full" />
              )}
            </button>
          </div>

          {/* Tab 0: Analysis Content */}
          {activeTab === "analysis" && (
            <div className={`space-y-6 text-xs sm:text-sm leading-relaxed ${bodyTextClass}`}>
              {/* Overall Compatibility */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4 text-[#0B6E6E] dark:text-[#4FB3AD]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 17l6-6 4 4 8-8" />
                  </svg>
                  <h3 className={`text-sm font-bold ${headingTextClass}`}>Overall Compatibility</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Overall Score Box */}
                  <div className={`rounded-xl border p-4 space-y-3 ${subCardBgClass}`}>
                    <div className={`text-xs font-semibold ${subTextClass}`}>Overall Score</div>
                    <div className="flex items-center gap-2.5">
                      <span className={`text-3xl font-extrabold tabular-nums ${headingTextClass}`}>
                        {matchScore}%
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${
                          matchScore >= 80
                            ? "bg-[#D1FAE5] text-[#065F46]"
                            : matchScore > 50
                            ? "bg-[#FEF3C7] text-[#92400E]"
                            : "bg-[#FEE2E2] text-[#991B1B]"
                        }`}
                      >
                        {matchScore >= 80 ? "Excellent" : matchScore > 65 ? "Good" : matchScore > 50 ? "Fair" : "Low"}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          matchScore >= 80 ? "bg-[#16A34A]" : matchScore > 50 ? "bg-[#F59E0B]" : "bg-[#DC2626]"
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, matchScore))}%` }}
                      />
                    </div>
                    <p className={`text-xs ${subTextClass}`}>
                      Based on comprehensive analysis of skills, experience, and education.
                    </p>
                  </div>

                  {/* Key Insights Box */}
                  <div className={`rounded-xl border p-4 space-y-3 ${subCardBgClass}`}>
                    <div className={`text-xs font-semibold ${subTextClass}`}>Key Insights</div>
                    <ul className="space-y-2.5 text-xs">
                      <li className="flex items-center gap-2.5">
                        <span className="text-[#0B6E6E] dark:text-[#4FB3AD] shrink-0">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
                          </svg>
                        </span>
                        <span className={bodyTextClass}>
                          {candidate.skillsMatched?.length ?? 0} {(candidate.skillsMatched?.length ?? 0) === 1 ? "skill" : "skills"} matched
                        </span>
                      </li>
                      <li className="flex items-center gap-2.5">
                        <span className="text-[#0B6E6E] dark:text-[#4FB3AD] shrink-0">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                            <circle cx="12" cy="10" r="3" />
                          </svg>
                        </span>
                        <span className={bodyTextClass}>
                          {expScore >= 70
                            ? "High domain relevance"
                            : expScore >= 40
                            ? "Moderate domain relevance"
                            : "Limited domain relevance"}
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <span className="text-[#0B6E6E] dark:text-[#4FB3AD] shrink-0 mt-0.5">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M22 10v6M2 10l10-5 10 5-10 5z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 12v5c3 3 9 3 12 0v-5" />
                          </svg>
                        </span>
                        <span className={bodyTextClass}>
                          {candidate.educationAnalysis || `${candidate.education || "Degree"} evaluated against job requirements.`}
                        </span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Technical Skills Analysis */}
              <div className={`rounded-xl border p-5 space-y-4 ${cardBgClass}`}>
                <button
                  type="button"
                  onClick={() => setShowSkillsAnalysis((prev) => !prev)}
                  className="w-full flex items-center justify-between text-left cursor-pointer"
                >
                  <span className={`text-sm font-bold ${headingTextClass}`}>Technical Skills Analysis</span>
                  <svg
                    className={`w-4 h-4 transition-transform ${showSkillsAnalysis ? "rotate-180" : ""} ${subTextClass}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {showSkillsAnalysis && (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <div className={`text-xs font-semibold ${bodyTextClass}`}>Score: {skillsScore}</div>
                      <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            skillsScore >= 80 ? "bg-[#16A34A]" : skillsScore >= 50 ? "bg-[#F59E0B]" : "bg-[#DC2626]"
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, skillsScore))}%` }}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className={`text-xs font-semibold ${subTextClass}`}>
                        Matched Skills ({candidate.skillsMatched?.length ?? 0})
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(candidate.skillsMatched?.length ?? 0) > 0 ? (
                          candidate.skillsMatched!.map((skill, idx) => (
                            <span
                              key={`analysis-matched-${idx}`}
                              className="px-2.5 py-1 text-xs rounded-md bg-[#D1FAE5] text-[#065F46] border border-[#16A34A]/30 dark:bg-[#16A34A]/15 dark:text-[#4ADE80] font-medium"
                            >
                              {skill}
                            </span>
                          ))
                        ) : (
                          <span className={`text-xs italic ${subTextClass}`}>No required job skills matched in resume.</span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className={`text-xs font-semibold ${subTextClass}`}>
                        Missing Skills ({candidate.skillsMissing?.length ?? 0})
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(candidate.skillsMissing?.length ?? 0) > 0 ? (
                          candidate.skillsMissing!.map((skill, idx) => (
                            <span
                              key={`analysis-missing-${idx}`}
                              className="px-2.5 py-1 text-xs rounded-md bg-[#FEE2E2] text-[#991B1B] border border-[#DC2626]/30 dark:bg-[#DC2626]/15 dark:text-[#FCA5A5] font-medium"
                            >
                              {skill}
                            </span>
                          ))
                        ) : (
                          <span className={`text-xs italic ${subTextClass}`}>No missing required skills.</span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className={`text-xs font-semibold ${subTextClass}`}>Analysis</div>
                      <p className={`text-xs leading-relaxed ${bodyTextClass}`}>
                        {candidate.skillAnalysisText || candidate.experienceDesc || "AI resume analysis completed."}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Experience Analysis */}
              <div className={`rounded-xl border p-5 space-y-4 ${cardBgClass}`}>
                <button
                  type="button"
                  onClick={() => setShowExperienceAnalysis((prev) => !prev)}
                  className="w-full flex items-center justify-between text-left cursor-pointer"
                >
                  <span className={`text-sm font-bold ${headingTextClass}`}>Experience Analysis</span>
                  <svg
                    className={`w-4 h-4 transition-transform ${showExperienceAnalysis ? "rotate-180" : ""} ${subTextClass}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {showExperienceAnalysis && (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <div className={`text-xs font-semibold ${bodyTextClass}`}>Score: {expScore}%</div>
                      <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            expScore >= 80 ? "bg-[#16A34A]" : expScore >= 50 ? "bg-[#F59E0B]" : "bg-[#DC2626]"
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, expScore))}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className={`rounded-lg border p-3 ${subCardBgClass}`}>
                        <div className={`text-[11px] font-semibold ${subTextClass}`}>Candidate Experience</div>
                        <div className={`mt-1 font-semibold ${headingTextClass}`}>
                          {candidate.experienceTitle || candidate.careerLevel || "Not specified"}
                        </div>
                      </div>
                      <div className={`rounded-lg border p-3 ${subCardBgClass}`}>
                        <div className={`text-[11px] font-semibold ${subTextClass}`}>Required Job Level</div>
                        <div className={`mt-1 font-semibold ${headingTextClass}`}>
                          {candidate.experience || candidate.careerLevel || "Entry Level"}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className={`text-xs font-semibold ${subTextClass}`}>Analysis</div>
                      <p className={`text-xs leading-relaxed ${bodyTextClass}`}>
                        {candidate.experienceDesc || "Experience evaluated against job role and responsibilities."}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Education Analysis */}
              <div className={`rounded-xl border p-5 space-y-4 ${cardBgClass}`}>
                <button
                  type="button"
                  onClick={() => setShowEducationAnalysis((prev) => !prev)}
                  className="w-full flex items-center justify-between text-left cursor-pointer"
                >
                  <span className={`text-sm font-bold ${headingTextClass}`}>Education Analysis</span>
                  <svg
                    className={`w-4 h-4 transition-transform ${showEducationAnalysis ? "rotate-180" : ""} ${subTextClass}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {showEducationAnalysis && (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <div className={`text-xs font-semibold ${bodyTextClass}`}>Score: {eduScore}%</div>
                      <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            eduScore >= 80 ? "bg-[#16A34A]" : eduScore >= 50 ? "bg-[#F59E0B]" : "bg-[#DC2626]"
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, eduScore))}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className={`rounded-lg border p-3 ${subCardBgClass}`}>
                        <div className={`text-[11px] font-semibold ${subTextClass}`}>Candidate Qualification</div>
                        <div className={`mt-1 font-semibold ${headingTextClass}`}>
                          {candidate.education || "Not specified in resume"}
                        </div>
                        {candidate.educationInstitute && (
                          <div className={`text-[11px] mt-0.5 ${subTextClass}`}>{candidate.educationInstitute}</div>
                        )}
                      </div>
                      <div className={`rounded-lg border p-3 ${subCardBgClass}`}>
                        <div className={`text-[11px] font-semibold ${subTextClass}`}>Required Qualification</div>
                        <div className={`mt-1 font-semibold ${headingTextClass}`}>
                          {jobRequiredQualifications[0] || "Relevant degree or equivalent experience"}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className={`text-xs font-semibold ${subTextClass}`}>Analysis</div>
                      <p className={`text-xs leading-relaxed ${bodyTextClass}`}>
                        {candidate.educationAnalysis || `${candidate.education || "Degree"} evaluated against job requirements.`}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 1: Candidate Details Content */}
          {activeTab === "details" && (
            <div className={`space-y-6 text-xs sm:text-sm leading-relaxed ${bodyTextClass}`}>
              {/* Personal Information Section */}
              <div className="space-y-4">
                <h3 className={`text-sm font-bold ${headingTextClass}`}>Personal Information</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Name</div>
                      <div className={`font-semibold ${headingTextClass}`}>{candidate.name}</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Experience</div>
                      <div className={`font-semibold ${headingTextClass}`}>{candidate.experience || candidate.careerLevel || "Entry Level (3-6 Months)"}</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Email</div>
                      <div className={`font-semibold ${headingTextClass} break-all`}>{displayEmail}</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path d="M12 14l9-5-9-5-9 5 9 5z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Education</div>
                      <div className={`font-semibold ${headingTextClass}`}>{candidate.education || "Not provided"}</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Phone</div>
                      <div className={`font-semibold ${headingTextClass}`}>{candidate.phone || "Not provided"}</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Interview Language</div>
                      <div className={`font-semibold ${headingTextClass}`}>{candidate.interviewLanguage || "English"}</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Location</div>
                      <div className={`font-semibold ${headingTextClass}`}>{candidate.location || "Not provided"}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Work Authorization & Preferences */}
              <div className={`pt-3 border-t space-y-2 ${borderDividerClass}`}>
                <h4 className={`text-sm font-semibold ${headingTextClass}`}>Work Authorization & Preferences</h4>
                <div className="flex items-start gap-3">
                  <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                    <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                    </svg>
                  </div>
                  <div>
                    <div className={`text-[11px] ${subTextClass}`}>Interview Language</div>
                    <div className={`font-semibold ${headingTextClass}`}>{candidate.interviewLanguage || "English"}</div>
                  </div>
                </div>
              </div>

              {/* System Information */}
              <div className={`pt-3 border-t space-y-2 ${borderDividerClass}`}>
                <h4 className={`text-sm font-semibold ${headingTextClass}`}>System Information</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Applied Date</div>
                      <div className={`font-semibold ${headingTextClass}`}>{candidate.created_at || candidate.appliedDate || "Recently"}</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Updated At</div>
                      <div className={`font-semibold ${headingTextClass}`}>{candidate.updated_at || candidate.appliedDate || "Recently"}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Skills */}
              <div className={`pt-3 border-t space-y-3 ${borderDividerClass}`}>
                <h4 className={`text-sm font-semibold ${headingTextClass}`}>Skills</h4>
                <div className="space-y-2.5">
                  <div>
                    <div className={`text-[11px] font-medium mb-1.5 ${subTextClass}`}>Matched Skills</div>
                    <div className="flex flex-wrap gap-2">
                      {(candidate.skillsMatched?.length ?? 0) > 0 ? (
                        candidate.skillsMatched!.map((skill, idx) => (
                          <span key={`matched-${idx}`} className="px-3 py-1 text-xs rounded-md bg-[#0B6E6E] text-white font-medium shadow-xs">
                            {skill}
                          </span>
                        ))
                      ) : (
                        <span className={`text-xs italic ${subTextClass}`}>No required job skills matched in resume.</span>
                      )}
                    </div>
                  </div>
                  {(candidate.skillsMissing?.length ?? 0) > 0 && (
                    <div>
                      <div className={`text-[11px] font-medium mb-1.5 ${subTextClass}`}>Missing Required Skills</div>
                      <div className="flex flex-wrap gap-2">
                        {candidate.skillsMissing!.map((skill, idx) => (
                          <span
                            key={`missing-${idx}`}
                            className="px-3 py-1 text-xs rounded-md bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/30 font-medium"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Experience Box */}
              <div className={`pt-3 border-t space-y-2 ${borderDividerClass}`}>
                <h4 className={`text-sm font-semibold ${headingTextClass}`}>Experience</h4>
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-md bg-sky-100 text-sky-600 flex items-center justify-center shrink-0 mt-0.5">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <div>
                    <div className={`font-bold ${headingTextClass}`}>{candidate.experienceTitle || candidate.careerLevel || "Experience Summary"}</div>
                    <div className={`mt-1 leading-relaxed ${subTextClass}`}>{candidate.experienceDesc || "Not provided"}</div>
                  </div>
                </div>
              </div>

              {/* Education Box */}
              <div className={`pt-3 border-t space-y-2 ${borderDividerClass}`}>
                <h4 className={`text-sm font-semibold ${headingTextClass}`}>Education</h4>
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-md bg-sky-100 text-sky-600 flex items-center justify-center shrink-0 mt-0.5">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path d="M12 14l9-5-9-5-9 5 9 5z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                    </svg>
                  </div>
                  <div>
                    <div className={`font-bold ${headingTextClass}`}>{candidate.education || "Not provided"}</div>
                    <div className={`mt-0.5 ${subTextClass}`}>{candidate.educationInstitute || "Institute not specified"}</div>
                  </div>
                </div>
              </div>

              {/* Cloudflare R2 Uploaded Resume & Secure Documents */}
              <div className={`pt-4 border-t space-y-3 ${borderDividerClass}`}>
                <div className="flex items-center justify-between">
                  <h4 className={`text-sm font-semibold ${headingTextClass}`}>Candidate Resume & Documents</h4>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-sky-500/10 text-sky-500 border border-sky-500/20">
                    <span>☁️</span>
                    <span>Cloudflare R2 Secure Storage</span>
                  </span>
                </div>

                <div className={`p-3.5 rounded-xl border flex items-center justify-between gap-4 ${subCardBgClass}`}>
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 flex items-center justify-center text-lg shrink-0">
                      📄
                    </div>
                    <div className="min-w-0">
                      <div className={`text-xs font-bold truncate ${headingTextClass}`}>
                        {candidate.resumeFileName || "Candidate_Resume.pdf"}
                      </div>
                      <div className={`text-[10px] mt-0.5 ${subTextClass}`}>
                        PDF/Word Document • Cloudflare R2 Verified
                      </div>
                    </div>
                  </div>

                  {candidate.resumeDownloadUrl ? (
                    <a
                      href={candidate.resumeDownloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-semibold shadow-xs transition shrink-0 cursor-pointer"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                      <span>Download Resume</span>
                    </a>
                  ) : (
                    <span className="text-[11px] text-slate-400 italic">Resume on file</span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Job Details Content */}
          {activeTab === "job" && (
            <div className={`space-y-6 text-xs sm:text-sm leading-relaxed ${bodyTextClass}`}>
              <div className="space-y-4">
                <h3 className={`text-sm font-bold ${headingTextClass}`}>Job Information</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Company</div>
                      <div className={`font-semibold ${headingTextClass}`}>{candidate.company || "SmartHire"}</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Employment Type</div>
                      <div className={`font-semibold ${headingTextClass}`}>{candidate.employmentType || "Full Time"}</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Job Title</div>
                      <div className={`font-semibold ${headingTextClass}`}>{candidate.appliedJobTitle || "Position"}</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Work Mode</div>
                      <div className={`font-semibold ${headingTextClass}`}>{candidate.workMode || candidate.jobWorkMode || "Remote"}</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Location</div>
                      <div className={`font-semibold ${headingTextClass}`}>{candidate.jobLocation || "Remote"}</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Experience Level</div>
                      <div className={`font-semibold ${headingTextClass}`}>{candidate.jobExperience || candidate.careerLevel || "Entry Level (3-6 Months)"}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Job Description Block */}
              <div className={`pt-3 border-t space-y-4 ${borderDividerClass}`}>
                <h3 className={`text-sm font-bold ${headingTextClass}`}>Job Description</h3>

                <div className="space-y-2">
                  <div>
                    <span className={`font-bold ${headingTextClass}`}>Job Title: </span>
                    <span className={bodyTextClass}>{candidate.appliedJobTitle || "Position"}</span>
                  </div>
                  <div>
                    <span className={`font-bold ${headingTextClass}`}>Company: </span>
                    <span className={bodyTextClass}>{candidate.company || "SmartHire"}</span>
                  </div>
                  <div>
                    <span className={`font-bold ${headingTextClass}`}>Department: </span>
                    <span className={bodyTextClass}>{candidate.jobDepartment || "Engineering"}</span>
                  </div>
                  <div>
                    <span className={`font-bold ${headingTextClass}`}>Location: </span>
                    <span className={bodyTextClass}>{candidate.jobLocation || "Remote"}</span>
                  </div>
                  <div>
                    <span className={`font-bold ${headingTextClass}`}>Employment Type: </span>
                    <span className={bodyTextClass}>{candidate.employmentType || "Full Time"}</span>
                  </div>
                  <div>
                    <span className={`font-bold ${headingTextClass}`}>Experience Level: </span>
                    <span className={bodyTextClass}>{candidate.jobExperience || candidate.careerLevel || "Entry Level"}</span>
                  </div>
                </div>

                <div>
                  <h4 className={`text-sm font-bold mb-2 ${headingTextClass}`}>Job Summary</h4>
                  <p className={`whitespace-pre-wrap ${bodyTextClass}`}>
                    {candidate.jobDescription ||
                      `${candidate.company || "Our team"} is seeking a motivated ${candidate.appliedJobTitle || "specialist"} to contribute to high-impact projects from design to deployment.`}
                  </p>
                </div>

                <div>
                  <h4 className={`text-sm font-bold mb-2 ${headingTextClass}`}>Key Responsibilities</h4>
                  <ul className="space-y-2 pl-4 list-disc marker:text-slate-400">
                    {jobResponsibilities.map((resp, idx) => (
                      <li key={idx} className={`pl-1 ${bodyTextClass}`}>{resp}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className={`text-sm font-bold mb-2 ${headingTextClass}`}>Required Qualifications</h4>
                  <ul className="space-y-2 pl-4 list-disc marker:text-slate-400">
                    {jobRequiredQualifications.map((qual, idx) => (
                      <li key={idx} className={`pl-1 ${bodyTextClass}`}>{qual}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className={`text-sm font-bold mb-2 ${headingTextClass}`}>Preferred Qualifications</h4>
                  <ul className="space-y-2 pl-4 list-disc marker:text-slate-400">
                    {jobPreferredQualifications.map((pref, idx) => (
                      <li key={idx} className={`pl-1 ${bodyTextClass}`}>{pref}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className={`text-sm font-bold mb-2 ${headingTextClass}`}>Benefits</h4>
                  <p className={`leading-relaxed ${bodyTextClass}`}>{jobBenefits[0]}</p>
                </div>

                {(candidate.jobTechnicalSkills?.length ?? 0) > 0 && (
                  <div>
                    <h4 className={`text-sm font-bold mb-2 ${headingTextClass}`}>Required Technical Skills</h4>
                    <div className="flex flex-wrap gap-2">
                      {candidate.jobTechnicalSkills!.map((skill, idx) => (
                        <span key={idx} className="px-2.5 py-1 text-xs rounded-md bg-[#E6F4F3] text-[#0B6E6E] font-medium">
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 3: Results Content */}
          {activeTab === "results" && (
            <div className={`space-y-6 text-xs sm:text-sm leading-relaxed ${bodyTextClass}`}>
              {isInterviewDone ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className={`text-sm font-bold ${headingTextClass}`}>Interview Results</h3>
                    <button
                      type="button"
                      onClick={() => onDownloadTranscript(candidate)}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                        "border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F8FAFC] dark:border-[#22324A] dark:bg-[#0F1F33] dark:text-[#E8EEF5] dark:hover:bg-[#1A3350]"
                      }`}
                    >
                      <svg className="w-4 h-4 text-[#0B6E6E] dark:text-[#4FB3AD]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5 5-5M12 15V3" />
                      </svg>
                      <span>Download Transcript</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className={`rounded-xl border p-4 space-y-2 ${subCardBgClass}`}>
                      <div className={`text-xs font-semibold ${subTextClass}`}>Overall Performance Score</div>
                      <div className="flex items-center gap-2.5">
                        <span className={`text-3xl font-extrabold tabular-nums ${headingTextClass}`}>{combinedOverallScore}/100</span>
                        <span
                          className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${
                            combinedOverallScore <= 50
                              ? "bg-[#FEE2E2] text-[#991B1B]"
                              : combinedOverallScore <= 65
                              ? "bg-[#FEF3C7] text-[#92400E]"
                              : combinedOverallScore <= 80
                              ? "bg-[#CCE9E7] text-[#095858]"
                              : "bg-[#D1FAE5] text-[#065F46]"
                          }`}
                        >
                          {candidate.recommendation ||
                            (combinedOverallScore <= 50
                              ? "Not Recommended"
                              : combinedOverallScore <= 65
                              ? "Conditional"
                              : combinedOverallScore <= 80
                              ? "Recommended"
                              : "Highly Recommended")}
                        </span>
                      </div>
                      <p className={`text-[11px] font-medium ${subTextClass}`}>
                        Resume Match: <strong className={headingTextClass}>{matchScore}%</strong> ({scoringWeights.resume_weight}%) · Interview Score: <strong className={headingTextClass}>{overallScore}/100</strong> ({scoringWeights.interview_weight}%)
                      </p>
                      <p className={`text-[11px] ${subTextClass}`}>
                        Interview conducted on{" "}
                        {candidate.interviewEndedAt
                          ? new Date(candidate.interviewEndedAt).toLocaleString("en-US", {
                              month: "long",
                              day: "2-digit",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : candidate.updated_at || "Recently"}
                      </p>
                    </div>

                    <div className={`rounded-xl border p-4 space-y-1.5 flex flex-col justify-center ${subCardBgClass}`}>
                      <div className={`text-xs font-semibold ${subTextClass}`}>Candidate Name</div>
                      <div className={`text-xl font-bold ${headingTextClass}`}>{candidate.name}</div>
                      <div className={`text-xs ${subTextClass}`}>{displayEmail}</div>
                    </div>
                  </div>

                  {/* Interview Screenshots Grid */}
                  <div className="space-y-3">
                    <h4 className={`text-sm font-bold ${headingTextClass}`}>Interview Screenshots</h4>
                    {candidate.screenshots && candidate.screenshots.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                        {candidate.screenshots.map((item, idx) => {
                          const src = typeof item === "string" ? item : item.imageUrl || item.image || "";
                          const label = typeof item === "string" ? `Screenshot ${idx + 1}` : item.label || `Screenshot ${idx + 1}`;
                          const shotTime = typeof item === "string" ? "" : item.timestamp || "";
                          if (!src) return null;
                          return (
                            <button
                              key={typeof item === "string" ? idx : item.id || idx}
                              type="button"
                              onClick={() => onPreviewScreenshot({ url: src, label })}
                              className="group relative aspect-video w-full overflow-hidden rounded-xl border border-[#E2E8F0] dark:border-[#22324A] bg-[#0B1726] text-left cursor-pointer"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={src} alt={label} className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105" />
                              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3 py-2 flex items-end justify-between">
                                <div>
                                  <div className="text-xs font-bold text-white">{label}</div>
                                  <div className="text-[10px] text-slate-300">
                                    {shotTime ||
                                      (candidate.interviewEndedAt
                                        ? new Date(candidate.interviewEndedAt).toLocaleDateString("en-US", {
                                            month: "short",
                                            day: "numeric",
                                            year: "numeric",
                                          })
                                        : "Verified capture")}
                                  </div>
                                </div>
                                <span className="text-white/90 bg-black/40 rounded-full p-1">
                                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                    <circle cx="11" cy="11" r="7" />
                                    <path strokeLinecap="round" d="M21 21l-4.35-4.35M11 8v6M8 11h6" />
                                  </svg>
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className={`rounded-xl border p-4 text-xs ${subCardBgClass} ${subTextClass}`}>
                        No interview screenshots were captured during this session.
                      </div>
                    )}
                  </div>

                  {/* Interview Transcript */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className={`text-sm font-bold ${headingTextClass}`}>
                        Interview Transcript {candidate.transcript?.length ? `(${candidate.transcript.length} turns)` : ""}
                      </h4>
                      {candidate.transcript && candidate.transcript.length > 4 && (
                        <button
                          type="button"
                          onClick={() => transcriptContainerRef.current?.scrollTo({ top: 0, behavior: "smooth" })}
                          className="text-xs font-semibold text-[#0B6E6E] dark:text-[#4FB3AD] hover:underline cursor-pointer"
                        >
                          ↑ Scroll to top
                        </button>
                      )}
                    </div>

                    {candidate.transcript && candidate.transcript.length > 0 ? (
                      <div className={`rounded-xl border p-4 ${cardBgClass}`}>
                        <div className={`text-xs font-semibold mb-3 pb-2 border-b ${borderDividerClass} ${subTextClass}`}>
                          Conversation
                        </div>
                        <div ref={transcriptContainerRef} className="space-y-4 max-h-[420px] overflow-y-auto pr-2">
                          {candidate.transcript.map((turn, idx) => {
                            const speaker = turn.speaker || turn.role || turn.sender || "Speaker";
                            const isAgent =
                              speaker.toLowerCase().includes("agent") ||
                              speaker.toLowerCase().includes("ai") ||
                              speaker.toLowerCase().includes("interviewer") ||
                              speaker.toLowerCase().includes("retell");
                            return (
                              <div key={idx} className={`flex items-start gap-2.5 ${isAgent ? "justify-start" : "justify-end"}`}>
                                {isAgent && (
                                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E6F4F3] text-[#0B6E6E] dark:bg-[#0B6E6E]/25 dark:text-[#4FB3AD] text-xs font-bold">
                                    AI
                                  </span>
                                )}
                                <div
                                  className={`max-w-[82%] rounded-xl border px-3.5 py-2.5 text-xs ${
                                    isAgent
                                      ? "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] dark:border-[#22324A] dark:bg-[#0F1F33] dark:text-[#E8EEF5]"
                                      : "border-[#CCE9E7] bg-[#E6F4F3]/70 text-[#0F172A] dark:border-[#0B6E6E]/40 dark:bg-[#0B6E6E]/20 dark:text-[#E8EEF5]"
                                  }`}
                                >
                                  <p className="leading-relaxed whitespace-pre-wrap">{turn.text || turn.content || ""}</p>
                                  {(turn.timestamp || turn.time) && (
                                    <div className={`mt-1 text-[10px] ${subTextClass}`}>{turn.timestamp || turn.time}</div>
                                  )}
                                </div>
                                {!isAgent && (
                                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1A3350] text-white text-xs font-bold">
                                    {(candidate.name || "C").charAt(0).toUpperCase()}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className={`rounded-xl border p-4 text-xs ${subCardBgClass} ${subTextClass}`}>
                        No transcript turns recorded for this interview.
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className={`rounded-xl border p-8 text-center space-y-2 ${subCardBgClass}`}>
                  <h4 className={`text-sm font-bold ${headingTextClass}`}>Interview Results Not Available Yet</h4>
                  <p className={`text-xs max-w-md mx-auto ${subTextClass}`}>
                    Once the AI voice interview is completed, the candidate&apos;s evaluation score, recommendation, screenshots, and transcript will appear here.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column (Stacked Cards — matching Candidate side + Recruiter Schedule/Decision controls) */}
        <div className="lg:col-span-4 space-y-6">
          {/* Card 0: Interview Results Summary */}
          {isInterviewDone && (
            <div className={`border rounded-2xl p-5 sm:p-6 shadow-xs backdrop-blur-sm transition-colors duration-200 ${cardBgClass}`}>
              <h3 className={`text-sm font-bold mb-4 ${headingTextClass}`}>Interview Results</h3>
              <div className="grid grid-cols-2 gap-4 pb-4 border-b border-slate-100 dark:border-[#22324A]">
                <div>
                  <div className={`text-[11px] font-medium ${subTextClass}`}>Overall Score</div>
                  <div className={`text-xl font-extrabold tabular-nums mt-0.5 ${headingTextClass}`}>{combinedOverallScore}/100</div>
                  <div className={`text-[10px] mt-0.5 ${subTextClass}`}>
                    Match {matchScore}% · Interview {overallScore}/100
                  </div>
                </div>
                <div>
                  <div className={`text-[11px] font-medium ${subTextClass}`}>Recommendation</div>
                  <div className="mt-1">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-md text-xs font-bold ${
                        combinedOverallScore <= 50
                          ? "bg-[#FEE2E2] text-[#991B1B]"
                          : combinedOverallScore <= 65
                          ? "bg-[#FEF3C7] text-[#92400E]"
                          : combinedOverallScore <= 80
                          ? "bg-[#CCE9E7] text-[#095858]"
                          : "bg-[#D1FAE5] text-[#065F46]"
                      }`}
                    >
                      {candidate.recommendation ||
                        (combinedOverallScore <= 50
                          ? "Not Recommended"
                          : combinedOverallScore <= 65
                          ? "Conditional"
                          : combinedOverallScore <= 80
                          ? "Recommended"
                          : "Highly Recommended")}
                    </span>
                  </div>
                </div>
              </div>
              <div className="pt-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className={`text-[11px] font-semibold ${subTextClass}`}>Key Observations</div>
                  {(candidate.aiFeedback || "").length > 180 && (
                    <button
                      type="button"
                      onClick={() => setShowFullObservations((prev) => !prev)}
                      className="text-[11px] font-bold text-[#0B6E6E] hover:text-[#234E4B] dark:text-[#4FB3AD] cursor-pointer"
                    >
                      {showFullObservations ? "Show less" : "Read more"}
                    </button>
                  )}
                </div>
                <p className={`text-xs leading-relaxed ${bodyTextClass} ${!showFullObservations ? "line-clamp-4" : ""}`}>
                  {candidate.aiFeedback || "The candidate completed the interview evaluation."}
                </p>
              </div>
            </div>
          )}

          {/* Card 1: Recruiter Decision / Schedule & Reschedule Actions */}
          <div className={`border rounded-2xl p-5 sm:p-6 shadow-xs backdrop-blur-sm transition-colors duration-200 ${cardBgClass}`}>
            <h3 className={`text-sm font-bold mb-4 ${headingTextClass}`}>Interview Actions</h3>

            {isInterviewDone ? (
              <div className="p-3.5 rounded-xl border bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 space-y-1">
                <div className="font-bold text-xs">Interview Completed</div>
                <p className={`text-[11px] ${subTextClass}`}>
                  Final evaluation score ({overallScore}/100) and transcript are available in the Results tab.
                </p>
              </div>
            ) : candidate.status === "Interview Declined" || candidate.status === "Rejected" ? (
              <div className="p-3.5 rounded-xl border bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300 space-y-1">
                <div className="font-bold text-xs">Interview Declined</div>
                <p className={`text-[11px] ${subTextClass}`}>
                  This application has been declined for an AI interview.
                </p>
              </div>
            ) : candidate.recruiterApprovedInterview ? (
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl border bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs">
                      {candidate.status === "Interview Scheduled" ? "Interview Scheduled" : "Interview Approved"}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
                      {candidate.interviewLanguage || "English"}
                    </span>
                  </div>
                  {candidate.scheduledInterviewAt ? (
                    <p className="text-xs font-semibold text-[#0F172A] dark:text-white">
                      {new Date(candidate.scheduledInterviewAt).toLocaleString(undefined, {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  ) : (
                    <p className={`text-[11px] ${subTextClass}`}>
                      Candidate is approved. Schedule a slot now or let the candidate schedule from their portal.
                    </p>
                  )}
                </div>

                {onSchedule && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => onSchedule(candidate)}
                    className="w-full py-2.5 px-4 rounded-xl font-semibold text-xs sm:text-sm text-white bg-[#234E4B] hover:bg-[#193B39] transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    <span>{candidate.status === "Interview Scheduled" ? "Reschedule Interview" : "Schedule Interview"}</span>
                  </button>
                )}
              </div>
            ) : matchScore <= 50 || candidate.status === "Not Eligible" ? (
              <div className="space-y-2.5">
                <div className="p-3.5 rounded-xl border bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                  Not Recommended (Score ≤ 50%) — Candidate is not eligible and no interview will be conducted.
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => onApprove(candidate)}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#EC6745] hover:bg-[#D95636] text-white text-xs sm:text-sm font-bold shadow-xs disabled:opacity-50 cursor-pointer transition"
                >
                  Approve & Schedule Interview
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => onDecline(candidate)}
                  className="w-full py-2 px-4 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold disabled:opacity-50 cursor-pointer transition"
                >
                  Decline Interview
                </button>
              </div>
            )}
          </div>

          {/* Card 2: Application Timeline (exact Candidate styling) */}
          <div className={`border rounded-2xl p-5 sm:p-6 shadow-xs backdrop-blur-sm space-y-5 transition-colors duration-200 ${cardBgClass}`}>
            <h3 className={`text-sm font-bold ${headingTextClass}`}>Application Timeline</h3>
            <div className="space-y-4">
              {(candidate.timeline || []).map((item, idx) => (
                <div key={`${item.step}-${idx}`} className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <div>
                    <div className={`text-xs font-semibold ${headingTextClass}`}>{item.step}</div>
                    <div className={`text-[11px] mt-0.5 ${subTextClass}`}>{item.date}</div>
                  </div>
                </div>
              ))}
              {!(candidate.timeline || []).length && (
                <p className={`text-xs ${subTextClass}`}>No timeline events recorded yet.</p>
              )}
            </div>
          </div>

          {/* Card 3: Compatibility Breakdown (exact Candidate styling) */}
          <div className={`border rounded-2xl p-5 sm:p-6 shadow-xs backdrop-blur-sm transition-colors duration-200 ${cardBgClass}`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800/80 mb-1">
              <h3 className={`text-sm font-bold ${headingTextClass}`}>Compatibility Breakdown</h3>
              <span className="text-[10px] font-semibold text-sky-500 bg-sky-500/10 px-2 py-0.5 rounded-full border border-sky-500/20">
                AI Gemini Verified
              </span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs sm:text-sm">
              {/* Top: Overall Score */}
              <div className="flex items-center justify-between py-2.5">
                <span className={`font-bold ${headingTextClass}`}>Overall Score</span>
                <span
                  className={`px-3 py-0.5 rounded-md text-xs font-bold text-white shadow-xs ${
                    combinedOverallScore >= 80 ? "bg-[#10b981]" : combinedOverallScore >= 50 ? "bg-[#f59e0b]" : "bg-[#ef4444]"
                  }`}
                >
                  {isInterviewDone ? `${combinedOverallScore}/100` : `${matchScore}%`}
                </span>
              </div>

              {/* Match Score + Sub-points (Education, Skills, Experience) */}
              <div className="py-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className={`font-semibold ${bodyTextClass}`}>Match Score</span>
                  <span
                    className={`px-3 py-0.5 rounded-md text-xs font-bold text-white shadow-xs ${
                      matchScore >= 80 ? "bg-[#10b981]" : matchScore >= 50 ? "bg-[#f59e0b]" : "bg-[#ef4444]"
                    }`}
                  >
                    {matchScore}%
                  </span>
                </div>

                <div className="pl-3 ml-1 border-l-2 border-slate-200 dark:border-slate-700 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className={subTextClass}>• Education</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold text-white ${
                        eduScore >= 80 ? "bg-[#10b981]" : eduScore >= 50 ? "bg-[#f59e0b]" : "bg-[#ef4444]"
                      }`}
                    >
                      {eduScore}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className={subTextClass}>• Skills</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold text-white ${
                        skillsScore >= 80 ? "bg-[#10b981]" : skillsScore >= 50 ? "bg-[#f59e0b]" : "bg-[#ef4444]"
                      }`}
                    >
                      {skillsScore}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className={subTextClass}>• Experience</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold text-white ${
                        expScore >= 80 ? "bg-[#10b981]" : expScore >= 50 ? "bg-[#f59e0b]" : "bg-[#ef4444]"
                      }`}
                    >
                      {expScore}%
                    </span>
                  </div>
                </div>
              </div>

              {/* AI Interview Score */}
              <div className="flex items-center justify-between py-2.5">
                <span className={`font-semibold ${bodyTextClass}`}>AI Interview Score</span>
                <span
                  className={`px-3 py-0.5 rounded-md text-xs font-bold text-white shadow-xs ${
                    !isInterviewDone
                      ? "bg-slate-400"
                      : overallScore >= 80
                      ? "bg-[#16A34A]"
                      : overallScore > 50
                      ? "bg-[#F59E0B]"
                      : "bg-[#DC2626]"
                  }`}
                >
                  {isInterviewDone ? `${overallScore}/100` : "Pending"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
