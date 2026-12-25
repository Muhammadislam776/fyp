"use client";

import { useCallback, useEffect, useState } from "react";
import { authenticatedFetch } from "@/lib/auth";

type ReportCategory = "summary" | "recruiters" | "candidates" | "jobs" | "applications";

type DashboardData = {
  metrics: {
    total_candidates: number;
    total_recruiters: number;
    pending_recruiters: number;
    approved_recruiters: number;
    rejected_recruiters: number;
    total_jobs: number;
    active_jobs: number;
    total_applications: number;
    completed_interviews: number;
  };
};

type RecruiterRow = {
  id: number;
  full_name: string;
  email: string;
  company_name: string;
  designation: string;
  contact_number: string;
  recruiter_status: string;
  date_joined: string;
  job_count: number;
};

type CandidateRow = {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  location: string;
  experience: string;
  career_level: string;
  date_joined: string;
  application_count: number;
};

type JobRow = {
  id: string;
  title: string;
  company: string;
  location: string;
  employment_type: string;
  work_mode: string;
  expiry_status: string;
  applicant_count: number;
  posted_date: string;
};

type ApplicationRow = {
  id: string;
  name: string;
  email: string;
  applied_job_title: string;
  company: string;
  match_score: number;
  overall_score: number;
  recommendation: string;
  status: string;
  applied_date: string;
};

function escapeCsv(val: unknown): string {
  const s = String(val ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function downloadBlob(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 100);
}

export default function AdminReportsPage() {
  const [category, setCategory] = useState<ReportCategory>("summary");
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState<DashboardData["metrics"] | null>(null);
  const [recruiters, setRecruiters] = useState<RecruiterRow[]>([]);
  const [candidates, setCandidates] = useState<CandidateRow[]>([]);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [applications, setApplications] = useState<ApplicationRow[]>([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dashRes, recRes, candRes, jobRes, appRes] = await Promise.all([
        authenticatedFetch("/api/admin/dashboard/"),
        authenticatedFetch("/api/admin/recruiters/"),
        authenticatedFetch("/api/admin/candidates/"),
        authenticatedFetch("/api/admin/jobs/"),
        authenticatedFetch("/api/admin/applications/"),
      ]);
      if (dashRes.ok) {
        const d = await dashRes.json();
        setMetrics(d.metrics || null);
      }
      if (recRes.ok) setRecruiters(await recRes.json());
      if (candRes.ok) setCandidates(await candRes.json());
      if (jobRes.ok) setJobs(await jobRes.json());
      if (appRes.ok) {
        const a = await appRes.json();
        setApplications(Array.isArray(a?.applications) ? a.applications : []);
      }
    } catch {
      // keep existing state
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  function getRowsForCategory(cat: ReportCategory): { headers: string[]; rows: (string | number)[][] } {
    if (cat === "recruiters") {
      return {
        headers: ["ID", "Name", "Email", "Company", "Designation", "Phone", "Status", "Jobs Posted", "Joined"],
        rows: recruiters.map((r) => [
          r.id,
          r.full_name,
          r.email,
          r.company_name,
          r.designation,
          r.contact_number || "-",
          r.recruiter_status,
          r.job_count,
          r.date_joined,
        ]),
      };
    }
    if (cat === "candidates") {
      return {
        headers: ["ID", "Name", "Email", "Phone", "Location", "Experience", "Career Level", "Applications", "Joined"],
        rows: candidates.map((c) => [
          c.id,
          c.full_name,
          c.email,
          c.phone || "-",
          c.location || "-",
          c.experience || "-",
          c.career_level || "-",
          c.application_count,
          c.date_joined,
        ]),
      };
    }
    if (cat === "jobs") {
      return {
        headers: ["Job ID", "Title", "Company", "Location", "Type", "Work Mode", "Status", "Applicants", "Posted"],
        rows: jobs.map((j) => [
          j.id,
          j.title,
          j.company,
          j.location,
          j.employment_type,
          j.work_mode,
          j.expiry_status,
          j.applicant_count,
          j.posted_date,
        ]),
      };
    }
    if (cat === "applications") {
      return {
        headers: ["App ID", "Candidate", "Email", "Job Title", "Company", "Match %", "Interview Score", "Recommendation", "Status", "Applied Date"],
        rows: applications.map((a) => [
          a.id,
          a.name,
          a.email,
          a.applied_job_title,
          a.company,
          a.match_score ?? 0,
          a.overall_score ?? 0,
          a.recommendation || "-",
          a.status || "-",
          a.applied_date || "-",
        ]),
      };
    }
    const m = metrics;
    return {
      headers: ["Metric", "Value"],
      rows: [
        ["Total Recruiters", m?.total_recruiters ?? recruiters.length],
        ["Approved Recruiters", m?.approved_recruiters ?? 0],
        ["Pending Recruiters", m?.pending_recruiters ?? 0],
        ["Rejected Recruiters", m?.rejected_recruiters ?? 0],
        ["Total Candidates", m?.total_candidates ?? candidates.length],
        ["Total Job Openings", m?.total_jobs ?? jobs.length],
        ["Active Job Openings", m?.active_jobs ?? 0],
        ["Total Applications", m?.total_applications ?? applications.length],
        ["Completed Interviews", m?.completed_interviews ?? 0],
      ],
    };
  }

  function handleExport(format: "csv" | "excel" | "json" | "pdf") {
    const { headers, rows } = getRowsForCategory(category);
    const stamp = new Date().toISOString().slice(0, 10);
    const baseName = `smarthire-${category}-report-${stamp}`;

    if (format === "csv") {
      const csv = [headers.map(escapeCsv).join(","), ...rows.map((r) => r.map(escapeCsv).join(","))].join("\n");
      downloadBlob(csv, `${baseName}.csv`, "text/csv;charset=utf-8;");
      return;
    }

    if (format === "excel") {
      const htmlTable = `
        <html><head><meta charset="utf-8" /></head><body>
        <table border="1">
          <thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
          <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${String(c ?? "")}</td>`).join("")}</tr>`).join("")}</tbody>
        </table></body></html>`;
      downloadBlob(htmlTable, `${baseName}.xls`, "application/vnd.ms-excel;charset=utf-8;");
      return;
    }

    if (format === "json") {
      const payload = rows.map((row) =>
        Object.fromEntries(headers.map((h, i) => [h, row[i]]))
      );
      downloadBlob(JSON.stringify({ generatedAt: new Date().toISOString(), report: category, records: payload }, null, 2), `${baseName}.json`, "application/json");
      return;
    }

    // Printable PDF via browser print dialog
    const printWin = window.open("", "_blank", "width=960,height=720");
    if (!printWin) return;
    printWin.document.write(`
      <html>
        <head>
          <title>${baseName}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; }
            h1 { font-size: 20px; margin-bottom: 4px; color: #234E4B; }
            p { font-size: 12px; color: #64748b; margin-top: 0; }
            table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 11px; }
            th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; }
            th { background: #f1f5f9; font-weight: bold; }
          </style>
        </head>
        <body>
          <h1>SmartHire — ${category.charAt(0).toUpperCase() + category.slice(1)} Report</h1>
          <p>Generated on ${new Date().toLocaleString()}</p>
          <table>
            <thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
            <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${String(c ?? "")}</td>`).join("")}</tr>`).join("")}</tbody>
          </table>
          <script>window.onload = function(){ window.print(); };</script>
        </body>
      </html>
    `);
    printWin.document.close();
  }

  const { headers, rows } = getRowsForCategory(category);

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Platform Reports &amp; Export
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Generate executive reports across recruiters, candidates, jobs, and interview pipelines in multiple formats.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition cursor-pointer"
        >
          {loading ? "Refreshing..." : "Refresh Data"}
        </button>
      </div>

      {/* Report Dataset Selector + Export Buttons */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "summary", label: "Executive Summary" },
                { id: "recruiters", label: `Recruiters (${recruiters.length})` },
                { id: "candidates", label: `Candidates (${candidates.length})` },
                { id: "jobs", label: `Job Openings (${jobs.length})` },
                { id: "applications", label: `Applications & Results (${applications.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                  category === tab.id
                    ? "bg-[#234E4B] text-white shadow-xs"
                    : "bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-700">
          <span className="text-xs font-semibold text-slate-500 mr-2">Download Format:</span>
          <button
            type="button"
            onClick={() => handleExport("csv")}
            className="rounded-xl bg-[#234E4B] hover:bg-[#193B39] px-4 py-2 text-xs font-bold text-white transition cursor-pointer"
          >
            Download CSV
          </button>
          <button
            type="button"
            onClick={() => handleExport("excel")}
            className="rounded-xl bg-[#0B6E6E] hover:bg-[#095858] px-4 py-2 text-xs font-bold text-white transition cursor-pointer"
          >
            Download Excel (.xls)
          </button>
          <button
            type="button"
            onClick={() => handleExport("json")}
            className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition cursor-pointer"
          >
            Download JSON
          </button>
          <button
            type="button"
            onClick={() => handleExport("pdf")}
            className="rounded-xl bg-[#EC6745] hover:bg-[#D95636] px-4 py-2 text-xs font-bold text-white transition cursor-pointer"
          >
            Print / Save as PDF
          </button>
        </div>
      </div>

      {/* Live Preview Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-5 shadow-xs overflow-x-auto">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Report Preview ({rows.length} rows)
          </h2>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-slate-400">Loading report dataset...</div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 text-[11px] font-bold uppercase text-slate-500">
                {headers.map((h) => (
                  <th key={h} className="px-3 py-2.5 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
              {rows.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-700/40">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3 py-2.5 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      {String(cell ?? "-")}
                    </td>
                  ))}
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={headers.length} className="px-3 py-8 text-center text-slate-400">
                    No records available for this report.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
