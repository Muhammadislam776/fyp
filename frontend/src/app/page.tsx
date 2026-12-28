"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { loginWithProvider } from "@/lib/socialLogin";
import SmartHireLogo from "@/components/SmartHireLogo";

type Role = "candidate" | "recruiter";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function SignupPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<Role>("candidate");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const passwordStrength = (() => {
    if (!password) return { score: 0, label: "" };
    let score = 0;
    if (password.length >= 8) score += 1;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
    if (/[0-9]/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password) || password.length >= 12) score += 1;
    const labels = ["", "Weak", "Fair", "Good", "Strong"];
    return { score, label: labels[score] || "Weak" };
  })();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!acceptedTerms) {
      setError("Please accept the Terms and Conditions.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/api/auth/register/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            full_name: fullName.trim(),
            email: email.trim().toLowerCase(),
            password,
            confirm_password: confirmPassword,
            role,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        const messages = Object.values(data)
          .flatMap((value) =>
            Array.isArray(value) ? value : [value]
          )
          .filter((value) => typeof value === "string");

        setError(
          messages.join(" ") ||
            "Unable to create your account. Please try again."
        );
        return;
      }

      setSuccess(
        "Check your inbox and open the verification link before signing in."
      );
    } catch {
      setError(
        "Cannot connect to the server. Please check that Django is running."
      );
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
          {/* Subtle decorative rings */}
          <div className="pointer-events-none absolute -top-12 -right-12 h-44 w-44 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute top-14 -right-6 h-24 w-24 rounded-full bg-white/5" />

          {/* Top Bar: Logo + Role Pill */}
          <div className="relative z-10 flex items-center justify-between gap-3">
            <SmartHireLogo size="sm" theme="dark" />
            <button
              type="button"
              onClick={() => setRole((prev) => (prev === "candidate" ? "recruiter" : "candidate"))}
              className="rounded-full border border-white/25 bg-white/10 px-3.5 py-1 text-xs font-medium text-[#F3ECE9] hover:bg-white/15 transition cursor-pointer"
            >
              {role === "candidate" ? "Candidate access" : "Recruiter access"}
            </button>
          </div>

          {/* Title & Subtitle */}
          <div className="relative z-10 mt-6 space-y-2">
            <h1 className="text-[32px] font-extrabold tracking-tight text-white leading-tight">
              Join{" "}
              <span className="font-serif italic font-normal text-[#EC6745]">
                SmartHire
              </span>
            </h1>
            <p className="text-sm text-[#F3ECE9]/85 leading-relaxed max-w-xs">
              Register as a {role} to access SmartHire&apos;s AI Interview System.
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
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
              </svg>
              <span>Instant feedback</span>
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
        <section className="-mt-4 flex-1 rounded-t-[28px] bg-[#F3ECE9] px-5 pt-6 pb-8 shadow-[0_-10px_30px_rgba(11,23,38,0.12)]">
          <div className="mx-auto w-full max-w-[430px] space-y-4">
            {/* Segmented Role Switch */}
            <div className="grid grid-cols-2 rounded-xl bg-[#EAE0DC] p-1 border border-[#DDD0CB]">
              <button
                type="button"
                onClick={() => setRole("candidate")}
                className={`rounded-lg py-2 text-xs font-bold transition cursor-pointer ${
                  role === "candidate"
                    ? "bg-[#234E4B] text-[#F3ECE9] shadow-xs"
                    : "text-[#3E6B68]"
                }`}
              >
                Candidate
              </button>
              <button
                type="button"
                onClick={() => setRole("recruiter")}
                className={`rounded-lg py-2 text-xs font-bold transition cursor-pointer ${
                  role === "recruiter"
                    ? "bg-[#234E4B] text-[#F3ECE9] shadow-xs"
                    : "text-[#3E6B68]"
                }`}
              >
                Recruiter
              </button>
            </div>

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
              <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-700 font-medium">
                {error}
              </div>
            )}
            {success && (
              <div role="status" className="rounded-xl border border-[#234E4B]/30 bg-[#DCE8E6] p-3 text-xs text-[#234E4B] font-medium">
                <p>{success}</p>
                <Link href="/confirm-email" className="mt-1 inline-block underline">
                  Resend verification email
                </Link>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="mobile-fullName" className="mb-1.5 block text-xs font-bold text-[#234E4B]">
                  Full Name <span className="text-[#EC6745]">*</span>
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5A827F]">
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </span>
                  <input
                    id="mobile-fullName"
                    type="text"
                    autoComplete="name"
                    placeholder="John Doe"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    maxLength={150}
                    className="w-full rounded-xl border border-[#DDD0CB] bg-white pl-10 pr-4 py-3 text-sm text-[#234E4B] outline-none transition placeholder:text-[#5A827F]/60 focus:border-[#234E4B]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="mobile-email" className="mb-1.5 block text-xs font-bold text-[#234E4B]">
                  Email <span className="text-[#EC6745]">*</span>
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5A827F]">
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </span>
                  <input
                    id="mobile-email"
                    type="email"
                    autoComplete="email"
                    placeholder="john.doe@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#DDD0CB] bg-white pl-10 pr-4 py-3 text-sm text-[#234E4B] outline-none transition placeholder:text-[#5A827F]/60 focus:border-[#234E4B]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="mobile-password" className="mb-1.5 block text-xs font-bold text-[#234E4B]">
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
                    id="mobile-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Create a password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={8}
                    className="w-full rounded-xl border border-[#DDD0CB] bg-white pl-10 pr-10 py-3 text-sm text-[#234E4B] outline-none transition placeholder:text-[#5A827F]/60 focus:border-[#234E4B]"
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
                {/* 4-segment Password Strength Meter */}
                <div className="mt-2 flex items-center gap-2">
                  <div className="grid flex-1 grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((seg) => (
                      <div
                        key={seg}
                        className={`h-1 rounded-full transition-colors ${
                          passwordStrength.score >= seg ? "bg-[#234E4B]" : "bg-[#DDD0CB]"
                        }`}
                      />
                    ))}
                  </div>
                  {passwordStrength.label && (
                    <span className="text-[11px] font-bold text-[#234E4B]">{passwordStrength.label}</span>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="mobile-confirmPassword" className="mb-1.5 block text-xs font-bold text-[#234E4B]">
                  Confirm password <span className="text-[#EC6745]">*</span>
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5A827F]">
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M7 11V7a5 5 0 0110 0v4" />
                    </svg>
                  </span>
                  <input
                    id="mobile-confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Repeat your password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={8}
                    className="w-full rounded-xl border border-[#DDD0CB] bg-white pl-10 pr-10 py-3 text-sm text-[#234E4B] outline-none transition placeholder:text-[#5A827F]/60 focus:border-[#234E4B]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5A827F] hover:text-[#234E4B] cursor-pointer"
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  </button>
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#3E6B68] pt-1">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="h-4 w-4 rounded border-[#C9B8B1] accent-[#234E4B]"
                />
                <span>
                  I agree to the{" "}
                  <span className="font-semibold underline text-[#234E4B]">Terms of Service</span> and{" "}
                  <span className="font-semibold underline text-[#234E4B]">Privacy Policy</span>{" "}
                  <span className="text-[#EC6745]">*</span>
                </span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#EC6745] hover:bg-[#D95636] active:scale-[0.99] py-3.5 text-base font-bold text-white shadow-sm transition cursor-pointer disabled:opacity-60"
              >
                {loading ? "Creating account..." : "Join SmartHire →"}
              </button>
            </form>

            <p className="pt-1 text-center text-xs text-[#3E6B68]">
              Already have an account?{" "}
              <Link href="/login" className="font-bold text-[#234E4B] underline">
                Sign in to SmartHire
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
      <div className="hidden lg:flex min-h-screen w-full flex-row">
      {/* Left Deep Teal Panel */}
      <section
        className="relative w-full lg:w-[48%] bg-[#234E4B] text-[#F3ECE9] px-6 py-8 sm:px-10 sm:py-10 lg:px-12 lg:py-10 flex flex-col justify-between overflow-hidden"
        style={{
          backgroundImage:
            "linear-gradient(rgba(243,236,233,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(243,236,233,0.04) 1px, transparent 1px)",
          backgroundSize: "38px 38px",
        }}
      >
        {/* Subtle Coral & Teal Ambient Glows */}
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#EC6745]/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[#3E6B68]/30 blur-3xl" />

        {/* Top: Existing SmartHire Logo */}
        <div className="relative z-10">
          <SmartHireLogo size="sm" theme="dark" />
        </div>

        {/* Center: Hero Copy + AI Interviewer & Candidate Illustration */}
        <div className="relative z-10 my-8 space-y-6">
          <div className="max-w-md space-y-2.5">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#FFFFFF] leading-tight">
              Your next job starts{" "}
              <span className="text-[#EC6745]">here</span>
            </h1>
            <p className="text-sm text-[#F3ECE9] leading-relaxed">
              Upload your CV once and get matched with roles that fit your skills.
            </p>
          </div>

          {/* AI Interviewer Robot + Video Candidate Illustration */}
          <div className="relative max-w-md rounded-2xl border border-[#F3ECE9]/20 bg-[#1B3D3B]/60 p-1.5 shadow-xl overflow-hidden">
            <div className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-[#EC6745]/25 blur-2xl" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/ai-interview-hero.jpg"
              alt="AI interviewer conducting a live video interview with a candidate"
              className="w-full h-auto rounded-xl object-cover block"
            />
          </div>
        </div>

        {/* Bottom: 3 Numbered Steps */}
        <div className="relative z-10 space-y-3.5 pt-2">
          {[
            { num: "1", title: "Upload your CV", desc: "We read your skills and experience for you." },
            { num: "2", title: "See your matches", desc: "Every role shows how well you fit." },
            { num: "3", title: "Apply and track", desc: "Follow each application in one place." },
          ].map((step) => (
            <div key={step.num} className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F3ECE9] text-[#234E4B] text-xs font-bold mt-0.5">
                {step.num}
              </span>
              <div>
                <div className="text-xs font-bold text-white leading-tight">{step.title}</div>
                <div className="text-[11px] text-[#F3ECE9]/75">{step.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Right Warm Ivory Panel */}
      <section className="w-full lg:w-[52%] bg-[#F3ECE9] flex items-center justify-center px-4 py-8 sm:px-8">
        <div className="w-full max-w-[430px] rounded-2xl border border-[#DDD0CB] bg-[#FAF6F4] p-6 sm:p-8 shadow-[0_16px_40px_rgba(35,78,75,0.08)]">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#234E4B] tracking-tight text-center">
            Create your account
          </h2>

          {/* Segmented Role Toggle */}
          <div className="mt-4 grid grid-cols-2 rounded-xl bg-[#EAE0DC] p-1 border border-[#DDD0CB]">
            <button
              type="button"
              onClick={() => setRole("candidate")}
              className={`rounded-lg py-2 text-xs font-bold transition duration-200 cursor-pointer ${
                role === "candidate"
                  ? "bg-[#234E4B] text-[#F3ECE9] shadow-xs"
                  : "text-[#3E6B68] hover:text-[#234E4B]"
              }`}
            >
              Candidate
            </button>
            <button
              type="button"
              onClick={() => setRole("recruiter")}
              className={`rounded-lg py-2 text-xs font-bold transition duration-200 cursor-pointer ${
                role === "recruiter"
                  ? "bg-[#234E4B] text-[#F3ECE9] shadow-xs"
                  : "text-[#3E6B68] hover:text-[#234E4B]"
              }`}
            >
              Recruiter
            </button>
          </div>

          {/* Error & Success Messages */}
          {error && (
            <div
              role="alert"
              className="mt-3 rounded-lg border border-red-300 bg-red-50 p-2.5 text-xs text-red-700 font-medium"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mt-3 rounded-lg border border-[#234E4B]/30 bg-[#DCE8E6] p-2.5 text-xs text-[#234E4B] font-medium"
            >
              <p>{success}</p>
              <Link href="/confirm-email" className="mt-1 inline-block underline">
                Resend verification email
              </Link>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="fullName"
                className="mb-1 block text-xs font-semibold text-[#234E4B]"
              >
                Full name
              </label>
              <input
                id="fullName"
                name="fullName"
                type="text"
                autoComplete="name"
                placeholder="e.g. Ayesha Khan"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                maxLength={150}
                className="w-full rounded-lg border border-[#C9B8B1] bg-white px-3.5 py-2 text-xs text-[#234E4B] outline-none transition placeholder:text-[#5A827F]/70 focus:border-[#234E4B]"
              />
            </div>

            <div>
              <label
                htmlFor="email"
                className="mb-1 block text-xs font-semibold text-[#234E4B]"
              >
                Email address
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
                className="w-full rounded-lg border border-[#C9B8B1] bg-white px-3.5 py-2 text-xs text-[#234E4B] outline-none transition placeholder:text-[#5A827F]/70 focus:border-[#234E4B]"
              />
            </div>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="password"
                  className="mb-1 block text-xs font-semibold text-[#234E4B]"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="8+ characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={8}
                    className="w-full rounded-lg border border-[#C9B8B1] bg-white px-3.5 py-2.5 pr-10 text-xs text-[#234E4B] outline-none transition placeholder:text-[#5A827F]/70 focus:border-[#234E4B] focus:ring-2 focus:ring-[#234E4B]/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5A827F] hover:text-[#234E4B] transition cursor-pointer"
                  >
                    {showPassword ? (
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
                {password && (
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="grid flex-1 grid-cols-4 gap-1">
                      {[1, 2, 3, 4].map((seg) => (
                        <div
                          key={seg}
                          className={`h-1 rounded-full transition-colors ${
                            passwordStrength.score >= seg ? "bg-[#234E4B]" : "bg-[#DDD0CB]"
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[10.5px] font-semibold text-[#234E4B]">
                      {passwordStrength.label}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="confirmPassword"
                  className="mb-1 block text-xs font-semibold text-[#234E4B]"
                >
                  Confirm password
                </label>
                <div className="relative">
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Repeat password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={8}
                    className="w-full rounded-lg border border-[#C9B8B1] bg-white px-3.5 py-2.5 pr-10 text-xs text-[#234E4B] outline-none transition placeholder:text-[#5A827F]/70 focus:border-[#234E4B] focus:ring-2 focus:ring-[#234E4B]/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5A827F] hover:text-[#234E4B] transition cursor-pointer"
                  >
                    {showConfirmPassword ? (
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-[#5A827F]">Use 8 or more characters</p>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-[#3E6B68] pt-0.5">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-[#C9B8B1] accent-[#234E4B]"
              />
              <span>
                I agree to the{" "}
                <span className="font-semibold underline text-[#234E4B]">Terms</span> and{" "}
                <span className="font-semibold underline text-[#234E4B]">Privacy Policy</span>.
              </span>
            </label>

            {/* Primary CTA Button (Coral Orange) */}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#EC6745] hover:bg-[#D95636] active:scale-[0.99] py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm transition duration-200 flex items-center justify-center cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading
                ? "Creating account..."
                : role === "candidate"
                ? "Create candidate account"
                : "Create recruiter account"}
            </button>
          </form>

          {/* Divider */}
          <div className="relative my-4 flex items-center justify-center">
            <div className="w-full border-t border-[#DDD0CB]" />
            <span className="absolute bg-[#FAF6F4] px-3 text-[11px] text-[#5A827F]">
              or continue with
            </span>
          </div>

          {/* Social Logins */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() =>
                void loginWithProvider("google").catch(() =>
                  setError("Unable to start Google sign-in. Please try again.")
                )
              }
              className="w-full rounded-lg border border-[#C9B8B1] bg-white hover:bg-[#F3ECE9] text-[#234E4B] py-2 px-3 text-xs font-semibold flex items-center justify-center gap-2 transition duration-200 cursor-pointer"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>Google</span>
            </button>

            <button
              type="button"
              onClick={() =>
                void loginWithProvider("linkedin_oauth2").catch(() =>
                  setError("Unable to start LinkedIn sign-in. Please try again.")
                )
              }
              className="w-full rounded-lg border border-[#C9B8B1] bg-white hover:bg-[#F3ECE9] text-[#234E4B] py-2 px-3 text-xs font-semibold flex items-center justify-center gap-2 transition duration-200 cursor-pointer"
            >
              <svg className="w-3.5 h-3.5 fill-[#0a66c2]" viewBox="0 0 24 24">
                <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
              </svg>
              <span>LinkedIn</span>
            </button>
          </div>

          <p className="mt-5 text-center text-xs text-[#3E6B68]">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-bold text-[#234E4B] underline hover:text-[#1B3D3B] transition"
            >
              Sign in
            </Link>
          </p>
        </div>
      </section>
      </div>
    </main>
  );
}
