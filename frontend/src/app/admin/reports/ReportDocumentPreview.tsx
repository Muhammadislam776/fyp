"use client";

import React, { useRef, useState } from "react";
import {
  DashboardMetrics,
  REPORT_DESIGNS,
  ReportCategory,
  ReportConfig,
} from "./types";

interface ReportDocumentPreviewProps {
  config: ReportConfig;
  onChangeConfig: (patch: Partial<ReportConfig>) => void;
  category: ReportCategory;
  headers: string[];
  rows: (string | number)[][];
  metrics: DashboardMetrics | null;
  loading: boolean;
}

export default function ReportDocumentPreview({
  config,
  onChangeConfig,
  category,
  headers,
  rows,
  metrics,
  loading,
}: ReportDocumentPreviewProps) {
  const design = REPORT_DESIGNS.find((d) => d.id === config.design) || REPORT_DESIGNS[0];
  const isHero = config.design === "executive-banner";
  const isRoyal = config.design === "certificate-royal";
  const isSplit = config.design === "ledger-split";
  const isSwiss = config.design === "swiss-editorial";
  const isCertStructure = config.structure === "certificate-attestation" || isRoyal;
  const isBrief = config.structure === "board-brief";

  const logoZoneRef = useRef<HTMLDivElement | null>(null);
  const sigZoneRef = useRef<HTMLDivElement | null>(null);
  const [draggingTarget, setDraggingTarget] = useState<"logo" | "signature" | "seal" | null>(null);

  const generatedDate = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  function handleLogoPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingTarget("logo");
    const startX = e.clientX;
    const startY = e.clientY;
    const initLogoX = config.logoX;
    const initLogoY = config.logoY;
    const zoneWidth = logoZoneRef.current?.clientWidth || 600;

    function onMove(ev: PointerEvent) {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      const nextX = Math.max(0, Math.min(100, Math.round(initLogoX + (dx / Math.max(zoneWidth - 90, 160)) * 100)));
      const nextY = Math.max(-16, Math.min(36, Math.round(initLogoY + dy)));
      onChangeConfig({ logoX: nextX, logoY: nextY });
    }

    function onUp() {
      setDraggingTarget(null);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  function handleSignaturePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingTarget("signature");
    const startX = e.clientX;
    const startY = e.clientY;
    const initSigX = config.signatureX;
    const initSigY = config.signatureY;
    const zoneWidth = sigZoneRef.current?.clientWidth || 600;

    function onMove(ev: PointerEvent) {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      const nextX = Math.max(0, Math.min(82, Math.round(initSigX + (dx / Math.max(zoneWidth - 160, 180)) * 82)));
      const nextY = Math.max(-120, Math.min(120, Math.round(initSigY + dy)));
      onChangeConfig({ signatureX: nextX, signatureY: nextY });
    }

    function onUp() {
      setDraggingTarget(null);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  function handleSealPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingTarget("seal");
    const startX = e.clientX;
    const startY = e.clientY;
    const initSealX = config.sealX;
    const initSealY = config.sealY;
    const zoneWidth = sigZoneRef.current?.clientWidth || 600;

    function onMove(ev: PointerEvent) {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      const nextX = Math.max(0, Math.min(82, Math.round(initSealX + (dx / Math.max(zoneWidth - 140, 180)) * 82)));
      const nextY = Math.max(-120, Math.min(120, Math.round(initSealY + dy)));
      onChangeConfig({ sealX: nextX, sealY: nextY });
    }

    function onUp() {
      setDraggingTarget(null);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  const kpiCards = [
    { label: "Total Recruiters", value: metrics?.total_recruiters ?? 0 },
    { label: "Approved Recruiters", value: metrics?.approved_recruiters ?? 0 },
    { label: "Active Candidates", value: metrics?.total_candidates ?? 0 },
    { label: "Active Job Openings", value: metrics?.active_jobs ?? 0 },
    { label: "Total Applications", value: metrics?.total_applications ?? 0 },
    { label: "Completed Interviews", value: metrics?.completed_interviews ?? 0 },
  ];

  const signatureImgSrc =
    config.signatureMode === "draw"
      ? config.signatureDrawnDataUrl
      : config.signatureMode === "upload"
      ? config.signatureUploadedDataUrl
      : null;

  const orgSizeClass =
    config.orgNameSize === "xl"
      ? "text-2xl sm:text-3xl"
      : config.orgNameSize === "md"
      ? "text-lg sm:text-xl"
      : "text-xl sm:text-2xl";

  const alignClass =
    config.orgHeaderAlign === "center" || isCertStructure
      ? "items-center text-center"
      : config.orgHeaderAlign === "right"
      ? "items-end text-right"
      : "items-start text-left";

  const tableBlock = config.showTable && (
    <div className="mt-5">
      <div className="flex items-center justify-between mb-2.5">
        <h4
          className="text-xs font-extrabold uppercase tracking-wider"
          style={{ color: design.primary }}
        >
          {isSwiss ? "03 / Verified Records Ledger" : `Verified Records (${rows.length})`}
        </h4>
        <span className="text-[11px] font-medium text-[#64748B]">
          Live Database Snapshot
        </span>
      </div>

      {loading ? (
        <div className="py-10 text-center text-xs text-[#64748B] border rounded-xl bg-white/80">
          Loading live platform records...
        </div>
      ) : (
        <div
          className="overflow-x-auto rounded-xl border bg-white/95"
          style={{ borderColor: design.border }}
        >
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr
                style={{
                  backgroundColor: design.primary,
                  color: "#FFFFFF",
                }}
              >
                {headers.map((h) => (
                  <th key={h} className="px-3 py-2.5 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {rows.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/80">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3 py-2.5 text-[#1E293B] whitespace-nowrap">
                      {String(cell ?? "-")}
                    </td>
                  ))}
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={headers.length} className="px-3 py-8 text-center text-[#64748B]">
                    No records available for this dataset.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const kpiBlock = config.showKpis && (
    <div className="mt-5">
      {isSwiss && (
        <h4 className="text-xs font-extrabold uppercase tracking-wider mb-2.5" style={{ color: design.primary }}>
          02 / Platform Key Metrics
        </h4>
      )}
      <div
        className={`grid gap-3 ${
          isSplit
            ? "grid-cols-2"
            : isBrief
            ? "grid-cols-3 sm:grid-cols-6"
            : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6"
        }`}
      >
        {kpiCards.map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border p-3 text-center transition-all shadow-2xs"
            style={{
              borderColor: design.border,
              backgroundColor: "rgba(255,255,255,0.92)",
            }}
          >
            <p className="text-lg sm:text-xl font-black" style={{ color: design.primary }}>
              {kpi.value}
            </p>
            <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wide text-[#64748B]">
              {kpi.label}
            </p>
          </div>
        ))}
      </div>
    </div>
  );

  const narrativeBlock = config.showNarrative && (
    <div className="mt-5">
      {isSwiss && (
        <h4 className="text-xs font-extrabold uppercase tracking-wider mb-2" style={{ color: design.primary }}>
          01 / Executive Attestation
        </h4>
      )}
      <div
        className={`rounded-xl p-4 text-xs sm:text-[13px] leading-relaxed ${
          isCertStructure ? "text-center italic border" : "border-l-4"
        }`}
        style={{
          backgroundColor: isCertStructure ? "rgba(255,255,255,0.82)" : "rgba(248,250,252,0.92)",
          borderColor: isCertStructure ? design.border : design.accent,
          color: "#334155",
        }}
      >
        {config.executiveSummary}
      </div>
    </div>
  );

  return (
    <div
      id="report-printable-canvas"
      className="relative rounded-2xl shadow-md transition-all duration-300 overflow-hidden"
      style={{
        backgroundColor: design.surface,
        border: `2px solid ${design.border}`,
      }}
    >
      {/* Optional User-Uploaded Custom Design Background */}
      {config.customDesignBgDataUrl && (
        <div
          className="absolute inset-0 pointer-events-none bg-cover bg-center z-0"
          style={{
            backgroundImage: `url(${config.customDesignBgDataUrl})`,
            opacity: config.customDesignOpacity,
          }}
        />
      )}

      {/* Certificate Corner Ornaments for Royal Certificate */}
      {isRoyal && (
        <>
          <div className="pointer-events-none absolute top-3 left-3 h-7 w-7 border-t-4 border-l-4 rounded-tl-md z-10" style={{ borderColor: design.accent }} />
          <div className="pointer-events-none absolute top-3 right-3 h-7 w-7 border-t-4 border-r-4 rounded-tr-md z-10" style={{ borderColor: design.accent }} />
          <div className="pointer-events-none absolute bottom-3 left-3 h-7 w-7 border-b-4 border-l-4 rounded-bl-md z-10" style={{ borderColor: design.accent }} />
          <div className="pointer-events-none absolute bottom-3 right-3 h-7 w-7 border-b-4 border-r-4 rounded-br-md z-10" style={{ borderColor: design.accent }} />
        </>
      )}

      {/* Executive Hero Full-Bleed Top Organization Banner */}
      {isHero && (
        <div
          className="relative z-10 px-6 sm:px-8 py-6 text-white"
          style={{
            background: `linear-gradient(135deg, ${design.primary} 0%, #132C2A 100%)`,
          }}
        >
          <div ref={logoZoneRef} className="relative min-h-[64px] mb-3 flex items-center">
            <div
              onPointerDown={handleLogoPointerDown}
              title="Drag to adjust logo position left/right or up/down"
              className={`group relative inline-flex items-center gap-2.5 rounded-xl p-1.5 select-none touch-none cursor-grab active:cursor-grabbing transition-shadow ${
                draggingTarget === "logo"
                  ? "ring-2 ring-[#EC6745] bg-white/20 shadow-md z-20"
                  : "hover:ring-1 hover:ring-dashed hover:ring-white/60"
              }`}
              style={{
                marginLeft: `${config.logoX}%`,
                transform: `translate(-${config.logoX * 0.6}%, ${config.logoY}px)`,
              }}
            >
              {config.logoDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={config.logoDataUrl}
                  alt="Organization Logo"
                  style={{ height: `${config.logoSize}px`, width: "auto" }}
                  className="object-contain rounded-lg pointer-events-none bg-white/95 p-1"
                />
              ) : (
                <div
                  className="flex items-center justify-center rounded-xl font-black text-white shadow-xs pointer-events-none border border-white/25"
                  style={{
                    height: `${config.logoSize}px`,
                    width: `${config.logoSize}px`,
                    backgroundColor: design.accent,
                    fontSize: `${Math.max(16, Math.round(config.logoSize * 0.36))}px`,
                  }}
                >
                  {config.organizationName.slice(0, 2).toUpperCase() || "SH"}
                </div>
              )}
              <span className="opacity-0 group-hover:opacity-100 transition text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/70 text-white whitespace-nowrap pointer-events-none">
                Drag Logo
              </span>
            </div>
          </div>

          <div className={`flex flex-col ${alignClass} gap-2`}>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#FDBA9E]">
              {config.departmentTagline || "Official Recruitment Audit"}
            </p>
            <h2 className={`${orgSizeClass} font-black tracking-tight text-white`}>
              {config.organizationName || "SmartHire Recruitment Systems"}
            </h2>
            <div className="flex flex-wrap items-center justify-between w-full gap-2 pt-1 border-t border-white/15">
              <h3 className="text-sm font-bold text-[#E2ECEA]">
                {config.reportTitle || "Platform Executive Report"}
              </h3>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#E2ECEA]">
                <span className="rounded-full bg-[#EC6745] text-white px-2.5 py-0.5 font-bold uppercase tracking-wider">
                  {category === "summary" ? "Executive Audit" : `${category} Dataset`}
                </span>
                {config.referenceId && <span className="font-mono">Ref: {config.referenceId}</span>}
                {config.showFooterDate && <span>Issued: {generatedDate}</span>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Wrapper */}
      <div
        className={`relative z-10 ${isCertStructure && !isHero ? "m-3 sm:m-5 rounded-xl p-5 sm:p-8" : "p-5 sm:p-8"}`}
        style={
          isCertStructure && !isHero
            ? {
                border: `2px double ${design.accent}`,
                boxShadow: `inset 0 0 0 1px ${design.border}`,
              }
            : undefined
        }
      >
        {/* Non-Hero Top Organization Header (Royal Certificate, Split Ledger, Swiss Editorial) */}
        {!isHero && (
          <div
            ref={logoZoneRef}
            className="relative pb-6 border-b"
            style={{ borderColor: design.border }}
          >
            {isSwiss && (
              <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-[0.22em] pb-3 mb-4 border-b-2" style={{ borderColor: design.primary, color: design.primary }}>
                <span>SWISS AUDIT EDITION</span>
                <span>{config.referenceId}</span>
                <span>{generatedDate}</span>
              </div>
            )}

            <div className="relative min-h-[68px] mb-3 flex items-center">
              <div
                onPointerDown={handleLogoPointerDown}
                title="Drag to adjust logo position left/right or up/down"
                className={`group relative inline-flex items-center gap-2.5 rounded-xl p-1.5 select-none touch-none cursor-grab active:cursor-grabbing transition-shadow ${
                  draggingTarget === "logo"
                    ? "ring-2 ring-[#EC6745] bg-white/90 shadow-md z-20"
                    : "hover:ring-1 hover:ring-dashed hover:ring-slate-400"
                }`}
                style={{
                  marginLeft: `${config.logoX}%`,
                  transform: `translate(-${config.logoX * 0.6}%, ${config.logoY}px)`,
                }}
              >
                {config.logoDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={config.logoDataUrl}
                    alt="Organization Logo"
                    style={{ height: `${config.logoSize}px`, width: "auto" }}
                    className="object-contain rounded-lg pointer-events-none"
                  />
                ) : (
                  <div
                    className="flex items-center justify-center rounded-xl font-black text-white shadow-xs pointer-events-none"
                    style={{
                      height: `${config.logoSize}px`,
                      width: `${config.logoSize}px`,
                      backgroundColor: design.primary,
                      fontSize: `${Math.max(16, Math.round(config.logoSize * 0.36))}px`,
                    }}
                  >
                    {config.organizationName.slice(0, 2).toUpperCase() || "SH"}
                  </div>
                )}
                <span className="opacity-0 group-hover:opacity-100 transition text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-900/80 text-white whitespace-nowrap pointer-events-none">
                  Drag Logo
                </span>
              </div>
            </div>

            <div className={`flex flex-col ${alignClass} gap-2`}>
              <p
                className="text-[11px] font-bold uppercase tracking-[0.18em]"
                style={{ color: design.accent }}
              >
                {config.departmentTagline || "Official Recruitment Audit"}
              </p>
              <h2
                className={`${orgSizeClass} font-black tracking-tight`}
                style={{ color: design.primary }}
              >
                {config.organizationName || "SmartHire Recruitment Systems"}
              </h2>
              <div className={`flex flex-wrap items-center gap-3 w-full ${
                config.orgHeaderAlign === "center" || isCertStructure
                  ? "justify-center"
                  : "justify-between"
              }`}>
                <h3 className="text-sm sm:text-base font-bold text-[#334155]">
                  {config.reportTitle || "Platform Executive Report"}
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#64748B]">
                  <span
                    className="inline-flex items-center rounded-full px-3 py-0.5 font-bold uppercase tracking-wider"
                    style={{ backgroundColor: design.badgeBg, color: design.badgeText }}
                  >
                    {category === "summary" ? "Executive Audit" : `${category} Dataset`}
                  </span>
                  {config.referenceId && !isSwiss && (
                    <span className="font-mono font-semibold text-[#475569]">
                      Ref: {config.referenceId}
                    </span>
                  )}
                  {config.showFooterDate && !isSwiss && <span>Issued: {generatedDate}</span>}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Layout Architecture Switch: Split Ledger vs Standard Vertical Stack */}
        {isSplit ? (
          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Vertical Rail */}
            <div
              className="lg:col-span-4 rounded-xl p-4 border space-y-4"
              style={{
                backgroundColor: "rgba(248, 250, 252, 0.92)",
                borderColor: design.border,
              }}
            >
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-widest" style={{ color: design.accent }}>
                  Organization Overview
                </p>
                <p className="mt-1 text-xs font-bold" style={{ color: design.primary }}>
                  {config.organizationName}
                </p>
              </div>
              {config.showNarrative && (
                <p className="text-xs leading-relaxed text-[#334155] border-t pt-3" style={{ borderColor: design.border }}>
                  {config.executiveSummary}
                </p>
              )}
              {kpiBlock}
            </div>

            {/* Right Main Data Ledger */}
            <div className="lg:col-span-8 min-w-0">
              {tableBlock}
            </div>
          </div>
        ) : (
          <>
            {narrativeBlock}
            {kpiBlock}
            {tableBlock}
          </>
        )}

        {/* Official Footer: Draggable Seal + Draggable Signature Area */}
        <div
          ref={sigZoneRef}
          className="relative mt-8 pt-6 border-t min-h-[160px]"
          style={{ borderColor: design.border }}
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            {!config.showSeal && (
              <div className="text-[11px] text-[#64748B]">
                {config.showFooterDate && <span>Issued on {generatedDate}</span>}
              </div>
            )}
          </div>

          {/* Draggable Official Seal */}
          {config.showSeal && (
            <div
              onPointerDown={handleSealPointerDown}
              title="Drag to move official seal left, right, up, or down"
              className={`group absolute bottom-2 select-none touch-none cursor-grab active:cursor-grabbing rounded-xl p-1.5 transition-shadow ${
                draggingTarget === "seal"
                  ? "ring-2 ring-[#EC6745] bg-white/95 shadow-lg z-20"
                  : "hover:ring-1 hover:ring-dashed hover:ring-slate-400"
              }`}
              style={{
                left: `${config.sealX}%`,
                transform: `translate(-${config.sealX * 0.4}%, ${config.sealY}px)`,
              }}
            >
              <div className="flex items-center gap-3">
                {config.sealDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={config.sealDataUrl}
                    alt="Official Seal"
                    style={{
                      height: `${config.sealSize}px`,
                      width: `${config.sealSize}px`,
                      filter: `contrast(${config.sealSharpness}%)`,
                    }}
                    className="object-contain rounded-full pointer-events-none"
                  />
                ) : (
                  <div
                    className="rounded-full border-2 border-dashed flex flex-col items-center justify-center text-center p-1 pointer-events-none"
                    style={{
                      height: `${config.sealSize}px`,
                      width: `${config.sealSize}px`,
                      borderColor: design.accent,
                      backgroundColor: design.badgeBg,
                      color: design.primary,
                      filter: `contrast(${config.sealSharpness}%)`,
                    }}
                  >
                    <span className="text-[8px] font-black uppercase tracking-widest leading-tight">
                      Verified
                    </span>
                    <span className="text-[11px] font-black leading-none my-0.5">
                      OFFICIAL
                    </span>
                    <span className="text-[8px] font-bold uppercase tracking-wider leading-tight">
                      Seal
                    </span>
                  </div>
                )}
                <div className="text-[11px] text-[#475569] pointer-events-none">
                  <p className="font-bold" style={{ color: design.primary }}>
                    Authenticated System Report
                  </p>
                  <p>Generated by {config.organizationName}</p>
                  {config.showFooterDate && <p>Date: {generatedDate}</p>}
                  <span className="opacity-0 group-hover:opacity-100 transition inline-block mt-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-900/80 text-white">
                    Drag Seal (X/Y)
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Draggable Signature Box */}
          {config.showSignature && (
            <div
              onPointerDown={handleSignaturePointerDown}
              title="Drag to move signature left, right, up, or down"
              className={`group absolute bottom-2 select-none touch-none cursor-grab active:cursor-grabbing rounded-xl px-4 py-2 transition-shadow ${
                draggingTarget === "signature"
                  ? "ring-2 ring-[#EC6745] bg-white/95 shadow-lg z-20"
                  : "hover:ring-1 hover:ring-dashed hover:ring-slate-400 bg-white/60"
              }`}
              style={{
                left: `${config.signatureX}%`,
                transform: `translate(-${config.signatureX * 0.5}%, ${config.signatureY}px)`,
                minWidth: "180px",
              }}
            >
              <div className="flex flex-col items-center text-center">
                <span className="opacity-0 group-hover:opacity-100 transition text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-900/80 text-white mb-1 pointer-events-none">
                  Drag Signature (X/Y)
                </span>

                <div className="h-12 flex items-end justify-center mb-1 pointer-events-none">
                  {signatureImgSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={signatureImgSrc}
                      alt="Authorized Signature"
                      className="max-h-12 w-auto object-contain"
                    />
                  ) : (
                    <span
                      className="text-2xl leading-none px-2"
                      style={{
                        fontFamily: "'Brush Script MT', 'Segoe Script', 'Lucida Handwriting', cursive",
                        color: design.primary,
                      }}
                    >
                      {config.signatureTypedName || config.signatoryName || "Authorized"}
                    </span>
                  )}
                </div>

                <div className="w-44 border-t pt-1" style={{ borderColor: design.primary }}>
                  <p className="text-xs font-extrabold" style={{ color: design.primary }}>
                    {config.signatoryName || "Authorized Signatory"}
                  </p>
                  <p className="text-[10px] font-medium text-[#64748B]">
                    {config.signatoryTitle || "Platform Administrator"}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
