"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import {
  initialJobs,
  initialCandidates,
  JobOpening,
  CandidateApplication
} from "@/lib/interviewData";
import AuthGuard from "@/components/AuthGuard";
import { authenticatedFetch, getStoredUser, clearAuthData } from "@/lib/auth";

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
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  accentColor: string;
  bgLight: string;
  badgeText: string;
}) {
  const [hov, setHov] = useState(false);

  return (
    <div
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      className="bg-white rounded-2xl border border-slate-200/90 dark:border-slate-700 dark:bg-slate-800 p-5 cursor-default relative overflow-hidden transition-all duration-300 shadow-sm"
      style={{
        borderTop: `4px solid ${accentColor}`,
        transform: hov ? "translateY(-4px)" : "translateY(0)",
        boxShadow: hov
          ? `0 12px 28px -6px ${accentColor}25, 0 4px 12px rgba(0,0,0,0.04)`
          : undefined,
      }}
    >
      <div className="flex items-center justify-between">
        <div
          className="w-13 h-13 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-300"
          style={{
            backgroundColor: bgLight,
            color: accentColor,
            transform: hov ? "scale(1.08)" : "scale(1)",
          }}
        >
          {icon}
        </div>

        <div className="text-right">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            {label}
          </p>
          <p className="text-3xl font-extrabold text-slate-800 dark:text-slate-100 mt-1 tabular-nums tracking-tight">
            <AnimatedCount value={value} />
          </p>
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs">
        <span className="text-slate-400 dark:text-slate-400 font-medium">Status</span>
        <span
          className="font-bold px-2 py-0.5 rounded-full text-[11px] transition-colors"
          style={{
            backgroundColor: bgLight,
            color: accentColor,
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

  let currentAngle = 0;
  const paths = slices.map((s, idx) => {
    const angle = (s.percent / 100) * 360;
    if (angle <= 0) return null;
    const startA = currentAngle;
    const endA = currentAngle + angle;
    currentAngle = endA;

    const isH = hov === idx;
    const effOuterR = isH ? outerR + 4 : outerR;

    const pOuter = describeArc(cx, cy, effOuterR, startA, endA);
    const pInner = describeArc(cx, cy, innerR, endA, startA);

    const startOuter = polarToCartesian(cx, cy, effOuterR, endA);
    const endOuter = polarToCartesian(cx, cy, effOuterR, startA);
    const startInner = polarToCartesian(cx, cy, innerR, startA);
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
function CandidateRecommendationsCard() {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const segments = [
    { label: "Strongly Recommended", count: 45, pct: 74, color: "#3498db", stroke: "#2980b9", lightBg: "#ebf5fb" },
    { label: "Recommended", count: 7, pct: 11, color: "#2ecc71", stroke: "#27ae60", lightBg: "#eafaf1" },
    { label: "Conditional", count: 3, pct: 5, color: "#f39c12", stroke: "#d68910", lightBg: "#fef9e7" },
    { label: "Not Recommended", count: 6, pct: 10, color: "#e74c3c", stroke: "#c0392b", lightBg: "#fdedec" },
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
            <StandaloneDonut
              slices={segments.map((s) => ({ label: s.label, percent: s.pct, color: s.color }))}
              size={208}
              innerR={54}
              outerR={86}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
          {/* Strongly Recommended */}
          <div
            onMouseEnter={() => setActiveIdx(0)}
            onMouseLeave={() => setActiveIdx(null)}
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
              <AnimatedCount value={45} />
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">74% of total</p>
          </div>

          {/* Recommended */}
          <div
            onMouseEnter={() => setActiveIdx(1)}
            onMouseLeave={() => setActiveIdx(null)}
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
              <AnimatedCount value={7} />
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">11% of total</p>
          </div>

          {/* Conditional */}
          <div
            onMouseEnter={() => setActiveIdx(2)}
            onMouseLeave={() => setActiveIdx(null)}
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
              <AnimatedCount value={3} />
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">5% of total</p>
          </div>

          {/* Not Recommended */}
          <div
            onMouseEnter={() => setActiveIdx(3)}
            onMouseLeave={() => setActiveIdx(null)}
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
              <AnimatedCount value={6} />
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">10% of total</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Age Distribution Chart (Image 3) ─────────────────────────────────────────
function AgeDistributionChart() {
  const cohorts = [
    { label: "18-24", count: 12, pct: 19.7, color: "#3498db" },
    { label: "25-34", count: 28, pct: 45.9, color: "#2ecc71" },
    { label: "35-44", count: 15, pct: 24.6, color: "#f39c12" },
    { label: "45-54", count: 5, pct: 8.2, color: "#e67e22" },
    { label: "55+", count: 1, pct: 1.6, color: "#95a5a6" },
  ];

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
    </div>
  );
}

// ─── Key Hiring Metrics Card (Image 3) ─────────────────────────────────────────
function KeyHiringMetricsCard() {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 dark:border-slate-700 dark:bg-slate-800 shadow-sm p-5 flex flex-col justify-between">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700/60">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Key Hiring Metrics</h3>
            <p className="text-[11px] text-slate-400">Recruitment Velocity KPIs</p>
          </div>
        </div>
        <span className="bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 text-[10px] px-2.5 py-1 rounded-full font-bold">
          KPIs
        </span>
      </div>

      <div className="py-4 space-y-4">
        {/* Metric 1: Qualified Candidates */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Qualified Candidates</span>
            <span className="font-extrabold text-emerald-600 dark:text-emerald-400 text-sm tabular-nums">
              <AnimatedCount value={52} />
            </span>
          </div>
          <AnimatedBar pct={85} color="#27ae60" delay={0} />
          <p className="text-[11px] text-slate-400 mt-1">85% of total applications</p>
        </div>

        {/* Metric 2: Candidates per Job */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Candidates per Job</span>
            <span className="font-extrabold text-[#3498db] text-sm tabular-nums">1.9</span>
          </div>
          <AnimatedBar pct={40} color="#7c5ac2" delay={150} />
          <p className="text-[11px] text-slate-400 mt-1">Average candidates per open position</p>
        </div>

        {/* Metric 3: Top Candidates */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Top Candidates</span>
            <span className="font-extrabold text-amber-600 dark:text-amber-400 text-sm tabular-nums">
              <AnimatedCount value={45} />
            </span>
          </div>
          <AnimatedBar pct={74} color="#f39c12" delay={300} />
          <p className="text-[11px] text-slate-400 mt-1">Strongly recommended by AI</p>
        </div>
      </div>
    </div>
  );
}

// ─── Application Status Card (Image 3) ─────────────────────────────────────────
function ApplicationStatusCard() {
  const stages = [
    { label: "Pending", value: 3, color: "#3498db", gradient: "url(#gradPendingRec)", emoji: "⏳" },
    { label: "Under Review", value: 5, color: "#8b5cf6", gradient: "url(#gradReviewRec)", emoji: "🔍" },
    { label: "Interview", value: 58, color: "#f59e0b", gradient: "url(#gradInterviewRec)", emoji: "🎙️" },
    { label: "Selected", value: 2, color: "#10b981", gradient: "url(#gradSelectedRec)", emoji: "✅" },
    { label: "Rejected", value: 0, color: "#ef4444", gradient: "url(#gradRejectedRec)", emoji: "❌" },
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

  const gridVals = [0, 15, 30, 45, 60];
  const gridMax = 60;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 dark:border-slate-700 dark:bg-slate-800 shadow-sm overflow-hidden">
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
              <stop offset="0%" stopColor="#60a5fa" />
              <stop offset="100%" stopColor="#3498db" />
            </linearGradient>
            <linearGradient id="gradReviewRec" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#a78bfa" />
              <stop offset="100%" stopColor="#8b5cf6" />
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
  const [activeTab, setActiveTab] = useState<"dashboard" | "jobs" | "candidates">("dashboard");
  const [currentUser, setCurrentUser] = useState<{ full_name?: string; email?: string } | null>(null);
  const [isDbConnected, setIsDbConnected] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Sidebar pin state (true = pinned with dot, false = collapsed into icons)
  const [isPinned, setIsPinned] = useState(true);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    try {
      const storedPinned = localStorage.getItem("recruiter_sidebar_pinned");
      if (storedPinned !== null) {
        setIsPinned(storedPinned === "true");
      }
    } catch {}
  }, []);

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

  // Live Metrics
  const [stats, setStats] = useState({
    totalJobs: 25,
    activeJobs: 25,
    totalCandidates: 47,
    totalApplications: 61,
  });

  // Jobs state
  const [jobs, setJobs] = useState<JobOpening[]>(initialJobs);
  const [selectedJob, setSelectedJob] = useState<JobOpening | null>(null);
  const [jobSearch, setJobSearch] = useState("");
  const [jobModeFilter, setJobModeFilter] = useState("All");
  const [jobTypeFilter, setJobTypeFilter] = useState("All");
  const [isCreateJobOpen, setIsCreateJobOpen] = useState(false);

  // Candidates state
  const [candidates, setCandidates] = useState<CandidateApplication[]>(initialCandidates);
  const [selectedCandidate, setSelectedCandidate] = useState<CandidateApplication | null>(null);
  const [candidateDetailTab, setCandidateDetailTab] = useState<"analysis" | "details" | "job" | "results">("analysis");

  // Create Job Form State
  const [newJobTitle, setNewJobTitle] = useState("");
  const [newCompanyName, setNewCompanyName] = useState("");
  const [newDepartment, setNewDepartment] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [newWorkMode, setNewWorkMode] = useState<"Remote" | "On Site" | "Hybrid">("Remote");
  const [newEmploymentType, setNewEmploymentType] = useState<"Full Time" | "Part Time">("Full Time");
  const [newExperience, setNewExperience] = useState("Entry Level (0-1 Years)");
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [aiGeneratedDesc, setAiGeneratedDesc] = useState("");

  // Conduct Anyway Modal
  const [isConductAnywayOpen, setIsConductAnywayOpen] = useState(false);
  const [scheduleDateTime, setScheduleDateTime] = useState("2026-11-01T14:00");
  const [scheduleLanguage, setScheduleLanguage] = useState("English");
  const [scheduleSuccessMsg, setScheduleSuccessMsg] = useState("");

  const loadData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const [jobsRes, appsRes, analyticsRes] = await Promise.all([
        authenticatedFetch("/api/jobs/"),
        authenticatedFetch("/api/applications/"),
        authenticatedFetch("/api/recruiter/analytics/"),
      ]);

      if (jobsRes.ok) {
        const jobsData = await jobsRes.json();
        if (Array.isArray(jobsData) && jobsData.length > 0) {
          setJobs(jobsData);
          setIsDbConnected(true);
        }
      }

      if (appsRes.ok) {
        const appsData = await appsRes.json();
        if (Array.isArray(appsData) && appsData.length > 0) {
          setCandidates(appsData);
          setIsDbConnected(true);
        }
      }

      if (analyticsRes.ok) {
        const anData = await analyticsRes.json();
        if (anData.metrics) {
          setStats({
            totalJobs: anData.metrics.total_jobs || 25,
            activeJobs: anData.metrics.active_jobs || 25,
            totalCandidates: anData.metrics.total_candidates || 47,
            totalApplications: anData.metrics.total_applications || 61,
          });
        }
      }
    } catch (err) {
      console.warn("Using offline / initial seed fallback for recruiter dashboard:", err);
    } finally {
      setTimeout(() => setIsRefreshing(false), 400);
    }
  }, []);

  useEffect(() => {
    const user = getStoredUser();
    if (user) {
      setCurrentUser(user);
    }
    void loadData();
  }, [loadData]);

  // AI Generation trigger
  function handleGenerateAiDescription() {
    if (!newJobTitle.trim()) {
      alert("Please enter a Job Title first so AI can generate the requirements.");
      return;
    }
    setIsAiGenerating(true);
    setTimeout(() => {
      setAiGeneratedDesc(
        `We are seeking a talented and driven ${newJobTitle} to join our team. ` +
        `In this role, you will design, implement, and maintain mission-critical systems while working with modern agile teams. ` +
        `Candidates should demonstrate strong problem-solving skills, accountability, and practical hands-on experience.`
      );
      setIsAiGenerating(false);
    }, 600);
  }

  async function handleCreateJob(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      company: newCompanyName || "TechCorp",
      companyLogoBg: "bg-indigo-600",
      title: newJobTitle,
      location: newLocation || "Remote",
      department: newDepartment || "Engineering",
      employmentType: newEmploymentType,
      workMode: newWorkMode,
      experience: newExperience,
      expiryStatus: "Active" as const,
      expiryDate: "30 days left",
      interviewDuration: "20 Mins",
      idType: "Government Photo ID",
      description: aiGeneratedDesc || `Role description for ${newJobTitle}.`,
      responsibilities: [
        "Collaborate with multi-disciplinary stakeholders to deliver scalable features.",
        "Maintain high engineering standards and test coverage.",
        "Participate in sprint planning, code reviews, and architectural discussions."
      ],
      requiredQualifications: [
        "Relevant degree in Computer Science, Engineering, or demonstrable practical experience.",
        "Good communication skills and proficiency in required toolkits."
      ],
      technicalSkills: ["Problem Solving", "Git", "API Integration", "Agile"],
      preferredQualifications: ["Prior experience in high-growth tech environments."],
      benefits: ["Competitive compensation package", "Health and wellness coverage", "Flexible working arrangements"]
    };

    try {
      const res = await authenticatedFetch("/api/jobs/", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const createdJob: JobOpening = await res.json();
        setJobs((prev) => [createdJob, ...prev]);
        setIsDbConnected(true);
      } else {
        const created: JobOpening = {
          id: `job-${Date.now()}`,
          ...payload,
          postedDate: "Just now",
        };
        setJobs((prev) => [created, ...prev]);
      }
    } catch {
      const created: JobOpening = {
        id: `job-${Date.now()}`,
        ...payload,
        postedDate: "Just now",
      };
      setJobs((prev) => [created, ...prev]);
    }

    setIsCreateJobOpen(false);
    setNewJobTitle("");
    setNewCompanyName("");
    setNewDepartment("");
    setNewLocation("");
    setAiGeneratedDesc("");
  }

  async function handleScheduleInterview(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCandidate) return;

    try {
      const res = await authenticatedFetch(`/api/applications/${selectedCandidate.id}/schedule/`, {
        method: "POST",
        body: JSON.stringify({
          scheduled_date: scheduleDateTime,
          language: scheduleLanguage
        })
      });

      if (res.ok) {
        const updatedApp = await res.json();
        setCandidates((prev) => prev.map((c) => (c.id === selectedCandidate.id ? { ...c, ...updatedApp } : c)));
        setSelectedCandidate((prev) => (prev ? { ...prev, ...updatedApp } : null));
      } else {
        const updated = candidates.map((c) =>
          c.id === selectedCandidate.id
            ? {
                ...c,
                status: "Interview Scheduled" as const,
                timeline: [
                  ...c.timeline,
                  { step: "Interview Scheduled (Recruiter Override)", date: scheduleDateTime, completed: true }
                ]
              }
            : c
        );
        setCandidates(updated);
        setSelectedCandidate({
          ...selectedCandidate,
          status: "Interview Scheduled",
          timeline: [
            ...selectedCandidate.timeline,
            { step: "Interview Scheduled (Recruiter Override)", date: scheduleDateTime, completed: true }
          ]
        });
      }
    } catch {
      const updated = candidates.map((c) =>
        c.id === selectedCandidate.id
          ? {
              ...c,
              status: "Interview Scheduled" as const,
              timeline: [
                ...c.timeline,
                { step: "Interview Scheduled (Recruiter Override)", date: scheduleDateTime, completed: true }
              ]
            }
          : c
      );
      setCandidates(updated);
      setSelectedCandidate({
        ...selectedCandidate,
        status: "Interview Scheduled",
        timeline: [
          ...selectedCandidate.timeline,
          { step: "Interview Scheduled (Recruiter Override)", date: scheduleDateTime, completed: true }
        ]
      });
    }

    setScheduleSuccessMsg(`Interview successfully scheduled for ${scheduleDateTime}! An invitation link has been dispatched to the candidate.`);
    setTimeout(() => {
      setIsConductAnywayOpen(false);
      setScheduleSuccessMsg("");
    }, 1800);
  }

  const filteredJobs = jobs.filter((j) => {
    const matchesSearch = j.title.toLowerCase().includes(jobSearch.toLowerCase()) || j.company.toLowerCase().includes(jobSearch.toLowerCase());
    const matchesMode = jobModeFilter === "All" || j.workMode === jobModeFilter;
    const matchesType = jobTypeFilter === "All" || j.employmentType === jobTypeFilter;
    return matchesSearch && matchesMode && matchesType;
  });

  return (
    <AuthGuard requiredRole="recruiter">
      <div className="min-h-screen bg-[#f3f4f8] dark:bg-slate-900 text-slate-800 dark:text-slate-100 flex font-sans antialiased selection:bg-[#0d6efd] selection:text-white">
        {/* ── Left Sidebar Navigation (Matching Executive bRd Theme with Pin/Collapse) ── */}
        <aside
          onMouseEnter={() => {
            if (!isPinned) setIsHovered(true);
          }}
          onMouseLeave={() => {
            if (!isPinned) setIsHovered(false);
          }}
          className={`${
            isExpanded ? "w-64" : "w-16"
          } bg-white dark:bg-slate-800 border-r border-[#e8ecf2] dark:border-slate-700 flex flex-col shrink-0 sticky top-0 h-screen z-30 shadow-xs transition-all duration-300 ease-in-out`}
        >
          {/* Logo & Brand Header */}
          <div className={`h-16 flex items-center border-b border-[#f0f3f7] dark:border-slate-700 ${isExpanded ? "px-5 justify-between" : "px-3 justify-center"}`}>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#0d6efd] flex items-center justify-center text-white font-bold shadow-xs shrink-0">
                <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                  <path d="M12 2L13.5 8.5L20 7L15.5 12L20 17L13.5 15.5L12 22L10.5 15.5L4 17L8.5 12L4 7L10.5 8.5L12 2Z" />
                </svg>
              </div>
              {isExpanded && (
                <div>
                  <span className="text-2xl font-black text-[#0d6efd] tracking-tight block leading-none">bRd</span>
                  <span className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase block mt-0.5">
                    Recruiter Portal
                  </span>
                </div>
              )}
            </div>

            {/* Toggle Circle: Shows when expanded. If pinned: circle with dot. If hovered: hollow circle to pin. */}
            {isExpanded && (
              <button
                type="button"
                onClick={togglePin}
                title={isPinned ? "Unpin sidebar (auto-collapse)" : "Pin sidebar"}
                className="hidden lg:flex items-center justify-center w-7 h-7 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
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
              <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Recruitment Suite
              </div>
            )}

            {/* Tab 1: Executive Dashboard */}
            <button
              onClick={() => setActiveTab("dashboard")}
              title="Executive Dashboard"
              className={`w-full flex items-center rounded-xl text-xs font-bold transition cursor-pointer text-left ${
                isExpanded ? "gap-3 px-3.5 py-3" : "justify-center p-2.5 w-10 h-10 mx-auto"
              } ${
                activeTab === "dashboard"
                  ? "bg-[#0d6efd] text-white shadow-md shadow-blue-500/20"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-700 hover:text-slate-900"
              }`}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                <rect x="3" y="3" width="7" height="9" rx="1" />
                <rect x="14" y="3" width="7" height="5" rx="1" />
                <rect x="14" y="12" width="7" height="9" rx="1" />
                <rect x="3" y="16" width="7" height="5" rx="1" />
              </svg>
              {isExpanded && <span>Executive Dashboard</span>}
            </button>

            {/* Tab 2: Job Openings */}
            <button
              onClick={() => setActiveTab("jobs")}
              title="Job Openings"
              className={`w-full flex items-center rounded-xl text-xs font-bold transition cursor-pointer text-left ${
                isExpanded ? "justify-between px-3.5 py-3" : "justify-center p-2.5 w-10 h-10 mx-auto"
              } ${
                activeTab === "jobs"
                  ? "bg-[#0d6efd] text-white shadow-md shadow-blue-500/20"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-700 hover:text-slate-900"
              }`}
            >
              <div className="flex items-center gap-3">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                  <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                  <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                </svg>
                {isExpanded && <span>Job Openings</span>}
              </div>
              {isExpanded && (
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-black ${
                    activeTab === "jobs"
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {jobs.length}
                </span>
              )}
            </button>

            {/* Tab 3: Candidate Applications */}
            <button
              onClick={() => setActiveTab("candidates")}
              title="Candidate Applications"
              className={`w-full flex items-center rounded-xl text-xs font-bold transition cursor-pointer text-left ${
                isExpanded ? "justify-between px-3.5 py-3" : "justify-center p-2.5 w-10 h-10 mx-auto"
              } ${
                activeTab === "candidates"
                  ? "bg-[#0d6efd] text-white shadow-md shadow-blue-500/20"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-700 hover:text-slate-900"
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
              {isExpanded && (
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-black ${
                    activeTab === "candidates"
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {candidates.length}
                </span>
              )}
            </button>
          </div>

          {/* Quick Create Button in Sidebar */}
          {isExpanded && (
            <div className="p-4 border-t border-slate-100 dark:border-slate-700">
              <button
                onClick={() => setIsCreateJobOpen(true)}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-gradient-to-r from-[#0d6efd] to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition active:scale-95 cursor-pointer"
              >
                <span className="text-sm leading-none">+</span>
                <span>Create New Job</span>
              </button>
            </div>
          )}

          {/* Bottom Recruiter User Card */}
          <div className="p-4 border-t border-slate-100 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#0d6efd] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                {currentUser?.full_name ? currentUser.full_name.charAt(0).toUpperCase() : "R"}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                  {currentUser?.full_name || "Recruiter Lead"}
                </p>
                <p className="text-[10px] text-slate-400 truncate">
                  {currentUser?.email || "recruiter@example.com"}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                clearAuthData();
                window.location.href = "/login?portal=recruiter";
              }}
              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
              title="Logout"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        </aside>

        {/* ── Main Viewport Content ── */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Navbar */}
          <header className="h-16 bg-white dark:bg-slate-800 border-b border-[#e8ecf2] dark:border-slate-700 px-6 sm:px-8 flex items-center justify-between sticky top-0 z-20 shadow-xs">
            <div className="flex items-center gap-3">
              <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                AI Interview System
              </span>
              <span className="text-slate-300 dark:text-slate-600">/</span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium capitalize">
                {activeTab === "dashboard" ? "Executive Dashboard" : activeTab === "jobs" ? "Job Openings" : "Candidate Applications"}
              </span>
            </div>

            <div className="flex items-center gap-3">
              {/* System Live Pill */}
              <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800 rounded-full text-[11px] text-emerald-800 dark:text-emerald-300 font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>System Live</span>
              </div>

              {/* User Pill */}
              <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 px-3 py-1.5 rounded-full text-xs">
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  {currentUser?.full_name || "Recruiter Lead"}
                </span>
                <span className="text-slate-400">|</span>
                <span className="text-slate-500 dark:text-slate-400 text-[11px] hidden sm:inline">
                  {currentUser?.email || "recruiter@example.com"}
                </span>
              </div>
            </div>
          </header>

          {/* Main Body */}
          <main className="flex-1 p-5 sm:p-7 max-w-7xl w-full mx-auto">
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
                    <span className="text-[#0d6efd] font-bold">Executive Dashboard</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-[#2b4970] dark:text-slate-100 tracking-tight">
                      AI Recruitment Dashboard
                    </h1>
                    <span className="bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border border-blue-200 dark:border-blue-800 px-3 py-1 rounded-full text-xs font-bold tracking-wide">
                      AiDigitech • Enterprise Tier
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                    Comprehensive analytics and real-time AI decision insights across your talent acquisition pipeline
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
                    <span>Real-time Data</span>
                  </div>
                </div>
              </div>

              {/* ── 4 Main Stat Cards (Image 3) ── */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                <StatCard
                  label="Total Jobs"
                  value={stats.totalJobs}
                  accentColor="#0d6efd"
                  bgLight="#e9f2fd"
                  badgeText="100% Active Rate"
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
                  accentColor="#198754"
                  bgLight="#eaf7ee"
                  badgeText="Open & Verified"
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
                  accentColor="#f59e0b"
                  bgLight="#fff4e8"
                  badgeText="+12 this month"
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
                  accentColor="#8b5cf6"
                  bgLight="#faedf2"
                  badgeText="98% Evaluated"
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
                  <CandidateRecommendationsCard />
                </div>

                {/* Right Column: Age Distribution (5 cols) */}
                <div className="lg:col-span-5 flex flex-col justify-between">
                  <AgeDistributionChart />
                </div>
              </div>

              {/* ── Diversity & Inclusion Analytics (Exact 3-Column Layout from Image 1 & 2) ── */}
              <div className="space-y-4 pt-4">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-6 bg-[#0d6efd] rounded-full" />
                    <div>
                      <h2 className="text-lg sm:text-xl font-bold text-[#2b4970] dark:text-slate-100">
                        Diversity &amp; Inclusion Analytics
                      </h2>
                      <p className="text-xs text-slate-400">
                        Workforce representation, equity metrics, and candidate quality audit
                      </p>
                    </div>
                  </div>
                  <span className="bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200 text-[11px] px-3 py-1 rounded-full font-bold">
                    Compliance Ready
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
                  {/* Column 1: Gender Equity (top) + Ethnicity Distribution (bottom) */}
                  <div className="space-y-6 flex flex-col justify-between">
                    {/* Gender Equity Card */}
                    <div className="bg-white rounded-2xl border border-slate-200/90 dark:border-slate-700 dark:bg-slate-800 shadow-sm overflow-hidden">
                      <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                              <circle cx="9" cy="7" r="4" />
                              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                            </svg>
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Gender Equity</h3>
                            <p className="text-[11px] text-slate-400">Gender Ratio</p>
                          </div>
                        </div>
                        <span className="bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 text-[10px] px-2 py-0.5 rounded font-bold">
                          Equity
                        </span>
                      </div>

                      <div className="p-5 flex flex-col justify-between">
                        <div className="py-2 flex items-center justify-center">
                          <StandaloneDonut
                            slices={[
                              { label: "Male", percent: 17, color: "#3498db" },
                              { label: "Female", percent: 15, color: "#e74c3c" },
                              { label: "Non-Binary", percent: 4, color: "#2ecc71" },
                              { label: "Prefer Not to Say", percent: 0, color: "#f1c40f" },
                            ]}
                            size={190}
                            innerR={48}
                            outerR={78}
                          />
                        </div>

                        <div className="flex flex-col items-center gap-1.5 mt-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                          <div className="flex items-center justify-center gap-5">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-[#3498db]" />
                              <span>Male</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-[#2ecc71]" />
                              <span>Female</span>
                            </div>
                          </div>
                          <div className="flex items-center justify-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#f39c12]" />
                            <span>Non-Binary</span>
                          </div>
                          <div className="flex items-center justify-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#e74c3c]" />
                            <span>Prefer Not to Say</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Ethnicity Distribution Card */}
                    <div className="bg-white rounded-2xl border border-slate-200/90 dark:border-slate-700 dark:bg-slate-800 shadow-sm overflow-hidden">
                      <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-900/30 flex items-center justify-center text-teal-600">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <circle cx="12" cy="12" r="10" />
                              <line x1="2" y1="12" x2="22" y2="12" />
                              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                            </svg>
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Ethnicity Distribution</h3>
                            <p className="text-[11px] text-slate-400">Demographic Representation</p>
                          </div>
                        </div>
                        <span className="bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300 text-[10px] px-2 py-0.5 rounded font-bold">
                          Diversity
                        </span>
                      </div>

                      <div className="p-5 flex flex-col justify-between">
                        <div className="py-2 flex items-center justify-center">
                          <StandaloneDonut
                            slices={[
                              { label: "Asian", percent: 15, color: "#3498db" },
                              { label: "Black", percent: 15, color: "#48c9b0" },
                              { label: "White", percent: 6, color: "#e74c3c" },
                              { label: "Mixed", percent: 0, color: "#f39c12" },
                              { label: "Other", percent: 0, color: "#9b59b6" },
                              { label: "Prefer Not to Say", percent: 0, color: "#5dade2" },
                            ]}
                            size={190}
                            innerR={48}
                            outerR={78}
                          />
                        </div>

                        <div className="flex flex-col items-center gap-1.5 mt-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                          <div className="flex items-center justify-center gap-5">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-[#3498db]" />
                              <span>Asian</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-[#2ecc71]" />
                              <span>Black</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-[#f39c12]" />
                              <span>Mixed</span>
                            </div>
                          </div>
                          <div className="flex items-center justify-center gap-5">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-[#e74c3c]" />
                              <span>White</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-[#9b59b6]" />
                              <span>Other</span>
                            </div>
                          </div>
                          <div className="flex items-center justify-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#48c9b0]" />
                            <span>Prefer Not to Say</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Column 2: Overall Candidate Quality (top) + Disability Status (bottom) */}
                  <div className="space-y-6 flex flex-col justify-between">
                    {/* Overall Candidate Quality Card */}
                    <div className="bg-white rounded-2xl border border-slate-200/90 dark:border-slate-700 dark:bg-slate-800 shadow-sm overflow-hidden">
                      <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-900/30 flex items-center justify-center text-amber-500">
                            <svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24">
                              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                            </svg>
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Overall Candidate Quality</h3>
                            <p className="text-[11px] text-slate-400">Composite Score</p>
                          </div>
                        </div>
                        <span className="bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 text-[10px] px-2 py-0.5 rounded font-bold">
                          Top Tier
                        </span>
                      </div>

                      <div className="p-5 flex flex-col items-center justify-center text-center">
                        <div className="relative w-44 h-44 flex items-center justify-center my-2">
                          <svg width="176" height="176" viewBox="0 0 176 176" className="rotate-[-90deg]">
                            <circle cx="88" cy="88" r="62" fill="none" stroke="#eef2f6" strokeWidth="18" className="dark:stroke-slate-700" />
                            <circle
                              cx="88"
                              cy="88"
                              r="62"
                              fill="none"
                              stroke="#3498db"
                              strokeWidth="18"
                              strokeLinecap="round"
                              strokeDasharray={`${(83 / 100) * (2 * Math.PI * 62)} ${2 * Math.PI * 62}`}
                            />
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-5xl font-extrabold text-slate-800 dark:text-white tracking-tight">83</span>
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Index Score</span>
                          </div>
                        </div>

                        <p className="text-xs text-slate-500 dark:text-slate-400 font-normal leading-relaxed text-center mt-2 max-w-[240px]">
                          Measures the overall quality of<br />
                          candidates based on AI<br />
                          recommendations and application status
                        </p>
                      </div>
                    </div>

                    {/* Disability Status Card */}
                    <div className="bg-white rounded-2xl border border-slate-200/90 dark:border-slate-700 dark:bg-slate-800 shadow-sm overflow-hidden">
                      <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-green-50 dark:bg-green-900/30 flex items-center justify-center text-green-600">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <circle cx="12" cy="4" r="2" />
                              <path d="M12 7v7" />
                              <path d="M9 10h6" />
                              <path d="M9 20l3-6 3 6" />
                            </svg>
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Disability Status</h3>
                            <p className="text-[11px] text-slate-400">Accessibility Metrics</p>
                          </div>
                        </div>
                        <span className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 text-[10px] px-2 py-0.5 rounded font-bold">
                          Inclusive
                        </span>
                      </div>

                      <div className="p-5 flex flex-col justify-between">
                        <div className="py-2 flex items-center justify-center">
                          <StandaloneDonut
                            slices={[
                              { label: "No", percent: 23, color: "#27ae60" },
                              { label: "Prefer Not to Say", percent: 13, color: "#e67e22" },
                              { label: "Yes", percent: 0, color: "#3498db" },
                            ]}
                            size={190}
                            innerR={48}
                            outerR={78}
                          />
                        </div>

                        <div className="flex flex-col items-center gap-1.5 mt-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                          <div className="flex items-center justify-center gap-5">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-[#3498db]" />
                              <span>Yes</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-[#27ae60]" />
                              <span>No</span>
                            </div>
                          </div>
                          <div className="flex items-center justify-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#e67e22]" />
                            <span>Prefer Not to Say</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Column 3: Key Hiring Metrics (top) + Application Status (bottom) */}
                  <div className="space-y-6 flex flex-col justify-between">
                    <KeyHiringMetricsCard />
                    <ApplicationStatusCard />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 2: JOB OPENINGS                                           */}
          {/* ============================================================== */}
          {activeTab === "jobs" && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                    Job Openings
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    Publish, configure, and monitor AI-powered recruitment job postings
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
                </select>
              </div>

              {/* Jobs Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredJobs.map((job) => (
                  <div
                    key={job.id}
                    className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-xl p-5 hover:border-blue-400 hover:shadow-md transition flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="w-9 h-9 rounded-lg bg-[#0d6efd] text-white font-bold text-xs flex items-center justify-center">
                          {job.company.slice(0, 3).toUpperCase()}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            job.expiryStatus === "Active"
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                              : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                          }`}
                        >
                          {job.expiryStatus}
                        </span>
                      </div>
                      <h4 className="font-bold text-slate-900 dark:text-white text-base line-clamp-1">{job.title}</h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{job.company} • {job.location}</p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-medium">
                          {job.workMode}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-medium">
                          {job.employmentType}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-medium">
                          {job.experience}
                        </span>
                      </div>
                    </div>

                    <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between text-xs">
                      <span className="text-slate-400 text-[11px]">{job.postedDate || "Recent"}</span>
                      <button
                        onClick={() => setSelectedJob(job)}
                        className="text-[#0d6efd] font-bold hover:underline cursor-pointer"
                      >
                        View Details →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 3: CANDIDATE APPLICATIONS                                 */}
          {/* ============================================================== */}
          {activeTab === "candidates" && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                    Candidate Applications
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    Review candidate resumes, AI interview scores, and dispatch overrides
                  </p>
                </div>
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
                      {candidates.map((cand) => (
                        <tr key={cand.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-700/40 transition">
                          <td className="px-6 py-4">
                            <p className="font-bold text-slate-900 dark:text-white">{cand.name}</p>
                            <p className="text-[11px] text-slate-400">{cand.email}</p>
                          </td>
                          <td className="px-6 py-4 font-medium text-slate-700 dark:text-slate-300">
                            {cand.appliedJobTitle || (cand as any).job?.title || "General Application"}
                          </td>
                          <td className="px-6 py-4 text-center">
                            <span className="inline-block px-2.5 py-1 rounded-md text-xs font-bold text-white bg-[#10b981]">
                              {cand.matchScore || (cand as any).match_score || 85}%
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                              {cand.recommendation || "Recommended"}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
                              {cand.status}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button
                              onClick={() => setSelectedCandidate(cand)}
                              className="px-3 py-1.5 rounded-lg border border-[#0d6efd] text-[#0d6efd] hover:bg-[#0d6efd] hover:text-white text-xs font-semibold transition cursor-pointer"
                            >
                              Review Candidate
                            </button>
                          </td>
                        </tr>
                      ))}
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
            <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 w-full max-w-lg shadow-2xl p-6 animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
                <h3 className="font-bold text-slate-900 dark:text-white text-base">Create New Job Opening</h3>
                <button
                  onClick={() => setIsCreateJobOpen(false)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreateJob} className="mt-4 space-y-3 text-xs">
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
                      placeholder="e.g. AiDigitech"
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 outline-none focus:border-[#0d6efd]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Location</label>
                    <input
                      type="text"
                      value={newLocation}
                      onChange={(e) => setNewLocation(e.target.value)}
                      placeholder="e.g. Dubai, UAE"
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 outline-none focus:border-[#0d6efd]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">Work Mode</label>
                    <select
                      value={newWorkMode}
                      onChange={(e) => setNewWorkMode(e.target.value as any)}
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
                      onChange={(e) => setNewEmploymentType(e.target.value as any)}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 outline-none"
                    >
                      <option value="Full Time">Full Time</option>
                      <option value="Part Time">Part Time</option>
                    </select>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">AI Job Description</label>
                    <button
                      type="button"
                      onClick={handleGenerateAiDescription}
                      disabled={isAiGenerating}
                      className="text-[#0d6efd] font-bold hover:underline"
                    >
                      {isAiGenerating ? "Generating..." : "⚡ Auto-Generate with AI"}
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={aiGeneratedDesc}
                    onChange={(e) => setAiGeneratedDesc(e.target.value)}
                    placeholder="Enter or auto-generate role summary and requirements..."
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 outline-none focus:border-[#0d6efd]"
                  />
                </div>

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
                    className="px-5 py-2 rounded-xl bg-[#0d6efd] hover:bg-blue-700 text-white font-bold"
                  >
                    Publish Opening
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Candidate Detail Modal */}
        {selectedCandidate && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 w-full max-w-2xl shadow-2xl p-6 animate-in fade-in zoom-in-95 max-h-[85vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#0d6efd] text-white flex items-center justify-center font-bold text-base">
                    {selectedCandidate.name[0]}
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white text-base">{selectedCandidate.name}</h3>
                    <p className="text-xs text-slate-400">{selectedCandidate.email}</p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedCandidate(null)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white text-lg"
                >
                  ✕
                </button>
              </div>

              <div className="my-4 space-y-4 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700">
                  <div>
                    <span className="text-[10px] text-slate-400 block font-bold">MATCH SCORE</span>
                    <span className="text-base font-black text-emerald-600">
                      {selectedCandidate.matchScore || (selectedCandidate as any).match_score || 85}%
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block font-bold">RECOMMENDATION</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      {selectedCandidate.recommendation || "Recommended"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block font-bold">STATUS</span>
                    <span className="font-bold text-blue-600">
                      {selectedCandidate.status}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block font-bold">APPLIED DATE</span>
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      {selectedCandidate.appliedDate || (selectedCandidate as any).applied_date || "Recent"}
                    </span>
                  </div>
                </div>

                {scheduleSuccessMsg && (
                  <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-200 font-semibold text-xs">
                    {scheduleSuccessMsg}
                  </div>
                )}

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 space-y-3">
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm">Schedule Candidate Interview</h4>
                  <form onSubmit={handleScheduleInterview} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                          Date & Time
                        </label>
                        <input
                          type="datetime-local"
                          value={scheduleDateTime}
                          onChange={(e) => setScheduleDateTime(e.target.value)}
                          className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 outline-none"
                        />
                      </div>
                      <div>
                        <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                          Interview Language
                        </label>
                        <select
                          value={scheduleLanguage}
                          onChange={(e) => setScheduleLanguage(e.target.value)}
                          className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 outline-none"
                        >
                          <option value="English">English</option>
                          <option value="Urdu">Urdu</option>
                        </select>
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-[#0d6efd] hover:bg-blue-700 text-white font-bold transition shadow-xs cursor-pointer"
                    >
                      Dispatch Interview Schedule &amp; Invitation
                    </button>
                  </form>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex justify-end">
                <button
                  onClick={() => setSelectedCandidate(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AuthGuard>
  );
}
