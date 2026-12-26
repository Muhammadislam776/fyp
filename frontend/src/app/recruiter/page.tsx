"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { CandidateProfile, JobOpening, CandidateApplication } from "@/lib/interviewData";
import AuthGuard from "@/components/AuthGuard";
import SmartHireLogo from "@/components/SmartHireLogo";
import ApplicationReviewWorkspace from "@/components/ApplicationReviewWorkspace";
import SocialShareModal from "@/components/SocialShareModal";
import JobAnalyticsDashboard from "@/components/JobAnalyticsDashboard";
import { authenticatedFetch, clearAuthData } from "@/lib/auth";
import {
  computeOverallPerformanceScore,
  DEFAULT_SCORING_WEIGHTS,
  fetchScoringWeights,
  type ScoringWeights,
} from "@/lib/scoringWeights";

function toLocalDateTimeValue(date: Date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
}

function getDisclosureSlices(
  applications: CandidateApplication[],
  field: "sex" | "ethnicityGroup" | "disability",
  categories: { values: string[]; label: string; color: string }[]
) {
  const counts = categories.map((category) => applications.filter((application) =>
    category.values.includes(application.voluntaryDisclosure?.[field] || "")
  ).length);
  const visibleCounts = counts.map((count) => count >= 5 ? count : 0);
  const visibleTotal = visibleCounts.reduce((sum, count) => sum + count, 0);
  return categories.flatMap((category, index) => {
    const count = visibleCounts[index];
    return count && visibleTotal
      ? [{ label: category.label, percent: (count / visibleTotal) * 100, color: category.color }]
      : [];
  });
}

function getParsedProfileValue(profile: CandidateProfile, keys: string[]) {
  for (const key of keys) {
    const value = profile.parsedData?.[key];
    if (typeof value === "string" || typeof value === "number") return String(value);
  }
  return "";
}

function getApplicationProfileList(application: CandidateApplication, key: string) {
  const value = application.parsedData?.[key];
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function getOverallPerformanceScore(
  application: CandidateApplication,
  weights: ScoringWeights = DEFAULT_SCORING_WEIGHTS
): {
  score: number;
  hasInterview: boolean;
} {
  const match = application.matchScore ?? 0;
  const interview = application.overallScore ?? 0;
  const hasInterview = application.status === "Interview Completed" || interview > 0;
  if (hasInterview) {
    return {
      score: computeOverallPerformanceScore(match, interview, weights),
      hasInterview: true,
    };
  }
  return { score: match, hasInterview: false };
}

// ─── Animated Counter ─────────────────────────────────────────────────────────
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

  return <>{display}</>;
}

// ─── Animated Progress Bar (Bootstrap style) ──────────────────────────────────
function AnimatedBar({ pct, color, delay = 0 }: { pct: number; color: string; delay?: number }) {
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setWidth(pct), delay + 100);
    return () => clearTimeout(t);
  }, [pct, delay]);

  return (
    <div className="w-full bg-slate-100 dark:bg-slate-700/60 h-2.5 rounded-full overflow-hidden p-0.5">
      <div
        className="h-full rounded-full transition-all duration-[1200ms] ease-out shadow-xs"
        style={{ width: `${width}%`, backgroundColor: color }}
      />
    </div>
  );
}

// ─── Stat Card (Bootstrap Corporate Style) ────────────────────────────────────
function StatCard({
  label,
  value,
  icon,
  accentColor,
  bgLight,
  badgeText,
  featured = false,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  accentColor: string;
  bgLight: string;
  badgeText: string;
  featured?: boolean;
}) {
  const [hov, setHov] = useState(false);

  return (
    <div
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      className={`rounded-xl border p-5 cursor-default relative overflow-hidden transition-all duration-300 shadow-sm ${
        featured
          ? "border-[#0B6E6E] text-white"
          : "bg-white border-[#E2E8F0] dark:border-[#22324A] dark:bg-[#111C2E]"
      }`}
        style={{
        background: featured ? "linear-gradient(135deg, #234E4B, #1B3D3B)" : undefined,
        borderTop: featured ? undefined : `4px solid ${accentColor}`,
        transform: hov ? "translateY(-4px)" : "translateY(0)",
        boxShadow: hov
          ? `0 12px 28px -6px ${accentColor}25, 0 4px 12px rgba(15,23,42,0.06)`
          : undefined,
      }}
    >
      <div className="flex items-center justify-between">
        <div
          className="w-13 h-13 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-300"
          style={{
            backgroundColor: featured ? "rgba(255,255,255,0.14)" : bgLight,
            color: featured ? "#4FB3AD" : accentColor,
            transform: hov ? "scale(1.08)" : "scale(1)",
          }}
        >
          {icon}
        </div>

        <div className="text-right">
          <p className={`text-[11px] font-bold uppercase tracking-wider ${featured ? "text-[#CCE9E7]" : "text-slate-400"}`}>
            {label}
          </p>
          <p className={`text-3xl font-extrabold mt-1 tabular-nums tracking-tight ${featured ? "text-white" : "text-slate-800 dark:text-slate-100"}`}>
            <AnimatedCount value={value} />
          </p>
        </div>
      </div>

      <div className={`mt-4 pt-3 border-t flex items-center justify-between text-xs ${featured ? "border-white/15" : "border-slate-100 dark:border-[#22324A]"}`}>
        <span className={`font-medium ${featured ? "text-[#E8EEF5]/80" : "text-slate-400"}`}>Status</span>
        <span
          className="font-bold px-2 py-0.5 rounded-full text-[11px] transition-colors"
          style={{
            backgroundColor: featured ? "rgba(255,255,255,0.16)" : bgLight,
            color: featured ? "#FFFFFF" : accentColor,
          }}
        >
          {badgeText}
        </span>
      </div>
    </div>
  );
}

// ─── SVG Arc Generator ────────────────────────────────────────────────────────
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

// ─── Standalone Donut Component ───────────────────────────────────────────────
function StandaloneDonut({
  slices,
  size = 180,
  innerR = 48,
  outerR = 76,
}: {
  slices: { label: string; percent: number; color: string }[];
  size?: number;
  innerR?: number;
  outerR?: number;
}) {
  const [hov, setHov] = useState<number | null>(null);
  const cx = size / 2;
  const cy = size / 2;

  const paths = slices.map((s, idx) => {
    const angle = (s.percent / 100) * 360;
    if (angle <= 0) return null;
    const isH = hov === idx;
    const effOuterR = isH ? outerR + 4 : outerR;

    if (angle >= 359.9) {
      const midR = (effOuterR + innerR) / 2;
      const strokeW = effOuterR - innerR;
      return (
        <circle
          key={idx}
          cx={cx}
          cy={cy}
          r={midR}
          fill="none"
          stroke={s.color}
          strokeWidth={strokeW}
          onMouseEnter={() => setHov(idx)}
          onMouseLeave={() => setHov(null)}
          className="cursor-pointer transition-all duration-300"
          style={{
            filter: isH ? "drop-shadow(0 4px 8px rgba(0,0,0,0.2))" : undefined,
          }}
        />
      );
    }

    const startA = slices.slice(0, idx).reduce((sum, slice) => sum + (slice.percent / 100) * 360, 0);
    const endA = startA + angle;

    const pOuter = describeArc(cx, cy, effOuterR, startA, endA);
    const pInner = describeArc(cx, cy, innerR, endA, startA);

    const endOuter = polarToCartesian(cx, cy, effOuterR, startA);
    const endInner = polarToCartesian(cx, cy, innerR, endA);

    const d = [
      pOuter,
      `L ${endInner.x} ${endInner.y}`,
      pInner,
      `L ${endOuter.x} ${endOuter.y}`,
      "Z",
    ].join(" ");

    return (
      <path
        key={idx}
        d={d}
        fill={s.color}
        onMouseEnter={() => setHov(idx)}
        onMouseLeave={() => setHov(null)}
        className="cursor-pointer transition-all duration-300"
        style={{
          filter: isH ? "drop-shadow(0 4px 8px rgba(0,0,0,0.2))" : undefined,
          opacity: hov === null || isH ? 1 : 0.6,
        }}
      />
    );
  });

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={cx} cy={cy} r={outerR} fill="none" stroke="#f1f5f9" strokeWidth="2" className="dark:stroke-slate-700/40" />
        {paths}
      </svg>
      {hov !== null && slices[hov] && (
        <div className="absolute text-center pointer-events-none">
          <span className="text-xl font-black text-slate-800 dark:text-white block leading-tight">
            {slices[hov].percent}%
          </span>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block max-w-[70px] truncate">
            {slices[hov].label}
          </span>
        </div>
      )}
    </div>
  );
}

// ─── Candidate Recommendations Card (Image 3) ────────────────────────────────
function CandidateRecommendationsCard({ applications }: { applications: CandidateApplication[] }) {
  const recommendationCount = (value: string) => applications.filter((application) =>
    (application.recommendation || "").toLowerCase().includes(value)
  ).length;
  const counts = [
    applications.filter((application) => {
      const rec = (application.recommendation || "").toLowerCase();
      return rec.includes("strongly") || rec.includes("highly");
    }).length,
    applications.filter((application) => {
      const rec = (application.recommendation || "").toLowerCase();
      return rec.includes("recommend") && !rec.includes("not") && !rec.includes("strongly") && !rec.includes("highly");
    }).length,
    applications.filter((application) => {
      const rec = (application.recommendation || "").toLowerCase();
      return rec.includes("conditional") || rec.includes("review");
    }).length,
    recommendationCount("not"),
  ];
  const total = applications.length;
  const segments = [
    { label: "Strongly Recommended", count: counts[0], pct: total ? Math.round((counts[0] / total) * 100) : 0, color: "#0B6E6E", stroke: "#095858", lightBg: "#E6F4F3" },
    { label: "Recommended", count: counts[1], pct: total ? Math.round((counts[1] / total) * 100) : 0, color: "#16A34A", stroke: "#15803D", lightBg: "#DCFCE7" },
    { label: "Conditional", count: counts[2], pct: total ? Math.round((counts[2] / total) * 100) : 0, color: "#F59E0B", stroke: "#D97706", lightBg: "#FEF3C7" },
    { label: "Not Recommended", count: counts[3], pct: total ? Math.round((counts[3] / total) * 100) : 0, color: "#DC2626", stroke: "#B91C1C", lightBg: "#FEE2E2" },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 dark:border-slate-700 dark:bg-slate-800 shadow-sm flex flex-col justify-between h-full overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="20" x2="18" y2="10" />
              <line x1="12" y1="20" x2="12" y2="4" />
              <line x1="6" y1="20" x2="6" y2="14" />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              Candidate Recommendations
            </h3>
            <p className="text-[11px] text-slate-400">AI Evaluation Distribution</p>
          </div>
        </div>
        <span className="bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 text-[10px] px-2.5 py-1 rounded-full font-bold">
          AI EVALUATION
        </span>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-5">
        <div className="py-2 flex items-center justify-center">
          <div className="relative w-52 h-52 flex items-center justify-center">
            {total ? (
              <StandaloneDonut
                slices={segments.map((s) => ({ label: s.label, percent: s.pct, color: s.color }))}
                size={208}
                innerR={54}
                outerR={86}
              />
            ) : <p className="text-center text-sm text-slate-500">Recommendations appear as applications arrive.</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
          {/* Strongly Recommended */}
          <div
            className="rounded-xl p-3 border-l-4 border-l-[#3498db] bg-[#f4f9fd] dark:bg-slate-800/80 border border-blue-100/60 dark:border-slate-700 transition-all duration-200 hover:shadow-md cursor-pointer"
          >
            <div className="flex items-start gap-1.5 text-slate-700 dark:text-slate-200 text-xs font-semibold min-h-[32px] leading-tight">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#3498db" strokeWidth="2.5" className="shrink-0 mt-0.5">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
              <span className="leading-tight">Strongly<br />Recommended</span>
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
              <AnimatedCount value={segments[0].count} />
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">{segments[0].pct}% of total</p>
          </div>

          {/* Recommended */}
          <div
            className="rounded-xl p-3 border-l-4 border-l-[#2ecc71] bg-[#f4fbf7] dark:bg-slate-800/80 border border-emerald-100/60 dark:border-slate-700 transition-all duration-200 hover:shadow-md cursor-pointer"
          >
            <div className="flex items-start gap-1.5 text-slate-700 dark:text-slate-200 text-xs font-semibold min-h-[32px] leading-tight">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#2ecc71" strokeWidth="2.5" className="shrink-0 mt-0.5">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <span className="leading-tight">Recommended</span>
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
              <AnimatedCount value={segments[1].count} />
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">{segments[1].pct}% of total</p>
          </div>

          {/* Conditional */}
          <div
            className="rounded-xl p-3 border-l-4 border-l-[#f39c12] bg-[#fefaf4] dark:bg-slate-800/80 border border-amber-100/60 dark:border-slate-700 transition-all duration-200 hover:shadow-md cursor-pointer"
          >
            <div className="flex items-start gap-1.5 text-slate-700 dark:text-slate-200 text-xs font-semibold min-h-[32px] leading-tight">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f39c12" strokeWidth="2.5" className="shrink-0 mt-0.5">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              <span className="leading-tight">Conditional</span>
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
              <AnimatedCount value={segments[2].count} />
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">{segments[2].pct}% of total</p>
          </div>

          {/* Not Recommended */}
          <div
            className="rounded-xl p-3 border-l-4 border-l-[#e74c3c] bg-[#fef5f5] dark:bg-slate-800/80 border border-rose-100/60 dark:border-slate-700 transition-all duration-200 hover:shadow-md cursor-pointer"
          >
            <div className="flex items-start gap-1.5 text-slate-700 dark:text-slate-200 text-xs font-semibold min-h-[32px] leading-tight">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#e74c3c" strokeWidth="2.5" className="shrink-0 mt-0.5">
                <circle cx="12" cy="12" r="10" />
                <line x1="15" y1="9" x2="9" y2="15" />
                <line x1="9" y1="9" x2="15" y2="15" />
              </svg>
              <span className="leading-tight">Not<br />Recommended</span>
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
              <AnimatedCount value={segments[3].count} />
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">{segments[3].pct}% of total</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Age Distribution Chart (Image 3) ─────────────────────────────────────────
function AgeDistributionChart({ applications }: { applications: CandidateApplication[] }) {
  const definitions = [
    { label: "19 and under", keys: ["u19"], color: "#3498db" },
    { label: "20-29", keys: ["20_29"], color: "#2ecc71" },
    { label: "30-39", keys: ["30_39"], color: "#f39c12" },
    { label: "40-49", keys: ["40_49"], color: "#e67e22" },
    { label: "50+", keys: ["50_59", "60_69", "70_plus"], color: "#95a5a6" },
  ];
  const counts = definitions.map((definition) => applications.filter((application) =>
    definition.keys.includes(application.voluntaryDisclosure?.ageBand || "")
  ).length);
  const visibleTotal = counts.reduce((sum, count) => sum + count, 0);
  const cohorts = definitions.map((definition, index) => ({
    ...definition,
    count: counts[index],
    pct: visibleTotal ? Math.round((counts[index] / visibleTotal) * 100) : 0,
  }));
  const hasSuppressedGroup = false;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 dark:border-slate-700 dark:bg-slate-800 shadow-sm flex flex-col justify-between h-full overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-900/30 flex items-center justify-center text-teal-600">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Age Distribution</h3>
            <p className="text-[11px] text-slate-400">Demographic Cohort Breakdown</p>
          </div>
        </div>
        <span className="bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200 text-[10px] px-2.5 py-1 rounded-full font-bold">
          COHORT
        </span>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-around gap-3.5">
        <div className="space-y-3.5">
          {cohorts.map((c, i) => (
            <div key={i} className="group">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                  <span>{c.label} Years</span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-slate-400 text-[11px] font-medium">{c.count} candidates</span>
                  <span className="font-extrabold text-slate-800 dark:text-white tabular-nums text-xs">
                    {c.pct}%
                  </span>
                </div>
              </div>
              <AnimatedBar pct={c.pct} color={c.color} delay={i * 80} />
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-slate-200/80 dark:border-slate-700 bg-[#FAF6F4] dark:bg-slate-900/50 px-3.5 py-2.5 text-[11px] text-[#5A827F] dark:text-slate-400">
          {visibleTotal > 0
            ? hasSuppressedGroup
              ? "Groups with fewer than 5 candidates are withheld for privacy."
              : `Showing voluntary age cohort data across ${visibleTotal} candidates.`
            : "Cohort breakdown populates automatically when 5+ candidates share voluntary age disclosures."}
        </div>
      </div>
    </div>
  );
}

// ─── Key Hiring Metrics Card (Image 3) ─────────────────────────────────────────
function KeyHiringMetricsCard({ applications, jobs }: { applications: CandidateApplication[]; jobs: JobOpening[] }) {
  const qualified = applications.filter((application) => (application.matchScore ?? 0) >= 70).length;
  const topCandidates = applications.filter((application) => (application.matchScore ?? 0) >= 80).length;
  const qualifiedPercent = applications.length ? Math.round((qualified / applications.length) * 100) : 0;
  const candidateAverage = jobs.length ? applications.length / jobs.length : 0;
  const topPercent = applications.length ? Math.round((topCandidates / applications.length) * 100) : 0;
  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] dark:border-slate-700 dark:bg-slate-800 shadow-sm p-5 flex flex-col justify-between h-full">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700/60">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#E6F4F3] dark:bg-[#0B6E6E]/25 flex items-center justify-center text-[#0B6E6E] dark:text-[#4FB3AD]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Key Hiring Metrics</h3>
            <p className="text-[11px] text-slate-400">Recruitment Velocity KPIs</p>
          </div>
        </div>
        <span className="bg-[#CCE9E7] text-[#095858] dark:bg-[#0B6E6E]/30 dark:text-[#4FB3AD] text-[10px] px-2.5 py-1 rounded-full font-bold">
          KPIs
        </span>
      </div>

      <div className="py-4 space-y-4">
        {/* Metric 1: Qualified Candidates */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Qualified Candidates</span>
            <span className="font-extrabold text-emerald-600 dark:text-emerald-400 text-sm tabular-nums">
              <AnimatedCount value={qualified} />
            </span>
          </div>
          <AnimatedBar pct={qualifiedPercent} color="#27ae60" delay={0} />
          <p className="text-[11px] text-slate-400 mt-1">{qualifiedPercent}% of applications with a 70%+ match</p>
        </div>

        {/* Metric 2: Candidates per Job */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Candidates per Job</span>
            <span className="font-extrabold text-[#0B6E6E] dark:text-teal-300 text-sm tabular-nums">{candidateAverage.toFixed(1)}</span>
          </div>
          <AnimatedBar pct={Math.min(candidateAverage * 10, 100)} color="#0B6E6E" delay={150} />
          <p className="text-[11px] text-slate-400 mt-1">Applications per listed job</p>
        </div>

        {/* Metric 3: Top Candidates */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Top Candidates</span>
            <span className="font-extrabold text-amber-600 dark:text-amber-400 text-sm tabular-nums">
              <AnimatedCount value={topCandidates} />
            </span>
          </div>
          <AnimatedBar pct={topPercent} color="#f39c12" delay={300} />
          <p className="text-[11px] text-slate-400 mt-1">{topPercent}% of applications have an 80%+ match</p>
        </div>
      </div>
    </div>
  );
}

// ─── Application Status Card (Image 3) ─────────────────────────────────────────
function ApplicationStatusCard({ applications }: { applications: CandidateApplication[] }) {
  const countMatching = (predicate: (application: CandidateApplication) => boolean) =>
    applications.filter(predicate).length;
  const stages = [
    { label: "Pending", value: countMatching((a) => (a.status || "") === "Pending Interview Approval" || (a.status || "") === "Application Submitted"), color: "#0B6E6E", gradient: "url(#gradPendingRec)", emoji: "Pending" },
    { label: "Approved", value: countMatching((a) => (a.status || "") === "Interview Approved"), color: "#1A3350", gradient: "url(#gradReviewRec)", emoji: "Approved" },
    { label: "Scheduled", value: countMatching((a) => (a.status || "") === "Interview Scheduled" || (a.status || "") === "Interview In Progress"), color: "#F59E0B", gradient: "url(#gradInterviewRec)", emoji: "Scheduled" },
    { label: "Completed", value: countMatching((a) => (a.status || "") === "Interview Completed"), color: "#16A34A", gradient: "url(#gradSelectedRec)", emoji: "Completed" },
    { label: "Declined", value: countMatching((a) => ["Not Eligible", "Rejected", "Interview Declined"].includes(a.status || "")), color: "#E4572E", gradient: "url(#gradRejectedRec)", emoji: "Declined" },
  ];

  const chartH = 92;
  const baseY = 118;
  const barW = 20;
  const gap = 46;
  const startX = 46;

  const [hovIdx, setHovIdx] = useState<number | null>(null);
  const [animated, setAnimated] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setAnimated(true), 200);
    return () => clearTimeout(t);
  }, []);

  const gridMax = Math.max(5, ...stages.map((stage) => stage.value));
  const gridVals = [0, 0.25, 0.5, 0.75, 1].map((fraction) => Math.round(gridMax * fraction));

  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] dark:border-slate-700 dark:bg-slate-800 shadow-sm overflow-hidden flex flex-col justify-between h-full">
      <div className="p-3.5 px-4 border-b border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="20" x2="18" y2="10" />
              <line x1="12" y1="20" x2="12" y2="4" />
              <line x1="6" y1="20" x2="6" y2="14" />
            </svg>
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">Application Status</h3>
            <p className="text-[10px] text-slate-400">Hiring Funnel &amp; Pipeline Stages</p>
          </div>
        </div>
        <span className="bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 text-[10px] px-2 py-0.5 rounded-full font-bold">
          LIVE
        </span>
      </div>

      <div className="p-3 relative flex flex-col items-center">
        <svg
          viewBox="0 0 270 148"
          className="w-full max-w-[270px] h-[138px] overflow-visible select-none"
        >
          <defs>
            <linearGradient id="gradPendingRec" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4FB3AD" />
              <stop offset="100%" stopColor="#0B6E6E" />
            </linearGradient>
            <linearGradient id="gradReviewRec" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#264A73" />
              <stop offset="100%" stopColor="#1A3350" />
            </linearGradient>
            <linearGradient id="gradInterviewRec" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
            <linearGradient id="gradSelectedRec" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34d399" />
              <stop offset="100%" stopColor="#10b981" />
            </linearGradient>
            <linearGradient id="gradRejectedRec" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f87171" />
              <stop offset="100%" stopColor="#ef4444" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          {gridVals.map((v) => {
            const y = baseY - (v / gridMax) * chartH;
            return (
              <g key={v}>
                <line
                  x1={28}
                  y1={y}
                  x2={258}
                  y2={y}
                  stroke="#f1f5f9"
                  strokeWidth="0.8"
                  strokeDasharray={v === 0 ? "none" : "2,2"}
                  className="dark:stroke-slate-700/60"
                />
                <text
                  x={24}
                  y={y + 3}
                  fill="#94a3b8"
                  fontSize="8"
                  fontWeight="600"
                  textAnchor="end"
                >
                  {v}
                </text>
              </g>
            );
          })}

          {/* Bars */}
          {stages.map((stage, idx) => {
            const x = startX + idx * gap;
            const targetH = (stage.value / gridMax) * chartH;
            const barH = animated ? Math.max(stage.value > 0 ? 3.5 : 0, targetH) : 0;
            const barY = baseY - barH;
            const isHov = hovIdx === idx;

            return (
              <g
                key={idx}
                onMouseEnter={() => setHovIdx(idx)}
                onMouseLeave={() => setHovIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={x - 8}
                  y={18}
                  width={barW + 16}
                  height={chartH + 10}
                  fill="transparent"
                />

                <rect
                  x={x}
                  y={barY}
                  width={barW}
                  height={barH}
                  fill={stage.gradient}
                  rx="3.5"
                  style={{
                    transition: "all 0.7s cubic-bezier(.34,1.56,.64,1)",
                    filter: isHov ? "brightness(1.12)" : "none",
                    transform: isHov ? "translateY(-2px)" : "translateY(0px)",
                    transformOrigin: `${x + barW / 2}px ${baseY}px`,
                  }}
                />

                {animated && stage.value > 0 && (
                  <text
                    x={x + barW / 2}
                    y={barY - 5}
                    fill={stage.color}
                    fontSize={isHov ? "11" : "9.5"}
                    fontWeight="800"
                    textAnchor="middle"
                    style={{ transition: "all 0.2s ease" }}
                  >
                    {stage.value}
                  </text>
                )}

                <text
                  x={x + barW / 2}
                  y={baseY + 12}
                  fill={isHov ? stage.color : "#64748b"}
                  fontSize="8.5"
                  fontWeight={isHov ? "700" : "500"}
                  textAnchor="end"
                  transform={`rotate(-40 ${x + barW / 2} ${baseY + 12})`}
                  style={{ transition: "all 0.2s ease" }}
                >
                  {stage.label}
                </text>
              </g>
            );
          })}
        </svg>

        {hovIdx !== null && (
          <div
            className="absolute z-20 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-100 dark:border-slate-700 px-2.5 py-1 pointer-events-none animate-in fade-in zoom-in-95 duration-150"
            style={{
              top: "14px",
              left: `${Math.min(Math.max(startX + hovIdx * gap - 20, 10), 190)}px`,
            }}
          >
            <div className="flex items-center gap-1.5 text-slate-800 dark:text-slate-100 text-[10px] font-bold">
              <span>{stages[hovIdx].emoji}</span>
              <span>{stages[hovIdx].label}:</span>
              <span style={{ color: stages[hovIdx].color }} className="font-extrabold">
                {stages[hovIdx].value}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Recruiter Dashboard Component ───────────────────────────────────────────
export default function RecruiterDashboard() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"dashboard" | "jobs" | "candidates" | "applications">("dashboard");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pageError, setPageError] = useState("");
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sidebar pin state (true = pinned with dot, false = collapsed into icons)
  const [isPinned, setIsPinned] = useState(() => {
    if (typeof window === "undefined") return true;
    try {
      return window.localStorage.getItem("recruiter_sidebar_pinned") !== "false";
    } catch {
      return true;
    }
  });
  const [isHovered, setIsHovered] = useState(false);

  // Theme state (light / dark / system — default light mode)
  const [themeMode, setThemeMode] = useState<"light" | "dark" | "system">(() => {
    if (typeof window === "undefined") return "light";
    try {
      const stored = window.localStorage.getItem("recruiter_theme_mode") as "light" | "dark" | "system" | null;
      if (stored && ["light", "dark", "system"].includes(stored)) return stored;
    } catch {}
    return "light";
  });
  const [appliedDark, setAppliedDark] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const themeMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const updateTheme = () => {
      const isDark =
        themeMode === "dark"
          ? true
          : themeMode === "light"
          ? false
          : mediaQuery.matches;
      setAppliedDark(isDark);
      document.documentElement.classList.toggle("dark", isDark);
    };
    updateTheme();
    mediaQuery.addEventListener("change", updateTheme);
    return () => mediaQuery.removeEventListener("change", updateTheme);
  }, [themeMode]);

  useEffect(() => {
    if (!themeMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
        setThemeMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [themeMenuOpen]);

  function handleSelectTheme(mode: "light" | "dark" | "system") {
    setThemeMode(mode);
    setThemeMenuOpen(false);
    try {
      localStorage.setItem("recruiter_theme_mode", mode);
    } catch {}
  }

  function togglePin() {
    setIsPinned((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("recruiter_sidebar_pinned", String(next));
      } catch {}
      return next;
    });
  }

  const isExpanded = isPinned || isHovered;
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Live Metrics
  // Jobs state
  const [jobs, setJobs] = useState<JobOpening[]>([]);
  const [selectedJob, setSelectedJob] = useState<JobOpening | null>(null);
  const [selectedJobAnalyticsJob, setSelectedJobAnalyticsJob] = useState<JobOpening | null>(null);
  const [copiedJobId, setCopiedJobId] = useState<string | null>(null);
  const [jobLinkError, setJobLinkError] = useState("");
  const [jobSearch, setJobSearch] = useState("");
  const [jobModeFilter, setJobModeFilter] = useState("All");
  const [jobTypeFilter, setJobTypeFilter] = useState("All");
  const [jobExperienceFilter, setJobExperienceFilter] = useState("All");
  const [jobExpiryFilter, setJobExpiryFilter] = useState("All");
  const [isCreateJobOpen, setIsCreateJobOpen] = useState(false);
  const [isEditingJob, setIsEditingJob] = useState(false);
  const [jobEditDraft, setJobEditDraft] = useState<JobOpening | null>(null);

  // Candidates state
  const [candidates, setCandidates] = useState<CandidateApplication[]>([]);
  const [candidateProfiles, setCandidateProfiles] = useState<CandidateProfile[]>([]);
  const [profileSearch, setProfileSearch] = useState("");
  const [isAddCandidateOpen, setIsAddCandidateOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState("");
  const [newProfileEmail, setNewProfileEmail] = useState("");
  const [newProfilePhone, setNewProfilePhone] = useState("");
  const [newProfileLocation, setNewProfileLocation] = useState("");
  const [newProfileResume, setNewProfileResume] = useState<File | null>(null);
  const [selectedCandidate, setSelectedCandidate] = useState<CandidateApplication | null>(null);
  const [shareJobTarget, setShareJobTarget] = useState<JobOpening | null>(null);
  const [previewedScreenshot, setPreviewedScreenshot] = useState<{ url: string; label: string } | null>(null);
  const [candidateDetailTab, setCandidateDetailTab] = useState<"analysis" | "details" | "job" | "results">("analysis");
  const [candidateSearch, setCandidateSearch] = useState("");
  const [candidateStatusFilter, setCandidateStatusFilter] = useState("All");
  const [candidateRecommendationFilter, setCandidateRecommendationFilter] = useState("All");

  // Create Job Form State
  const [newJobTitle, setNewJobTitle] = useState("");
  const [newCompanyName, setNewCompanyName] = useState("");
  const [newDepartment, setNewDepartment] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [newWorkMode, setNewWorkMode] = useState<"Remote" | "On Site" | "Hybrid">("Remote");
  const [newEmploymentType, setNewEmploymentType] = useState("Full Time");
  const [newExperience, setNewExperience] = useState("Entry Level (3-6 Months)");
  const [newExpiryDate, setNewExpiryDate] = useState("");
  const [newInterviewDuration, setNewInterviewDuration] = useState("10");
  const [newSkillsText, setNewSkillsText] = useState("");
  const [newInterviewQuestionsText, setNewInterviewQuestionsText] = useState("");
  const [newJobDescription, setNewJobDescription] = useState("");

  // Conduct Anyway Modal
  const [isConductAnywayOpen, setIsConductAnywayOpen] = useState(false);
  const [scheduleDateTime, setScheduleDateTime] = useState("");
  const [currentDateTime, setCurrentDateTime] = useState("");
  const [scheduleLanguage, setScheduleLanguage] = useState("English");
  const [scheduleSuccessMsg, setScheduleSuccessMsg] = useState("");
  const [scoringWeights, setScoringWeights] = useState<ScoringWeights>(DEFAULT_SCORING_WEIGHTS);

  useEffect(() => {
    void fetchScoringWeights().then(setScoringWeights);
  }, []);

  useEffect(() => {
    let interval: number | undefined;
    const timeout = window.setTimeout(() => {
      const updateCurrentDateTime = () => setCurrentDateTime(toLocalDateTimeValue(new Date()));
      updateCurrentDateTime();
      interval = window.setInterval(updateCurrentDateTime, 30_000);
    }, 0);

    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, []);

  const loadData = useCallback(async () => {
    setIsRefreshing(true);
    setPageError("");
    try {
      const [jobsResult, applicationsResult, profilesResult] = await Promise.allSettled([
        authenticatedFetch("/api/jobs/"),
        authenticatedFetch("/api/applications/"),
        authenticatedFetch("/api/org/candidates/"),
      ]);
      const errors: string[] = [];
      if (jobsResult.status === "fulfilled" && jobsResult.value.ok) {
        const jobsData: unknown = await jobsResult.value.json();
        const list = Array.isArray(jobsData)
          ? jobsData
          : typeof jobsData === "object" && jobsData !== null && "results" in jobsData && Array.isArray(jobsData.results)
            ? jobsData.results
            : null;
        if (list) {
          setJobs(list as JobOpening[]);
        } else {
          errors.push("Jobs response had an unexpected format.");
        }
      } else {
        errors.push(jobsResult.status === "rejected" ? "Could not load jobs." : `Could not load jobs (${jobsResult.value.status}).`);
      }

      let loadedApplications: CandidateApplication[] = [];
      if (applicationsResult.status === "fulfilled" && applicationsResult.value.ok) {
        const applicationsData: unknown = await applicationsResult.value.json();
        const list = Array.isArray(applicationsData)
          ? applicationsData
          : typeof applicationsData === "object" && applicationsData !== null && "results" in applicationsData && Array.isArray(applicationsData.results)
            ? applicationsData.results
            : null;
        if (list) {
          loadedApplications = list as CandidateApplication[];
          setCandidates(loadedApplications);
        } else {
          errors.push("Applications response had an unexpected format.");
        }
      } else {
        errors.push(
          applicationsResult.status === "rejected"
            ? "Could not load applications."
            : `Could not load applications (${applicationsResult.value.status}).`
        );
      }

      let orgProfiles: CandidateProfile[] = [];
      if (profilesResult.status === "fulfilled" && profilesResult.value.ok) {
        const profilesData: unknown = await profilesResult.value.json();
        const list = Array.isArray(profilesData)
          ? profilesData
          : typeof profilesData === "object" && profilesData !== null && "results" in profilesData && Array.isArray(profilesData.results)
            ? profilesData.results
            : null;
        if (list) {
          orgProfiles = list as CandidateProfile[];
        } else {
          errors.push("Candidate directory response had an unexpected format.");
        }
      }

      // Include unique candidates from submitted CandidateApplications using their account email
      // so distinct candidate accounts always appear with the email they used to apply.
      const seenEmails = new Set(
        orgProfiles.map((p) => (p.email || "").trim().toLowerCase()).filter(Boolean)
      );
      const derivedFromApps: CandidateProfile[] = [];
      for (const app of loadedApplications) {
        const displayEmail = (app.accountEmail || app.email || "").trim();
        const emailKey = displayEmail.toLowerCase();
        if (emailKey && seenEmails.has(emailKey)) continue;
        if (emailKey) seenEmails.add(emailKey);
        derivedFromApps.push({
          id: app.id,
          name: app.name,
          email: displayEmail,
          phone: app.phone || "",
          location: app.location || "",
          resume: app.resumeDownloadUrl || undefined,
          parsedData: {
            experience: app.experience || "",
            careerLevel: app.careerLevel || "",
          },
          created_at: app.appliedDate || new Date().toISOString(),
        });
      }
      setCandidateProfiles([...orgProfiles, ...derivedFromApps]);

      if (errors.length) {
        setPageError(errors.join(" "));
      }
    } catch {
      setPageError("Could not load recruiter data. Please try again.");
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  const stats = useMemo(() => ({
    totalJobs: jobs.length,
    activeJobs: jobs.filter((job) => (job.expiryStatus || "").toLowerCase() === "active").length,
    totalCandidates: new Set(candidates.map((candidate) => candidate.email.toLowerCase())).size,
    totalApplications: candidates.length,
    averageMatchScore: candidates.length
      ? Math.round(candidates.reduce((sum, candidate) => sum + (candidate.matchScore ?? 0), 0) / candidates.length)
      : 0,
  }), [jobs, candidates]);
  const genderSlices = useMemo(() => getDisclosureSlices(candidates, "sex", [
    { values: ["male"], label: "Male", color: "#3498db" },
    { values: ["female"], label: "Female", color: "#2ecc71" },
    { values: ["self_desc"], label: "Self described", color: "#f39c12" },
    { values: ["pnts"], label: "Prefer not to say", color: "#e74c3c" },
  ]), [candidates]);
  const ethnicitySlices = useMemo(() => getDisclosureSlices(candidates, "ethnicityGroup", [
    { values: ["asian"], label: "Asian", color: "#3498db" },
    { values: ["black"], label: "Black", color: "#48c9b0" },
    { values: ["white"], label: "White", color: "#e74c3c" },
    { values: ["mixed"], label: "Mixed", color: "#f39c12" },
    { values: ["another"], label: "Another group", color: "#9b59b6" },
    { values: ["pnts"], label: "Prefer not to say", color: "#5dade2" },
  ]), [candidates]);
  const disabilitySlices = useMemo(() => getDisclosureSlices(candidates, "disability", [
    { values: ["yes"], label: "Yes", color: "#3498db" },
    { values: ["no"], label: "No", color: "#27ae60" },
    { values: ["pnts"], label: "Prefer not to say", color: "#e67e22" },
  ]), [candidates]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  async function handleCreateJob(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      company: newCompanyName.trim(),
      companyLogoBg: "bg-[#0B6E6E]",
      title: newJobTitle.trim(),
      location: newLocation.trim(),
      department: newDepartment.trim(),
      employmentType: newEmploymentType,
      workMode: newWorkMode,
      experience: newExperience,
      expiryStatus: "Active" as const,
      expiryDate: newExpiryDate,
      interviewDuration: `${newInterviewDuration} Mins`,
      description: newJobDescription.trim(),
      responsibilities: [],
      requiredQualifications: [],
      technicalSkills: newSkillsText.split(",").map((skill) => skill.trim()).filter(Boolean),
      interviewQuestions: newInterviewQuestionsText.split("\n").map((question) => question.trim()).filter(Boolean),
      preferredQualifications: [],
      benefits: []
    };

    setFormError("");
    setIsSubmitting(true);
    try {
      const res = await authenticatedFetch("/api/jobs/", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        setFormError(`Job could not be published (${res.status}). Please check the details and try again.`);
        return;
      }
      const createdJob: JobOpening = await res.json();
      setJobs((prev) => [createdJob, ...prev]);
      setIsCreateJobOpen(false);
      setNewJobTitle("");
      setNewCompanyName("");
      setNewDepartment("");
      setNewLocation("");
      setNewExpiryDate("");
      setNewSkillsText("");
      setNewInterviewQuestionsText("");
      setNewJobDescription("");
    } catch {
      setFormError("Job could not be published because the server is unreachable.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleScheduleInterview(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCandidate) return;

    setFormError("");
    setScheduleSuccessMsg("");
    setIsSubmitting(true);
    try {
      const parsedSchedule = scheduleDateTime ? new Date(scheduleDateTime) : null;
      const isoScheduleDate =
        parsedSchedule && !Number.isNaN(parsedSchedule.getTime())
          ? parsedSchedule.toISOString()
          : scheduleDateTime;
      const res = await authenticatedFetch(`/api/applications/${selectedCandidate.id}/schedule/`, {
        method: "POST",
        body: JSON.stringify({
          scheduled_date: isoScheduleDate,
          language: scheduleLanguage
        })
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        const errDetail = errBody?.error || errBody?.detail || "";
        setFormError(
          errDetail
            ? `${errDetail} (${res.status})`
            : `Interview could not be scheduled (${res.status}). Please try again.`
        );
        return;
      }
      const responseData: { application?: CandidateApplication } = await res.json();
      const updatedApplication = responseData.application;
      if (!updatedApplication) {
        setFormError("Interview was scheduled, but the server did not return the updated application.");
        return;
      }
      setCandidates((prev) => prev.map((candidate) =>
        candidate.id === updatedApplication.id ? updatedApplication : candidate
      ));
      setSelectedCandidate(updatedApplication);
      setScheduleSuccessMsg("Interview scheduled.");
      setIsConductAnywayOpen(false);
    } catch {
      setFormError("Interview could not be scheduled because the server is unreachable.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleInterviewDecision(application: CandidateApplication, decision: "approve" | "decline") {
    setPageError("");
    setIsSubmitting(true);
    try {
      const response = await authenticatedFetch(
        `/api/applications/${application.id}/${decision}-interview/`,
        { method: "POST" }
      );
      if (!response.ok) {
        setPageError(`Interview could not be ${decision === "approve" ? "approved" : "declined"} (${response.status}).`);
        return;
      }
      const responseData: { application?: CandidateApplication } = await response.json();
      const updatedApplication = responseData.application;
      if (!updatedApplication) {
        setPageError("The server did not return the updated application.");
        return;
      }
      setCandidates((prev) => prev.map((candidate) =>
        candidate.id === application.id ? updatedApplication : candidate
      ));
      setSelectedCandidate((current) =>
        current?.id === application.id ? updatedApplication : current
      );
      if (decision === "approve") {
        setSelectedCandidate(updatedApplication);
        setScheduleDateTime(toLocalDateTimeValue(new Date(Date.now() + 24 * 60 * 60 * 1000)));
        setScheduleLanguage(updatedApplication.interviewLanguage || "English");
        setScheduleSuccessMsg("");
        setFormError("");
        setIsConductAnywayOpen(true);
      }
    } catch {
      setPageError("The interview decision could not be saved because the server is unreachable.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function saveJobEdits(e: React.FormEvent) {
    e.preventDefault();
    if (!jobEditDraft) return;
    setFormError("");
    setIsSubmitting(true);
    try {
      const response = await authenticatedFetch(`/api/jobs/${jobEditDraft.id}/`, {
        method: "PATCH",
        body: JSON.stringify(jobEditDraft),
      });
      if (!response.ok) {
        setFormError(`Job changes could not be saved (${response.status}).`);
        return;
      }
      const updatedJob: JobOpening = await response.json();
      setJobs((prev) => prev.map((job) => job.id === updatedJob.id ? updatedJob : job));
      setSelectedJob(updatedJob);
      setJobEditDraft(null);
      setIsEditingJob(false);
    } catch {
      setFormError("Job changes could not be saved because the server is unreachable.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleAddCandidateProfile(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("name", newProfileName.trim());
      formData.append("email", newProfileEmail.trim());
      formData.append("phone", newProfilePhone.trim());
      formData.append("location", newProfileLocation.trim());
      if (newProfileResume) formData.append("resume", newProfileResume);
      const response = await authenticatedFetch("/api/org/candidates/", {
        method: "POST",
        body: formData,
      });
      if (!response.ok) {
        setFormError(`Candidate profile could not be saved (${response.status}).`);
        return;
      }
      const profile: CandidateProfile = await response.json();
      setCandidateProfiles((previous) => [profile, ...previous]);
      setIsAddCandidateOpen(false);
      setNewProfileName("");
      setNewProfileEmail("");
      setNewProfilePhone("");
      setNewProfileLocation("");
      setNewProfileResume(null);
    } catch {
      setFormError("Candidate profile could not be saved because the server is unreachable.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const filteredJobs = jobs.filter((j) => {
    const search = jobSearch.toLowerCase();
    const matchesSearch = j.title.toLowerCase().includes(search) || j.company.toLowerCase().includes(search);
    const matchesMode = jobModeFilter === "All" || j.workMode === jobModeFilter;
    const matchesType = jobTypeFilter === "All" || j.employmentType === jobTypeFilter;
    const matchesExperience = jobExperienceFilter === "All" || j.experience === jobExperienceFilter;
    const matchesExpiry = jobExpiryFilter === "All" || j.expiryStatus === jobExpiryFilter;
    return matchesSearch && matchesMode && matchesType && matchesExperience && matchesExpiry;
  });

  const pendingApplications = candidates.filter((candidate) =>
    !candidate.recruiterApprovedInterview &&
    (candidate.matchScore ?? 0) > 50 &&
    !["Not Eligible", "Interview Declined", "Rejected", "Interview Completed", "Interview In Progress"].includes(candidate.status || "")
  );
  const filteredCandidates = candidates.filter((candidate) => {
    const search = candidateSearch.toLowerCase();
    const matchesSearch = [candidate.name, candidate.email, candidate.appliedJobTitle, candidate.company]
      .some((value) => (value || "").toLowerCase().includes(search));
    const matchesStatus = candidateStatusFilter === "All" || candidate.status === candidateStatusFilter;
    const matchesRecommendation = candidateRecommendationFilter === "All" ||
      candidate.recommendation === candidateRecommendationFilter;
    return matchesSearch && matchesStatus && matchesRecommendation;
  });
  const filteredProfiles = candidateProfiles.filter((profile) =>
    [profile.name, profile.email, profile.phone, profile.location]
      .some((value) => (value || "").toLowerCase().includes(profileSearch.toLowerCase()))
  );
  const jobAnalyticsApplications = selectedJobAnalyticsJob
    ? candidates.filter((candidate) => candidate.appliedJobId === selectedJobAnalyticsJob.id)
    : [];
  const jobRecommendationCounts = {
    rejected: jobAnalyticsApplications.filter((candidate) => {
      const status = (candidate.status || "").toLowerCase();
      const recommendation = (candidate.recommendation || "").toLowerCase();
      return ["rejected", "interview declined"].includes(status) || recommendation.includes("not recommended");
    }).length,
    conditional: jobAnalyticsApplications.filter((candidate) =>
      (candidate.recommendation || "").toLowerCase().includes("conditional")
    ).length,
    recommended: jobAnalyticsApplications.filter((candidate) => {
      const recommendation = (candidate.recommendation || "").toLowerCase();
      return recommendation.includes("recommend") && !recommendation.includes("not") &&
        !recommendation.includes("strongly") && !recommendation.includes("highly");
    }).length,
    stronglyRecommended: jobAnalyticsApplications.filter((candidate) => {
      const recommendation = (candidate.recommendation || "").toLowerCase();
      return recommendation.includes("strongly") || recommendation.includes("highly recommended");
    }).length,
  };

  function downloadTranscript(candidate: CandidateApplication) {
    const lines = (candidate.transcript || []).map((message) => {
      const speaker = message.speaker || (message.sender === "ai" ? "Interviewer" : "Candidate");
      return `[${message.time || ""}] ${speaker}: ${message.text || ""}`;
    });
    if (!lines.length) return;
    const blob = new Blob([lines.join("\n\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${candidate.name.replace(/[^a-z0-9-_]/gi, "_")}-interview-transcript.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function copyJobLink(job: JobOpening) {
    const url = `${window.location.origin}/candidate/jobs/${encodeURIComponent(job.id)}`;
    setJobLinkError("");
    try {
      await navigator.clipboard.writeText(url);
      setCopiedJobId(job.id);
      window.setTimeout(() => {
        setCopiedJobId((current) => current === job.id ? null : current);
      }, 2000);
    } catch {
      setJobLinkError("Could not copy the job link. Check browser clipboard permissions.");
    }
  }

  function downloadJobApplications(job: JobOpening) {
    const headers = [
      "Job title",
      "Company",
      "Candidate",
      "Email",
      "Phone",
      "Location",
      "Applied",
      "Match score",
      "Skills match",
      "Experience match",
      "Education match",
      "Interview score",
      "Recommendation",
      "Eligibility",
      "Status",
      "Skills matched",
      "Skills missing",
      "Structured profile",
      "Interview feedback",
      "Transcript",
      "Resume filename",
    ];
    const rows = jobAnalyticsApplications.map((candidate) => [
      job.title,
      job.company,
      candidate.name,
      candidate.email,
      candidate.phone,
      candidate.location,
      candidate.appliedDate,
      candidate.matchScore,
      candidate.skillsMatchScore,
      candidate.experienceMatchScore,
      candidate.educationMatchScore,
      candidate.overallScore,
      candidate.recommendation,
      candidate.eligibility,
      candidate.status,
      candidate.skillsMatched,
      candidate.skillsMissing,
      candidate.parsedData,
      candidate.aiFeedback,
      candidate.transcript,
      candidate.resumeFileName,
    ]);
    const csv = [headers, ...rows].map((row) => row.map((value) => {
      const text = value == null
        ? ""
        : typeof value === "string" || typeof value === "number"
          ? String(value)
          : JSON.stringify(value);
      const safeText = /^[\t\r ]*[=+\-@]/.test(text) ? `'${text}` : text;
      return `"${safeText.replace(/"/g, '""')}"`;
    }).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${job.title.replace(/[^a-z0-9-_]/gi, "_")}-applications.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return (
    <AuthGuard requiredRole="recruiter">
      <div className="min-h-screen bg-[#f3f4f8] dark:bg-slate-900 text-slate-800 dark:text-slate-100 flex font-sans antialiased selection:bg-[#0d6efd] selection:text-white">
        {mobileSidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/45 backdrop-blur-xs lg:hidden"
            onClick={() => setMobileSidebarOpen(false)}
          />
        )}

        {/* ── Left Sidebar Navigation (Matching Executive bRd Theme with Pin/Collapse) ── */}
        <aside
          onMouseEnter={() => {
            if (!isPinned) setIsHovered(true);
          }}
          onMouseLeave={() => {
            if (!isPinned) setIsHovered(false);
          }}
          className={`${
            isExpanded || mobileSidebarOpen ? "w-64" : "w-16"
          } fixed inset-y-0 left-0 z-50 lg:static bg-[#234E4B] text-[#F3ECE9] border-r border-[#1B3D3B] flex flex-col shrink-0 shadow-xs transition-all duration-300 ease-in-out ${
            mobileSidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          }`}
        >
          {/* Logo & Brand Header */}
          <div className={`h-16 flex items-center border-b border-[#1B3D3B] ${isExpanded ? "px-5 justify-between" : "px-3 justify-center"}`}>
            <div className="flex items-center gap-3">
              <SmartHireLogo
                variant={isExpanded ? "full" : "icon"}
                theme="dark"
                size="sm"
                subtitle={isExpanded ? "Recruiter Portal" : undefined}
              />
            </div>

            {/* Toggle Circle: Shows when expanded. If pinned: circle with dot. If hovered: hollow circle to pin. */}
            {isExpanded && (
              <button
                type="button"
                onClick={togglePin}
                title={isPinned ? "Unpin sidebar (auto-collapse)" : "Pin sidebar"}
                className="hidden lg:flex items-center justify-center w-7 h-7 text-[#F3ECE9]/70 hover:text-white rounded-full hover:bg-[#1B3D3B] transition cursor-pointer"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="8" />
                  {isPinned && <circle cx="12" cy="12" r="2.5" fill="currentColor" />}
                </svg>
              </button>
            )}
          </div>

          {/* Navigation Links */}
          <div className="p-3 flex-1 space-y-1.5 overflow-y-auto overflow-x-hidden">
            {isExpanded && (
              <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-[#F3ECE9]/60">
                Recruiter Workspace
              </div>
            )}

            {/* Tab 1: Dashboard */}
            <button
              onClick={() => setActiveTab("dashboard")}
              title="Dashboard"
              className={`w-full flex items-center rounded-lg text-xs font-semibold transition cursor-pointer text-left ${
                isExpanded ? "gap-3 px-3.5 py-3" : "justify-center p-2.5 w-10 h-10 mx-auto"
              } ${
                activeTab === "dashboard"
                  ? "bg-[#F3ECE9]/15 text-white border-l-[3px] border-[#EC6745] [&_svg]:text-[#EC6745]"
                  : "text-[#F3ECE9]/85 hover:bg-[#1B3D3B] hover:text-white"
              }`}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                <rect x="3" y="3" width="7" height="9" rx="1" />
                <rect x="14" y="3" width="7" height="5" rx="1" />
                <rect x="14" y="12" width="7" height="9" rx="1" />
                <rect x="3" y="16" width="7" height="5" rx="1" />
              </svg>
              {isExpanded && <span>Dashboard</span>}
            </button>

            {/* Tab 2: Job Openings */}
            <button
              onClick={() => setActiveTab("jobs")}
              title="Job Openings"
              className={`w-full flex items-center rounded-lg text-xs font-semibold transition cursor-pointer text-left ${
                isExpanded ? "justify-between px-3.5 py-3" : "justify-center p-2.5 w-10 h-10 mx-auto"
              } ${
                activeTab === "jobs"
                  ? "bg-[#F3ECE9]/15 text-white border-l-[3px] border-[#EC6745] [&_svg]:text-[#EC6745]"
                  : "text-[#F3ECE9]/85 hover:bg-[#1B3D3B] hover:text-white"
              }`}
            >
              <div className="flex items-center gap-3">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                  <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                  <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                </svg>
                {isExpanded && <span>Job Openings</span>}
              </div>
            </button>

            {/* Tab 3: Candidate Directory */}
            <button
              onClick={() => setActiveTab("candidates")}
              title="Candidates"
              className={`w-full flex items-center rounded-lg text-xs font-semibold transition cursor-pointer text-left ${
                isExpanded ? "justify-between px-3.5 py-3" : "justify-center p-2.5 w-10 h-10 mx-auto"
              } ${
                activeTab === "candidates"
                  ? "bg-[#F3ECE9]/15 text-white border-l-[3px] border-[#EC6745] [&_svg]:text-[#EC6745]"
                  : "text-[#F3ECE9]/85 hover:bg-[#1B3D3B] hover:text-white"
              }`}
            >
              <div className="flex items-center gap-3">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                  <circle cx="9" cy="7" r="4" />
                  <path d="M2 21v-2a7 7 0 0 1 14 0v2" />
                  <path d="M19 8v6m3-3h-6" />
                </svg>
                {isExpanded && <span>Candidates</span>}
              </div>
            </button>

            {/* Tab 4: Candidate Applications */}
            <button
              onClick={() => {
                setSelectedCandidate(null);
                setActiveTab("applications");
              }}
              title="Candidate Applications"
              className={`w-full flex items-center rounded-lg text-xs font-semibold transition cursor-pointer text-left ${
                isExpanded ? "justify-between px-3.5 py-3" : "justify-center p-2.5 w-10 h-10 mx-auto"
              } ${
                activeTab === "applications"
                  ? "bg-[#F3ECE9]/15 text-white border-l-[3px] border-[#EC6745] [&_svg]:text-[#EC6745]"
                  : "text-[#F3ECE9]/85 hover:bg-[#1B3D3B] hover:text-white"
              }`}
            >
              <div className="flex items-center gap-3">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
                {isExpanded && <span>Candidate Applications</span>}
              </div>
            </button>
          </div>
        </aside>

        {/* ── Main Viewport Content ── */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Navbar */}
          <header className="h-16 bg-white dark:bg-slate-800 border-b border-[#e8ecf2] dark:border-slate-700 px-4 sm:px-6 lg:px-8 flex items-center justify-between sticky top-0 z-20 shadow-xs">
            <div className="flex items-center gap-2.5 sm:gap-3">
              {/* Mobile Sidebar Drawer Toggle */}
              <button
                type="button"
                onClick={() => setMobileSidebarOpen((prev) => !prev)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </svg>
              </button>
              {/* Theme Switcher Dropdown (Left side, matching Candidate & Admin panels) */}
              <div ref={themeMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setThemeMenuOpen((prev) => !prev)}
                  title="Appearance theme"
                  aria-label="Toggle appearance theme"
                  className="p-2 rounded-full border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/60 text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
                >
                  {appliedDark ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                    </svg>
                  ) : themeMode === "light" ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="12" r="5" />
                      <line x1="12" y1="1" x2="12" y2="3" />
                      <line x1="12" y1="21" x2="12" y2="23" />
                      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                      <line x1="1" y1="12" x2="3" y2="12" />
                      <line x1="21" y1="12" x2="23" y2="12" />
                      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                    </svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect width="20" height="14" x="2" y="3" rx="2" />
                      <line x1="8" y1="21" x2="16" y2="21" />
                      <line x1="12" y1="17" x2="12" y2="21" />
                    </svg>
                  )}
                </button>

                {themeMenuOpen && (
                  <div className="absolute left-0 mt-2 w-40 rounded-2xl bg-white dark:bg-slate-800 shadow-xl border border-slate-100 dark:border-slate-700 p-1.5 z-50">
                    <button
                      type="button"
                      onClick={() => handleSelectTheme("light")}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        themeMode === "light"
                          ? "bg-sky-50 dark:bg-sky-950/60 text-[#0284c7]"
                          : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60"
                      }`}
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                        <circle cx="12" cy="12" r="5" />
                        <line x1="12" y1="1" x2="12" y2="3" />
                        <line x1="12" y1="21" x2="12" y2="23" />
                        <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                        <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                        <line x1="1" y1="12" x2="3" y2="12" />
                        <line x1="21" y1="12" x2="23" y2="12" />
                        <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                        <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                      </svg>
                      <span>Light</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectTheme("dark")}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        themeMode === "dark"
                          ? "bg-sky-50 dark:bg-sky-950/60 text-[#0284c7]"
                          : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60"
                      }`}
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                      </svg>
                      <span>Dark</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectTheme("system")}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        themeMode === "system"
                          ? "bg-sky-50 dark:bg-sky-950/60 text-[#0284c7]"
                          : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60"
                      }`}
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                        <rect width="20" height="14" x="2" y="3" rx="2" />
                        <line x1="8" y1="21" x2="16" y2="21" />
                        <line x1="12" y1="17" x2="12" y2="21" />
                      </svg>
                      <span>System</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 px-3 py-1.5 rounded-full text-xs">
                <span className="font-bold text-slate-800 dark:text-slate-100">Recruitment</span>
              </div>
            </div>
          </header>

          {/* Main Body */}
          <main className="flex-1 p-5 sm:p-7 max-w-7xl w-full mx-auto">
          {pageError && (
            <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {pageError}
            </div>
          )}
          {/* ============================================================== */}
          {/* VIEW 1: COMPLETE AI RECRUITMENT DASHBOARD (Exact Match)        */}
          {/* ============================================================== */}
          {activeTab === "dashboard" && (
            <div className="space-y-6 pb-20 font-sans selection:bg-[#0d6efd] selection:text-white">
              {/* ── Executive Header & Toolbar ── */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-1">
                <div>
                  {/* Breadcrumb kicker */}
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 mb-1">
                    <span>Recruiter</span>
                    <span>/</span>
                    <span>Recruitment Analytics</span>
                    <span>/</span>
                    <span className="text-[#0d6efd] font-bold">Dashboard</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-[#2b4970] dark:text-slate-100 tracking-tight">
                      Recruiter Dashboard
                    </h1>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                    A clear overview of open roles, candidate decisions, and interview progress.
                  </p>
                </div>

                {/* Action Toolbar */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsCreateJobOpen(true)}
                    className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-[#0d6efd] hover:bg-blue-700 rounded-xl transition shadow-xs cursor-pointer active:scale-95"
                  >
                    <span>+</span>
                    <span>Create Job</span>
                  </button>

                  {/* Refresh Button */}
                  <button
                    type="button"
                    onClick={() => void loadData()}
                    className="flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl transition shadow-xs cursor-pointer active:scale-95"
                    title="Refresh dashboard metrics"
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      className={isRefreshing ? "animate-spin text-blue-600" : ""}
                    >
                      <path d="M23 4v6h-6" />
                      <path d="M1 20v-6h6" />
                      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
                    </svg>
                    <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
                  </button>

                  {/* Real-time Indicator Pill with Radar Pulse */}
                  <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-emerald-300 dark:border-emerald-800/80 bg-[#eefaf2] dark:bg-emerald-950/40 text-[#27ae60] dark:text-emerald-400 font-bold text-xs shadow-xs">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                    </span>
                    <span>Database-backed</span>
                  </div>
                </div>
              </div>

              {/* ── 4 Main Stat Cards (Image 3) ── */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                <StatCard
                  label="Total Jobs"
                  value={stats.totalJobs}
                  accentColor="#0B6E6E"
                  bgLight="#E6F4F3"
                  badgeText="All listings"
                  featured
                  icon={
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="2" y="7" width="20" height="14" rx="2" />
                      <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                    </svg>
                  }
                />

                <StatCard
                  label="Active Jobs"
                  value={stats.activeJobs}
                  accentColor="#16A34A"
                  bgLight="#DCFCE7"
                  badgeText="Currently active"
                  icon={
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="2" y="7" width="20" height="14" rx="2" />
                      <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                    </svg>
                  }
                />

                <StatCard
                  label="Total Candidates"
                  value={stats.totalCandidates}
                  accentColor="#D97706"
                  bgLight="#FEF3C7"
                  badgeText="Unique applicants"
                  icon={
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                    </svg>
                  }
                />

                <StatCard
                  label="Total Applications"
                  value={stats.totalApplications}
                  accentColor="#0B6E6E"
                  bgLight="#E6F4F3"
                  badgeText="Submitted applications"
                  icon={
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                      <rect x="8" y="2" width="8" height="4" rx="1" />
                    </svg>
                  }
                />
              </div>

              {/* ── Middle Row: Candidate Recommendations & Demographics (Image 3) ── */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Left Column: Candidate Recommendations (7 cols) */}
                <div className="lg:col-span-7 flex flex-col">
                  <CandidateRecommendationsCard applications={candidates} />
                </div>

                {/* Right Column: Age Distribution (5 cols) */}
                <div className="lg:col-span-5 flex flex-col justify-between">
                  <AgeDistributionChart applications={candidates} />
                </div>
              </div>

              {/* ── Recruitment Performance & Talent Insights ── */}
              <div className="space-y-4 pt-4">
                <div className="flex items-center justify-between border-b border-[#E5DCD6] dark:border-slate-800 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-6 bg-[#234E4B] rounded-full" />
                    <div>
                      <h2 className="text-lg sm:text-xl font-bold text-[#234E4B] dark:text-slate-100">
                        Recruitment Performance &amp; Talent Insights
                      </h2>
                      <p className="text-xs text-[#5A827F] dark:text-slate-400">
                        Top hiring roles, in-demand skills, candidate quality &amp; live pipeline velocity
                      </p>
                    </div>
                  </div>
                  <span className="bg-[#E6F4F3] text-[#0B6E6E] dark:bg-teal-950/40 dark:text-teal-300 text-[11px] px-3 py-1 rounded-full font-bold">
                    Live Pipeline Data
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
                  {/* Card 1: Top Hiring Roles */}
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] dark:border-slate-700 dark:bg-slate-800 shadow-sm overflow-hidden flex flex-col justify-between h-full">
                    <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#E6F4F3] dark:bg-teal-900/30 flex items-center justify-center text-[#0B6E6E] dark:text-teal-300">
                          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <rect x="2" y="7" width="20" height="14" rx="2" />
                            <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                          </svg>
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-[#234E4B] dark:text-slate-100">Top Hiring Roles</h3>
                          <p className="text-[11px] text-[#5A827F]">By Applicant Volume</p>
                        </div>
                      </div>
                      <span className="bg-[#E6F4F3] text-[#0B6E6E] dark:bg-teal-950/40 dark:text-teal-300 text-[10px] px-2.5 py-0.5 rounded-full font-bold">
                        Roles
                      </span>
                    </div>

                    <div className="p-5 space-y-3.5 flex-1">
                      {(() => {
                        const jobRows = jobs
                          .map((j) => {
                            const apps = candidates.filter((c) => c.appliedJobId === j.id);
                            const avg = apps.length
                              ? Math.round(apps.reduce((s, c) => s + (c.matchScore ?? 0), 0) / apps.length)
                              : 0;
                            return { job: j, count: apps.length, avg };
                          })
                          .sort((a, b) => b.count - a.count || b.avg - a.avg)
                          .slice(0, 4);
                        const maxCount = Math.max(1, ...jobRows.map((r) => r.count));
                        return jobRows.length > 0 ? (
                          jobRows.map(({ job, count, avg }) => (
                            <button
                              key={job.id}
                              type="button"
                              onClick={() => {
                                setActiveTab("jobs");
                                setSelectedJobAnalyticsJob(job);
                              }}
                              className="w-full text-left group cursor-pointer"
                            >
                              <div className="flex items-center justify-between text-xs mb-1">
                                <span className="font-bold text-[#234E4B] dark:text-slate-200 group-hover:text-[#EC6745] transition truncate pr-2">
                                  {job.title}
                                </span>
                                <span className="text-[11px] font-semibold text-[#5A827F] shrink-0 tabular-nums">
                                  {count} app{count === 1 ? "" : "s"} · {avg}% avg
                                </span>
                              </div>
                              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-[#234E4B] to-[#0E8A85] transition-all"
                                  style={{ width: `${Math.max(8, Math.round((count / maxCount) * 100))}%` }}
                                />
                              </div>
                            </button>
                          ))
                        ) : (
                          <p className="text-center text-xs text-slate-500 py-4">No active job openings yet.</p>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Card 2: Overall Candidate Quality */}
                  {(() => {
                    const perfScores = candidates.map((c) => getOverallPerformanceScore(c, scoringWeights).score);
                    const compositeAvg = perfScores.length
                      ? Math.round(perfScores.reduce((s, n) => s + n, 0) / perfScores.length)
                      : 0;
                    const completedApps = candidates.filter((c) => getOverallPerformanceScore(c, scoringWeights).hasInterview);
                    const avgInterview = completedApps.length
                      ? Math.round(completedApps.reduce((s, c) => s + (c.overallScore ?? 0), 0) / completedApps.length)
                      : 0;
                    return (
                      <div className="bg-white rounded-2xl border border-[#E2E8F0] dark:border-slate-700 dark:bg-slate-800 shadow-sm overflow-hidden flex flex-col justify-between h-full">
                        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-900/30 flex items-center justify-center text-amber-500">
                              <svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24">
                                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                              </svg>
                            </div>
                            <div>
                              <h3 className="text-sm font-bold text-[#234E4B] dark:text-slate-100">Overall Candidate Quality</h3>
                              <p className="text-[11px] text-[#5A827F]">
                                {scoringWeights.resume_weight}% Resume Match + {scoringWeights.interview_weight}% Interview
                              </p>
                            </div>
                          </div>
                          <span className="bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 text-[10px] px-2.5 py-0.5 rounded-full font-bold">
                            {compositeAvg}% overall
                          </span>
                        </div>

                        <div className="p-5 flex-1 flex flex-col items-center justify-center text-center">
                          <div className="relative w-40 h-40 flex items-center justify-center my-1">
                            <svg width="160" height="160" viewBox="0 0 176 176" className="rotate-[-90deg]">
                              <circle cx="88" cy="88" r="62" fill="none" stroke="#eef2f6" strokeWidth="18" className="dark:stroke-slate-700" />
                              <circle
                                cx="88"
                                cy="88"
                                r="62"
                                fill="none"
                                stroke="#0B6E6E"
                                strokeWidth="18"
                                strokeLinecap="round"
                                strokeDasharray={`${(compositeAvg / 100) * (2 * Math.PI * 62)} ${2 * Math.PI * 62}`}
                              />
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center">
                              <span className="text-4xl font-extrabold text-[#234E4B] dark:text-white tracking-tight">{compositeAvg}</span>
                              <span className="text-[10px] font-bold text-[#5A827F] uppercase tracking-widest mt-0.5">Overall Index</span>
                            </div>
                          </div>

                          <div className="mt-2 flex items-center gap-3 text-[11px] font-semibold text-[#5A827F] dark:text-slate-400">
                            <span>Resume Avg: <strong className="text-[#234E4B] dark:text-white">{stats.averageMatchScore}%</strong></span>
                            <span>·</span>
                            <span>Interview Avg: <strong className="text-[#0B6E6E] dark:text-teal-300">{avgInterview}/100</strong></span>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Card 3: Key Hiring Metrics */}
                  <KeyHiringMetricsCard applications={candidates} jobs={jobs} />

                  {/* Card 4: In-Demand Technical Skills */}
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] dark:border-slate-700 dark:bg-slate-800 shadow-sm overflow-hidden flex flex-col justify-between h-full">
                    <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#FFF5F2] dark:bg-rose-950/30 flex items-center justify-center text-[#EC6745]">
                          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <polyline points="16 18 22 12 16 6" />
                            <polyline points="8 6 2 12 8 18" />
                          </svg>
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-[#234E4B] dark:text-slate-100">In-Demand Skills</h3>
                          <p className="text-[11px] text-[#5A827F]">Most Requested Across Jobs</p>
                        </div>
                      </div>
                      <span className="bg-[#FFF5F2] text-[#EC6745] dark:bg-rose-950/40 dark:text-rose-300 text-[10px] px-2.5 py-0.5 rounded-full font-bold">
                        Skills
                      </span>
                    </div>

                    <div className="p-5 flex-1 flex items-start">
                      {(() => {
                        const freq = new Map<string, number>();
                        jobs.forEach((j) => {
                          (j.technicalSkills || []).forEach((sk) => {
                            const clean = sk.trim();
                            if (clean) freq.set(clean, (freq.get(clean) || 0) + 1);
                          });
                        });
                        const topSkills = Array.from(freq.entries())
                          .sort((a, b) => b[1] - a[1])
                          .slice(0, 8);
                        return topSkills.length > 0 ? (
                          <div className="flex flex-wrap gap-2">
                            {topSkills.map(([skill, count]) => (
                              <span
                                key={skill}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD0CB] dark:border-slate-700 bg-[#FAF6F4] dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-[#234E4B] dark:text-slate-200"
                              >
                                <span>{skill}</span>
                                <span className="rounded-md bg-[#234E4B] text-white px-1.5 py-0.5 text-[10px] font-bold">
                                  {count}
                                </span>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-center text-xs text-slate-500 py-4 w-full">Add skills to jobs to track skill demand.</p>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Card 5: Top Scoring Candidates */}
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] dark:border-slate-700 dark:bg-slate-800 shadow-sm overflow-hidden flex flex-col justify-between h-full">
                    <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600">
                          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                            <circle cx="8.5" cy="7" r="4" />
                            <polyline points="17 11 19 13 23 9" />
                          </svg>
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-[#234E4B] dark:text-slate-100">Top Scoring Candidates</h3>
                          <p className="text-[11px] text-[#5A827F]">Overall Performance (Match + Interview)</p>
                        </div>
                      </div>
                      <span className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 text-[10px] px-2.5 py-0.5 rounded-full font-bold">
                        Top Ranked
                      </span>
                    </div>

                    <div className="p-4 space-y-2.5 flex-1">
                      {candidates.length > 0 ? (
                        [...candidates]
                          .sort((a, b) => getOverallPerformanceScore(b, scoringWeights).score - getOverallPerformanceScore(a, scoringWeights).score)
                          .slice(0, 3)
                          .map((cand) => {
                            const { score: overallPerf, hasInterview } = getOverallPerformanceScore(cand, scoringWeights);
                            return (
                              <button
                                key={cand.id}
                                type="button"
                                onClick={() => {
                                  setCandidateDetailTab("analysis");
                                  setSelectedCandidate(cand);
                                  setActiveTab("applications");
                                }}
                                className="w-full flex items-center justify-between gap-3 rounded-xl border border-[#EAE0DC] dark:border-slate-700 bg-[#FAF6F4]/70 dark:bg-slate-900/50 px-3 py-2.5 hover:border-[#234E4B] transition text-left cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-[#234E4B] dark:text-white truncate">{cand.name}</p>
                                  <p className="text-[11px] text-[#5A827F] truncate">
                                    {cand.appliedJobTitle} · Match {cand.matchScore ?? 0}%
                                    {hasInterview ? ` · Interview ${cand.overallScore ?? 0}/100` : " · Pending Interview"}
                                  </p>
                                </div>
                                <span
                                  className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-extrabold tabular-nums ${
                                    overallPerf >= 80
                                      ? "bg-[#D1FAE5] text-[#065F46]"
                                      : overallPerf > 50
                                      ? "bg-[#FEF3C7] text-[#92400E]"
                                      : "bg-[#FEE2E2] text-[#991B1B]"
                                  }`}
                                >
                                  {overallPerf}%
                                </span>
                              </button>
                            );
                          })
                      ) : (
                        <p className="text-center text-xs text-slate-500 py-4">No candidate applications yet.</p>
                      )}
                    </div>
                  </div>

                  {/* Card 6: Application Status */}
                  <ApplicationStatusCard applications={candidates} />
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 2: JOB OPENINGS                                           */}
          {/* ============================================================== */}
          {activeTab === "jobs" && selectedJobAnalyticsJob && (
            <JobAnalyticsDashboard
              job={selectedJobAnalyticsJob}
              applications={jobAnalyticsApplications}
              onBack={() => setSelectedJobAnalyticsJob(null)}
              onShare={(job) => setShareJobTarget(job)}
              onEditJob={(job) => {
                setSelectedJob(job);
                setJobEditDraft({ ...job });
                setIsEditingJob(true);
                setFormError("");
              }}
              onDownloadCsv={(job) => downloadJobApplications(job)}
              onOpenCandidate={(application) => {
                setCandidateDetailTab("analysis");
                setSelectedCandidate(application);
                setActiveTab("applications");
                setSelectedJobAnalyticsJob(null);
              }}
            />
          )}

          {activeTab === "jobs" && !selectedJobAnalyticsJob && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                    Job Openings
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    Create openings, review job details, and manage active listings.
                  </p>
                </div>

                <button
                  onClick={() => setIsCreateJobOpen(true)}
                  className="bg-[#0d6efd] hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl flex items-center gap-2 shadow-xs transition cursor-pointer"
                >
                  <span>+</span> Create Job
                </button>
              </div>

              {/* Filter Bar */}
              <div className="bg-white dark:bg-slate-800 p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-700 shadow-xs flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[200px]">
                  <input
                    type="text"
                    placeholder="Search by job title or company..."
                    value={jobSearch}
                    onChange={(e) => setJobSearch(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs rounded-lg outline-none focus:border-[#0d6efd]"
                  />
                </div>

                <select
                  value={jobModeFilter}
                  onChange={(e) => setJobModeFilter(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs rounded-lg outline-none"
                >
                  <option value="All">All Modes</option>
                  <option value="Remote">Remote</option>
                  <option value="On Site">On Site</option>
                  <option value="Hybrid">Hybrid</option>
                </select>

                <select
                  value={jobTypeFilter}
                  onChange={(e) => setJobTypeFilter(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs rounded-lg outline-none"
                >
                  <option value="All">All Types</option>
                  <option value="Full Time">Full Time</option>
                  <option value="Part Time">Part Time</option>
                  <option value="Contract">Contract</option>
                  <option value="Internship">Internship</option>
                </select>
                <select
                  value={jobExperienceFilter}
                  onChange={(e) => setJobExperienceFilter(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs rounded-lg outline-none"
                >
                  <option value="All">All Experience</option>
                  {Array.from(new Set(jobs.map((job) => job.experience).filter(Boolean))).map((experience) => (
                    <option key={experience} value={experience}>{experience}</option>
                  ))}
                </select>
                <select
                  value={jobExpiryFilter}
                  onChange={(e) => setJobExpiryFilter(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs rounded-lg outline-none"
                >
                  <option value="All">All Expiry Statuses</option>
                  {Array.from(new Set(jobs.map((job) => job.expiryStatus).filter(Boolean))).map((expiryStatus) => (
                    <option key={expiryStatus} value={expiryStatus}>{expiryStatus}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setJobSearch("");
                    setJobModeFilter("All");
                    setJobTypeFilter("All");
                    setJobExperienceFilter("All");
                    setJobExpiryFilter("All");
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 dark:border-slate-600 dark:text-slate-200"
                >
                  Clear
                </button>
              </div>

              {/* Jobs Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredJobs.map((job) => {
                  const applicantCount = candidates.filter((candidate) => candidate.appliedJobId === job.id).length;
                  return (
                    <div
                      key={job.id}
                      className="group relative overflow-hidden bg-white dark:bg-slate-800/95 border border-[#E5DCD6] dark:border-slate-700 rounded-2xl p-5 shadow-xs hover:shadow-xl hover:-translate-y-1 hover:border-[#234E4B]/50 dark:hover:border-teal-500/50 transition-all duration-300 flex flex-col justify-between"
                    >
                      {/* Subtle top accent bar */}
                      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#234E4B] via-[#0E8A85] to-[#EC6745] opacity-75 group-hover:opacity-100 transition-opacity" />

                      <div>
                        <div className="flex items-center justify-between mb-3.5">
                          <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#EC6745] to-[#D95636] text-white font-extrabold text-xs flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform duration-300">
                            {job.company.slice(0, 3).toUpperCase()}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                              job.expiryStatus === "Active"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60"
                                : "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                job.expiryStatus === "Active" ? "bg-emerald-500" : "bg-amber-500"
                              }`}
                            />
                            {job.expiryStatus || "Status unavailable"}
                          </span>
                        </div>

                        <h4 className="font-extrabold text-[#234E4B] dark:text-white text-base sm:text-lg tracking-tight line-clamp-1 group-hover:text-[#0B6E6E] dark:group-hover:text-teal-300 transition-colors">
                          {job.title}
                        </h4>
                        <p className="text-xs text-[#5A827F] dark:text-slate-400 mt-1 flex items-center gap-1.5">
                          <span className="font-semibold text-[#3E6B68] dark:text-slate-300">{job.company}</span>
                          <span>•</span>
                          <span className="truncate">{job.location}</span>
                        </p>

                        <div className="mt-3.5 flex flex-wrap gap-1.5">
                          <span className="text-[11px] px-2.5 py-1 rounded-lg bg-[#F3ECE9] dark:bg-slate-700/80 text-[#234E4B] dark:text-slate-200 font-semibold">
                            {job.workMode || "Work mode not set"}
                          </span>
                          <span className="text-[11px] px-2.5 py-1 rounded-lg bg-[#F3ECE9] dark:bg-slate-700/80 text-[#234E4B] dark:text-slate-200 font-semibold">
                            {job.employmentType || "Employment type not set"}
                          </span>
                          <span className="text-[11px] px-2.5 py-1 rounded-lg bg-[#E6F4F3] dark:bg-teal-950/50 text-[#0B6E6E] dark:text-teal-300 font-semibold">
                            {job.experience || "Experience not set"}
                          </span>
                        </div>
                      </div>

                      <div className="mt-5 border-t border-[#EAE0DC] dark:border-slate-700/80 pt-3.5">
                        <div className="flex items-center justify-between text-[11px] text-[#5A827F] dark:text-slate-400 mb-3">
                          <span>
                            {job.postedDate
                              ? job.postedDate.toLowerCase().startsWith("posted")
                                ? job.postedDate
                                : `Posted ${job.postedDate}`
                              : "Posted recently"}
                          </span>
                          <span className="font-semibold text-[#234E4B] dark:text-slate-300">
                            {applicantCount} {applicantCount === 1 ? "applicant" : "applicants"}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2.5 text-xs">
                          <button
                            type="button"
                            onClick={() => setShareJobTarget(job)}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#234E4B]/25 bg-[#FAF6F4] px-2.5 py-2 font-bold text-[#234E4B] hover:bg-[#234E4B] hover:text-white transition-all duration-200 cursor-pointer dark:border-teal-700 dark:bg-slate-700 dark:text-teal-200 dark:hover:bg-teal-600"
                          >
                            <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                              <circle cx="18" cy="5" r="3" />
                              <circle cx="6" cy="12" r="3" />
                              <circle cx="18" cy="19" r="3" />
                              <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                              <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                            </svg>
                            <span>Share</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setSelectedJobAnalyticsJob(job)}
                            className="inline-flex items-center justify-center rounded-xl bg-[#E6F4F3] px-2.5 py-2 font-bold text-[#0B6E6E] hover:bg-[#0B6E6E] hover:text-white transition-all duration-200 cursor-pointer whitespace-nowrap dark:bg-teal-950/50 dark:text-teal-300 dark:hover:bg-teal-600 dark:hover:text-white"
                          >
                            <span>Dashboard</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setSelectedJob(job)}
                            className="inline-flex items-center justify-center rounded-xl border border-[#EC6745]/30 bg-[#FFF5F2] px-2.5 py-2 font-bold text-[#EC6745] hover:bg-[#EC6745] hover:text-white transition-all duration-200 cursor-pointer dark:bg-rose-950/30 dark:border-rose-800/60 dark:text-rose-300"
                          >
                            <span>Details</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {filteredJobs.length === 0 && (
                  <div className="col-span-full rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800">
                    {jobs.length ? "No jobs match these filters." : "No job openings yet. Create your first opening to get started."}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === "candidates" && (
            <section className="space-y-5">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Candidates</h1>
                <p className="mt-1 text-sm text-slate-500">Browse candidate profiles and open available resumes.</p>
              </div>
              <button
                type="button"
                onClick={() => { setFormError(""); setIsAddCandidateOpen(true); }}
                className="rounded-lg bg-[#0d6efd] px-4 py-2 text-sm font-semibold text-white"
              >
                Add candidate
              </button>
              <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
                <input
                  type="search"
                  placeholder="Search candidates by name, email, phone, or location"
                  value={profileSearch}
                  onChange={(event) => setProfileSearch(event.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-900">
                    <tr>
                      <th className="px-5 py-3">Candidate</th>
                      <th className="px-5 py-3">Contact</th>
                      <th className="px-5 py-3">Location</th>
                      <th className="px-5 py-3">Experience</th>
                      <th className="px-5 py-3">Career level</th>
                      <th className="px-5 py-3">Added</th>
                      <th className="px-5 py-3">Resume</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                    {filteredProfiles.map((profile) => (
                      <tr key={profile.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/40">
                        <td className="px-5 py-3">
                          <p className="font-semibold text-slate-900 dark:text-white">{profile.name}</p>
                          <p className="text-xs text-slate-500">{profile.email}</p>
                        </td>
                        <td className="px-5 py-3 text-slate-600 dark:text-slate-300">{profile.phone || "Not provided"}</td>
                        <td className="px-5 py-3 text-slate-600 dark:text-slate-300">{profile.location || "Not provided"}</td>
                        <td className="px-5 py-3 text-slate-600 dark:text-slate-300">{getParsedProfileValue(profile, ["experience", "experienceLevel"]) || "Not provided"}</td>
                        <td className="px-5 py-3 text-slate-600 dark:text-slate-300">{getParsedProfileValue(profile, ["careerLevel", "career_level"]) || "Not provided"}</td>
                        <td className="px-5 py-3 text-slate-600 dark:text-slate-300">{profile.created_at ? new Date(profile.created_at).toLocaleDateString() : "Not available"}</td>
                        <td className="px-5 py-3">
                          {profile.resume
                            ? <a href={profile.resume} target="_blank" rel="noreferrer" className="font-semibold text-blue-700 hover:underline dark:text-blue-300">View resume</a>
                            : <span className="text-xs text-slate-400">Not uploaded</span>}
                        </td>
                      </tr>
                    ))}
                    {filteredProfiles.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500">
                          {candidateProfiles.length ? "No candidates match this search." : "No candidate profiles are available yet."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* ============================================================== */}
          {/* VIEW 4: CANDIDATE APPLICATIONS                                 */}
          {/* ============================================================== */}
          {activeTab === "applications" && selectedCandidate && (
            <div className="animate-in fade-in duration-200">
              <ApplicationReviewWorkspace
                candidate={selectedCandidate}
                activeTab={candidateDetailTab}
                onTabChange={setCandidateDetailTab}
                onClose={() => setSelectedCandidate(null)}
                onDownloadTranscript={(cand) => downloadTranscript(cand)}
                onPreviewScreenshot={(shot) => setPreviewedScreenshot(shot)}
                onApprove={(cand) => void handleInterviewDecision(cand, "approve")}
                onDecline={(cand) => void handleInterviewDecision(cand, "decline")}
                onConductAnyway={() => {
                  setScheduleDateTime(toLocalDateTimeValue(new Date(Date.now() + 24 * 60 * 60 * 1000)));
                  setScheduleLanguage(selectedCandidate.interviewLanguage || "English");
                  setIsConductAnywayOpen(true);
                }}
                onSchedule={(cand) => {
                  setSelectedCandidate(cand);
                  setScheduleDateTime(toLocalDateTimeValue(new Date(Date.now() + 24 * 60 * 60 * 1000)));
                  setScheduleLanguage(cand.interviewLanguage || "English");
                  setIsConductAnywayOpen(true);
                }}
                isSubmitting={isSubmitting}
                scheduleSuccessMsg={scheduleSuccessMsg}
                formError={formError}
                scoringWeights={scoringWeights}
              />
            </div>
          )}

          {activeTab === "applications" && !selectedCandidate && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                    Candidate Applications
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    Review applications and decide which candidates should continue to interview.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  ["Applications", candidates.length],
                  ["Pending decision", pendingApplications.length],
                  ["Recommended", candidates.filter((candidate) => (candidate.recommendation || "").toLowerCase().includes("recommend") && !(candidate.recommendation || "").toLowerCase().includes("not")).length],
                  ["Interviews completed", candidates.filter((candidate) => candidate.status === "Interview Completed").length],
                ].map(([label, count]) => (
                  <div key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                    <p className="text-xs text-slate-500">{label}</p>
                    <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{count}</p>
                  </div>
                ))}
              </div>

              {pendingApplications.length > 0 && (
                <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900 dark:bg-amber-950/20">
                  <div className="mb-3">
                    <h2 className="font-bold text-slate-900 dark:text-white">Pending interview decisions</h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300">Approve or decline each application before a candidate can begin an interview.</p>
                  </div>
                  <div className="space-y-2">
                    {pendingApplications.map((candidate) => (
                      <div key={candidate.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 dark:bg-slate-800">
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white">{candidate.name}</p>
                          <p className="text-xs text-slate-500">{candidate.appliedJobTitle || "Position not available"} · {candidate.matchScore ?? 0}% match · {candidate.recommendation || "No recommendation"}</p>
                        </div>
                        <div className="flex flex-wrap gap-2 items-center">
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => void handleInterviewDecision(candidate, "approve")}
                            className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                          >
                            Approve interview
                          </button>
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => void handleInterviewDecision(candidate, "decline")}
                            className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-50 dark:border-rose-800 dark:text-rose-300 cursor-pointer"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
                <input
                  type="search"
                  placeholder="Search candidates or roles"
                  value={candidateSearch}
                  onChange={(event) => setCandidateSearch(event.target.value)}
                  className="min-w-[220px] flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
                <select
                  value={candidateStatusFilter}
                  onChange={(event) => setCandidateStatusFilter(event.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="All">All statuses</option>
                  {Array.from(new Set(candidates.map((candidate) => candidate.status).filter((status): status is string => Boolean(status)))).map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
                <select
                  value={candidateRecommendationFilter}
                  onChange={(event) => setCandidateRecommendationFilter(event.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="All">All recommendations</option>
                  {Array.from(new Set(candidates.map((candidate) => candidate.recommendation).filter((value): value is string => Boolean(value)))).map((recommendation) => (
                    <option key={recommendation} value={recommendation}>{recommendation}</option>
                  ))}
                </select>
              </div>

              <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/90 dark:border-slate-700 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[700px]">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        <th className="px-6 py-3.5">Candidate</th>
                        <th className="px-6 py-3.5">Applied Position</th>
                        <th className="px-6 py-3.5 text-center">AI Match Score</th>
                        <th className="px-6 py-3.5">Recommendation</th>
                        <th className="px-6 py-3.5">Status</th>
                        <th className="px-6 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 text-xs">
                      {filteredCandidates.map((cand) => (
                        <tr key={cand.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-700/40 transition">
                          <td className="px-6 py-4">
                            <p className="font-bold text-slate-900 dark:text-white">{cand.name}</p>
                            <p className="text-[11px] text-slate-400">{cand.accountEmail || cand.email}</p>
                          </td>
                          <td className="px-6 py-4 font-medium text-slate-700 dark:text-slate-300">
                            {cand.appliedJobTitle || "Position not available"}
                          </td>
                          <td className="px-6 py-4 text-center">
                            <span className={`inline-block px-2.5 py-1 rounded-md text-xs font-bold text-white ${(cand.matchScore ?? 0) >= 70 ? "bg-emerald-600" : "bg-amber-600"}`}>
                              {cand.matchScore ?? 0}%
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                              {cand.recommendation || "Unrated"}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
                              {cand.status || "Application submitted"}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button
                              onClick={() => {
                                setCandidateDetailTab("analysis");
                                setSelectedCandidate(cand);
                                setFormError("");
                              }}
                              className="px-3 py-1.5 rounded-lg border border-[#0d6efd] text-[#0d6efd] hover:bg-[#0d6efd] hover:text-white text-xs font-semibold transition cursor-pointer"
                            >
                              View
                            </button>
                          </td>
                        </tr>
                      ))}
                      {filteredCandidates.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-6 py-10 text-center text-sm text-slate-500">
                            {candidates.length ? "No applications match these filters." : "No applications have been received yet."}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
        </div>

        {/* Create Job Modal */}
        {isCreateJobOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <div role="dialog" aria-modal="true" aria-labelledby="create-job-title" className="max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95 dark:border-slate-700 dark:bg-slate-800">
              <div className="sticky top-0 z-10 -mx-6 -mt-6 mb-4 flex items-center justify-between border-b border-slate-100 bg-white px-6 pb-3 pt-5 dark:border-slate-700 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCreateJobOpen(false)}
                  aria-label="Back to recruiter dashboard"
                  className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-[#0d6efd] dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7M8 12h13" />
                  </svg>
                  Back
                </button>
                <h3 id="create-job-title" className="font-bold text-slate-900 dark:text-white text-base">Create New Job Opening</h3>
                <button
                  type="button"
                  onClick={() => setIsCreateJobOpen(false)}
                  aria-label="Close create job form"
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreateJob} className="mt-4 space-y-3 pt-3 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Job Title *</label>
                  <input
                    type="text"
                    required
                    value={newJobTitle}
                    onChange={(e) => setNewJobTitle(e.target.value)}
                    placeholder="e.g. Senior Frontend Engineer"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 outline-none focus:border-[#0d6efd]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Company</label>
                    <input
                      type="text"
                      value={newCompanyName}
                      onChange={(e) => setNewCompanyName(e.target.value)}
                      required
                      placeholder="e.g. SmartHire"
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 outline-none focus:border-[#0d6efd]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Location</label>
                    <input
                      type="text"
                      value={newLocation}
                      onChange={(e) => setNewLocation(e.target.value)}
                      required
                      placeholder="e.g. Dubai, UAE"
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 outline-none focus:border-[#0d6efd]"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Department</label>
                  <input
                    type="text"
                    value={newDepartment}
                    onChange={(e) => setNewDepartment(e.target.value)}
                    placeholder="e.g. Engineering"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 outline-none focus:border-[#0d6efd]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Work Mode</label>
                    <select
                      value={newWorkMode}
                      onChange={(e) => setNewWorkMode(e.target.value as "Remote" | "On Site" | "Hybrid")}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 outline-none"
                    >
                      <option value="Remote">Remote</option>
                      <option value="On Site">On Site</option>
                      <option value="Hybrid">Hybrid</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Employment Type</label>
                    <select
                      value={newEmploymentType}
                      onChange={(e) => setNewEmploymentType(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 outline-none"
                    >
                      <option value="Full Time">Full Time</option>
                      <option value="Part Time">Part Time</option>
                      <option value="Contract">Contract</option>
                      <option value="Internship">Internship</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Experience Level</label>
                    <select
                      value={newExperience}
                      onChange={(e) => setNewExperience(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 outline-none"
                    >
                      <option>Fresher (0-3 Months)</option>
                      <option>Entry Level (3-6 Months)</option>
                      <option>Mid Level (1-2 Years)</option>
                      <option>Senior Level (6+ Years)</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Interview Duration</label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={180}
                      value={newInterviewDuration}
                      onChange={(e) => setNewInterviewDuration(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 outline-none"
                    />
                    <p className="mt-1 text-xs text-slate-400">Recruiter-defined duration: 1-180 minutes</p>
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Expiry Date (optional)</label>
                  <input
                    type="date"
                    value={newExpiryDate}
                    onChange={(e) => setNewExpiryDate(e.target.value)}
                    min={currentDateTime.slice(0, 10)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 outline-none"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Job Description</label>
                  <textarea
                    rows={5}
                    required
                    value={newJobDescription}
                    onChange={(e) => setNewJobDescription(e.target.value)}
                    placeholder="Describe the role, responsibilities, and qualifications."
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 outline-none focus:border-[#0d6efd]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Required Skills</label>
                  <input
                    type="text"
                    value={newSkillsText}
                    onChange={(e) => setNewSkillsText(e.target.value)}
                    placeholder="Add skills separated by commas"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 outline-none focus:border-[#0d6efd]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Interview Questions (optional)</label>
                  <textarea
                    rows={4}
                    value={newInterviewQuestionsText}
                    onChange={(e) => setNewInterviewQuestionsText(e.target.value)}
                    placeholder={"Add one job-specific question per line. Leave empty to generate them with Gemini."}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 outline-none focus:border-[#0d6efd]"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">Candidates can ask for clarification, and the interviewer will respond naturally.</p>
                </div>

                {formError && <p role="alert" className="rounded-lg bg-rose-50 p-2.5 text-rose-700">{formError}</p>}

                <div className="pt-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsCreateJobOpen(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2 rounded-xl bg-[#0d6efd] hover:bg-blue-700 text-white font-bold"
                  >
                    {isSubmitting ? "Publishing..." : "Publish Opening"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {isAddCandidateOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-labelledby="add-candidate-title">
            <section className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-800">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-700">
                <h2 id="add-candidate-title" className="font-bold text-slate-900 dark:text-white">Add candidate profile</h2>
                <button type="button" onClick={() => setIsAddCandidateOpen(false)} aria-label="Close dialog" className="text-xl text-slate-500">×</button>
              </div>
              <form onSubmit={handleAddCandidateProfile} className="mt-4 space-y-3">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Full name
                  <input required value={newProfileName} onChange={(event) => setNewProfileName(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
                </label>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Email
                  <input type="email" required value={newProfileEmail} onChange={(event) => setNewProfileEmail(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Phone
                    <input value={newProfilePhone} onChange={(event) => setNewProfilePhone(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
                  </label>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Location
                    <input value={newProfileLocation} onChange={(event) => setNewProfileLocation(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
                  </label>
                </div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Resume (optional)
                  <input type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" onChange={(event) => setNewProfileResume(event.target.files?.[0] || null)} className="mt-1 block w-full text-sm" />
                </label>
                {formError && <p role="alert" className="text-sm text-rose-700">{formError}</p>}
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setIsAddCandidateOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm dark:border-slate-600">Cancel</button>
                  <button type="submit" disabled={isSubmitting} className="rounded-lg bg-[#0d6efd] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{isSubmitting ? "Saving..." : "Save candidate"}</button>
                </div>
              </form>
            </section>
          </div>
        )}

        {selectedJob && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="job-dialog-title"
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                setSelectedJob(null);
                setIsEditingJob(false);
                setJobEditDraft(null);
                setFormError("");
              }
            }}
          >
            <section className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-[#DDD0CB] dark:border-slate-700 bg-white dark:bg-slate-800 shadow-2xl animate-in fade-in zoom-in-95">
              {/* Top Gradient Accent */}
              <div className="h-1.5 w-full bg-gradient-to-r from-[#234E4B] via-[#0E8A85] to-[#EC6745]" />

              <div className="p-6 sm:p-7">
                <div className="flex items-start justify-between gap-4 border-b border-[#EAE0DC] dark:border-slate-700 pb-5">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#EC6745] to-[#D95636] text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-sm">
                      {(selectedJob.company || "SH").slice(0, 3).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#5A827F] dark:text-slate-400">
                          {selectedJob.company}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            selectedJob.expiryStatus === "Active"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                              : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800"
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${selectedJob.expiryStatus === "Active" ? "bg-emerald-500" : "bg-amber-500"}`} />
                          {selectedJob.expiryStatus || "Active"}
                        </span>
                      </div>
                      <h2 id="job-dialog-title" className="mt-1 text-xl sm:text-2xl font-extrabold text-[#234E4B] dark:text-white tracking-tight">
                        {selectedJob.title}
                      </h2>
                      <p className="mt-1 text-xs sm:text-sm text-[#3E6B68] dark:text-slate-300">
                        {selectedJob.location || "Remote"} · {selectedJob.workMode || "Remote"} · {selectedJob.employmentType || "Full Time"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setSelectedJob(null); setIsEditingJob(false); setJobEditDraft(null); setFormError(""); }}
                    aria-label="Close job details"
                    className="rounded-xl border border-[#DDD0CB] dark:border-slate-700 px-3 py-1.5 text-lg text-[#5A827F] hover:bg-[#FAF6F4] hover:text-[#234E4B] dark:hover:bg-slate-700 cursor-pointer transition"
                  >
                    ×
                  </button>
                </div>

                {isEditingJob && jobEditDraft ? (
                <form onSubmit={saveJobEdits} className="mt-5 space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    {([
                      ["title", "Job title"],
                      ["company", "Company"],
                      ["location", "Location"],
                      ["department", "Department"],
                      ["employmentType", "Employment type"],
                      ["workMode", "Work mode"],
                      ["experience", "Experience level"],
                      ["expiryDate", "Expiry date"],
                    ] as const).map(([field, label]) => (
                      <label key={field} className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {label}
                        <input
                          type={field === "expiryDate" ? "date" : "text"}
                          value={jobEditDraft[field] || ""}
                          onChange={(event) => setJobEditDraft({ ...jobEditDraft, [field]: event.target.value })}
                          className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal dark:border-slate-700 dark:bg-slate-900"
                        />
                      </label>
                    ))}
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Interview duration (minutes)
                      <input
                        type="number"
                        min={1}
                        max={180}
                        value={(jobEditDraft.interviewDuration || "").match(/\d+/)?.[0] || ""}
                        onChange={(event) => setJobEditDraft({
                          ...jobEditDraft,
                          interviewDuration: `${event.target.value} Mins`,
                        })}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal dark:border-slate-700 dark:bg-slate-900"
                      />
                    </label>
                  </div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Job description
                    <textarea
                      rows={7}
                      value={jobEditDraft.description || ""}
                      onChange={(event) => setJobEditDraft({ ...jobEditDraft, description: event.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal dark:border-slate-700 dark:bg-slate-900"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Required skills (comma separated)
                    <input
                      value={(jobEditDraft.technicalSkills || []).join(", ")}
                      onChange={(event) => setJobEditDraft({
                        ...jobEditDraft,
                        technicalSkills: event.target.value.split(",").map((skill) => skill.trim()).filter(Boolean),
                      })}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal dark:border-slate-700 dark:bg-slate-900"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Interview questions (one per line; leave empty for Gemini-generated questions)
                    <textarea
                      rows={4}
                      value={(jobEditDraft.interviewQuestions || []).join("\n")}
                      onChange={(event) => setJobEditDraft({
                        ...jobEditDraft,
                        interviewQuestions: event.target.value.split("\n").map((question) => question.trim()).filter(Boolean),
                      })}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal dark:border-slate-700 dark:bg-slate-900"
                    />
                  </label>
                  {formError && <p role="alert" className="text-sm text-rose-700">{formError}</p>}
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => { setIsEditingJob(false); setJobEditDraft(null); setFormError(""); }} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
                    <button type="submit" disabled={isSubmitting} className="rounded-lg bg-[#0d6efd] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{isSubmitting ? "Saving..." : "Save changes"}</button>
                  </div>
                </form>
              ) : (
                <div className="mt-6 space-y-6">
                  <div className="grid gap-6 md:grid-cols-[1fr_290px]">
                    <div className="space-y-5">
                      <section className="rounded-2xl border border-[#EAE0DC] dark:border-slate-700 bg-[#FAF6F4]/60 dark:bg-slate-900/50 p-5">
                        <h3 className="text-sm font-bold text-[#234E4B] dark:text-white">Job Description</h3>
                        <p className="mt-2 whitespace-pre-wrap text-xs sm:text-sm leading-6 text-[#3E6B68] dark:text-slate-300">
                          {selectedJob.description || "No description has been added."}
                        </p>
                      </section>

                      <section className="rounded-2xl border border-[#EAE0DC] dark:border-slate-700 bg-white dark:bg-slate-900/40 p-5">
                        <h3 className="text-sm font-bold text-[#234E4B] dark:text-white">Required Skills</h3>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {(selectedJob.technicalSkills || []).length
                            ? selectedJob.technicalSkills!.map((skill) => (
                                <span
                                  key={skill}
                                  className="rounded-lg bg-[#E6F4F3] px-3 py-1.5 text-xs font-semibold text-[#0B6E6E] dark:bg-teal-950/50 dark:text-teal-300"
                                >
                                  {skill}
                                </span>
                              ))
                            : <span className="text-xs text-[#5A827F]">No specific skills specified.</span>}
                        </div>
                      </section>
                    </div>

                    <div className="rounded-2xl border border-[#DDD0CB] dark:border-slate-700 bg-[#FAF6F4] dark:bg-slate-900 p-5 space-y-4">
                      <h3 className="text-sm font-bold text-[#234E4B] dark:text-white border-b border-[#E5DCD6] dark:border-slate-700 pb-2.5">
                        Job Details
                      </h3>
                      <div className="space-y-3 text-xs">
                        {[
                          ["Department", selectedJob.department || "Engineering"],
                          ["Experience Level", selectedJob.experience || "Not specified"],
                          ["Interview Duration", selectedJob.interviewDuration || "10 minutes"],
                          ["Expiry Date", selectedJob.expiryDate || "No expiry date"],
                          ["Posted", selectedJob.postedDate || "Recently"],
                          [
                            "Total Applications",
                            String(candidates.filter((candidate) => candidate.appliedJobId === selectedJob.id).length),
                          ],
                        ].map(([label, val]) => (
                          <div key={label} className="flex items-center justify-between gap-2">
                            <span className="font-medium text-[#5A827F] dark:text-slate-400">{label}</span>
                            <span className="font-bold text-[#234E4B] dark:text-white text-right">{val}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAE0DC] dark:border-slate-700 pt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShareJobTarget(selectedJob);
                          setSelectedJob(null);
                        }}
                        className="rounded-xl border border-[#234E4B]/25 bg-[#FAF6F4] px-4 py-2 text-xs font-bold text-[#234E4B] hover:bg-[#234E4B] hover:text-white transition cursor-pointer"
                      >
                        Share Job
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedJobAnalyticsJob(selectedJob);
                          setSelectedJob(null);
                        }}
                        className="rounded-xl bg-[#E6F4F3] px-4 py-2 text-xs font-bold text-[#0B6E6E] hover:bg-[#0B6E6E] hover:text-white transition cursor-pointer"
                      >
                        Open Job Dashboard
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => { setJobEditDraft({ ...selectedJob }); setIsEditingJob(true); setFormError(""); }}
                      className="rounded-xl bg-[#EC6745] hover:bg-[#D95636] px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs transition cursor-pointer"
                    >
                      Edit job details
                    </button>
                  </div>
                </div>
              )}
              </div>
            </section>
          </div>
        )}

        {isConductAnywayOpen && selectedCandidate && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="conduct-interview-title"
            onClick={(event) => {
              if (event.target === event.currentTarget) setIsConductAnywayOpen(false);
            }}
          >
            <section className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-[#E2E8F0] dark:border-slate-700 dark:bg-slate-800 animate-in fade-in zoom-in-95">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 id="conduct-interview-title" className="text-lg font-bold text-[#234E4B] dark:text-white">
                    {!selectedCandidate.recruiterApprovedInterview &&
                    (selectedCandidate.recommendation || "").toLowerCase().includes("not recommended")
                      ? "Conduct Interview Anyway"
                      : "Schedule Interview"}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#5A827F] dark:text-slate-400">
                    {!selectedCandidate.recruiterApprovedInterview &&
                    (selectedCandidate.recommendation || "").toLowerCase().includes("not recommended")
                      ? "This candidate is not recommended, but you can still schedule an interview. We'll email a one-click link to the candidate."
                      : "Select the interview date, time, and language. This will schedule the interview for the candidate on your dashboard."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsConductAnywayOpen(false)}
                  aria-label="Close schedule dialog"
                  className="rounded-lg px-2.5 py-1 text-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                >
                  ×
                </button>
              </div>

              <form onSubmit={handleScheduleInterview} className="mt-4 space-y-4">
                <div className="rounded-xl bg-[#FAF6F4] dark:bg-slate-900/70 border border-[#E5DCD6] dark:border-slate-700 p-3.5 text-xs space-y-2">
                  <div>
                    <span className="text-[11px] font-semibold text-[#5A827F] dark:text-slate-400 block">Candidate:</span>
                    <p className="font-bold text-[#234E4B] dark:text-white text-sm">
                      {selectedCandidate.name} ({selectedCandidate.accountEmail || selectedCandidate.email})
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold text-[#5A827F] dark:text-slate-400 block">Position:</span>
                    <p className="font-semibold text-[#3E6B68] dark:text-slate-200">
                      {selectedCandidate.appliedJobTitle || "Position not available"}
                      {selectedCandidate.company ? ` at ${selectedCandidate.company}` : ""}
                    </p>
                  </div>
                </div>

                <div>
                  <label htmlFor="recruiter-schedule-datetime" className="block text-xs font-semibold text-[#234E4B] dark:text-slate-200 mb-1.5">
                    Select Time
                  </label>
                  <input
                    id="recruiter-schedule-datetime"
                    type="datetime-local"
                    required
                    value={scheduleDateTime}
                    min={currentDateTime || undefined}
                    max={toLocalDateTimeValue(new Date(Date.now() + 2 * 24 * 60 * 60 * 1000))}
                    onChange={(e) => setScheduleDateTime(e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] dark:border-slate-600 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#234E4B]"
                  />
                  <p className="mt-1 text-[11px] text-[#5A827F] dark:text-slate-400">
                    Select a time within the next 2 days
                  </p>
                </div>

                <div>
                  <label htmlFor="recruiter-schedule-language" className="block text-xs font-semibold text-[#234E4B] dark:text-slate-200 mb-1.5">
                    Interview Language
                  </label>
                  <select
                    id="recruiter-schedule-language"
                    value={scheduleLanguage}
                    onChange={(e) => setScheduleLanguage(e.target.value)}
                    className="w-full rounded-xl border border-[#CBD5E1] dark:border-slate-600 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#234E4B]"
                  >
                    <option value="English">English</option>
                    <option value="Urdu">Urdu</option>
                  </select>
                </div>

                {formError && (
                  <p role="alert" className="rounded-lg bg-rose-50 dark:bg-rose-950/40 p-3 text-xs font-medium text-rose-700 dark:text-rose-300">
                    {formError}
                  </p>
                )}

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsConductAnywayOpen(false)}
                    className="rounded-xl border border-slate-300 dark:border-slate-600 px-4 py-2 text-xs font-semibold text-[#234E4B] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || !scheduleDateTime}
                    className="rounded-xl bg-[#EC6745] hover:bg-[#D95636] px-5 py-2 text-xs font-bold text-white shadow-xs disabled:opacity-50 cursor-pointer transition"
                  >
                    {isSubmitting ? "Scheduling..." : "Schedule Interview"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

        {/* Screenshot Lightbox Preview */}
        {shareJobTarget && (
          <SocialShareModal job={shareJobTarget} onClose={() => setShareJobTarget(null)} />
        )}

        {previewedScreenshot && (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/90 p-4"
            role="dialog"
            aria-modal="true"
            aria-label={previewedScreenshot.label}
            onClick={(event) => {
              if (event.target === event.currentTarget) setPreviewedScreenshot(null);
            }}
          >
            <button type="button" onClick={() => setPreviewedScreenshot(null)} aria-label="Close screenshot preview" className="absolute right-5 top-4 rounded-lg px-3 py-1 text-2xl text-white hover:bg-white/10">×</button>
            <figure className="max-h-full max-w-full">
              <img src={previewedScreenshot.url} alt={previewedScreenshot.label} className="max-h-[80vh] max-w-full rounded-xl object-contain" />
              <figcaption className="mt-2 text-center text-sm text-white">{previewedScreenshot.label}</figcaption>
            </figure>
          </div>
        )}
      </div>
    </AuthGuard>
  );
}
