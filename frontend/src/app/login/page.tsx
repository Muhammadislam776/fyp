"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { loginWithProvider } from "@/lib/socialLogin";
import { setAuthData } from "@/lib/auth";
import SmartHireLogo from "@/components/SmartHireLogo";

type PortalType = "recruiter" | "candidate" | "admin";

function getApiUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host && host !== "localhost" && host !== "127.0.0.1" && envUrl.includes("localhost")) {
      return `${window.location.protocol}//${host}:8000`;
    }
  }
  return envUrl;
}

export default function LoginPage() {
  const [portal] = useState<PortalType>("recruiter");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(() =>
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("error") === "social"
      ? "Social sign-in was cancelled or could not be verified. Please try again."
      : ""
  );
  const [success, setSuccess] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!email || !password) {
      setError("Please fill in both email and password.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${getApiUrl()}/api/auth/login/`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        const msg =
          data.detail ||
          (typeof data.error === "string" ? data.error : data.error?.message) ||
          "Invalid credentials. Please try again.";
        setError(msg);
        return;
      }

      const user = data.user || {
        id: 1,
        email: email.trim().toLowerCase(),
        full_name: email.split("@")[0],
        role: portal,
        recruiter_status: portal === "recruiter" ? "pending" : "none",
      };

      setAuthData(data.access, data.refresh, user);

      setSuccess(`Welcome back, ${user.full_name || user.email}! Redirecting...`);
      setTimeout(() => {
        const isAdmin = user.role === "admin" || user.email?.toLowerCase() === "admin@example.com" || Boolean((user as { is_superuser?: boolean }).is_superuser);
        if (isAdmin) {
          window.location.href = "/admin";
        } else if (!user.role) {
          window.location.href = "/auth/role";
        } else if (user.role === "recruiter") {
          window.location.href =
            user.recruiter_status === "approved"
              ? "/recruiter"
              : user.recruiter_status === "rejected"
                ? "/recruiter/rejected"
                : "/recruiter/pending";
        } else {
          window.location.href = "/candidate";
        }
      }, 700);
    } catch {
      setError("Cannot connect to server. Please check that Django is running.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen w-full bg-[#F3ECE9] antialiased">
      {/* ── Mobile Screen Layout (< lg) ── */}
      <div className="flex min-h-screen flex-col lg:hidden bg-[#234E4B]">
        {/* Mobile Top Dark Teal Hero */}
        <section className="relative px-5 pt-6 pb-10 text-[#F3ECE9] overflow-hidden">
          <div className="pointer-events-none absolute -top-12 -right-12 h-44 w-44 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute top-14 -right-6 h-24 w-24 rounded-full bg-white/5" />

          {/* Top Bar: Logo + Version Pill */}
          <div className="relative z-10 flex items-center justify-between gap-3">
            <SmartHireLogo size="sm" theme="dark" />
            <span className="rounded-full border border-white/25 bg-white/10 px-3.5 py-1 text-xs font-medium text-[#F3ECE9]">
              v3.0
            </span>
          </div>

          {/* Title & Subtitle */}
          <div className="relative z-10 mt-6 space-y-2">
            <h1 className="text-[32px] font-extrabold tracking-tight text-white leading-tight">
              Welcome{" "}
              <span className="font-serif italic font-normal text-[#EC6745]">
                back!
              </span>
            </h1>
            <p className="text-sm text-[#F3ECE9]/85 leading-relaxed max-w-xs">
              Sign in to continue your AI Interview journey with SmartHire.
            </p>
          </div>

          {/* 3 Feature Pills */}
          <div className="relative z-10 mt-5 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-[#F3ECE9]">
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 10v2a7 7 0 01-14 0v-2M12 19v4m-4 0h8" />
              </svg>
              <span>AI interviews</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-[#F3ECE9]">
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M18 20V10M12 20V4M6 20v-6" />
              </svg>
              <span>Live results</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-[#F3ECE9]">
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
              <span>Secure</span>
            </span>
          </div>
        </section>

        {/* Mobile Bottom Warm Ivory Sheet */}
        <section className="-mt-4 flex-1 rounded-t-[28px] bg-[#F3ECE9] px-5 pt-6 pb-8 shadow-[0_-10px_30px_rgba(11,23,38,0.12)] flex flex-col justify-between">
          <div className="mx-auto w-full max-w-[430px] space-y-4">
            {/* Continue with Google */}
            <button
              type="button"
              onClick={() =>
                void loginWithProvider("google").catch(() =>
                  setError("Unable to start Google sign-in. Please try again.")
                )
              }
              className="w-full rounded-xl border border-[#DDD0CB] bg-white hover:bg-[#FAF6F4] text-[#234E4B] py-3 px-4 text-sm font-semibold flex items-center justify-center gap-2.5 shadow-xs transition cursor-pointer"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>Continue with Google</span>
            </button>

            {/* Divider */}
            <div className="relative flex items-center justify-center py-1">
              <div className="w-full border-t border-[#DDD0CB]" />
              <span className="absolute bg-[#F3ECE9] px-3 text-[10px] font-bold tracking-widest text-[#5A827F] uppercase">
                OR CONTINUE WITH EMAIL
              </span>
            </div>

            {error && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 font-medium">
                {error}
              </div>
            )}
            {success && (
              <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 font-medium">
                {success}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="mobile-login-email" className="mb-1.5 block text-xs font-bold text-[#234E4B]">
                  Email <span className="text-[#EC6745]">*</span>
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5A827F]">
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </span>
                  <input
                    id="mobile-login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="john.doe@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#DDD0CB] bg-white pl-10 pr-4 py-3 text-sm text-[#234E4B] placeholder:text-[#5A827F]/60 outline-none transition focus:border-[#234E4B]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="mobile-login-password" className="mb-1.5 block text-xs font-bold text-[#234E4B]">
                  Password <span className="text-[#EC6745]">*</span>
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5A827F]">
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M7 11V7a5 5 0 0110 0v4" />
                    </svg>
                  </span>
                  <input
                    id="mobile-login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#DDD0CB] bg-white pl-10 pr-10 py-3 text-sm text-[#234E4B] placeholder:text-[#5A827F]/60 outline-none transition focus:border-[#234E4B]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5A827F] hover:text-[#234E4B] cursor-pointer"
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-0.5 text-xs">
                <label className="flex items-center gap-2 cursor-pointer text-[#3E6B68]">
                  <input
                    type="checkbox"
                    checked={keepSignedIn}
                    onChange={(e) => setKeepSignedIn(e.target.checked)}
                    className="h-4 w-4 rounded border-[#C9B8B1] accent-[#234E4B]"
                  />
                  <span>Remember me</span>
                </label>
                <Link
                  href="/forgot-password"
                  className="font-semibold text-[#234E4B] underline hover:text-[#EC6745] transition"
                >
                  Forgot password?
                </Link>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#EC6745] hover:bg-[#D95636] active:scale-[0.99] text-white py-3.5 px-4 text-base font-bold shadow-sm transition cursor-pointer disabled:opacity-60"
              >
                {loading ? "Signing in..." : "Sign in to SmartHire →"}
              </button>
            </form>
          </div>

          <div className="mx-auto w-full max-w-[430px] pt-8 space-y-2.5 text-center">
            <p className="text-xs text-[#3E6B68]">
              Don&apos;t have an account?{" "}
              <Link href="/" className="font-bold text-[#234E4B] underline">
                Sign up for SmartHire
              </Link>
            </p>
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#5A827F]">
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M7 11V7a5 5 0 0110 0v4" />
              </svg>
              <span>Secured with enterprise-grade encryption</span>
            </div>
          </div>
        </section>
      </div>

      {/* ── Desktop Screen Layout (lg+) ── */}
      <div className="hidden lg:flex min-h-screen w-full items-center justify-center p-5 lg:p-6">
      {/* Outer Login Card */}
      <div className="w-full max-w-[1080px] bg-[#FAF6F4] rounded-2xl sm:rounded-[24px] shadow-[0_20px_60px_rgba(35,78,75,0.1)] border border-[#DDD0CB] overflow-hidden my-auto">

        {/* Main Content: Left Visual + Right Login Form */}
        <div className="flex flex-col lg:flex-row p-4 sm:p-6 lg:p-8 gap-5 sm:gap-6 lg:gap-10">

          {/* Mobile Compact Brand Header (shown only on < lg so form is immediately visible) */}
          <div className="flex lg:hidden items-center justify-between border-b border-[#DDD0CB] pb-3.5">
            <div className="flex items-center gap-2">
              <SmartHireLogo size="sm" theme="light" />
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#DCE8E6] text-[#234E4B] border border-[#B6CFCB]">
                v3.0
              </span>
            </div>
            <span className="text-[11px] font-medium text-[#3E6B68]">AI Screening</span>
          </div>

          {/* Left Visual Editorial Panel (Desktop/Tablet) */}
          <section className="hidden lg:flex w-full lg:w-[48%] flex-col justify-between overflow-hidden pr-0 lg:pr-4">
            <div>
              {/* Badge Row */}
              <div className="flex items-center gap-2.5 mb-8">
                <SmartHireLogo size="md" theme="light" />
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#DCE8E6] text-[#234E4B] border border-[#B6CFCB]">
                  v3.0
                </span>
              </div>

              {/* Editorial Typography */}
              <h1 className="text-[40px] font-bold text-[#234E4B] leading-[1.08] tracking-tight">
                Find The<br />
                Perfect<br />
                <span className="font-serif italic font-normal text-[#EC6745]">
                  Candidates
                </span><br />
                with AI
              </h1>

              {/* Subtext */}
              <div className="mt-5">
                <p className="text-xs font-bold text-[#234E4B]">
                  AI-Powered Screening
                </p>
                <p className="text-[11.5px] text-[#5A827F] mt-0.5">
                  Automatically filter and rank candidates
                </p>
              </div>
            </div>

            {/* Bottom 3D Translucent Rainbow Glass Louvers Art */}
            <div className="relative mt-12 h-60 w-full overflow-hidden flex items-end justify-center">
              {/* Ambient Radial Color Glow Underneath */}
              <div className="absolute -bottom-10 left-1/4 w-72 h-36 bg-gradient-to-r from-[#234E4B]/30 via-[#EC6745]/25 to-[#4FB3AD]/30 blur-3xl opacity-50 rounded-full pointer-events-none" />

              {/* Diagonal Fan of Translucent Colorful Glass Slats */}
              <div className="relative flex items-end justify-center w-full h-full pb-2">
                {[
                  { color: "from-[#0B1726]/85 to-[#1A3350]/75", h: "h-28", rot: "-rotate-[28deg]", w: "w-10", l: "left-[8%]" },
                  { color: "from-[#1A3350]/85 to-[#0F1F33]/75", h: "h-32", rot: "-rotate-[22deg]", w: "w-10", l: "left-[16%]" },
                  { color: "from-[#E4572E]/80 to-[#F59E0B]/70", h: "h-36", rot: "-rotate-[16deg]", w: "w-10", l: "left-[24%]" },
                  { color: "from-[#F59E0B]/80 to-[#FBBF24]/70", h: "h-40", rot: "-rotate-[10deg]", w: "w-10", l: "left-[32%]" },
                  { color: "from-[#FBBF24]/80 to-[#F59E0B]/70", h: "h-44", rot: "-rotate-[4deg]", w: "w-10", l: "left-[40%]" },
                  { color: "from-[#4FB3AD]/80 to-[#0E8A85]/75", h: "h-48", rot: "rotate-[2deg]", w: "w-10", l: "left-[48%]" },
                  { color: "from-[#0E8A85]/80 to-[#0B6E6E]/75", h: "h-52", rot: "rotate-[8deg]", w: "w-10", l: "left-[56%]" },
                  { color: "from-[#0B6E6E]/85 to-[#095858]/80", h: "h-56", rot: "rotate-[14deg]", w: "w-10", l: "left-[64%]" },
                  { color: "from-[#0F1F33]/85 to-[#0B6E6E]/80", h: "h-60", rot: "rotate-[20deg]", w: "w-10", l: "left-[72%]" },
                ].map((s, idx) => (
                  <div
                    key={idx}
                    className={`absolute bottom-0 ${s.l} ${s.w} ${s.h} ${s.rot} origin-bottom bg-gradient-to-t ${s.color} backdrop-blur-md rounded-t-lg shadow-lg border-t border-l border-white/50 transition-transform duration-300 hover:scale-105`}
                    style={{
                      transformStyle: "preserve-3d",
                      boxShadow: "0 10px 25px rgba(0,0,0,0.06)",
                    }}
                  />
                ))}
              </div>
            </div>
          </section>

          {/* Right Login Form Panel */}
          <section className="w-full lg:w-[52%] flex flex-col justify-center px-1 sm:px-6 lg:px-8 py-2">
            <div className="w-full max-w-[400px] mx-auto">

              {/* Header Title & Subtitle */}
              <div className="mb-5">
                <h2 className="text-xl sm:text-2xl font-bold text-[#234E4B] tracking-tight">
                  Welcome Back
                </h2>
                <p className="text-xs sm:text-sm text-[#5A827F] mt-1">
                  Sign in to access your recruitment dashboard
                </p>
              </div>

              {/* Alerts */}
              {error && (
                <div
                  role="alert"
                  className="mb-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700 font-medium"
                >
                  {error}
                </div>
              )}

              {success && (
                <div
                  role="status"
                  className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800 font-medium"
                >
                  {success}
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="email"
                    className="mb-1 block text-[10px] font-bold text-slate-500 uppercase tracking-wider"
                  >
                    EMAIL ADDRESS
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#C9B8B1] bg-white px-4 py-3 text-sm text-[#234E4B] placeholder:text-[#5A827F]/60 outline-none transition focus:border-[#234E4B]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="password"
                      className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider"
                    >
                      PASSWORD
                    </label>
                    <Link
                      href="/forgot-password"
                      className="text-xs font-semibold text-[#234E4B] hover:text-[#EC6745] hover:underline transition"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#C9B8B1] bg-white px-4 py-3 text-sm text-[#234E4B] placeholder:text-[#5A827F]/60 outline-none transition focus:border-[#234E4B]"
                  />
                </div>

                {/* Keep me signed in */}
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-500 pt-0.5">
                  <input
                    type="checkbox"
                    checked={keepSignedIn}
                    onChange={(e) => setKeepSignedIn(e.target.checked)}
                    className="h-4 w-4 rounded border-[#C9B8B1] accent-[#234E4B]"
                  />
                  <span>Keep me signed in</span>
                </label>

                {/* Primary Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[44px] bg-[#EC6745] hover:bg-[#D95636] active:scale-[0.99] text-white py-3 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition duration-200 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {loading ? "Signing in..." : "Sign In →"}
                </button>
              </form>

              {/* OR CONTINUE WITH Divider */}
              <div className="relative my-4 flex items-center justify-center">
                <div className="w-full border-t border-[#DDD0CB]" />
                <span className="absolute bg-[#FAF6F4] px-3 text-[10px] font-bold tracking-widest text-[#5A827F] uppercase">
                  OR CONTINUE WITH
                </span>
              </div>

              {/* Social Logins Side-by-Side (stacked on ultra-narrow mobile) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* Google Button */}
                <button
                  type="button"
                  onClick={() =>
                    void loginWithProvider("google").catch(() =>
                      setError("Unable to start Google sign-in. Please try again.")
                    )
                  }
                  className="w-full min-h-[42px] rounded-xl border border-[#C9B8B1] bg-white hover:bg-[#F3ECE9] text-[#234E4B] py-2.5 px-3 text-xs font-semibold flex items-center justify-center gap-2 transition shadow-sm cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                  <span>Google</span>
                </button>

                {/* LinkedIn Button */}
                <button
                  type="button"
                  onClick={() =>
                    void loginWithProvider("linkedin_oauth2").catch(() =>
                      setError("Unable to start LinkedIn sign-in. Please try again.")
                    )
                  }
                  className="w-full min-h-[42px] rounded-xl border border-[#C9B8B1] bg-white hover:bg-[#F3ECE9] text-[#234E4B] py-2.5 px-3 text-xs font-semibold flex items-center justify-center gap-2 transition shadow-sm cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 23 23">
                    <path fill="#0A66C2" d="M3.5 3.5h16v16h-16z" />
                    <path fill="#fff" d="M7 9h2.2v7H7zm1.1-3.4A1.3 1.3 0 1 1 8.1 8.2a1.3 1.3 0 0 1 0-2.6zM10.8 9H13v1c.5-.8 1.4-1.3 2.6-1.3 2.1 0 3.4 1.3 3.4 4v3.3h-2.2v-3c0-1.2-.4-2-1.4-2s-1.6.7-1.6 2v3h-2.2z" />
                  </svg>
                  <span>LinkedIn</span>
                </button>
              </div>

              {/* Bottom Sign Up Link */}
              <p className="mt-4 text-center text-xs text-slate-500">
                Don&apos;t have an account?{" "}
                <Link
                  href="/"
                  className="font-bold text-slate-900 hover:underline transition"
                >
                  Sign Up
                </Link>
              </p>

              {/* Encryption Notice */}
              <div className="mt-3 flex items-center justify-center gap-1.5 text-[10.5px] text-slate-400">
                <svg className="w-3 h-3 fill-current text-slate-400" viewBox="0 0 24 24">
                  <path d="M12 1C8.676 1 6 3.676 6 7v3H4v13h16V10h-2V7c0-3.324-2.676-6-6-6zm0 2c2.276 0 4 1.724 4 4v3H8V7c0-2.276 1.724-4 4-4zm0 10c1.1 0 2 .9 2 2 0 .74-.4 1.38-1 1.72V19h-2v-2.28c-.6-.34-1-.98-1-1.72 0-1.1.9-2 2-2z" />
                </svg>
                <span>Secured with enterprise-grade encryption</span>
              </div>

            </div>
          </section>

        </div>
      </div>
      </div>
    </main>
  );
}
