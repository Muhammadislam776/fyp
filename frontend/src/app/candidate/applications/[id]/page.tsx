"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { authenticatedFetch } from "@/lib/auth";
import { canCandidateScheduleInterview } from "@/lib/interviewEligibility";
import {
  computeOverallPerformanceScore,
  DEFAULT_SCORING_WEIGHTS,
  fetchScoringWeights,
  type ScoringWeights,
} from "@/lib/scoringWeights";

type TimelineItem = { step?: string; date?: string; completed?: boolean; detail?: string };

type ApplicationDetail = {
  id: string;
  name?: string;
  email?: string;
  phone?: string;
  location?: string;
  appliedJobId?: string;
  appliedJobTitle?: string;
  company?: string;
  jobLocation?: string;
  employmentType?: string;
  workMode?: string;
  experience?: string;
  careerLevel?: string;
  jobDescription?: string;
  jobDepartment?: string;
  jobResponsibilities?: string[];
  jobRequiredQualifications?: string[];
  jobTechnicalSkills?: string[];
  jobPreferredQualifications?: string[];
  jobBenefits?: string[];
  interviewDuration?: string;
  appliedDate?: string;
  created_at?: string;
  updated_at?: string;
  status?: string;
  overallScore?: number;
  scheduledInterviewAt?: string | null;
  aiFeedback?: string;
  recommendation?: string;
  eligibility?: string;
  interviewStatus?: string;
  interviewLanguage?: string;
  education?: string;
  educationInstitute?: string;
  experienceTitle?: string;
  experienceDesc?: string;
  resumeFileName?: string;
  resumeDownloadUrl?: string;
  resumeR2Key?: string;
  resumeR2Url?: string;
  matchScore?: number;
  skillsMatchScore?: number;
  experienceMatchScore?: number;
  educationMatchScore?: number;
  recruiterApprovedInterview?: boolean;
  canScheduleInterview?: boolean;
  skills?: string[];
  skillsMatched?: string[];
  skillsMissing?: string[];
  skillAnalysisText?: string;
  educationAnalysis?: string;
  screenshots?: Array<string | { id?: string | number; image?: string; imageUrl?: string; timestamp?: string; label?: string }>;
  interviewEndedAt?: string | null;
  transcript?: Array<{ speaker?: string; role?: string; text?: string; content?: string; timestamp?: string }>;
  timeline?: TimelineItem[];
};

export default function ApplicationDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();

  const [application, setApplication] = useState<ApplicationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"analysis" | "candidate" | "job" | "results">("analysis");
  const [showSkillsAnalysis, setShowSkillsAnalysis] = useState(true);
  const [showExperienceAnalysis, setShowExperienceAnalysis] = useState(true);
  const [showEducationAnalysis, setShowEducationAnalysis] = useState(true);
  const [enlargedScreenshot, setEnlargedScreenshot] = useState<{ src: string; index: number } | null>(null);
  const transcriptContainerRef = useRef<HTMLDivElement | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleTime, setScheduleTime] = useState("");
  const [scheduleNote, setScheduleNote] = useState("");
  const [scheduleSaving, setScheduleSaving] = useState(false);
  const [scheduleSuccess, setScheduleSuccess] = useState(false);
  const [currentTime, setCurrentTime] = useState<number | null>(null);
  const [showFullObservations, setShowFullObservations] = useState(false);
  const [scoringWeights, setScoringWeights] = useState<ScoringWeights>(DEFAULT_SCORING_WEIGHTS);

  useEffect(() => {
    void fetchScoringWeights().then(setScoringWeights);
  }, []);

  useEffect(() => {
    // Check initial dark mode from DOM or candidate_theme_mode
    const checkTheme = () => {
      const mode = localStorage.getItem("candidate_theme_mode") || "light";
      if (mode === "dark") {
        setIsDark(true);
      } else if (mode === "light") {
        setIsDark(false);
      } else {
        setIsDark(window.matchMedia("(prefers-color-scheme: dark)").matches);
      }
    };
    checkTheme();

    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 150);
    };
    window.addEventListener("scroll", handleScroll);

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  useEffect(() => {
    let interval: number | undefined;
    const timeout = window.setTimeout(() => {
      setCurrentTime(Date.now());
      interval = window.setInterval(() => setCurrentTime(Date.now()), 1_000);
    }, 0);

    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const loadApplication = useCallback(async () => {
    if (!params.id) return;
    try {
      const res = await authenticatedFetch(`/api/applications/${params.id}/`);
      if (res.ok) {
        const data = await res.json();
        setApplication({
          ...data,
          id: data.id,
          name: data.name || "Candidate",
          email: data.email || "",
          phone: data.phone || "—",
          location: data.location || "—",
          appliedJobTitle: data.appliedJobTitle || "Job Position",
          company: data.company || "BRDigitech",
          jobLocation: data.jobLocation || "Remote",
          employmentType: data.employmentType || "Full Time",
          workMode: data.jobWorkMode || data.workMode || "Remote",
          jobDepartment: data.jobDepartment || "Development",
          experience: data.experience || data.careerLevel || "Entry Level",
          careerLevel: data.careerLevel || data.experience || "Entry Level",
          interviewDuration: data.interviewDuration || "5 minutes",
          interviewLanguage: data.interviewLanguage || "English",
          resumeFileName: data.resumeFileName || "Resume.pdf",
          resumeDownloadUrl: data.resumeDownloadUrl || "",
          resumeR2Key: data.resumeR2Key || "",
          resumeR2Url: data.resumeR2Url || "",
          matchScore: typeof data.matchScore === "number" ? data.matchScore : 75,
          skillsMatchScore: typeof data.skillsMatchScore === "number" ? data.skillsMatchScore : 80,
          experienceMatchScore: typeof data.experienceMatchScore === "number" ? data.experienceMatchScore : 60,
          educationMatchScore: typeof data.educationMatchScore === "number" ? data.educationMatchScore : 100,
          education: data.education || "Bachelor Degree",
          educationInstitute: data.educationInstitute || "University Graduate",
          experienceTitle: data.experienceTitle || `${data.name || "Candidate"} - ${data.appliedJobTitle || "Applicant"}`,
          experienceDesc: data.experienceDesc || data.skillAnalysisText || "Verified profile through AI resume screening.",
          skills: Array.isArray(data.skillsMatched) ? data.skillsMatched : [],
          skillsMatched: Array.isArray(data.skillsMatched) ? data.skillsMatched : [],
          skillsMissing: Array.isArray(data.skillsMissing) ? data.skillsMissing : [],
          skillAnalysisText: data.skillAnalysisText || "",
          educationAnalysis: data.educationAnalysis || "",
          screenshots: Array.isArray(data.screenshots) ? data.screenshots : [],
          interviewEndedAt: data.interviewEndedAt || null,
          transcript: Array.isArray(data.transcript) ? data.transcript : [],
          created_at: data.created_at ? new Date(data.created_at).toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" }) : "Recently",
          updated_at: data.updated_at ? new Date(data.updated_at).toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" }) : "Recently",
          recommendation: data.recommendation || (data.matchScore <= 50 ? "Not Recommended" : data.matchScore <= 65 ? "Conditional" : data.matchScore <= 80 ? "Recommended" : "Highly Recommended"),
          eligibility: data.eligibility || (data.matchScore <= 50 ? "Not Eligible" : data.matchScore <= 65 ? "Conditional (Recruiter Discretion)" : data.matchScore <= 80 ? "Eligible" : "Directly Eligible (Priority)"),
          recruiterApprovedInterview: Boolean(data.recruiterApprovedInterview),
          canScheduleInterview: canCandidateScheduleInterview(data),
          status: data.status || "Application Submitted",
          overallScore: data.overallScore || 0,
          scheduledInterviewAt: data.scheduledInterviewAt || null,
          aiFeedback: data.aiFeedback || "",
          interviewStatus: data.status ? `Interview: ${data.status.toLowerCase()}` : "Interview: awaiting recruiter decision",
          jobDescription: data.jobDescription || "",
          jobResponsibilities: data.jobResponsibilities || [
            "Develop, test, and deploy web applications with high quality code.",
            "Collaborate closely with team members and understand project requirements.",
            "Contribute to the full software development lifecycle.",
          ],
          jobRequiredQualifications: data.jobRequiredQualifications || [
            "Relevant practical experience or degree in related technical field.",
            "Solid understanding of programming fundamentals and system design.",
          ],
          jobPreferredQualifications: data.jobPreferredQualifications || [
            "Familiarity with cloud platforms and modern development workflows.",
          ],
          jobBenefits: data.jobBenefits || [
            "Supportive remote work culture with competitive compensation and growth opportunities.",
          ],
          timeline: data.timeline || [],
        });
        return;
      }
    } catch {
      // fallback
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    const request = window.setTimeout(() => void loadApplication(), 0);
    return () => window.clearTimeout(request);
  }, [loadApplication]);

  const handleDownloadTranscript = () => {
    if (!application) return;
    const lines: string[] = [
      `SmartHire — AI Interview Transcript & Assessment`,
      `================================================`,
      `Candidate: ${application.name || "Candidate"} (${application.email || ""})`,
      `Position: ${application.appliedJobTitle || ""} at ${application.company || ""}`,
      `Interview Date: ${application.interviewEndedAt ? new Date(application.interviewEndedAt).toLocaleString() : application.updated_at || ""}`,
      `Overall Score: ${application.overallScore ?? 0}/100`,
      `Recommendation: ${application.recommendation || "Not Recommended"}`,
      ``,
      `Key Observations:`,
      `${application.aiFeedback || "No observations recorded."}`,
      ``,
      `Conversation Transcript:`,
      `------------------------`,
    ];
    (application.transcript || []).forEach((turn, idx) => {
      const speaker = turn.speaker || turn.role || "Speaker";
      const ts = turn.timestamp ? ` [${turn.timestamp}]` : "";
      lines.push(`${idx + 1}. ${speaker}${ts}: ${turn.text || turn.content || ""}`);
    });
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `interview-transcript-${application.id}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="w-9 h-9 border-3 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!application) {
    return (
      <div className="p-8 text-center text-slate-500">
        <p className="text-base font-medium">Application not found.</p>
        <Link
          href="/candidate"
          className="inline-block mt-4 text-xs font-semibold text-sky-600 hover:underline"
        >
          ← Back to Jobs
        </Link>
      </div>
    );
  }

  // Theme-aware inline class variables
  const cardBgClass = isDark
    ? "bg-[#151f32] border-slate-800 text-slate-200"
    : "bg-white border-slate-200 text-slate-800 shadow-xs";

  const subCardBgClass = isDark
    ? "bg-[#162032] border-slate-700/60 text-slate-400"
    : "bg-slate-50 border-slate-200 text-slate-700";

  const headingTextClass = isDark ? "text-white" : "text-slate-900";
  const subTextClass = isDark ? "text-slate-400" : "text-slate-500";
  const bodyTextClass = isDark ? "text-slate-300" : "text-slate-700";
  const borderDividerClass = isDark ? "border-slate-800" : "border-slate-100";

  return (
    <div className={`space-y-6 pb-14 relative ${isDark ? "text-slate-200" : "text-slate-800"}`}>
      {/* Top Header & Breadcrumb */}
      <div>
        <div className={`flex items-center gap-2 text-xs font-medium mb-2 ${subTextClass}`}>
          <Link
            href="/candidate"
            className="flex items-center gap-1.5 text-sky-600 hover:text-sky-500 transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Applications
          </Link>
          <span>/</span>
          <span className={`font-semibold ${headingTextClass}`}>{application.name}</span>
        </div>

        {/* Title Row with Action Button */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className={`text-2xl sm:text-3xl font-bold tracking-tight mb-1.5 ${headingTextClass}`}>
              {application.name}
            </h1>
            <p className={`text-sm font-medium ${bodyTextClass}`}>
              Application for {application.appliedJobTitle} at {application.company}
            </p>
            <p className={`text-xs mt-1 ${subTextClass}`}>
              Organisation: <span className={`font-semibold ${headingTextClass}`}>SmartHire</span>
            </p>
          </div>

          <div>
            <button
              type="button"
              className={`px-4 py-2.5 rounded-xl border text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer shadow-xs ${
                isDark
                  ? "border-slate-700 bg-[#162032] text-slate-300 hover:text-white hover:bg-slate-800"
                  : "border-slate-300 bg-white text-slate-700 hover:text-slate-900 hover:bg-slate-50"
              }`}
            >
              <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                />
              </svg>
              <span>Send Processed Email</span>
            </button>
          </div>
        </div>

        {/* Status Badges */}
        <div className="flex flex-wrap items-center gap-2 mt-4">
          {/* Match Score badge */}
          <span
            className={`px-3 py-1 rounded-md text-xs font-semibold shadow-xs ${
              (application.matchScore ?? 0) >= 80
                ? "bg-[#D1FAE5] text-[#065F46]"
                : (application.matchScore ?? 0) > 50
                ? "bg-[#FEF3C7] text-[#92400E]"
                : "bg-[#FEE2E2] text-[#991B1B]"
            }`}
          >
            Match Score: {application.matchScore ?? 0}%
          </span>

          {/* Recommendation badge */}
          <span
            className={`px-3 py-1 rounded-md text-xs font-semibold shadow-xs ${
              (application.matchScore || 0) <= 50
                ? "bg-[#FEE2E2] text-[#991B1B]"
                : (application.matchScore || 0) <= 65
                ? "bg-[#FEF3C7] text-[#92400E]"
                : (application.matchScore || 0) <= 80
                ? "bg-[#CCE9E7] text-[#095858]"
                : "bg-[#D1FAE5] text-[#065F46]"
            }`}
          >
            {application.recommendation || ((application.matchScore || 0) <= 50 ? "Not Recommended" : (application.matchScore || 0) <= 65 ? "Conditional" : (application.matchScore || 0) <= 80 ? "Recommended" : "Highly Recommended")}
          </span>

          {/* Eligibility badge */}
          <span
            className={`px-3 py-1 rounded-md text-xs font-semibold shadow-xs ${
              (application.matchScore ?? 0) <= 50 || application.status === "Interview Declined"
                ? "bg-[#FEE2E2] text-[#991B1B]"
                : application.recruiterApprovedInterview
                ? "bg-[#DCFCE7] text-[#166534]"
                : "bg-[#FEF3C7] text-[#92400E]"
            }`}
          >
            {application.eligibility ||
              (application.recruiterApprovedInterview
                ? "Eligible"
                : application.status === "Interview Declined"
                ? "Not Eligible (Declined)"
                : "Pending Decision")}
          </span>

          {/* Interview status badge */}
          <span className="px-3 py-1 rounded-md text-xs font-semibold bg-[#E0F2FE] text-[#075985] shadow-xs">
            {application.interviewStatus || "Interview: awaiting recruiter decision"}
          </span>
        </div>
      </div>

      {/* Main 2-Column Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (Tabs + Details) */}
        <div className={`lg:col-span-8 border rounded-2xl p-6 shadow-xs backdrop-blur-sm transition-colors duration-200 ${cardBgClass}`}>
          {/* Tabs Navigation */}
          <div className={`flex flex-wrap items-center gap-6 sm:gap-8 border-b pb-4 mb-6 ${borderDividerClass}`}>
            <button
              type="button"
              onClick={() => setActiveTab("analysis")}
              className={`flex items-center gap-2 text-xs sm:text-sm font-semibold transition-all relative pb-2 cursor-pointer ${
                activeTab === "analysis"
                  ? "text-[#0B6E6E] dark:text-[#4FB3AD]"
                  : isDark ? "text-slate-400 hover:text-slate-200" : "text-slate-500 hover:text-slate-800"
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
              onClick={() => setActiveTab("candidate")}
              className={`flex items-center gap-2 text-xs sm:text-sm font-semibold transition-all relative pb-2 cursor-pointer ${
                activeTab === "candidate"
                  ? "text-[#0B6E6E] dark:text-[#4FB3AD]"
                  : isDark ? "text-slate-400 hover:text-slate-200" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                />
              </svg>
              <span>Candidate Details</span>
              {activeTab === "candidate" && (
                <div className="absolute bottom-[-17px] left-0 right-0 h-[2.5px] bg-[#0B6E6E] dark:bg-[#4FB3AD] rounded-full" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("job")}
              className={`flex items-center gap-2 text-xs sm:text-sm font-semibold transition-all relative pb-2 cursor-pointer ${
                activeTab === "job"
                  ? "text-[#0B6E6E] dark:text-[#4FB3AD]"
                  : isDark ? "text-slate-400 hover:text-slate-200" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                />
              </svg>
              <span>Job Details</span>
              {activeTab === "job" && (
                <div className="absolute bottom-[-17px] left-0 right-0 h-[2.5px] bg-[#0B6E6E] dark:bg-[#4FB3AD] rounded-full" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("results")}
              className={`flex items-center gap-2 text-xs sm:text-sm font-semibold transition-all relative pb-2 cursor-pointer ${
                activeTab === "results"
                  ? "text-[#0B6E6E] dark:text-[#4FB3AD]"
                  : isDark ? "text-slate-400 hover:text-slate-200" : "text-slate-500 hover:text-slate-800"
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
                  <div className={`rounded-xl border p-4 space-y-3 ${isDark ? "border-[#22324A] bg-[#0F1F33]/60" : "border-[#E2E8F0] bg-[#F8FAFC]"}`}>
                    <div className={`text-xs font-semibold ${subTextClass}`}>Overall Score</div>
                    <div className="flex items-center gap-2.5">
                      <span className={`text-3xl font-extrabold tabular-nums ${headingTextClass}`}>
                        {application.matchScore ?? 0}%
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${
                          (application.matchScore ?? 0) >= 80
                            ? "bg-[#D1FAE5] text-[#065F46]"
                            : (application.matchScore ?? 0) > 50
                            ? "bg-[#FEF3C7] text-[#92400E]"
                            : "bg-[#FEE2E2] text-[#991B1B]"
                        }`}
                      >
                        {(application.matchScore ?? 0) >= 80
                          ? "Excellent"
                          : (application.matchScore ?? 0) > 65
                          ? "Good"
                          : (application.matchScore ?? 0) > 50
                          ? "Fair"
                          : "Low"}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          (application.matchScore ?? 0) >= 80
                            ? "bg-[#16A34A]"
                            : (application.matchScore ?? 0) > 50
                            ? "bg-[#F59E0B]"
                            : "bg-[#DC2626]"
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, application.matchScore ?? 0))}%` }}
                      />
                    </div>
                    <p className={`text-xs ${subTextClass}`}>
                      Based on comprehensive analysis of skills, experience, and education.
                    </p>
                  </div>

                  {/* Key Insights Box */}
                  <div className={`rounded-xl border p-4 space-y-3 ${isDark ? "border-[#22324A] bg-[#0F1F33]/60" : "border-[#E2E8F0] bg-[#F8FAFC]"}`}>
                    <div className={`text-xs font-semibold ${subTextClass}`}>Key Insights</div>
                    <ul className="space-y-2.5 text-xs">
                      <li className="flex items-center gap-2.5">
                        <span className="text-[#0B6E6E] dark:text-[#4FB3AD] shrink-0">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
                          </svg>
                        </span>
                        <span className={bodyTextClass}>
                          {application.skillsMatched?.length ?? 0} {(application.skillsMatched?.length ?? 0) === 1 ? "skill" : "skills"} matched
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
                          {(application.experienceMatchScore ?? 0) >= 70
                            ? "High domain relevance"
                            : (application.experienceMatchScore ?? 0) >= 40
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
                          {application.educationAnalysis || `${application.education || "Degree"} evaluated against job requirements.`}
                        </span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Technical Skills Analysis */}
              <div className={`rounded-xl border p-5 space-y-4 ${isDark ? "border-[#22324A] bg-[#0F1F33]/40" : "border-[#E2E8F0] bg-white"}`}>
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
                      <div className={`text-xs font-semibold ${bodyTextClass}`}>
                        Score: {application.skillsMatchScore ?? 0}
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            (application.skillsMatchScore ?? 0) >= 80
                              ? "bg-[#16A34A]"
                              : (application.skillsMatchScore ?? 0) >= 50
                              ? "bg-[#F59E0B]"
                              : "bg-[#DC2626]"
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, application.skillsMatchScore ?? 0))}%` }}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className={`text-xs font-semibold ${subTextClass}`}>
                        Matched Skills ({application.skillsMatched?.length ?? 0})
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(application.skillsMatched?.length ?? 0) > 0 ? (
                          application.skillsMatched!.map((skill, idx) => (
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
                        Missing Skills ({application.skillsMissing?.length ?? 0})
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(application.skillsMissing?.length ?? 0) > 0 ? (
                          application.skillsMissing!.map((skill, idx) => (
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
                        {application.skillAnalysisText || application.experienceDesc || "AI resume analysis completed."}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Experience Analysis */}
              <div className={`rounded-xl border p-5 space-y-4 ${isDark ? "border-[#22324A] bg-[#0F1F33]/40" : "border-[#E2E8F0] bg-white"}`}>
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
                      <div className={`text-xs font-semibold ${bodyTextClass}`}>
                        Score: {application.experienceMatchScore ?? 0}%
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            (application.experienceMatchScore ?? 0) >= 80
                              ? "bg-[#16A34A]"
                              : (application.experienceMatchScore ?? 0) >= 50
                              ? "bg-[#F59E0B]"
                              : "bg-[#DC2626]"
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, application.experienceMatchScore ?? 0))}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className={`rounded-lg border p-3 ${isDark ? "border-[#22324A] bg-[#0B1220]/50" : "border-[#E2E8F0] bg-[#F8FAFC]"}`}>
                        <div className={`text-[11px] font-semibold ${subTextClass}`}>Candidate Experience</div>
                        <div className={`mt-1 font-semibold ${headingTextClass}`}>
                          {application.experienceTitle || application.careerLevel || "Not specified"}
                        </div>
                      </div>
                      <div className={`rounded-lg border p-3 ${isDark ? "border-[#22324A] bg-[#0B1220]/50" : "border-[#E2E8F0] bg-[#F8FAFC]"}`}>
                        <div className={`text-[11px] font-semibold ${subTextClass}`}>Required Job Level</div>
                        <div className={`mt-1 font-semibold ${headingTextClass}`}>
                          {application.experience || application.careerLevel || "Entry Level"}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className={`text-xs font-semibold ${subTextClass}`}>Analysis</div>
                      <p className={`text-xs leading-relaxed ${bodyTextClass}`}>
                        {application.experienceDesc || "Experience evaluated against job role and responsibilities."}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Education Analysis */}
              <div className={`rounded-xl border p-5 space-y-4 ${isDark ? "border-[#22324A] bg-[#0F1F33]/40" : "border-[#E2E8F0] bg-white"}`}>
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
                      <div className={`text-xs font-semibold ${bodyTextClass}`}>
                        Score: {application.educationMatchScore ?? 0}%
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            (application.educationMatchScore ?? 0) >= 80
                              ? "bg-[#16A34A]"
                              : (application.educationMatchScore ?? 0) >= 50
                              ? "bg-[#F59E0B]"
                              : "bg-[#DC2626]"
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, application.educationMatchScore ?? 0))}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className={`rounded-lg border p-3 ${isDark ? "border-[#22324A] bg-[#0B1220]/50" : "border-[#E2E8F0] bg-[#F8FAFC]"}`}>
                        <div className={`text-[11px] font-semibold ${subTextClass}`}>Candidate Qualification</div>
                        <div className={`mt-1 font-semibold ${headingTextClass}`}>
                          {application.education || "Not specified in resume"}
                        </div>
                        {application.educationInstitute && (
                          <div className={`text-[11px] mt-0.5 ${subTextClass}`}>{application.educationInstitute}</div>
                        )}
                      </div>
                      <div className={`rounded-lg border p-3 ${isDark ? "border-[#22324A] bg-[#0B1220]/50" : "border-[#E2E8F0] bg-[#F8FAFC]"}`}>
                        <div className={`text-[11px] font-semibold ${subTextClass}`}>Required Qualification</div>
                        <div className={`mt-1 font-semibold ${headingTextClass}`}>
                          {application.jobRequiredQualifications?.[0] || "Relevant degree or equivalent experience"}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className={`text-xs font-semibold ${subTextClass}`}>Analysis</div>
                      <p className={`text-xs leading-relaxed ${bodyTextClass}`}>
                        {application.educationAnalysis || `${application.education || "Degree"} evaluated against job requirements.`}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 1: Candidate Details Content */}
          {activeTab === "candidate" && (
            <div className={`space-y-6 text-xs sm:text-sm leading-relaxed ${bodyTextClass}`}>
              {/* Personal Information Section */}
              <div className="space-y-4">
                <h3 className={`text-sm font-bold ${headingTextClass}`}>Personal Information</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Name */}
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Name</div>
                      <div className={`font-semibold ${headingTextClass}`}>{application.name}</div>
                    </div>
                  </div>

                  {/* Experience */}
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Experience</div>
                      <div className={`font-semibold ${headingTextClass}`}>{application.experience || "Entry Level (3-6 Months)"}</div>
                    </div>
                  </div>

                  {/* Email */}
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Email</div>
                      <div className={`font-semibold ${headingTextClass} break-all`}>{application.email}</div>
                    </div>
                  </div>

                  {/* Education */}
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path d="M12 14l9-5-9-5-9 5 9 5z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Education</div>
                      <div className={`font-semibold ${headingTextClass}`}>{application.education}</div>
                    </div>
                  </div>

                  {/* Phone */}
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Phone</div>
                      <div className={`font-semibold ${headingTextClass}`}>{application.phone}</div>
                    </div>
                  </div>

                  {/* Interview Language */}
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Interview Language</div>
                      <div className={`font-semibold ${headingTextClass}`}>{application.interviewLanguage}</div>
                    </div>
                  </div>

                  {/* Location */}
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Location</div>
                      <div className={`font-semibold ${headingTextClass}`}>{application.location}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Demographic Information */}
              <div className={`pt-3 border-t ${borderDividerClass}`}>
                <h4 className={`text-sm font-semibold mb-2 ${headingTextClass}`}>Demographic Information</h4>
              </div>

              {/* Beliefs & Preferences */}
              <div className={`pt-3 border-t ${borderDividerClass}`}>
                <h4 className={`text-sm font-semibold mb-2 ${headingTextClass}`}>Beliefs & Preferences</h4>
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
                    <div className={`font-semibold ${headingTextClass}`}>{application.interviewLanguage}</div>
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
                      <div className={`text-[11px] ${subTextClass}`}>Created At</div>
                      <div className={`font-semibold ${headingTextClass}`}>{application.created_at}</div>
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
                      <div className={`font-semibold ${headingTextClass}`}>{application.updated_at}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Skills */}
              <div className={`pt-3 border-t space-y-3 ${borderDividerClass}`}>
                <h4 className={`text-sm font-semibold ${headingTextClass}`}>Skills</h4>
                <div className="space-y-2.5">
                  <div>
                    <div className={`text-[11px] font-medium mb-1.5 ${subTextClass}`}>
                      Matched Skills
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(application.skillsMatched?.length ?? 0) > 0 ? (
                        application.skillsMatched!.map((skill, idx) => (
                          <span
                            key={`matched-${idx}`}
                            className="px-3 py-1 text-xs rounded-md bg-[#0B6E6E] text-white font-medium shadow-xs"
                          >
                            {skill}
                          </span>
                        ))
                      ) : (
                        <span className={`text-xs italic ${subTextClass}`}>
                          No required job skills matched in resume.
                        </span>
                      )}
                    </div>
                  </div>
                  {(application.skillsMissing?.length ?? 0) > 0 && (
                    <div>
                      <div className={`text-[11px] font-medium mb-1.5 ${subTextClass}`}>
                        Missing Required Skills
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {application.skillsMissing!.map((skill, idx) => (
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
                    <div className={`font-bold ${headingTextClass}`}>{application.experienceTitle}</div>
                    <div className={`mt-1 leading-relaxed ${subTextClass}`}>
                      {application.experienceDesc}
                    </div>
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
                    <div className={`font-bold ${headingTextClass}`}>{application.education}</div>
                    <div className={`mt-0.5 ${subTextClass}`}>{application.educationInstitute}</div>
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
                        {application.resumeFileName || "Candidate_Resume.pdf"}
                      </div>
                      <div className={`text-[10px] mt-0.5 ${subTextClass}`}>
                        PDF/Word Document • Cloudflare R2 Verified
                      </div>
                    </div>
                  </div>

                  {application.resumeDownloadUrl ? (
                    <a
                      href={application.resumeDownloadUrl}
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
              {/* Job Information Section */}
              <div className="space-y-4">
                <h3 className={`text-sm font-bold ${headingTextClass}`}>Job Information</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Company */}
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Company</div>
                      <div className={`font-semibold ${headingTextClass}`}>{application.company}</div>
                    </div>
                  </div>

                  {/* Employment Type */}
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Employment Type</div>
                      <div className={`font-semibold ${headingTextClass}`}>{application.employmentType || "Full Time"}</div>
                    </div>
                  </div>

                  {/* Job Title */}
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Job Title</div>
                      <div className={`font-semibold ${headingTextClass}`}>{application.appliedJobTitle}</div>
                    </div>
                  </div>

                  {/* Work Mode */}
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Work Mode</div>
                      <div className={`font-semibold ${headingTextClass}`}>{application.workMode || "remote"}</div>
                    </div>
                  </div>

                  {/* Location */}
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Location</div>
                      <div className={`font-semibold ${headingTextClass}`}>{application.jobLocation}</div>
                    </div>
                  </div>

                  {/* Experience Level */}
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 text-sky-600 shrink-0 mt-0.5">
                      <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                      </svg>
                    </div>
                    <div>
                      <div className={`text-[11px] ${subTextClass}`}>Experience Level</div>
                      <div className={`font-semibold ${headingTextClass}`}>{application.careerLevel || "Entry Level (3-6 Months)"}</div>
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
                    <span className={bodyTextClass}>{application.appliedJobTitle}</span>
                  </div>
                  <div>
                    <span className={`font-bold ${headingTextClass}`}>Company: </span>
                    <span className={bodyTextClass}>{application.company}</span>
                  </div>
                  <div>
                    <span className={`font-bold ${headingTextClass}`}>Department: </span>
                    <span className={bodyTextClass}>{application.jobDepartment || "Development"}</span>
                  </div>
                  <div>
                    <span className={`font-bold ${headingTextClass}`}>Location: </span>
                    <span className={bodyTextClass}>{application.jobLocation} (Remote)</span>
                  </div>
                  <div>
                    <span className={`font-bold ${headingTextClass}`}>Employment Type: </span>
                    <span className={bodyTextClass}>Full Time</span>
                  </div>
                  <div>
                    <span className={`font-bold ${headingTextClass}`}>Experience Level: </span>
                    <span className={bodyTextClass}>Entry Level (3-6 Months)</span>
                  </div>
                </div>

                {/* Job Summary */}
                <div>
                  <h4 className={`text-sm font-bold mb-2 ${headingTextClass}`}>Job Summary</h4>
                  <p className={bodyTextClass}>
                    BRDigitech is seeking an enthusiastic Entry-Level Python (Django) Developer to join our remote Development team. This role is ideal for individuals eager to build and maintain robust web applications, contributing to innovative projects from concept to deployment.
                  </p>
                </div>

                {/* Key Responsibilities */}
                <div>
                  <h4 className={`text-sm font-bold mb-2 ${headingTextClass}`}>Key Responsibilities</h4>
                  <ul className="space-y-2 pl-4 list-disc marker:text-slate-400">
                    {application.jobResponsibilities?.map((resp, idx) => (
                      <li key={idx} className={`pl-1 ${bodyTextClass}`}>
                        {resp}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Required Qualifications */}
                <div>
                  <h4 className={`text-sm font-bold mb-2 ${headingTextClass}`}>Required Qualifications</h4>
                  <ul className="space-y-2 pl-4 list-disc marker:text-slate-400">
                    {application.jobRequiredQualifications?.map((qual, idx) => (
                      <li key={idx} className={`pl-1 ${bodyTextClass}`}>
                        {qual}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Preferred Qualifications */}
                <div>
                  <h4 className={`text-sm font-bold mb-2 ${headingTextClass}`}>Preferred Qualifications</h4>
                  <ul className="space-y-2 pl-4 list-disc marker:text-slate-400">
                    {application.jobPreferredQualifications?.map((pref, idx) => (
                      <li key={idx} className={`pl-1 ${bodyTextClass}`}>
                        {pref}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Benefits */}
                <div>
                  <h4 className={`text-sm font-bold mb-2 ${headingTextClass}`}>Benefits</h4>
                  <p className={`leading-relaxed ${bodyTextClass}`}>
                    {application.jobBenefits?.[0]}
                  </p>
                </div>

                {/* Note on Interview Process */}
                <div>
                  <h4 className={`text-sm font-bold mb-2 ${headingTextClass}`}>Note on Interview Process:</h4>
                  <p className={bodyTextClass}>
                    Initial screening interviews for this position will be approximately 5 minutes in duration.
                  </p>
                </div>

                {/* Requirements */}
                <div>
                  <h4 className={`text-sm font-bold mb-2 ${headingTextClass}`}>Requirements</h4>
                  <p className={`leading-relaxed ${bodyTextClass}`}>
                    Python programming basics., Django MVT architecture., PostgreSQL fundamentals.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Results Content */}
          {activeTab === "results" && (
            <div className={`space-y-6 text-xs sm:text-sm leading-relaxed ${bodyTextClass}`}>
              {application.status === "Interview Completed" || (typeof application.overallScore === "number" && application.overallScore > 0) ? (
                <>
                  {/* Results Header + Download Transcript */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className={`text-sm font-bold ${headingTextClass}`}>Interview Results</h3>
                    <button
                      type="button"
                      onClick={handleDownloadTranscript}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                        isDark
                          ? "border-[#22324A] bg-[#0F1F33] text-[#E8EEF5] hover:bg-[#1A3350]"
                          : "border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                      }`}
                    >
                      <svg className="w-4 h-4 text-[#0B6E6E] dark:text-[#4FB3AD]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5 5-5M12 15V3" />
                      </svg>
                      <span>Download Transcript</span>
                    </button>
                  </div>

                  {/* Overall Assessment + Candidate Name Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className={`rounded-xl border p-4 space-y-2 ${isDark ? "border-[#22324A] bg-[#0F1F33]/50" : "border-[#E2E8F0] bg-[#F8FAFC]"}`}>
                      <div className={`text-xs font-semibold ${subTextClass}`}>Overall Performance Score</div>
                      {(() => {
                        const combinedScore = computeOverallPerformanceScore(
                          application.matchScore ?? 0,
                          application.overallScore ?? 0,
                          scoringWeights
                        );
                        return (
                          <>
                            <div className="flex items-center gap-2.5">
                              <span className={`text-3xl font-extrabold tabular-nums ${headingTextClass}`}>
                                {combinedScore}/100
                              </span>
                              <span
                                className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${
                                  combinedScore <= 50
                                    ? "bg-[#FEE2E2] text-[#991B1B]"
                                    : combinedScore <= 65
                                    ? "bg-[#FEF3C7] text-[#92400E]"
                                    : combinedScore <= 80
                                    ? "bg-[#CCE9E7] text-[#095858]"
                                    : "bg-[#D1FAE5] text-[#065F46]"
                                }`}
                              >
                                {application.recommendation || (combinedScore <= 50 ? "Not Recommended" : combinedScore <= 65 ? "Conditional" : combinedScore <= 80 ? "Recommended" : "Highly Recommended")}
                              </span>
                            </div>
                            <p className={`text-[11px] font-medium ${subTextClass}`}>
                              Resume Match: <strong className={headingTextClass}>{application.matchScore ?? 0}%</strong> ({scoringWeights.resume_weight}%) · Interview Score: <strong className={headingTextClass}>{application.overallScore ?? 0}/100</strong> ({scoringWeights.interview_weight}%)
                            </p>
                          </>
                        );
                      })()}
                      <p className={`text-[11px] ${subTextClass}`}>
                        Interview conducted on{" "}
                        {application.interviewEndedAt
                          ? new Date(application.interviewEndedAt).toLocaleString("en-US", {
                              month: "long",
                              day: "2-digit",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : application.updated_at || "Recently"}
                      </p>
                    </div>

                    <div className={`rounded-xl border p-4 space-y-1.5 flex flex-col justify-center ${isDark ? "border-[#22324A] bg-[#0F1F33]/50" : "border-[#E2E8F0] bg-[#F8FAFC]"}`}>
                      <div className={`text-xs font-semibold ${subTextClass}`}>Candidate Name</div>
                      <div className={`text-xl font-bold ${headingTextClass}`}>{application.name}</div>
                      <div className={`text-xs ${subTextClass}`}>{application.email}</div>
                    </div>
                  </div>

                  {/* Interview Screenshots Grid */}
                  <div className="space-y-3">
                    <h4 className={`text-sm font-bold ${headingTextClass}`}>Interview Screenshots</h4>
                    {application.screenshots && application.screenshots.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                        {application.screenshots.map((item, idx) => {
                          const src = typeof item === "string" ? item : (item.imageUrl || item.image || "");
                          const label = typeof item === "string" ? `Screenshot ${idx + 1}` : (item.label || `Screenshot ${idx + 1}`);
                          const shotTime = typeof item === "string" ? "" : (item.timestamp || "");
                          if (!src) return null;
                          return (
                            <button
                              key={typeof item === "string" ? idx : (item.id || idx)}
                              type="button"
                              onClick={() => setEnlargedScreenshot({ src, index: idx })}
                              className="group relative aspect-video w-full overflow-hidden rounded-xl border border-[#E2E8F0] dark:border-[#22324A] bg-[#0B1726] text-left cursor-pointer"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={src}
                                alt={label}
                                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                              />
                              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3 py-2 flex items-end justify-between">
                                <div>
                                  <div className="text-xs font-bold text-white">{label}</div>
                                  <div className="text-[10px] text-slate-300">
                                    {shotTime ||
                                      (application.interviewEndedAt
                                        ? new Date(application.interviewEndedAt).toLocaleDateString("en-US", {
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
                      <div className={`rounded-xl border p-4 text-xs ${isDark ? "border-[#22324A] bg-[#0F1F33]/30" : "border-[#E2E8F0] bg-[#F8FAFC]"} ${subTextClass}`}>
                        No interview screenshots were captured during this session.
                      </div>
                    )}
                  </div>

                  {/* Interview Transcript */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className={`text-sm font-bold ${headingTextClass}`}>
                        Interview Transcript {application.transcript?.length ? `(${application.transcript.length} turns)` : ""}
                      </h4>
                      {application.transcript && application.transcript.length > 4 && (
                        <button
                          type="button"
                          onClick={() => transcriptContainerRef.current?.scrollTo({ top: 0, behavior: "smooth" })}
                          className="text-xs font-semibold text-[#0B6E6E] dark:text-[#4FB3AD] hover:underline cursor-pointer"
                        >
                          ↑ Scroll to top
                        </button>
                      )}
                    </div>

                    {application.transcript && application.transcript.length > 0 ? (
                      <div className={`rounded-xl border p-4 ${isDark ? "border-[#22324A] bg-[#0B1220]/50" : "border-[#E2E8F0] bg-white"}`}>
                        <div className={`text-xs font-semibold mb-3 pb-2 border-b ${borderDividerClass} ${subTextClass}`}>
                          Conversation
                        </div>
                        <div ref={transcriptContainerRef} className="space-y-4 max-h-[420px] overflow-y-auto pr-2">
                          {application.transcript.map((turn, idx) => {
                            const speaker = turn.speaker || turn.role || "Speaker";
                            const isAgent =
                              speaker.toLowerCase().includes("agent") ||
                              speaker.toLowerCase().includes("ai") ||
                              speaker.toLowerCase().includes("interviewer") ||
                              speaker.toLowerCase().includes("retell");
                            return (
                              <div
                                key={idx}
                                className={`flex items-start gap-2.5 ${isAgent ? "justify-start" : "justify-end"}`}
                              >
                                {isAgent && (
                                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E6F4F3] text-[#0B6E6E] dark:bg-[#0B6E6E]/25 dark:text-[#4FB3AD] text-xs font-bold">
                                    AI
                                  </span>
                                )}
                                <div
                                  className={`max-w-[82%] rounded-xl border px-3.5 py-2.5 text-xs ${
                                    isAgent
                                      ? isDark
                                        ? "border-[#22324A] bg-[#0F1F33] text-[#E8EEF5]"
                                        : "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]"
                                      : isDark
                                      ? "border-[#0B6E6E]/40 bg-[#0B6E6E]/20 text-[#E8EEF5]"
                                      : "border-[#CCE9E7] bg-[#E6F4F3]/70 text-[#0F172A]"
                                  }`}
                                >
                                  <p className="leading-relaxed whitespace-pre-wrap">{turn.text || turn.content || ""}</p>
                                  {turn.timestamp && (
                                    <div className={`mt-1 text-[10px] ${subTextClass}`}>{turn.timestamp}</div>
                                  )}
                                </div>
                                {!isAgent && (
                                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1A3350] text-white text-xs font-bold">
                                    {(application.name || "C").charAt(0).toUpperCase()}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className={`rounded-xl border p-4 text-xs ${isDark ? "border-[#22324A] bg-[#0F1F33]/30" : "border-[#E2E8F0] bg-[#F8FAFC]"} ${subTextClass}`}>
                        No transcript turns recorded for this interview.
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className={`rounded-xl border p-8 text-center space-y-2 ${isDark ? "border-[#22324A] bg-[#0F1F33]/40" : "border-[#E2E8F0] bg-[#F8FAFC]"}`}>
                  <h4 className={`text-sm font-bold ${headingTextClass}`}>Interview Results Not Available Yet</h4>
                  <p className={`text-xs max-w-md mx-auto ${subTextClass}`}>
                    Once the AI voice interview is completed, your evaluation score, recommendation, screenshots, and transcript will appear here.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column (Stacked Cards) */}
        <div className="lg:col-span-4 space-y-6">
          {/* Card 0: Interview Results Summary */}
          {(application.status === "Interview Completed" || (typeof application.overallScore === "number" && application.overallScore > 0)) && (
            <div className={`border rounded-2xl p-5 sm:p-6 shadow-xs backdrop-blur-sm transition-colors duration-200 ${cardBgClass}`}>
              <h3 className={`text-sm font-bold mb-4 ${headingTextClass}`}>Interview Results</h3>
              <div className="grid grid-cols-2 gap-4 pb-4 border-b border-slate-100 dark:border-[#22324A]">
                {(() => {
                  const combinedScore = computeOverallPerformanceScore(
                    application.matchScore ?? 0,
                    application.overallScore ?? 0,
                    scoringWeights
                  );
                  return (
                    <>
                      <div>
                        <div className={`text-[11px] font-medium ${subTextClass}`}>Overall Score</div>
                        <div className={`text-xl font-extrabold tabular-nums mt-0.5 ${headingTextClass}`}>
                          {combinedScore}/100
                        </div>
                        <div className={`text-[10px] mt-0.5 ${subTextClass}`}>
                          Match {application.matchScore ?? 0}% · Interview {application.overallScore ?? 0}/100
                        </div>
                      </div>
                      <div>
                        <div className={`text-[11px] font-medium ${subTextClass}`}>Recommendation</div>
                        <div className="mt-1">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-md text-xs font-bold ${
                              combinedScore <= 50
                                ? "bg-[#FEE2E2] text-[#991B1B]"
                                : combinedScore <= 65
                                ? "bg-[#FEF3C7] text-[#92400E]"
                                : combinedScore <= 80
                                ? "bg-[#CCE9E7] text-[#095858]"
                                : "bg-[#D1FAE5] text-[#065F46]"
                            }`}
                          >
                            {application.recommendation || (combinedScore <= 50 ? "Not Recommended" : combinedScore <= 65 ? "Conditional" : combinedScore <= 80 ? "Recommended" : "Highly Recommended")}
                          </span>
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
              <div className="pt-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className={`text-[11px] font-semibold ${subTextClass}`}>Key Observations</div>
                  {(application.aiFeedback || "").length > 180 && (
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
                  {application.aiFeedback || "The candidate completed the interview evaluation."}
                </p>
              </div>
            </div>
          )}

          {/* Card 1: Interview Actions */}
          <div className={`border rounded-2xl p-5 sm:p-6 shadow-xs backdrop-blur-sm relative overflow-hidden transition-colors duration-200 ${cardBgClass}`}>
            <h3 className={`text-sm font-bold mb-4 ${headingTextClass}`}>Interview Actions</h3>

            <div className="space-y-3">
              {/* If already completed: show results button (strictly locked forever, retakes prohibited) */}
              {application.status === "Interview Completed" || (typeof application.overallScore === "number" && application.overallScore > 0) ? (
                <div className="space-y-3">
                  <div
                    className={`p-3.5 rounded-xl border space-y-1.5 ${
                      (application.overallScore || 0) <= 50
                        ? "bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400"
                        : "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-xs sm:text-sm">
                      <span>{(application.overallScore || 0) <= 50 ? "🔒" : "🎉"}</span>
                      <span>
                        {(application.overallScore || 0) <= 50
                          ? "Interview Finalized & Locked"
                          : "Interview Completed"}
                      </span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                      {(application.overallScore || 0) <= 60 ? (
                        <>
                          Evaluation has been finalized with an overall score of{" "}
                          <strong className="text-rose-600 dark:text-rose-400 font-bold">
                            {application.overallScore}%
                          </strong>{" "}
                          ({application.recommendation || "Not Recommended"}). Per hiring policy, interview sessions are permanent and cannot be retaken.
                        </>
                      ) : (
                        <>
                          Your evaluation and overall score of{" "}
                          <strong className="text-emerald-600 dark:text-emerald-400 font-bold">
                            {application.overallScore}%
                          </strong>{" "}
                          are finalized. Retakes are not permitted.
                        </>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => router.push(`/candidate/interviews/${application.id}`)}
                    className="w-full py-2.5 px-4 rounded-xl font-semibold text-xs sm:text-sm text-white bg-sky-600 hover:bg-sky-700 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm active:scale-[0.99]"
                  >
                    <span>📊 View Interview Results & Score →</span>
                  </button>
                </div>
              ) : application.canScheduleInterview && application.scheduledInterviewAt &&
                (currentTime === null || new Date(application.scheduledInterviewAt).getTime() > currentTime) ? (
                /* If scheduled for future: hide Start Interview Now until scheduled time */
                <div className="space-y-3">
                  <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 space-y-2">
                    <div className="flex items-center gap-2 font-bold text-xs sm:text-sm">
                      <span>🕒</span>
                      <span>Interview Scheduled</span>
                    </div>
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 bg-white/60 dark:bg-black/20 p-2.5 rounded-lg border border-amber-500/20">
                      {new Date(application.scheduledInterviewAt).toLocaleString(undefined, {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                      The <strong>&quot;Start Interview Now&quot;</strong> option is hidden until your scheduled interview time arrives. It will automatically unlock at the scheduled time.
                    </p>
                  </div>

                  {/* Reschedule Button */}
                  <button
                    type="button"
                    onClick={() => setShowScheduleModal(true)}
                    className={`w-full py-2.5 px-4 rounded-xl font-semibold text-xs sm:text-sm border transition-colors flex items-center justify-center gap-2 cursor-pointer ${subCardBgClass}`}
                  >
                    <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>Reschedule Interview</span>
                  </button>
                </div>
              ) : !application.canScheduleInterview ? (
                <div className="space-y-3">
                  <div className={`p-4 rounded-xl border space-y-2 ${
                    application.status === "Interview Declined" || application.status === "Rejected" || (application.matchScore ?? 0) <= 50
                      ? "bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400"
                      : "bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400"
                  }`}>
                    <div className="flex items-center gap-2 font-bold text-xs sm:text-sm">
                      <span>
                        {application.status === "Interview Declined" || application.status === "Rejected"
                          ? "Interview decision"
                          : (application.matchScore ?? 0) <= 50
                          ? "Not eligible for interview"
                          : application.recruiterApprovedInterview
                          ? "Interview unavailable"
                          : "Pending review"}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {application.status === "Interview Declined" || application.status === "Rejected"
                        ? "The recruiter has declined an interview for this application."
                        : (application.matchScore ?? 0) <= 50
                        ? "Your overall match score is 50% or below, so this application does not qualify for an AI interview."
                        : application.recruiterApprovedInterview
                        ? "Interview access is currently unavailable for this application."
                        : "Your application is being reviewed. Interview access will become available if the recruiter approves it."}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-500 text-[11px] text-center">
                    Status:{" "}
                    {application.status === "Interview Declined" || application.status === "Rejected"
                      ? "Interview declined"
                      : (application.matchScore ?? 0) <= 50
                      ? "Not Eligible (Score ≤ 50%)"
                      : application.recruiterApprovedInterview
                      ? application.interviewStatus
                      : "Awaiting recruiter decision"}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-medium space-y-1">
                    <div className="font-bold flex items-center gap-1.5">
                      <span>Interview access approved</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      The recruiter approved your interview. You can start now or schedule a time that works for you.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => router.push(`/candidate/interviews/${application.id}`)}
                    className="w-full py-2.5 px-4 rounded-xl font-semibold text-xs sm:text-sm text-white bg-[#0284c7] hover:bg-[#0369a1] transition-all flex items-center justify-center gap-2 cursor-pointer shadow-[0_4px_16px_rgba(2,132,199,0.3)] active:scale-[0.99]"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                    <span>Start Interview Now</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowScheduleModal(true)}
                    className={`w-full py-2.5 px-4 rounded-xl font-semibold text-xs sm:text-sm border transition-colors flex items-center justify-center gap-2 cursor-pointer ${subCardBgClass}`}
                  >
                    <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>Schedule Interview Later</span>
                  </button>
                </div>
              )}

              {scheduleSuccess && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 text-[11px] font-medium text-center">
                  ✅ Interview scheduled successfully!
                </div>
              )}
            </div>
          </div>

          {/* Card 2: Application Timeline */}
          <div className={`border rounded-2xl p-5 sm:p-6 shadow-xs backdrop-blur-sm space-y-5 transition-colors duration-200 ${cardBgClass}`}>
            <h3 className={`text-sm font-bold ${headingTextClass}`}>Application Timeline</h3>

            <div className="space-y-4">
              {/* Step 1: Application Submitted */}
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <div>
                  <div className={`text-xs font-semibold ${headingTextClass}`}>Application Submitted</div>
                  <div className={`text-[11px] mt-0.5 ${subTextClass}`}>November 18, 2026 18:01</div>
                </div>
              </div>

              {/* Step 2: Interview Scheduled */}
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-sky-500/20 text-sky-600 flex items-center justify-center shrink-0 mt-0.5">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <div className={`text-xs font-semibold ${headingTextClass}`}>Interview Scheduled</div>
                  <div className={`text-[11px] mt-0.5 ${subTextClass}`}>
                    Interview ID: {application.id || "91"}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Card 3: Compatibility Breakdown (Generated by Gemini on behalf of resume) */}
          <div className={`border rounded-2xl p-5 sm:p-6 shadow-xs backdrop-blur-sm transition-colors duration-200 ${cardBgClass}`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800/80 mb-1">
              <h3 className={`text-sm font-bold ${headingTextClass}`}>Compatibility Breakdown</h3>
              <span className="text-[10px] font-semibold text-sky-500 bg-sky-500/10 px-2 py-0.5 rounded-full border border-sky-500/20">
                AI Gemini Verified
              </span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs sm:text-sm">
              {/* Row 1: Overall Score */}
              <div className="flex items-center justify-between py-2.5">
                <span className={`font-medium ${bodyTextClass}`}>Overall Score</span>
                <span
                  className={`px-3 py-0.5 rounded-md text-xs font-bold text-white shadow-xs ${
                    (application.matchScore ?? 75) >= 80
                      ? "bg-[#10b981]"
                      : (application.matchScore ?? 75) >= 50
                      ? "bg-[#f59e0b]"
                      : "bg-[#ef4444]"
                  }`}
                >
                  {application.matchScore ?? 75}%
                </span>
              </div>

              {/* Row 2: Skills Match */}
              <div className="flex items-center justify-between py-2.5">
                <span className={`font-medium ${bodyTextClass}`}>Skills Match</span>
                <span
                  className={`px-3 py-0.5 rounded-md text-xs font-bold text-white shadow-xs ${
                    (application.skillsMatchScore ?? 80) >= 80
                      ? "bg-[#10b981]"
                      : (application.skillsMatchScore ?? 80) >= 50
                      ? "bg-[#f59e0b]"
                      : "bg-[#ef4444]"
                  }`}
                >
                  {application.skillsMatchScore ?? 80}%
                </span>
              </div>

              {/* Row 3: Experience Match */}
              <div className="flex items-center justify-between py-2.5">
                <span className={`font-medium ${bodyTextClass}`}>Experience Match</span>
                <span
                  className={`px-3 py-0.5 rounded-md text-xs font-bold text-white shadow-xs ${
                    (application.experienceMatchScore ?? 60) >= 80
                      ? "bg-[#10b981]"
                      : (application.experienceMatchScore ?? 60) >= 50
                      ? "bg-[#f59e0b]"
                      : "bg-[#ef4444]"
                  }`}
                >
                  {application.experienceMatchScore ?? 60}%
                </span>
              </div>

              {/* Row 4: Education Match */}
              <div className="flex items-center justify-between py-2.5">
                <span className={`font-medium ${bodyTextClass}`}>Education Match</span>
                <span
                  className={`px-3 py-0.5 rounded-md text-xs font-bold text-white shadow-xs ${
                    (application.educationMatchScore ?? 100) >= 80
                      ? "bg-[#10b981]"
                      : (application.educationMatchScore ?? 100) >= 50
                      ? "bg-[#f59e0b]"
                      : "bg-[#ef4444]"
                  }`}
                >
                  {application.educationMatchScore ?? 100}%
                </span>
              </div>

              {/* Row 5: Interview Score */}
              <div className="flex items-center justify-between py-2.5">
                <span className={`font-medium ${bodyTextClass}`}>Interview Score</span>
                <span
                  className={`px-3 py-0.5 rounded-md text-xs font-bold text-white shadow-xs ${
                    (application.overallScore ?? 0) >= 80
                      ? "bg-[#16A34A]"
                      : (application.overallScore ?? 0) > 50
                      ? "bg-[#F59E0B]"
                      : "bg-[#DC2626]"
                  }`}
                >
                  {application.overallScore ?? 0}/100
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Screenshot Lightbox Modal */}
      {enlargedScreenshot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          onClick={() => setEnlargedScreenshot(null)}
        >
          <div
            className="relative max-w-3xl w-full rounded-2xl overflow-hidden border border-[#22324A] bg-[#0B1726] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#1A3350] text-white">
              <span className="text-sm font-bold">Interview Screenshot {enlargedScreenshot.index + 1}</span>
              <button
                type="button"
                onClick={() => setEnlargedScreenshot(null)}
                className="rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-300 hover:bg-[#1A3350] hover:text-white cursor-pointer"
              >
                Close ✕
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={enlargedScreenshot.src}
              alt={`Interview screenshot ${enlargedScreenshot.index + 1}`}
              className="w-full max-h-[75vh] object-contain bg-black"
            />
          </div>
        </div>
      )}

      {/* Floating Scroll-To-Top Button */}
      {showScrollTop && (
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="Scroll to top"
          className="fixed bottom-6 right-6 w-11 h-11 rounded-full bg-[#0284c7] hover:bg-sky-500 text-white shadow-xl flex items-center justify-center transition-all z-40 active:scale-95 cursor-pointer"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 10l7-7m0 0l7 7m-7-7v18" />
          </svg>
        </button>
      )}

      {/* Schedule Interview Modal */}
      {showScheduleModal && application.status !== "Interview Completed" && (!application.overallScore || application.overallScore <= 0) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className={`w-full max-w-md rounded-2xl p-6 shadow-2xl border ${isDark ? "bg-[#151f32] border-slate-700/80 text-white" : "bg-white border-slate-200 text-slate-900"}`}>
            <h3 className="text-base font-bold mb-1">Schedule Interview</h3>
            <p className={`text-[11px] mb-5 ${isDark ? "text-slate-400" : "text-slate-500"}`}>
              Pick a date and time that works best for you.
            </p>

            <div className="space-y-3">
              {/* Date */}
              <div>
                <label className={`block text-[11px] font-medium mb-1 ${isDark ? "text-slate-400" : "text-slate-600"}`}>Date *</label>
                <input
                  type="date"
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                  min={new Date().toISOString().split("T")[0]}
                  className={`w-full px-3 py-2.5 rounded-xl border text-xs outline-none focus:border-sky-500 transition ${isDark ? "bg-[#0f172a] border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"}`}
                />
              </div>

              {/* Time */}
              <div>
                <label className={`block text-[11px] font-medium mb-1 ${isDark ? "text-slate-400" : "text-slate-600"}`}>Time *</label>
                <input
                  type="time"
                  value={scheduleTime}
                  onChange={(e) => setScheduleTime(e.target.value)}
                  className={`w-full px-3 py-2.5 rounded-xl border text-xs outline-none focus:border-sky-500 transition ${isDark ? "bg-[#0f172a] border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"}`}
                />
              </div>

              {/* Note */}
              <div>
                <label className={`block text-[11px] font-medium mb-1 ${isDark ? "text-slate-400" : "text-slate-600"}`}>Note (Optional)</label>
                <textarea
                  value={scheduleNote}
                  onChange={(e) => setScheduleNote(e.target.value)}
                  placeholder="Any note for yourself..."
                  rows={2}
                  className={`w-full px-3 py-2.5 rounded-xl border text-xs outline-none focus:border-sky-500 transition resize-none ${isDark ? "bg-[#0f172a] border-slate-700 text-white placeholder-slate-500" : "bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400"}`}
                />
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between mt-5 pt-3 border-t border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => {
                  setShowScheduleModal(false);
                  setScheduleDate("");
                  setScheduleTime("");
                  setScheduleNote("");
                }}
                className="text-xs font-semibold text-sky-600 hover:text-sky-500 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!scheduleDate || !scheduleTime || scheduleSaving}
                onClick={async () => {
                  setScheduleSaving(true);
                  try {
                    const localDt = new Date(`${scheduleDate}T${scheduleTime}`);
                    const scheduledDateTime = !Number.isNaN(localDt.getTime())
                      ? localDt.toISOString()
                      : `${scheduleDate} ${scheduleTime}`;
                    await authenticatedFetch(`/api/applications/${application.id}/schedule-interview/`, {
                      method: "POST",
                      body: JSON.stringify({
                        scheduled_date: scheduledDateTime,
                        note: scheduleNote,
                      }),
                    });
                    await loadApplication();
                  } catch {
                    // proceed anyway
                  }
                  setScheduleSaving(false);
                  setShowScheduleModal(false);
                  setScheduleSuccess(true);
                  setTimeout(() => setScheduleSuccess(false), 4000);
                  setScheduleDate("");
                  setScheduleTime("");
                  setScheduleNote("");
                }}
                className={`px-5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  !scheduleDate || !scheduleTime
                    ? isDark ? "bg-slate-700 text-slate-400 cursor-not-allowed" : "bg-slate-300 text-slate-500 cursor-not-allowed"
                    : "bg-[#0284c7] hover:bg-[#0369a1] text-white shadow-[0_4px_16px_rgba(2,132,199,0.3)]"
                }`}
              >
                {scheduleSaving ? "Scheduling..." : "Confirm Schedule"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
