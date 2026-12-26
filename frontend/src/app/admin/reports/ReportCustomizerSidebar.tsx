"use client";

import React, { useRef, useState } from "react";
import {
  DEFAULT_REPORT_CONFIG,
  REPORT_DESIGNS,
  REPORT_STRUCTURES,
  ReportConfig,
  SignatureMode,
} from "./types";

interface ReportCustomizerSidebarProps {
  config: ReportConfig;
  onChangeConfig: (patch: Partial<ReportConfig>) => void;
  onReset: () => void;
}

type SidebarTab = "design" | "org" | "signature";

export default function ReportCustomizerSidebar({
  config,
  onChangeConfig,
  onReset,
}: ReportCustomizerSidebarProps) {
  const [activeTab, setActiveTab] = useState<SidebarTab>("design");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onChangeConfig({ logoDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  }

  function handleCustomDesignUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onChangeConfig({ customDesignBgDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  }

  function handleSignatureImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onChangeConfig({
          signatureMode: "upload",
          signatureUploadedDataUrl: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
  }

  function handleSealUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onChangeConfig({ sealDataUrl: reader.result, showSeal: true });
      }
    };
    reader.readAsDataURL(file);
  }

  function getCanvasCoords(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function startDrawing(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const { x, y } = getCanvasCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = "#1E4340";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }

  function drawMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCanvasCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function endDrawing() {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    onChangeConfig({
      signatureMode: "draw",
      signatureDrawnDataUrl: canvas.toDataURL("image/png"),
    });
  }

  function clearDrawPad() {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    onChangeConfig({ signatureDrawnDataUrl: null });
  }

  return (
    <div
      role="region"
      aria-label="Report Studio"
      className="w-full xl:w-[410px] shrink-0 self-stretch rounded-2xl border border-[#DCE3E1] dark:border-[#22324A] bg-[#FFFFFF] dark:bg-[#111C2E] text-[#0F172A] dark:text-slate-100 shadow-md flex flex-col overflow-hidden transition-colors duration-200"
    >
      {/* Studio Sidebar Header */}
      <div className="px-5 py-4 bg-gradient-to-r from-[#1E4340] to-[#234E4B] text-white flex items-center justify-between">
        <div>
          <h2 className="text-sm font-extrabold tracking-tight text-white">Report Studio</h2>
          <p className="text-[11px] text-[#E2ECEA]">Layouts, custom templates, org header &amp; signature</p>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="rounded-lg border border-white/30 bg-white/15 px-3 py-1 text-[11px] font-bold text-white hover:bg-white/25 transition cursor-pointer"
        >
          Reset
        </button>
      </div>

      {/* Studio Tabs (Horizontal 3-column bar) */}
      <div className="grid grid-cols-3 border-b border-[#E2E8F0] dark:border-[#22324A] bg-[#F4F7F6] dark:bg-[#0F1929] p-1.5 gap-1.5">
        {(
          [
            { id: "design", label: "Design & Layout" },
            { id: "org", label: "Org & Logo" },
            { id: "signature", label: "Sign & Seal" },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-xl py-2 text-xs font-bold transition-all cursor-pointer ${
                isActive
                  ? "bg-[#234E4B] text-white shadow-xs"
                  : "bg-white/80 dark:bg-[#1A273D] text-[#334155] dark:text-slate-200 hover:bg-white dark:hover:bg-[#22324A] hover:text-[#0F172A] dark:hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Full-Height Controls Body divided into clean horizontal sections */}
      <div className="p-4 sm:p-5 space-y-5 flex-1 text-xs bg-[#FFFFFF] dark:bg-[#111C2E] text-[#0F172A] dark:text-slate-100">
        {activeTab === "design" && (
          <>
            {/* Section 1: Layout Architecture Presets (2-column horizontal grid) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#475569] dark:text-slate-300">
                  1. Layout &amp; Design Architecture
                </label>
                <span className="text-[10px] font-bold text-[#234E4B] dark:text-[#4FB3AD] bg-[#E6F2F1] dark:bg-[#1A273D] px-2 py-0.5 rounded-full">
                  4 Layouts
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {REPORT_DESIGNS.map((d) => {
                  const selected = config.design === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onChangeConfig({ design: d.id })}
                      className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-all duration-200 cursor-pointer hover:-translate-y-0.5 hover:shadow-xs ${
                        selected
                          ? "border-[#234E4B] dark:border-[#4FB3AD] bg-[#F0F7F6] dark:bg-[#1A273D] ring-1 ring-[#234E4B] dark:ring-[#4FB3AD]"
                          : "border-[#E2E8F0] dark:border-[#22324A] bg-[#FFFFFF] dark:bg-[#0F1929] hover:border-[#94A3B8] dark:hover:border-[#3B5278]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-0.5 rounded-md overflow-hidden border border-black/10 dark:border-white/15">
                          <span className="h-5 w-2.5" style={{ backgroundColor: d.primary }} />
                          <span className="h-5 w-2.5" style={{ backgroundColor: d.accent }} />
                        </div>
                        <span
                          className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded"
                          style={{ backgroundColor: d.badgeBg, color: d.badgeText }}
                        >
                          {d.layoutLabel}
                        </span>
                      </div>
                      <div>
                        <p className="font-bold text-[#0F172A] dark:text-white leading-tight">{d.name}</p>
                        <p className="mt-1 text-[10px] text-[#64748B] dark:text-slate-400 leading-snug">{d.subtitle}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 2: Upload Your Own Design Template */}
            <div className="space-y-2.5 pt-4 border-t border-[#E2E8F0] dark:border-[#22324A]">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#475569] dark:text-slate-300">
                  2. Custom Design Upload
                </label>
                {config.customDesignBgDataUrl && (
                  <button
                    type="button"
                    onClick={() => onChangeConfig({ customDesignBgDataUrl: null })}
                    className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    Remove Custom
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center rounded-xl border border-[#E2E8F0] dark:border-[#22324A] bg-[#F8FAFC] dark:bg-[#1A273D] p-3">
                <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#94A3B8] dark:border-[#3B5278] bg-white dark:bg-[#0F1929] p-2.5 text-center hover:border-[#234E4B] dark:hover:border-[#4FB3AD] transition cursor-pointer">
                  <span className="text-[11px] font-bold text-[#1E4340] dark:text-[#4FB3AD]">
                    {config.customDesignBgDataUrl ? "Replace Template" : "Upload Design (PNG/JPG)"}
                  </span>
                  <span className="text-[10px] text-[#64748B] dark:text-slate-400 mt-0.5">
                    Letterhead or certificate frame
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleCustomDesignUpload}
                    className="hidden"
                  />
                </label>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] font-semibold text-[#1E293B] dark:text-slate-200">
                    <span>Template Opacity</span>
                    <span className="font-mono font-bold text-[#234E4B] dark:text-[#4FB3AD]">
                      {Math.round(config.customDesignOpacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(config.customDesignOpacity * 100)}
                    onChange={(e) =>
                      onChangeConfig({ customDesignOpacity: Number(e.target.value) / 100 })
                    }
                    className="w-full accent-[#234E4B] dark:accent-[#4FB3AD] cursor-pointer"
                  />
                  <p className="text-[10px] text-[#64748B] dark:text-slate-400">
                    Adjust background visibility behind text
                  </p>
                </div>
              </div>
            </div>

            {/* Section 3: Top Organization Header Quick Customize */}
            <div className="space-y-2.5 pt-4 border-t border-[#E2E8F0] dark:border-[#22324A]">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#475569] dark:text-slate-300">
                3. Top Organization Header
              </label>
              <input
                type="text"
                placeholder="Organization Name"
                value={config.organizationName}
                onChange={(e) => onChangeConfig({ organizationName: e.target.value })}
                className="w-full rounded-xl border border-[#CBD5E1] dark:border-[#22324A] bg-white dark:bg-[#0F1929] px-3 py-2 text-xs font-bold text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#234E4B]/30"
              />
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-[#E2E8F0] dark:border-[#22324A] bg-[#F8FAFC] dark:bg-[#1A273D] p-2">
                  <span className="block text-[10px] font-bold uppercase text-[#64748B] dark:text-slate-400 mb-1">
                    Alignment
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {(["left", "center", "right"] as const).map((al) => (
                      <button
                        key={al}
                        type="button"
                        onClick={() => onChangeConfig({ orgHeaderAlign: al })}
                        className={`rounded-lg py-1 text-[10px] font-bold capitalize cursor-pointer ${
                          config.orgHeaderAlign === al
                            ? "bg-[#234E4B] text-white"
                            : "bg-white dark:bg-[#0F1929] text-[#475569] dark:text-slate-300 border border-[#E2E8F0] dark:border-[#22324A]"
                        }`}
                      >
                        {al}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] dark:border-[#22324A] bg-[#F8FAFC] dark:bg-[#1A273D] p-2">
                  <span className="block text-[10px] font-bold uppercase text-[#64748B] dark:text-slate-400 mb-1">
                    Title Size
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {(["md", "lg", "xl"] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => onChangeConfig({ orgNameSize: sz })}
                        className={`rounded-lg py-1 text-[10px] font-bold uppercase cursor-pointer ${
                          config.orgNameSize === sz
                            ? "bg-[#EC6745] text-white"
                            : "bg-white dark:bg-[#0F1929] text-[#475569] dark:text-slate-300 border border-[#E2E8F0] dark:border-[#22324A]"
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Section 4: Document Structure (3-column horizontal cards) */}
            <div className="space-y-2.5 pt-4 border-t border-[#E2E8F0] dark:border-[#22324A]">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#475569] dark:text-slate-300">
                4. Document Structure
              </label>
              <div className="grid grid-cols-3 gap-2">
                {REPORT_STRUCTURES.map((s) => {
                  const selected = config.structure === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onChangeConfig({ structure: s.id })}
                      className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                        selected
                          ? "border-[#EC6745] bg-[#FFF5F2] dark:bg-[#EC6745]/15 ring-1 ring-[#EC6745]"
                          : "border-[#E2E8F0] dark:border-[#22324A] bg-[#FFFFFF] dark:bg-[#0F1929] hover:border-[#94A3B8]"
                      }`}
                    >
                      <p className="font-bold text-[#0F172A] dark:text-white text-[11px]">{s.name}</p>
                      <p className="mt-1 text-[10px] text-[#64748B] dark:text-slate-400 leading-tight">{s.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 5: Visible Report Sections (2-column horizontal toggles) */}
            <div className="space-y-2.5 pt-4 border-t border-[#E2E8F0] dark:border-[#22324A]">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#475569] dark:text-slate-300">
                5. Report Sections
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { key: "showNarrative", label: "Executive Summary" },
                    { key: "showKpis", label: "KPI Highlights" },
                    { key: "showTable", label: "Records Table" },
                    { key: "showSeal", label: "Official Seal" },
                    { key: "showFooterDate", label: "Issue Date" },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between rounded-xl border border-[#E2E8F0] dark:border-[#22324A] bg-[#F8FAFC] dark:bg-[#1A273D] px-2.5 py-2 cursor-pointer hover:bg-[#F1F5F9] dark:hover:bg-[#22324A] transition"
                  >
                    <span className="font-semibold text-[#1E293B] dark:text-slate-200 text-[11px]">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={config[item.key]}
                      onChange={(e) => onChangeConfig({ [item.key]: e.target.checked })}
                      className="h-3.5 w-3.5 accent-[#234E4B] dark:accent-[#4FB3AD] rounded cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            </div>
          </>
        )}

        {activeTab === "org" && (
          <>
            {/* Organization Details */}
            <div className="space-y-3">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#475569] dark:text-slate-300">
                1. Organization &amp; Report Identity
              </label>

              <div>
                <span className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300 mb-1">
                  Organization Name (Top Banner)
                </span>
                <input
                  type="text"
                  value={config.organizationName}
                  onChange={(e) => onChangeConfig({ organizationName: e.target.value })}
                  className="w-full rounded-xl border border-[#CBD5E1] dark:border-[#22324A] bg-white dark:bg-[#0F1929] px-3 py-2 text-xs font-bold text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#234E4B]/30"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <span className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300 mb-1">
                    Department / Tagline
                  </span>
                  <input
                    type="text"
                    value={config.departmentTagline}
                    onChange={(e) => onChangeConfig({ departmentTagline: e.target.value })}
                    className="w-full rounded-xl border border-[#CBD5E1] dark:border-[#22324A] bg-white dark:bg-[#0F1929] px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#234E4B]/30"
                  />
                </div>
                <div>
                  <span className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300 mb-1">
                    Reference ID
                  </span>
                  <input
                    type="text"
                    value={config.referenceId}
                    onChange={(e) => onChangeConfig({ referenceId: e.target.value })}
                    className="w-full rounded-xl border border-[#CBD5E1] dark:border-[#22324A] bg-white dark:bg-[#0F1929] px-3 py-2 text-xs font-mono text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#234E4B]/30"
                  />
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300 mb-1">
                  Report Heading
                </span>
                <input
                  type="text"
                  value={config.reportTitle}
                  onChange={(e) => onChangeConfig({ reportTitle: e.target.value })}
                  className="w-full rounded-xl border border-[#CBD5E1] dark:border-[#22324A] bg-white dark:bg-[#0F1929] px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#234E4B]/30"
                />
              </div>

              <div>
                <span className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300 mb-1">
                  Executive Summary / Remarks
                </span>
                <textarea
                  rows={3}
                  value={config.executiveSummary}
                  onChange={(e) => onChangeConfig({ executiveSummary: e.target.value })}
                  className="w-full rounded-xl border border-[#CBD5E1] dark:border-[#22324A] bg-white dark:bg-[#0F1929] px-3 py-2 text-xs text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#234E4B]/30"
                />
              </div>
            </div>

            {/* Logo Upload & Position Sliders */}
            <div className="space-y-3 pt-4 border-t border-[#E2E8F0] dark:border-[#22324A]">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#475569] dark:text-slate-300">
                  2. Logo Upload &amp; Scroll Alignment
                </label>
                {config.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => onChangeConfig({ logoDataUrl: null })}
                    className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    Remove Logo
                  </button>
                )}
              </div>

              <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#94A3B8] dark:border-[#3B5278] bg-[#F8FAFC] dark:bg-[#0F1929] p-3 text-center hover:border-[#234E4B] dark:hover:border-[#4FB3AD] transition cursor-pointer">
                <span className="text-xs font-bold text-[#1E4340] dark:text-[#4FB3AD]">
                  {config.logoDataUrl ? "Change Organization Logo" : "Upload Organization Logo (PNG/JPG)"}
                </span>
                <span className="text-[10px] text-[#64748B] dark:text-slate-400 mt-0.5">
                  Hold &amp; drag logo on the report OR use sliders below
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>

              <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#1A273D] p-3 space-y-2.5 border border-[#E2E8F0] dark:border-[#22324A]">
                <div className="flex justify-between text-[11px] font-semibold text-[#1E293B] dark:text-slate-200">
                  <span>Logo Left / Right</span>
                  <span className="font-mono font-bold text-[#234E4B] dark:text-[#4FB3AD]">{config.logoX}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={config.logoX}
                  onChange={(e) => onChangeConfig({ logoX: Number(e.target.value) })}
                  className="w-full accent-[#234E4B] dark:accent-[#4FB3AD] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-semibold text-[#64748B] dark:text-slate-400">
                  <button type="button" onClick={() => onChangeConfig({ logoX: 0 })} className="hover:text-[#234E4B] dark:hover:text-white cursor-pointer">Left</button>
                  <button type="button" onClick={() => onChangeConfig({ logoX: 50 })} className="hover:text-[#234E4B] dark:hover:text-white cursor-pointer">Center</button>
                  <button type="button" onClick={() => onChangeConfig({ logoX: 100 })} className="hover:text-[#234E4B] dark:hover:text-white cursor-pointer">Right</button>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#E2E8F0] dark:border-[#22324A]">
                  <div>
                    <div className="flex justify-between text-[11px] font-semibold text-[#1E293B] dark:text-slate-200 mb-1">
                      <span>Up / Down</span>
                      <span className="font-mono font-bold text-[#234E4B] dark:text-[#4FB3AD]">{config.logoY}px</span>
                    </div>
                    <input
                      type="range"
                      min={-16}
                      max={36}
                      value={config.logoY}
                      onChange={(e) => onChangeConfig({ logoY: Number(e.target.value) })}
                      className="w-full accent-[#234E4B] dark:accent-[#4FB3AD] cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-semibold text-[#1E293B] dark:text-slate-200 mb-1">
                      <span>Logo Size</span>
                      <span className="font-mono font-bold text-[#EC6745]">{config.logoSize}px</span>
                    </div>
                    <input
                      type="range"
                      min={36}
                      max={108}
                      value={config.logoSize}
                      onChange={(e) => onChangeConfig({ logoSize: Number(e.target.value) })}
                      className="w-full accent-[#EC6745] cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {activeTab === "signature" && (
          <>
            <label className="flex items-center justify-between rounded-xl border border-[#E2E8F0] dark:border-[#22324A] bg-[#F8FAFC] dark:bg-[#1A273D] px-3 py-2.5 cursor-pointer">
              <span className="font-bold text-[#0F172A] dark:text-white">Include Authorized Signature</span>
              <input
                type="checkbox"
                checked={config.showSignature}
                onChange={(e) => onChangeConfig({ showSignature: e.target.checked })}
                className="h-4 w-4 accent-[#234E4B] dark:accent-[#4FB3AD] rounded cursor-pointer"
              />
            </label>

            {config.showSignature && (
              <>
                <div className="space-y-2">
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#475569] dark:text-slate-300">
                    1. Signature Method
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: "type", label: "Type" },
                        { id: "draw", label: "Draw" },
                        { id: "upload", label: "Upload" },
                      ] as { id: SignatureMode; label: string }[]
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onChangeConfig({ signatureMode: m.id })}
                        className={`rounded-xl py-2 font-bold border transition cursor-pointer ${
                          config.signatureMode === m.id
                            ? "border-[#234E4B] bg-[#234E4B] text-white"
                            : "border-[#CBD5E1] dark:border-[#22324A] bg-white dark:bg-[#0F1929] text-[#334155] dark:text-slate-300 hover:bg-[#F8FAFC] dark:hover:bg-[#1A273D]"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {config.signatureMode === "type" && (
                  <div>
                    <span className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300 mb-1">
                      Typed Cursive Signature
                    </span>
                    <input
                      type="text"
                      value={config.signatureTypedName}
                      onChange={(e) => onChangeConfig({ signatureTypedName: e.target.value })}
                      className="w-full rounded-xl border border-[#CBD5E1] dark:border-[#22324A] bg-white dark:bg-[#0F1929] px-3 py-2 text-sm font-medium text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#234E4B]/30"
                    />
                  </div>
                )}

                {config.signatureMode === "draw" && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                        Draw Signature Below
                      </span>
                      <button
                        type="button"
                        onClick={clearDrawPad}
                        className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                      >
                        Clear Pad
                      </button>
                    </div>
                    <canvas
                      ref={canvasRef}
                      width={340}
                      height={110}
                      onPointerDown={startDrawing}
                      onPointerMove={drawMove}
                      onPointerUp={endDrawing}
                      onPointerCancel={endDrawing}
                      className="w-full h-[110px] rounded-xl border border-[#CBD5E1] dark:border-[#22324A] bg-[#F8FAFC] touch-none cursor-crosshair"
                    />
                  </div>
                )}

                {config.signatureMode === "upload" && (
                  <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#94A3B8] dark:border-[#3B5278] bg-[#F8FAFC] dark:bg-[#0F1929] p-3 text-center hover:border-[#234E4B] dark:hover:border-[#4FB3AD] transition cursor-pointer">
                    <span className="text-xs font-bold text-[#1E4340] dark:text-[#4FB3AD]">
                      {config.signatureUploadedDataUrl ? "Replace Signature Image" : "Upload Signature PNG/JPG"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleSignatureImageUpload}
                      className="hidden"
                    />
                  </label>
                )}

                {/* Signatory Name & Title side by side */}
                <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-[#E2E8F0] dark:border-[#22324A]">
                  <div>
                    <span className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300 mb-1">
                      Signatory Name
                    </span>
                    <input
                      type="text"
                      value={config.signatoryName}
                      onChange={(e) => onChangeConfig({ signatoryName: e.target.value })}
                      className="w-full rounded-xl border border-[#CBD5E1] dark:border-[#22324A] bg-white dark:bg-[#0F1929] px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-white"
                    />
                  </div>
                  <div>
                    <span className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300 mb-1">
                      Designation
                    </span>
                    <input
                      type="text"
                      value={config.signatoryTitle}
                      onChange={(e) => onChangeConfig({ signatoryTitle: e.target.value })}
                      className="w-full rounded-xl border border-[#CBD5E1] dark:border-[#22324A] bg-white dark:bg-[#0F1929] px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-white"
                    />
                  </div>
                </div>

                {/* Signature Position Sliders */}
                <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#1A273D] p-3 space-y-2.5 border border-[#E2E8F0] dark:border-[#22324A]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#475569] dark:text-slate-300">
                      2. Signature Placement
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig({
                          signatureX: DEFAULT_REPORT_CONFIG.signatureX,
                          signatureY: DEFAULT_REPORT_CONFIG.signatureY,
                        })
                      }
                      className="text-[10px] font-bold text-[#234E4B] dark:text-[#4FB3AD] hover:underline cursor-pointer"
                    >
                      Reset Position
                    </button>
                  </div>
                  <p className="text-[10px] text-[#64748B] dark:text-slate-400">
                    Hold &amp; drag the signature directly on the report or adjust below:
                  </p>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex justify-between text-[11px] font-semibold text-[#1E293B] dark:text-slate-200 mb-1">
                        <span>Left / Right</span>
                        <span className="font-mono font-bold text-[#234E4B] dark:text-[#4FB3AD]">{config.signatureX}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={82}
                        value={config.signatureX}
                        onChange={(e) => onChangeConfig({ signatureX: Number(e.target.value) })}
                        className="w-full accent-[#234E4B] dark:accent-[#4FB3AD] cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-semibold text-[#1E293B] dark:text-slate-200 mb-1">
                        <span>Up / Down</span>
                        <span className="font-mono font-bold text-[#EC6745]">{config.signatureY}px</span>
                      </div>
                      <input
                        type="range"
                        min={-120}
                        max={120}
                        value={config.signatureY}
                        onChange={(e) => onChangeConfig({ signatureY: Number(e.target.value) })}
                        className="w-full accent-[#EC6745] cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Verified Official Seal Upload & Customization */}
            <div className="space-y-3 pt-4 border-t border-[#E2E8F0] dark:border-[#22324A]">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#475569] dark:text-slate-300">
                  3. Verified Official Seal
                </label>
                {config.sealDataUrl && (
                  <button
                    type="button"
                    onClick={() => onChangeConfig({ sealDataUrl: null })}
                    className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    Use Default Seal
                  </button>
                )}
              </div>

              <label className="flex items-center justify-between rounded-xl border border-[#E2E8F0] dark:border-[#22324A] bg-[#F8FAFC] dark:bg-[#1A273D] px-3 py-2 cursor-pointer">
                <span className="font-bold text-[#0F172A] dark:text-white">Show Verified Official Seal</span>
                <input
                  type="checkbox"
                  checked={config.showSeal}
                  onChange={(e) => onChangeConfig({ showSeal: e.target.checked })}
                  className="h-4 w-4 accent-[#234E4B] dark:accent-[#4FB3AD] rounded cursor-pointer"
                />
              </label>

              {config.showSeal && (
                <>
                  <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#94A3B8] dark:border-[#3B5278] bg-[#F8FAFC] dark:bg-[#0F1929] p-3 text-center hover:border-[#234E4B] dark:hover:border-[#4FB3AD] transition cursor-pointer">
                    <span className="text-xs font-bold text-[#1E4340] dark:text-[#4FB3AD]">
                      {config.sealDataUrl ? "Replace Official Seal Image" : "Upload Official Seal (PNG/JPG)"}
                    </span>
                    <span className="text-[10px] text-[#64748B] dark:text-slate-400 mt-0.5">
                      Transparent PNG stamp works best — or drag on report
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleSealUpload}
                      className="hidden"
                    />
                  </label>

                  <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#1A273D] p-3 space-y-2.5 border border-[#E2E8F0] dark:border-[#22324A]">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#475569] dark:text-slate-300">
                        Seal Size, Sharpness &amp; Position
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeConfig({
                            sealSize: DEFAULT_REPORT_CONFIG.sealSize,
                            sealSharpness: DEFAULT_REPORT_CONFIG.sealSharpness,
                            sealX: DEFAULT_REPORT_CONFIG.sealX,
                            sealY: DEFAULT_REPORT_CONFIG.sealY,
                          })
                        }
                        className="text-[10px] font-bold text-[#234E4B] dark:text-[#4FB3AD] hover:underline cursor-pointer"
                      >
                        Reset Seal
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <div className="flex justify-between text-[11px] font-semibold text-[#1E293B] dark:text-slate-200 mb-1">
                          <span>Seal Size</span>
                          <span className="font-mono font-bold text-[#EC6745]">{config.sealSize}px</span>
                        </div>
                        <input
                          type="range"
                          min={44}
                          max={130}
                          value={config.sealSize}
                          onChange={(e) => onChangeConfig({ sealSize: Number(e.target.value) })}
                          className="w-full accent-[#EC6745] cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-[11px] font-semibold text-[#1E293B] dark:text-slate-200 mb-1">
                          <span>Sharpness</span>
                          <span className="font-mono font-bold text-[#234E4B] dark:text-[#4FB3AD]">{config.sealSharpness}%</span>
                        </div>
                        <input
                          type="range"
                          min={60}
                          max={200}
                          value={config.sealSharpness}
                          onChange={(e) => onChangeConfig({ sealSharpness: Number(e.target.value) })}
                          className="w-full accent-[#234E4B] dark:accent-[#4FB3AD] cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-1 border-t border-[#E2E8F0] dark:border-[#22324A]">
                      <div>
                        <div className="flex justify-between text-[11px] font-semibold text-[#1E293B] dark:text-slate-200 mb-1">
                          <span>Left / Right</span>
                          <span className="font-mono font-bold text-[#234E4B] dark:text-[#4FB3AD]">{config.sealX}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={82}
                          value={config.sealX}
                          onChange={(e) => onChangeConfig({ sealX: Number(e.target.value) })}
                          className="w-full accent-[#234E4B] dark:accent-[#4FB3AD] cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-[11px] font-semibold text-[#1E293B] dark:text-slate-200 mb-1">
                          <span>Up / Down</span>
                          <span className="font-mono font-bold text-[#EC6745]">{config.sealY}px</span>
                        </div>
                        <input
                          type="range"
                          min={-120}
                          max={120}
                          value={config.sealY}
                          onChange={(e) => onChangeConfig({ sealY: Number(e.target.value) })}
                          className="w-full accent-[#EC6745] cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
