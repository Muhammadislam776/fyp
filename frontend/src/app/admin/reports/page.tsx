"use client";

import { useCallback, useEffect, useState } from "react";
import { authenticatedFetch } from "@/lib/auth";
import ReportDocumentPreview from "./ReportDocumentPreview";
import ReportCustomizerSidebar from "./ReportCustomizerSidebar";
import { exportReportAsPng } from "./exportImage";
import {
  ApplicationRow,
  CandidateRow,
  DEFAULT_REPORT_CONFIG,
  DashboardMetrics,
  JobRow,
  REPORT_DESIGNS,
  RecruiterRow,
  ReportCategory,
  ReportConfig,
} from "./types";

const CONFIG_STORAGE_KEY = "smarthire_admin_report_config_v1";

function escapeCsv(val: unknown): string {
  const s = String(val ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function escapeHtml(val: unknown): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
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
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [recruiters, setRecruiters] = useState<RecruiterRow[]>([]);
  const [candidates, setCandidates] = useState<CandidateRow[]>([]);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [applications, setApplications] = useState<ApplicationRow[]>([]);
  const [config, setConfig] = useState<ReportConfig>(DEFAULT_REPORT_CONFIG);
  const [exportingImage, setExportingImage] = useState(false);

  // Load persisted studio config
  useEffect(() => {
    try {
      const saved = localStorage.getItem(CONFIG_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<ReportConfig>;
        setConfig((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      // ignore invalid storage
    }
  }, []);

  function updateConfig(patch: Partial<ReportConfig>) {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  }

  function resetConfig() {
    setConfig(DEFAULT_REPORT_CONFIG);
    try {
      localStorage.removeItem(CONFIG_STORAGE_KEY);
    } catch {
      // ignore
    }
  }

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
        headers: ["App ID", "Candidate", "Email", "Job Title", "Company", "Match %", "Overall Score", "Recommendation", "Status", "Applied Date"],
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

  async function handleExport(format: "pdf" | "image" | "csv") {
    const { headers, rows } = getRowsForCategory(category);
    const stamp = new Date().toISOString().slice(0, 10);
    const baseName = `smarthire-${category}-report-${stamp}`;

    if (format === "csv") {
      const csv = [headers.map(escapeCsv).join(","), ...rows.map((r) => r.map(escapeCsv).join(","))].join("\n");
      downloadBlob(csv, `${baseName}.csv`, "text/csv;charset=utf-8;");
      return;
    }

    if (format === "image") {
      setExportingImage(true);
      try {
        await exportReportAsPng({
          config,
          category,
          headers,
          rows,
          metrics,
          filename: baseName,
        });
      } finally {
        setExportingImage(false);
      }
      return;
    }

    // Printable styled PDF matching ReportDocumentPreview
    const design = REPORT_DESIGNS.find((d) => d.id === config.design) || REPORT_DESIGNS[0];
    const isHero = config.design === "executive-banner";
    const isCert = config.structure === "certificate-attestation" || config.design === "certificate-royal";
    const generatedDate = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    const bgLayer = config.customDesignBgDataUrl
      ? `<div style="position:absolute;inset:0;background-image:url('${config.customDesignBgDataUrl}');background-size:cover;background-position:center;opacity:${config.customDesignOpacity};pointer-events:none;"></div>`
      : "";

    const logoHtml = config.logoDataUrl
      ? `<img src="${config.logoDataUrl}" alt="Logo" style="height:${config.logoSize}px;width:auto;object-fit:contain;border-radius:8px;" />`
      : `<div style="height:${config.logoSize}px;width:${config.logoSize}px;border-radius:12px;background:${design.primary};color:#fff;font-weight:900;font-size:${Math.max(16, Math.round(config.logoSize * 0.36))}px;display:flex;align-items:center;justify-content:center;">${escapeHtml(config.organizationName.slice(0, 2).toUpperCase() || "SH")}</div>`;

    const signatureImgSrc =
      config.signatureMode === "draw"
        ? config.signatureDrawnDataUrl
        : config.signatureMode === "upload"
        ? config.signatureUploadedDataUrl
        : null;

    const signatureGraphic = signatureImgSrc
      ? `<img src="${signatureImgSrc}" alt="Signature" style="max-height:48px;width:auto;object-fit:contain;" />`
      : `<span style="font-family:'Brush Script MT','Segoe Script',cursive;font-size:24px;color:${design.primary};">${escapeHtml(config.signatureTypedName || config.signatoryName || "Authorized")}</span>`;

    const kpiHtml = config.showKpis
      ? `<div style="display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin-top:18px;">
          ${[
            ["Total Recruiters", metrics?.total_recruiters ?? 0],
            ["Approved", metrics?.approved_recruiters ?? 0],
            ["Candidates", metrics?.total_candidates ?? 0],
            ["Active Jobs", metrics?.active_jobs ?? 0],
            ["Applications", metrics?.total_applications ?? 0],
            ["Interviews", metrics?.completed_interviews ?? 0],
          ]
            .map(
              ([label, val]) => `
            <div style="border:1px solid ${design.border};border-radius:10px;padding:10px 6px;text-align:center;background:#fff;">
              <div style="font-size:18px;font-weight:900;color:${design.primary};">${val}</div>
              <div style="font-size:9px;font-weight:700;text-transform:uppercase;color:#64748b;margin-top:2px;">${label}</div>
            </div>`
            )
            .join("")}
        </div>`
      : "";

    const printWin = window.open("", "_blank", "width=1024,height=780");
    if (!printWin) return;
    printWin.document.write(`
      <html>
        <head>
          <title>${escapeHtml(baseName)}</title>
          <style>
            @page { margin: 14mm; }
            body { font-family: Arial, sans-serif; color: #0f172a; margin: 0; padding: 12px; background: #fff; }
            table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 11px; }
            th, td { border: 1px solid #e2e8f0; padding: 7px 8px; text-align: left; }
            th { background: ${design.primary}; color: #fff; font-weight: bold; text-transform: uppercase; font-size: 10px; }
          </style>
        </head>
        <body>
          <div style="position:relative;overflow:hidden;background:${design.surface};border:2px solid ${design.border};border-radius:16px;padding:${isHero ? "0" : "24px"};${isCert && !isHero ? `outline:2px double ${design.accent};outline-offset:-10px;` : ""}">
            ${bgLayer}
            ${isHero ? `<div style="position:relative;z-index:1;background:linear-gradient(135deg,${design.primary},#132C2A);color:#fff;padding:24px;">` : `<div style="position:relative;z-index:1;">`}
            ${!isCert && !isHero ? `<div style="height:6px;border-radius:999px;background:linear-gradient(90deg,${design.primary},${design.accent});margin-bottom:18px;"></div>` : ""}
            <div style="border-bottom:1px solid ${isHero ? "rgba(255,255,255,0.2)" : design.border};padding-bottom:16px;">
              <div style="margin-bottom:10px;margin-left:${config.logoX}%;transform:translate(-${config.logoX * 0.6}%,${config.logoY}px);display:inline-block;">
                ${logoHtml}
              </div>
              <div style="display:flex;justify-content:space-between;align-items:flex-end;${isCert || config.orgHeaderAlign === "center" ? "flex-direction:column;align-items:center;text-align:center;" : config.orgHeaderAlign === "right" ? "flex-direction:column;align-items:flex-end;text-align:right;" : ""}">
                <div>
                  <div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:2px;color:${isHero ? "#FDBA9E" : design.accent};">${escapeHtml(config.departmentTagline)}</div>
                  <div style="font-size:22px;font-weight:900;color:${isHero ? "#FFFFFF" : design.primary};margin-top:4px;">${escapeHtml(config.organizationName)}</div>
                  <div style="font-size:14px;font-weight:700;color:${isHero ? "#E2ECEA" : "#334155"};margin-top:2px;">${escapeHtml(config.reportTitle)}</div>
                </div>
                <div style="font-size:11px;color:${isHero ? "#E2ECEA" : "#64748B"};text-align:${isCert || config.orgHeaderAlign === "center" ? "center" : "right"};margin-top:8px;">
                  <div><strong>Ref:</strong> ${escapeHtml(config.referenceId)}</div>
                  ${config.showFooterDate ? `<div><strong>Issued:</strong> ${escapeHtml(generatedDate)}</div>` : ""}
                </div>
              </div>
            </div>
            ${isHero ? `</div><div style="position:relative;z-index:1;padding:24px;">` : ""}

            ${
              config.showNarrative
                ? `<div style="margin-top:14px;padding:12px 14px;border-radius:10px;background:#f8fafc;border-left:4px solid ${design.accent};font-size:12px;line-height:1.5;color:#334155;">${escapeHtml(config.executiveSummary)}</div>`
                : ""
            }

            ${kpiHtml}

            ${
              config.showTable
                ? `<div style="margin-top:18px;">
                    <div style="font-size:11px;font-weight:800;text-transform:uppercase;color:${design.primary};">Verified Records (${rows.length})</div>
                    <table>
                      <thead><tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead>
                      <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c ?? "-")}</td>`).join("")}</tr>`).join("")}</tbody>
                    </table>
                  </div>`
                : ""
            }

            <div style="position:relative;margin-top:28px;padding-top:18px;border-top:1px solid ${design.border};min-height:140px;">
              ${
                config.showSeal
                  ? `<div style="position:absolute;bottom:8px;left:${config.sealX}%;transform:translate(-${config.sealX * 0.4}%,${config.sealY}px);display:flex;align-items:center;gap:12px;">
                      ${
                        config.sealDataUrl
                          ? `<img src="${config.sealDataUrl}" alt="Official Seal" style="height:${config.sealSize}px;width:${config.sealSize}px;object-fit:contain;border-radius:999px;filter:contrast(${config.sealSharpness}%);" />`
                          : `<div style="width:${config.sealSize}px;height:${config.sealSize}px;border-radius:999px;border:2px dashed ${design.accent};background:${design.badgeBg};color:${design.primary};filter:contrast(${config.sealSharpness}%);display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:9px;font-weight:900;">
                              <span>VERIFIED</span><span>OFFICIAL</span><span>SEAL</span>
                            </div>`
                      }
                      <div style="font-size:11px;color:#64748b;">
                        <div style="font-weight:700;color:${design.primary};">Authenticated System Report</div>
                        <div>${escapeHtml(config.organizationName)}</div>
                      </div>
                    </div>`
                  : ""
              }
              ${
                config.showSignature
                  ? `<div style="position:absolute;bottom:8px;left:${config.signatureX}%;transform:translate(-${config.signatureX * 0.5}%,${config.signatureY}px);text-align:center;min-width:170px;">
                      <div style="height:46px;display:flex;align-items:flex-end;justify-content:center;margin-bottom:4px;">${signatureGraphic}</div>
                      <div style="border-top:1px solid ${design.primary};padding-top:4px;">
                        <div style="font-size:12px;font-weight:800;color:${design.primary};">${escapeHtml(config.signatoryName)}</div>
                        <div style="font-size:10px;color:#64748b;">${escapeHtml(config.signatoryTitle)}</div>
                      </div>
                    </div>`
                  : ""
              }
            </div>
            </div>
          </div>
          <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>
        </body>
      </html>
    `);
    printWin.document.close();
  }

  const { headers, rows } = getRowsForCategory(category);

  return (
    <div className="space-y-6 pb-12">
      {/* Top Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">
            Report Studio &amp; Executive Export
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Choose a report design, customize organization branding, drag your logo or signature into place, and export in any format.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer self-start sm:self-auto"
        >
          {loading ? "Refreshing..." : "Refresh Live Data"}
        </button>
      </div>

      {/* Main Split Workspace: Left = Controls + Live Document Canvas, Right = Full-Height Customization Sidebar */}
      <div className="flex flex-col xl:flex-row gap-6 items-stretch">
        <div className="flex-1 min-w-0 w-full space-y-5">
          {/* Dataset Selector & Download Format Bar */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-4">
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
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                    category === tab.id
                      ? "bg-[#234E4B] text-white shadow-xs"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
              <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                Export Report
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => void handleExport("pdf")}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#EC6745] to-[#D95636] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-95 cursor-pointer"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="12" y1="18" x2="12" y2="12" />
                    <polyline points="9 15 12 18 15 15" />
                  </svg>
                  Download PDF
                </button>

                <button
                  type="button"
                  onClick={() => void handleExport("image")}
                  disabled={exportingImage}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0B6E6E] to-[#095858] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-95 disabled:opacity-60 cursor-pointer"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <polyline points="21 15 16 10 5 21" />
                  </svg>
                  {exportingImage ? "Rendering PNG..." : "Download Image"}
                </button>

                <button
                  type="button"
                  onClick={() => void handleExport("csv")}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#234E4B] to-[#193B39] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-95 cursor-pointer"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  Download CSV
                </button>
              </div>
            </div>
          </div>

          {/* Interactive Report / Certificate Document Preview */}
          <ReportDocumentPreview
            config={config}
            onChangeConfig={updateConfig}
            category={category}
            headers={headers}
            rows={rows}
            metrics={metrics}
            loading={loading}
          />
        </div>

        {/* Right-side Report Studio Customization Sidebar */}
        <ReportCustomizerSidebar
          config={config}
          onChangeConfig={updateConfig}
          onReset={resetConfig}
        />
      </div>
    </div>
  );
}
