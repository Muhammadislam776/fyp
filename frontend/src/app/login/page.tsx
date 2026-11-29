"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { loginWithProvider } from "@/lib/socialLogin";
import { setAuthData } from "@/lib/auth";

type PortalType = "recruiter" | "candidate" | "admin";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function LoginPage() {
  const [portal, setPortal] = useState<PortalType>("recruiter");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
      const response = await fetch(`${API_URL}/api/auth/login/`, {
        method: "POST",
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
        setError(data.error || data.detail || "Invalid credentials. Please try again.");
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
    <main className="min-h-screen w-full bg-[#eef0f4] flex items-center justify-center p-3 sm:p-5 lg:p-6 antialiased">
      {/* Outer Login Card */}
      <div className="w-full max-w-[1080px] bg-white rounded-[24px] shadow-[0_20px_60px_rgba(0,0,0,0.08)] border border-slate-200/80 overflow-hidden my-auto">

        {/* Main Content: Left Visual + Right Login Form */}
        <div className="flex flex-col lg:flex-row p-4 sm:p-6 lg:p-8 gap-6 lg:gap-10">

          {/* Left Visual Editorial Panel */}
          <section className="w-full lg:w-[48%] flex flex-col justify-between overflow-hidden pr-0 lg:pr-4">
            <div>
              {/* Badge Row */}
              <div className="flex items-center gap-2 mb-6 sm:mb-8">
                <div className="w-8 h-8 rounded-xl bg-[#ea580c] flex items-center justify-center text-white shadow-sm">
                  {/* Asterisk / Spark Logo */}
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                    <path d="M12 2L13.5 8.5L20 7L15.5 12L20 17L13.5 15.5L12 22L10.5 15.5L4 17L8.5 12L4 7L10.5 8.5L12 2Z" />
                  </svg>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#ecfdf5] text-[#10b981] border border-[#a7f3d0]">
                  v3.0
                </span>
              </div>

              {/* Editorial Typography */}
              <h1 className="text-3xl sm:text-[40px] font-bold text-slate-900 leading-[1.08] tracking-tight">
                Find The<br />
                Perfect<br />
                <span className="font-serif italic font-normal text-[#c2410c]">
                  Candidates
                </span><br />
                with AI
              </h1>

              {/* Subtext */}
              <div className="mt-5">
                <p className="text-xs font-bold text-slate-900">
                  AI-Powered Screening
                </p>
                <p className="text-[11.5px] text-slate-400 mt-0.5">
                  Automatically filter and rank candidates
                </p>
              </div>
            </div>

            {/* Bottom 3D Translucent Rainbow Glass Louvers Art */}
            <div className="relative mt-8 sm:mt-12 h-52 sm:h-60 w-full overflow-hidden flex items-end justify-center">
              {/* Ambient Radial Color Glow Underneath */}
              <div className="absolute -bottom-10 left-1/4 w-72 h-36 bg-gradient-to-r from-pink-400 via-amber-300 via-emerald-300 to-sky-400 blur-3xl opacity-40 rounded-full pointer-events-none" />

              {/* Diagonal Fan of Translucent Colorful Glass Slats */}
              <div className="relative flex items-end justify-center w-full h-full pb-2">
                {[
                  { color: "from-pink-500/80 to-purple-600/70", h: "h-28", rot: "-rotate-[28deg]", w: "w-10", l: "left-[8%]" },
                  { color: "from-fuchsia-500/80 to-pink-500/70", h: "h-32", rot: "-rotate-[22deg]", w: "w-10", l: "left-[16%]" },
                  { color: "from-rose-400/80 to-fuchsia-500/70", h: "h-36", rot: "-rotate-[16deg]", w: "w-10", l: "left-[24%]" },
                  { color: "from-amber-400/80 to-rose-400/70", h: "h-40", rot: "-rotate-[10deg]", w: "w-10", l: "left-[32%]" },
                  { color: "from-yellow-300/80 to-amber-400/70", h: "h-44", rot: "-rotate-[4deg]", w: "w-10", l: "left-[40%]" },
                  { color: "from-emerald-400/80 to-teal-400/70", h: "h-48", rot: "rotate-[2deg]", w: "w-10", l: "left-[48%]" },
                  { color: "from-teal-400/80 to-cyan-400/70", h: "h-52", rot: "rotate-[8deg]", w: "w-10", l: "left-[56%]" },
                  { color: "from-sky-400/80 to-blue-500/70", h: "h-56", rot: "rotate-[14deg]", w: "w-10", l: "left-[64%]" },
                  { color: "from-blue-500/80 to-indigo-600/70", h: "h-60", rot: "rotate-[20deg]", w: "w-10", l: "left-[72%]" },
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
          <section className="w-full lg:w-[52%] flex flex-col justify-center px-2 sm:px-6 lg:px-8 py-2">
            <div className="w-full max-w-[390px] mx-auto">

              {/* Segmented Role Selector: Hr Portal / Job Seeker */}
              <div className="mb-5 flex items-center">
                <div className="bg-[#f3f4f6] p-1 rounded-full inline-flex border border-slate-200/60 shadow-inner">
                  <button
                    type="button"
                    onClick={() => setPortal("recruiter")}
                    className={`px-3.5 py-1 text-xs font-semibold rounded-full transition-all duration-150 ${
                      portal === "recruiter"
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    Hr Portal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPortal("candidate");
                    }}
                    className={`px-3.5 py-1 text-xs font-semibold rounded-full transition-all duration-150 ${
                      portal === "candidate"
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    Job Seeker
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPortal("admin");
                      setEmail("admin@example.com");
                    }}
                    className={`px-3.5 py-1 text-xs font-semibold rounded-full transition-all duration-150 ${
                      portal === "admin"
                        ? "bg-[#4338ca] text-white shadow-sm"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    Admin
                  </button>
                </div>
              </div>

              {/* Header Title & Subtitle */}
              <div className="mb-5">
                <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                  Welcome Back
                </h2>
                <p className="text-xs text-slate-400 mt-1">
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
                    placeholder={portal === "recruiter" ? "hr@company.com" : "candidate@example.com"}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200/90 bg-[#fbfcfd] px-4 py-2.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-300 outline-none transition focus:border-slate-800 focus:bg-white focus:ring-1 focus:ring-slate-800"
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
                    <a
                      href="#"
                      className="text-[11px] text-slate-400 hover:text-slate-700 transition"
                    >
                      Forget password
                    </a>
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
                    className="w-full rounded-xl border border-slate-200/90 bg-[#fbfcfd] px-4 py-2.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-300 outline-none transition focus:border-slate-800 focus:bg-white focus:ring-1 focus:ring-slate-800"
                  />
                </div>

                {/* Keep me signed in */}
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-500 pt-0.5">
                  <input
                    type="checkbox"
                    checked={keepSignedIn}
                    onChange={(e) => setKeepSignedIn(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 accent-slate-900"
                  />
                  <span>Keep me signed in</span>
                </label>

                {/* Primary Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#111827] hover:bg-black active:scale-[0.99] text-white py-3 px-4 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition duration-150 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {loading ? "Signing in..." : "Sign In →"}
                </button>
              </form>

              {/* OR CONTINUE WITH Divider */}
              <div className="relative my-4 flex items-center justify-center">
                <div className="w-full border-t border-slate-100" />
                <span className="absolute bg-white px-3 text-[9px] font-bold tracking-widest text-slate-300 uppercase">
                  OR CONTINUE WITH
                </span>
              </div>

              {/* Social Logins Side-by-Side */}
              <div className="flex items-center gap-2.5">
                {/* Google Button */}
                <button
                  type="button"
                  onClick={() =>
                    void loginWithProvider("google").catch(() =>
                      setError("Unable to start Google sign-in. Please try again.")
                    )
                  }
                  className="flex-1 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-700 py-2.5 px-3 text-xs font-semibold flex items-center justify-center gap-2 transition shadow-sm"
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
                  className="flex-1 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-700 py-2.5 px-3 text-xs font-semibold flex items-center justify-center gap-2 transition shadow-sm"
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
    </main>
  );
}
