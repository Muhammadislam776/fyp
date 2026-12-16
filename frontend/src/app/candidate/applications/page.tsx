"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { authenticatedFetch } from "@/lib/auth";

export type Application = {
  id: string;
  appliedJobId?: string;
  appliedJobTitle?: string;
  company?: string;
  appliedDate?: string;
  status?: string;
  matchScore?: number;
  overallScore?: number;
};

function getCompanyAvatarColor(company: string) {
  const c = (company || "").toLowerCase();
  if (c.includes("brdigitech") || c.includes("brd")) return "bg-[#0B6E6E]";
  if (c.includes("nexa")) return "bg-[#0F1F33]";
  if (c.includes("pixel")) return "bg-[#0E8A85]";
  if (c.includes("orbit")) return "bg-[#0284C7]";
  if (c.includes("bright")) return "bg-[#16A34A]";
  if (c.includes("stack")) return "bg-[#1A3350]";
  if (c.includes("secure")) return "bg-[#095858]";
  return "bg-[#0B6E6E]";
}

function getProgressSegments(status: string) {
  const s = status.toLowerCase();
  const isInactive = s.includes("not selected") || s.includes("withdrawn") || s.includes("rejected");
  if (isInactive) return [false, false, false, false];
  if (s.includes("offer") || s.includes("selected")) return [true, true, true, true];
  if (s.includes("completed")) return [true, true, true, false];
  if (s.includes("scheduled") || s.includes("interview")) return [true, true, false, false];
  return [true, false, false, false];
}

function getStatusPill(status: string) {
  const s = status.toLowerCase();
  if (s.includes("scheduled"))
    return <span className="inline-block rounded-full bg-[#E0F2FE] dark:bg-[#0284C7]/15 text-[#075985] dark:text-[#38BDF8] px-2.5 py-0.5 text-[10px] font-semibold">Interview scheduled</span>;
  if (s.includes("sent") || s.includes("submitted") || s.includes("applied"))
    return <span className="inline-block rounded-full bg-[#CCE9E7] dark:bg-[#0E8A85]/20 text-[#095858] dark:text-[#4FB3AD] px-2.5 py-0.5 text-[10px] font-semibold">Application sent</span>;
  if (s.includes("review"))
    return <span className="inline-block rounded-full bg-[#FEF3C7] dark:bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24] px-2.5 py-0.5 text-[10px] font-semibold">Under review</span>;
  if (s.includes("offer"))
    return <span className="inline-block rounded-full bg-[#D1FAE5] dark:bg-[#16A34A]/15 text-[#065F46] dark:text-[#4ADE80] px-2.5 py-0.5 text-[10px] font-semibold">Offer received</span>;
  if (s.includes("completed"))
    return <span className="inline-block rounded-full bg-[#DCFCE7] dark:bg-[#16A34A]/15 text-[#166534] dark:text-[#4ADE80] px-2.5 py-0.5 text-[10px] font-semibold">Interview completed</span>;
  if (s.includes("withdrawn"))
    return <span className="inline-block rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 px-2.5 py-0.5 text-[10px] font-semibold">Withdrawn</span>;
  if (s.includes("not selected"))
    return <span className="inline-block rounded-full bg-red-100 dark:bg-red-500/15 text-red-600 dark:text-red-400 px-2.5 py-0.5 text-[10px] font-semibold">Not selected</span>;
  return <span className="inline-block rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 px-2.5 py-0.5 text-[10px] font-semibold">{status}</span>;
}

export default function MyApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("All");

  const loadApplications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authenticatedFetch("/api/applications/");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setApplications(data);
        }
      }
    } catch {
      // keep empty
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  // Dynamic counts
  const allCount = applications.length;
  const reviewCount = applications.filter((a) => {
    const s = (a.status || "").toLowerCase();
    return s.includes("review") || s.includes("sent") || s.includes("submitted") || s.includes("applied");
  }).length;
  const interviewCount = applications.filter((a) => {
    const s = (a.status || "").toLowerCase();
    return s.includes("interview") || s.includes("scheduled") || s.includes("completed");
  }).length;
  const offerCount = applications.filter((a) => {
    const s = (a.status || "").toLowerCase();
    return s.includes("offer") || s.includes("selected");
  }).length;
  const closedCount = applications.filter((a) => {
    const s = (a.status || "").toLowerCase();
    return s.includes("not selected") || s.includes("withdrawn") || s.includes("rejected");
  }).length;

  const tabs = [
    { label: "All", count: allCount },
    { label: "In review", count: reviewCount },
    { label: "Interview", count: interviewCount },
    { label: "Offers", count: offerCount },
    { label: "Closed", count: closedCount },
  ];

  const filteredApps = applications.filter((app) => {
    const s = (app.status || "").toLowerCase();
    if (activeTab === "In review") return s.includes("review") || s.includes("sent") || s.includes("submitted") || s.includes("applied");
    if (activeTab === "Interview") return s.includes("interview") || s.includes("scheduled") || s.includes("completed");
    if (activeTab === "Offers") return s.includes("offer") || s.includes("selected");
    if (activeTab === "Closed") return s.includes("not selected") || s.includes("withdrawn") || s.includes("rejected");
    return true;
  });

  return (
    <div className="space-y-5 pb-10">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            My Applications
          </h1>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Track every role from application to offer.
          </p>
        </div>
        <Link
          href="/candidate/jobs"
          className="rounded-xl bg-sky-600 px-4 py-2 text-[11px] font-bold text-white shadow-sm hover:bg-sky-700 transition shrink-0"
        >
          Find more jobs
        </Link>
      </div>

      {/* Pipeline Stats */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700/70 bg-white dark:bg-[#151f32] p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold text-slate-800 dark:text-white">Your pipeline</h2>
          <span className="text-[10px] text-slate-400 font-medium">All time</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <div className="text-2xl font-black text-slate-900 dark:text-white">{allCount}</div>
            <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">Applied</div>
            <div className="mt-2 h-1 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div className="h-full w-full bg-[#0B6E6E] rounded-full" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900 dark:text-white">{reviewCount}</div>
            <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">Reviewed</div>
            <div className="mt-2 h-1 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div className="h-full bg-[#1A3350] dark:bg-[#4FB3AD] rounded-full" style={{ width: allCount > 0 ? `${(reviewCount / allCount) * 100}%` : "0%" }} />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900 dark:text-white">{interviewCount}</div>
            <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">Interviews</div>
            <div className="mt-2 h-1 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div className="h-full bg-[#F59E0B] rounded-full" style={{ width: allCount > 0 ? `${(interviewCount / allCount) * 100}%` : "0%" }} />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900 dark:text-white">{offerCount}</div>
            <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">Offers</div>
            <div className="mt-2 h-1 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div className="h-full bg-[#16A34A] rounded-full" style={{ width: allCount > 0 ? `${(offerCount / allCount) * 100}%` : "0%" }} />
            </div>
          </div>
        </div>
      </div>

      {/* Applications Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700/70 bg-white dark:bg-[#111C2E] p-4 shadow-sm">
        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 mb-4">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.label;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => setActiveTab(tab.label)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                  isActive
                    ? "bg-[#0B6E6E] text-white shadow-sm"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                {tab.label} {tab.count}
              </button>
            );
          })}
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
        <div className="min-w-[640px] divide-y divide-slate-100 dark:divide-slate-800/50">
          <div className="grid grid-cols-12 pb-2 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            <div className="col-span-4">Role</div>
            <div className="col-span-2">Applied</div>
            <div className="col-span-3">Progress</div>
            <div className="col-span-2">Status</div>
            <div className="col-span-1 text-right">Action</div>
          </div>

          {loading ? (
            <div className="py-8 text-center text-xs text-slate-400">Loading applications...</div>
          ) : filteredApps.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              {applications.length === 0 ? "No applications yet. Start applying for jobs!" : "No applications in this category."}
            </div>
          ) : (
            filteredApps.map((app) => {
              const segments = getProgressSegments(app.status || "");
              const isOffer = (app.status || "").toLowerCase().includes("offer");
              const avatarColor = getCompanyAvatarColor(app.company || "");

              return (
                <div key={app.id} className="grid grid-cols-12 py-3 items-center gap-2">
                  {/* Role & Company */}
                  <div className="col-span-4 flex items-center gap-2.5 min-w-0">
                    <div className={`h-8 w-8 rounded-lg ${avatarColor} text-white flex items-center justify-center font-bold text-[11px] shrink-0`}>
                      {app.company ? app.company[0].toUpperCase() : "A"}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                        {app.appliedJobTitle}
                      </p>
                      <p className="text-[10px] text-slate-400 truncate">
                        {app.company}
                      </p>
                    </div>
                  </div>

                  {/* Applied Date */}
                  <div className="col-span-2 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    {app.appliedDate || "—"}
                  </div>

                  {/* Progress Segments */}
                  <div className="col-span-3 flex items-center gap-1">
                    {segments.map((active, idx) => (
                      <div
                        key={idx}
                        className={`h-1.5 w-5 rounded-full transition ${
                          active
                            ? isOffer
                              ? "bg-[#16A34A]"
                              : "bg-[#0B6E6E]"
                            : "bg-slate-200 dark:bg-slate-700"
                        }`}
                      />
                    ))}
                  </div>

                  {/* Status Pill */}
                  <div className="col-span-2">
                    {getStatusPill(app.status || "Under review")}
                  </div>

                  {/* View Action */}
                  <div className="col-span-1 text-right">
                    <Link
                      href={`/candidate/applications/${app.id}`}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[10px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                    >
                      View
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
