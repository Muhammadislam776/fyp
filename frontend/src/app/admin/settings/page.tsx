"use client";

import { useEffect, useState } from "react";
import { getStoredUser, type AuthUser } from "@/lib/auth";
import {
  useAdminTheme,
  COLOR_SCHEMES,
  type ColorScheme,
  type CursorStyle,
  type ThemeMode,
} from "@/context/AdminThemeContext";

export default function AdminSettingsPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  const {
    theme,
    setTheme,
    colorScheme,
    setColorScheme,
    activeScheme,
    cursorStyle,
    setCursorStyle,
  } = useAdminTheme();

  useEffect(() => {
    setUser(getStoredUser());
  }, []);

  const triggerToast = (msg: string) => {
    setSaveToast(msg);
    setTimeout(() => setSaveToast(null), 2500);
  };

  const handleModeChange = (mode: ThemeMode) => {
    setTheme(mode);
    triggerToast(
      mode === "dark"
        ? "Dark Mode فعال کر دیا گیا ہے (Dark Mode Activated)"
        : "Light Mode فعال کر دیا گیا ہے (Light Mode Activated)"
    );
  };

  const handleSchemeChange = (schemeKey: ColorScheme) => {
    setColorScheme(schemeKey);
    const item = COLOR_SCHEMES[schemeKey];
    triggerToast(`Color Scheme: ${item.name} (${item.nameUrdu}) منتخب ہو گئی`);
  };

  const handleCursorChange = (cursorKey: CursorStyle) => {
    setCursorStyle(cursorKey);
    const label =
      cursorKey === "circular"
        ? "Circular Cursor"
        : cursorKey === "dot"
        ? "Glowing Dot Cursor"
        : cursorKey === "crosshair"
        ? "Crosshair Cursor"
        : "Simple Pointer";
    triggerToast(`Cursor Style: ${label} فعال ہو گیا`);
  };

  const handleResetDefaults = () => {
    setTheme("light");
    setColorScheme("blue");
    setCursorStyle("simple");
    triggerToast("تمام ظاہری ترتیبات ڈیفالٹ پر ری سیٹ ہو گئیں (Reset to Defaults)");
  };

  return (
    <div className="space-y-6 pb-16 max-w-5xl">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">
            Admin System Settings & Personalization
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            سسٹم کی تھیم، کلر سکیم، کرسر اسٹائل اور انتظامی پالیسیاں تبدیل کریں۔
          </p>
        </div>

        {/* Quick Reset Button */}
        <button
          type="button"
          onClick={handleResetDefaults}
          className="self-start sm:self-auto px-4 py-2 text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 hover:text-slate-900 rounded-xl transition shadow-xs flex items-center gap-2"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
          </svg>
          <span>ڈیفالٹ پر ری سیٹ کریں (Reset Defaults)</span>
        </button>
      </div>

      {/* Floating Save Notification Toast */}
      {saveToast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 bg-slate-900 text-white px-5 py-3 rounded-2xl shadow-2xl border border-slate-700 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          <span className="text-xs font-semibold">{saveToast}</span>
        </div>
      )}

      {/* ─── SECTION 1: Theme & Display Appearance ───────────────────────────── */}
      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-black text-sm shadow-xs transition-colors duration-200"
              style={{ backgroundColor: activeScheme.activeBg }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="5" />
                <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
              </svg>
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                تھیم اور موڈ سلیکٹر (Theme Mode: Light / Dark)
              </h2>
              <p className="text-xs text-slate-400">
                ٹاپ نیویگیشن کے سن (Sun) آئیکون یا یہاں سے لائٹ اور ڈارک موڈ تبدیل کریں۔
              </p>
            </div>
          </div>
          <span
            className="text-[11px] font-bold px-3 py-1 rounded-full uppercase tracking-wider"
            style={{ backgroundColor: activeScheme.lightBg, color: activeScheme.primary }}
          >
            {theme === "dark" ? "Dark Active 🌙" : "Light Active ☀️"}
          </span>
        </div>

        {/* Light vs Dark Mode Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Light Mode Card */}
          <div
            onClick={() => handleModeChange("light")}
            className={`p-4 rounded-2xl border-2 cursor-pointer transition-all duration-200 flex items-center gap-4 ${
              theme === "light"
                ? "border-slate-800 bg-slate-50/70 shadow-sm"
                : "border-slate-200 hover:border-slate-300 bg-white"
            }`}
          >
            <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-500 shrink-0">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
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
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900">Light Mode (روشن موڈ)</h3>
                {theme === "light" && (
                  <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center text-[10px] font-black">
                    ✓
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                روشن سفید بیک گراؤنڈ، دن کے وقت کام کرنے کے لیے بہترین۔
              </p>
            </div>
          </div>

          {/* Dark Mode Card */}
          <div
            onClick={() => handleModeChange("dark")}
            className={`p-4 rounded-2xl border-2 cursor-pointer transition-all duration-200 flex items-center gap-4 ${
              theme === "dark"
                ? "border-slate-800 bg-slate-900 text-white shadow-sm"
                : "border-slate-200 hover:border-slate-300 bg-white"
            }`}
          >
            <div className="w-12 h-12 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-amber-400 shrink-0">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <h3 className={`text-xs font-bold ${theme === "dark" ? "text-white" : "text-slate-900"}`}>
                  Dark Mode (ڈارک موڈ)
                </h3>
                {theme === "dark" && (
                  <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-900 flex items-center justify-center text-[10px] font-black">
                    ✓
                  </span>
                )}
              </div>
              <p className={`text-[11px] mt-0.5 ${theme === "dark" ? "text-slate-300" : "text-slate-500"}`}>
                سلیٹ نیوی نائٹ موڈ، آنکھوں کے سکون کے لیے بہترین۔
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ─── SECTION 2: Accent Color Schemes ─────────────────────────────────── */}
      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-black text-sm shadow-xs transition-colors duration-200"
              style={{ backgroundColor: activeScheme.activeBg }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
                <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
                <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
                <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
                <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.563-2.512 5.563-5.563C22 6.5 17.5 2 12 2z" />
              </svg>
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                کلر سکیم سلیکٹر (Accent Color Schemes)
              </h2>
              <p className="text-xs text-slate-400">
                ایڈمن پورٹل کے بٹنز، ایکٹو لنکس اور گراف اینیمیشنز کا رنگ تبدیل کریں۔
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className="w-3.5 h-3.5 rounded-full"
              style={{ backgroundColor: activeScheme.activeBg }}
            />
            <span className="text-xs font-bold text-slate-700">{activeScheme.name}</span>
          </div>
        </div>

        {/* 6 Palette Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {(Object.keys(COLOR_SCHEMES) as ColorScheme[]).map((key) => {
            const item = COLOR_SCHEMES[key];
            const isSelected = colorScheme === key;

            return (
              <div
                key={key}
                onClick={() => handleSchemeChange(key)}
                className={`p-4 rounded-2xl border-2 cursor-pointer transition-all duration-200 flex items-center justify-between group ${
                  isSelected
                    ? "border-slate-800 bg-slate-50/70 shadow-sm"
                    : "border-slate-100 hover:border-slate-300 bg-white"
                }`}
              >
                <div className="flex items-center gap-3">
                  {/* Dual Color Swatch Circle */}
                  <div className="relative">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-black text-xs shadow-xs transition-transform group-hover:scale-105"
                      style={{
                        backgroundColor: item.activeBg,
                        boxShadow: `0 4px 12px ${item.glow}`,
                      }}
                    >
                      {isSelected ? "✓" : ""}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <span>{item.name}</span>
                      <span className="text-[10px] text-slate-400 font-normal">({item.nameUrdu})</span>
                    </h3>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-md"
                        style={{ backgroundColor: item.lightBg, color: item.primary }}
                      >
                        {item.activeBg}
                      </span>
                    </div>
                  </div>
                </div>

                <div
                  className="w-4 h-4 rounded-full border-2 flex items-center justify-center"
                  style={{
                    borderColor: isSelected ? item.activeBg : "#cbd5e1",
                    backgroundColor: isSelected ? item.activeBg : "transparent",
                  }}
                >
                  {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ─── SECTION 3: Cursor Style Settings ────────────────────────────────── */}
      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-black text-sm shadow-xs transition-colors duration-200"
              style={{ backgroundColor: activeScheme.activeBg }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z" />
                <path d="M13 13l6 6" />
              </svg>
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                کرسر اسٹائل ترتیبات (Mouse Cursor Settings)
              </h2>
              <p className="text-xs text-slate-400">
                سمپل، سرکلر (Circular Glow)، ڈاٹ یا کراس ہیئر کرسر منتخب کریں۔
              </p>
            </div>
          </div>

          <span
            className="text-[11px] font-bold px-3 py-1 rounded-full uppercase tracking-wider"
            style={{ backgroundColor: activeScheme.lightBg, color: activeScheme.primary }}
          >
            {cursorStyle.toUpperCase()} CURSOR
          </span>
        </div>

        {/* 4 Cursor Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* 1. Simple Pointer */}
          <div
            onClick={() => handleCursorChange("simple")}
            className={`p-4 rounded-2xl border-2 cursor-pointer transition-all duration-200 flex flex-col justify-between ${
              cursorStyle === "simple"
                ? "border-slate-800 bg-slate-50/70 shadow-sm"
                : "border-slate-100 hover:border-slate-300 bg-white"
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z" />
                </svg>
              </div>
              {cursorStyle === "simple" && (
                <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center text-[10px] font-black">
                  ✓
                </span>
              )}
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-900">Simple Pointer</h3>
              <p className="text-[10px] text-slate-500 mt-1">عام معیاری ونڈوز ماؤس تیر (Standard)</p>
            </div>
          </div>

          {/* 2. Circular Glow Cursor */}
          <div
            onClick={() => handleCursorChange("circular")}
            className={`p-4 rounded-2xl border-2 cursor-pointer transition-all duration-200 flex flex-col justify-between ${
              cursorStyle === "circular"
                ? "border-slate-800 bg-slate-50/70 shadow-sm"
                : "border-slate-100 hover:border-slate-300 bg-white"
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center text-white"
                style={{ backgroundColor: activeScheme.activeBg }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="8" />
                  <circle cx="12" cy="12" r="2" fill="currentColor" />
                </svg>
              </div>
              {cursorStyle === "circular" && (
                <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center text-[10px] font-black">
                  ✓
                </span>
              )}
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-900">Circular Ring</h3>
              <p className="text-[10px] text-slate-500 mt-1">جدید سرکلر رنگ + سینٹر ڈاٹ فالور</p>
            </div>
          </div>

          {/* 3. Glowing Dot Cursor */}
          <div
            onClick={() => handleCursorChange("dot")}
            className={`p-4 rounded-2xl border-2 cursor-pointer transition-all duration-200 flex flex-col justify-between ${
              cursorStyle === "dot"
                ? "border-slate-800 bg-slate-50/70 shadow-sm"
                : "border-slate-100 hover:border-slate-300 bg-white"
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center text-white"
                style={{ backgroundColor: activeScheme.activeBg }}
              >
                <div className="w-3 h-3 rounded-full bg-white shadow-lg animate-pulse" />
              </div>
              {cursorStyle === "dot" && (
                <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center text-[10px] font-black">
                  ✓
                </span>
              )}
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-900">Glowing Dot</h3>
              <p className="text-[10px] text-slate-500 mt-1">خوبصورت منیملسٹ چمکتا نقطہ</p>
            </div>
          </div>

          {/* 4. Tech Crosshair */}
          <div
            onClick={() => handleCursorChange("crosshair")}
            className={`p-4 rounded-2xl border-2 cursor-pointer transition-all duration-200 flex flex-col justify-between ${
              cursorStyle === "crosshair"
                ? "border-slate-800 bg-slate-50/70 shadow-sm"
                : "border-slate-100 hover:border-slate-300 bg-white"
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="12" y1="2" x2="12" y2="22" />
                  <line x1="2" y1="12" x2="22" y2="12" />
                </svg>
              </div>
              {cursorStyle === "crosshair" && (
                <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center text-[10px] font-black">
                  ✓
                </span>
              )}
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-900">Tech Crosshair</h3>
              <p className="text-[10px] text-slate-500 mt-1">پریسیشن کراس ہیئر پوائنٹر</p>
            </div>
          </div>
        </div>

        {/* Interactive Cursor Testing Playground */}
        <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              کرسر ٹیسٹ زون (Interactive Cursor Playground)
            </span>
            <span className="text-[11px] text-slate-400">
              یہاں ماؤس لے جائیں اور بٹنز پر ہوور چیک کریں
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              className="px-4 py-2 rounded-xl text-xs font-bold text-white shadow-xs transition transform hover:scale-105 active:scale-95"
              style={{ backgroundColor: activeScheme.activeBg }}
            >
              Hover Test Button 1
            </button>

            <button
              type="button"
              className="px-4 py-2 rounded-xl text-xs font-bold bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 transition transform hover:scale-105 active:scale-95"
            >
              Secondary Button
            </button>

            <input
              type="text"
              readOnly
              value="Interactive Input Test..."
              className="px-3 py-2 rounded-xl text-xs bg-white border border-slate-200 text-slate-600 focus:outline-hidden"
            />

            <span
              className="px-3 py-1.5 rounded-full text-xs font-bold"
              style={{ backgroundColor: activeScheme.lightBg, color: activeScheme.primary }}
            >
              Badge Tag
            </span>
          </div>
        </div>
      </div>

      {/* ─── SECTION 4: Fixed Master Admin Account ────────────────────────────── */}
      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs space-y-5">
        <div className="flex items-center gap-3">
          <div
            className="h-10 w-10 rounded-xl flex items-center justify-center text-white font-black text-sm shadow-xs"
            style={{ backgroundColor: activeScheme.primary }}
          >
            AD
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Master Administrator Account</h2>
            <p className="text-xs text-slate-400">Strict single-admin policy enforced across database and APIs.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Admin Email
            </span>
            <span className="text-xs font-bold text-slate-900 mt-1 block">
              {user?.email || "admin@example.com"}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Access Role
            </span>
            <span className="text-xs font-bold mt-1 block" style={{ color: activeScheme.primary }}>
              Fixed Master Admin (Superuser)
            </span>
          </div>
        </div>

        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-800 leading-relaxed">
          <strong>Security Guarantee:</strong> By system design, only exactly one administrator account (<code className="bg-emerald-100 px-1 py-0.5 rounded text-emerald-900">admin@example.com</code>) exists. Regular registration and role selection APIs explicitly prohibit creating or escalating to admin privilege.
        </div>
      </div>

      {/* ─── SECTION 5: Recruiter Governance Policy ───────────────────────────── */}
      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-bold text-slate-900">Recruiter Gatekeeping & Approval Policy</h2>
        <ul className="space-y-3 text-xs leading-relaxed text-slate-600">
          <li className="flex items-start gap-2.5">
            <span className="h-5 w-5 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
              1
            </span>
            <span>
              <strong>Pending Status:</strong> When a recruiter registers, their account is placed into{" "}
              <code className="bg-slate-100 px-1 py-0.5 rounded font-semibold text-slate-800">pending</code> status by default.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="h-5 w-5 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
              2
            </span>
            <span>
              <strong>Login Lockout:</strong> Pending recruiters are held at the verification waiting screen and cannot post jobs or access candidate data.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="h-5 w-5 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
              3
            </span>
            <span>
              <strong>Admin Approval:</strong> Once you click <strong className="text-emerald-700">Approve</strong> in the admin panel, the recruiter is granted full platform hiring access immediately.
            </span>
          </li>
        </ul>
      </div>
    </div>
  );
}
