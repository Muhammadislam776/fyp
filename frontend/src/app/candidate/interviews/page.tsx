"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { authenticatedFetch } from "@/lib/auth";

type Application = {
  id: string;
  appliedJobId?: string;
  appliedJobTitle?: string;
  company?: string;
  location?: string;
  appliedDate?: string;
  status?: string;
  matchScore?: number;
  overallScore?: number;
};

export default function InterviewsPage() {
  const [interviews, setInterviews] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("Upcoming 2");

  const fetchInterviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authenticatedFetch("/api/applications/");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setInterviews(data);
        }
      }
    } catch {
      // fallback
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchInterviews();
  }, [fetchInterviews]);

  const scheduledInterview = interviews.find((app) =>
    (app.status || "").toLowerCase().includes("scheduled")
  ) || {
    id: "sched-1",
    appliedJobTitle: "Frontend Developer Intern",
    company: "Nexa Labs",
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header */}
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
          Interviews
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Join live interviews, practice, and review past rounds.
        </p>
      </div>

      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#234E4B] via-[#1B3D3B] to-[#2D5E5A] p-8 text-[#F3ECE9] shadow-md">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-[#EC6745]/20 blur-3xl" />
        <div className="relative z-10 max-w-lg">
          <span className="inline-block rounded-full bg-white/15 backdrop-blur-xs px-3 py-1 text-xs font-semibold text-[#F3ECE9] tracking-wide mb-3">
            Next interview · tomorrow 10:30 AM
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight">
            {scheduledInterview.appliedJobTitle} at{" "}
            <span className="text-[#EC6745]">{scheduledInterview.company}</span>
          </h2>
          <p className="mt-2 text-xs text-[#F3ECE9]/90 leading-relaxed font-normal">
            AI video interview, 25 minutes. Find a quiet spot, check your lighting, and take a breath. You are ready.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href={`/candidate/interviews/${scheduledInterview.id}`}
              className="rounded-lg bg-[#EC6745] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#D95636] transition duration-200"
            >
              Join interview room
            </Link>
            <Link
              href={`/candidate/interviews/${scheduledInterview.id}?test=1`}
              className="rounded-lg border border-[#F3ECE9]/40 bg-white/10 backdrop-blur-xs px-5 py-2.5 text-xs font-semibold text-[#F3ECE9] hover:bg-white/20 transition duration-200"
            >
              Test camera and mic
            </Link>
          </div>
        </div>

        {/* Right Illustration: Webcam frame, speech bubble, audio wave */}
        <div className="absolute right-0 top-0 bottom-0 w-1/2 pointer-events-none hidden md:flex items-center justify-end pr-8 opacity-95">
          <svg width="340" height="180" viewBox="0 0 340 180" fill="none">
            {/* Webcam window */}
            <rect x="20" y="20" width="180" height="130" rx="14" fill="#0B1726" stroke="#4FB3AD" strokeWidth="2.5" />
            <circle cx="36" cy="36" r="3.5" fill="#F59E0B" />
            <rect x="65" y="45" width="90" height="80" rx="10" fill="#1A3350" stroke="#4FB3AD" strokeWidth="1.5" strokeDasharray="4 4" />
            <circle cx="110" cy="75" r="18" fill="#CCE9E7" />
            <path d="M90 120 C90 100 130 100 130 120" fill="#CCE9E7" />

            {/* Speech bubble */}
            <rect x="180" y="25" width="130" height="60" rx="12" fill="#ffffff" />
            <polygon points="190,85 185,95 205,85" fill="#ffffff" />
            <circle cx="205" cy="45" r="6" fill="#0E8A85" />
            <line x1="220" y1="42" x2="280" y2="42" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />
            <line x1="220" y1="52" x2="260" y2="52" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />

            {/* Audio Waveform */}
            <g transform="translate(200, 110)">
              {[12, 24, 8, 32, 18, 28, 10, 22, 34, 16, 26, 8, 20].map((h, i) => (
                <line
                  key={i}
                  x1={i * 8}
                  y1={20 - h / 2}
                  x2={i * 8}
                  y2={20 + h / 2}
                  stroke="#ffffff"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  opacity={0.85}
                />
              ))}
            </g>
          </svg>
        </div>
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 spans): Tabs, Scheduled Cards, Completed Interviews */}
        <div className="lg:col-span-2 space-y-6">
          {/* Tabs */}
          <div className="flex items-center gap-2">
            {["Upcoming 2", "Completed 3", "Practice"].map((tab) => {
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                    isActive
                      ? "bg-[#0B6E6E] text-white shadow-xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>

          {/* Scheduled Cards List */}
          <div className="space-y-4">
            {/* Card 1: Oct 23 */}
            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                {/* Date Badge */}
                <div className="h-14 w-14 rounded-2xl border border-slate-200 bg-white flex flex-col items-center justify-center shrink-0">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">OCT</span>
                  <span className="text-xl font-extrabold text-slate-900 leading-none">23</span>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Frontend Developer Intern
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 font-medium">
                    Nexa Labs · AI video interview · 25 min
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="rounded-md bg-slate-100 text-slate-700 px-2 py-0.5 text-[11px] font-semibold">
                      10:30 AM
                    </span>
                    <span className="rounded-md bg-[#dcfce7] text-[#15803d] px-2 py-0.5 text-[11px] font-bold">
                      Confirmed
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Link
                  href="/candidate/interviews/cand-app-1"
                  className="rounded-lg bg-[#0B6E6E] px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#095858] transition"
                >
                  Join
                </Link>
                <button
                  type="button"
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                >
                  Reschedule
                </button>
              </div>
            </div>

            {/* Card 2: Oct 27 */}
            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                {/* Date Badge */}
                <div className="h-14 w-14 rounded-2xl border border-slate-200 bg-white flex flex-col items-center justify-center shrink-0">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">OCT</span>
                  <span className="text-xl font-extrabold text-slate-900 leading-none">27</span>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Product Analyst
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 font-medium">
                    Cartwheel · Panel interview · 40 min
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="rounded-md bg-slate-100 text-slate-700 px-2 py-0.5 text-[11px] font-semibold">
                      3:00 PM
                    </span>
                    <span className="rounded-md bg-[#fef9c3] text-[#854d0e] px-2 py-0.5 text-[11px] font-bold">
                      Awaiting confirmation
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Link
                  href="/candidate/interviews/cand-app-6"
                  className="rounded-lg bg-[#0B6E6E] px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#095858] transition"
                >
                  Join
                </Link>
                <button
                  type="button"
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                >
                  Reschedule
                </button>
              </div>
            </div>
          </div>

          {/* Completed Interviews Section */}
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-slate-900">Completed interviews</h2>
              <Link href="/candidate/results" className="text-xs font-bold text-[#0B6E6E] hover:text-[#095858] hover:underline">
                All results
              </Link>
            </div>

            <div className="divide-y divide-slate-100">
              {/* Row 1 */}
              <div className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-[#0284c7] text-white flex items-center justify-center font-bold text-xs shrink-0">
                    S
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">Backend Intern</h4>
                    <p className="text-[11px] text-slate-400">Stackly · 20 Oct</p>
                  </div>
                </div>
                <span className="rounded-full bg-[#dcfce7] px-3 py-1 text-xs font-bold text-[#15803d]">
                  AI score 86
                </span>
              </div>

              {/* Row 2 */}
              <div className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-[#059669] text-white flex items-center justify-center font-bold text-xs shrink-0">
                    B
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">React Developer</h4>
                    <p className="text-[11px] text-slate-400">Brightwave · 14 Oct</p>
                  </div>
                </div>
                <span className="rounded-full bg-[#dcfce7] px-3 py-1 text-xs font-bold text-[#15803d]">
                  AI score 91
                </span>
              </div>

              {/* Row 3 */}
              <div className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-[#0891b2] text-white flex items-center justify-center font-bold text-xs shrink-0">
                    O
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">Junior Data Analyst</h4>
                    <p className="text-[11px] text-slate-400">Orbit Analytics · 10 Oct</p>
                  </div>
                </div>
                <span className="rounded-full bg-[#fef3c7] px-3 py-1 text-xs font-bold text-[#d97706]">
                  AI score 74
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (1 span): Practice Interview + Before You Join */}
        <div className="space-y-6">
          {/* Practice Interview Card */}
          <div className="rounded-2xl border border-slate-100 bg-white overflow-hidden shadow-xs">
            {/* Illustrated Orange Banner */}
            <div className="h-32 bg-gradient-to-tr from-[#ea580c] to-[#fb923c] p-4 flex items-center justify-center relative text-white">
              <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="23" />
                <line x1="8" y1="23" x2="16" y2="23" />
              </svg>
              <div className="absolute right-4 bottom-3 h-8 w-8 rounded-full bg-white/20 flex items-center justify-center">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </div>
            </div>

            <div className="p-5">
              <h3 className="text-sm font-bold text-slate-900">Practice interview</h3>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                Pick a topic and answer questions out loud. Your AI coach scores clarity, confidence and content.
              </p>

              {/* Topics */}
              <div className="mt-4 space-y-2.5">
                {/* Behavioral */}
                <div className="flex items-center justify-between p-3 rounded-xl border border-slate-100 hover:border-slate-200 transition">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">Behavioral questions</h4>
                    <p className="text-[10px] text-slate-400">10 min · Beginner</p>
                  </div>
                  <Link
                    href="/candidate/interviews/cand-app-1"
                    className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-200 transition"
                  >
                    Start
                  </Link>
                </div>

                {/* React and JavaScript */}
                <div className="flex items-center justify-between p-3 rounded-xl border border-slate-100 hover:border-slate-200 transition">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">React and JavaScript</h4>
                    <p className="text-[10px] text-slate-400">15 min · Intermediate</p>
                  </div>
                  <Link
                    href="/candidate/interviews/cand-app-1"
                    className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-200 transition"
                  >
                    Start
                  </Link>
                </div>

                {/* HR and salary talk */}
                <div className="flex items-center justify-between p-3 rounded-xl border border-slate-100 hover:border-slate-200 transition">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">HR and salary talk</h4>
                    <p className="text-[10px] text-slate-400">8 min · Beginner</p>
                  </div>
                  <Link
                    href="/candidate/interviews/cand-app-1"
                    className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-200 transition"
                  >
                    Start
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Before You Join Card */}
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 mb-4">Before you join</h3>
            <div className="space-y-3 text-xs text-slate-600">
              <div className="flex items-center gap-2.5">
                <svg className="w-4 h-4 text-emerald-500 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <span>Stable internet connection</span>
              </div>

              <div className="flex items-center gap-2.5">
                <svg className="w-4 h-4 text-emerald-500 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <span>Good light facing you</span>
              </div>

              <div className="flex items-center gap-2.5">
                <svg className="w-4 h-4 text-emerald-500 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <span>Quiet room, notifications off</span>
              </div>

              <div className="flex items-center gap-2.5 text-slate-400">
                <span className="h-4 w-4 rounded-full border border-slate-300 inline-block shrink-0" />
                <span>Keep your resume handy</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
