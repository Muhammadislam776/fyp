"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { loginWithProvider } from "@/lib/socialLogin";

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

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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
        "Account created successfully! Redirecting to login..."
      );

      setTimeout(() => {
        window.location.href = `/login?registered=1&email=${encodeURIComponent(email)}`;
      }, 1000);
    } catch {
      setError(
        "Cannot connect to the server. Please check that Django is running."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen w-full bg-[#f4f5f9] flex items-center justify-center p-3 sm:p-5 lg:p-6 antialiased">
      <div className="w-full max-w-[1060px] bg-white rounded-[26px] shadow-[0_20px_50px_rgba(0,0,0,0.06)] border border-slate-100 flex flex-col lg:flex-row p-2.5 sm:p-3.5 gap-4 lg:gap-6 my-auto">

        {/* Left Visual Branding Panel */}
        <section className="relative w-full lg:w-[45%] rounded-[20px] bg-gradient-to-br from-[#0062f5] via-[#006cf6] to-[#0a75f8] p-5 sm:p-6 flex flex-col justify-between overflow-hidden shadow-sm shrink-0 min-h-[460px] lg:min-h-[570px]">
          {/* Subtle Ambient Glow */}
          <div className="absolute -top-16 -left-16 w-56 h-56 rounded-full bg-white/10 blur-2xl pointer-events-none" />
          <div className="absolute -bottom-16 -right-16 w-56 h-56 rounded-full bg-blue-300/10 blur-2xl pointer-events-none" />

          {/* Top Branding / Logo */}
          <div className="relative z-10 flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-white/20 backdrop-blur-md flex items-center justify-center text-white">
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M12 2C6.48 2 2 6.48 2 12c0 3.69 2.47 6.8 5.86 7.74-.11-.7-.21-1.78.04-2.55.23-.7.74-2.26 1.49-4.52.48-1.46 1.34-2.45 2.61-2.45 1.54 0 2.27 1.15 2.27 2.53 0 1.54-.98 3.86-1.49 6-.42 1.77.89 3.22 2.63 3.22 3.16 0 5.6-3.33 5.6-8.15 0-4.26-3.06-7.24-7.44-7.24-5.07 0-8.04 3.8-8.04 7.73 0 1.53.59 3.17 1.33 4.06.15.18.17.34.12.53-.13.55-.42 1.72-.48 1.96-.08.31-.25.38-.58.23-2.17-1.01-3.53-4.18-3.53-6.73 0-5.48 3.98-10.51 11.48-10.51 6.03 0 10.72 4.3 10.72 10.05 0 5.99-3.77 10.82-9.01 10.82-1.76 0-3.41-.91-3.98-1.99l-1.08 4.14c-.39 1.51-1.45 3.4-2.16 4.56 1.62.5 3.35.77 5.15.77 8.28 0 15-6.72 15-15S18.28 2 12 2z" />
              </svg>
            </div>
            <span className="text-base sm:text-lg font-bold tracking-tight text-white font-sans">
              AIRecruit360
            </span>
          </div>

          {/* Floating 3D Stacked Card Illustration */}
          <div className="relative my-auto py-3 flex items-center justify-center">
            {/* Background Layer 2 */}
            <div className="absolute w-[82%] h-[92%] -top-2.5 -right-1 bg-white/15 backdrop-blur-md rounded-[20px] pointer-events-none transform rotate-[3deg]" />

            {/* Background Layer 1 */}
            <div className="absolute w-[88%] h-[96%] -top-1.5 -right-0.5 bg-white/25 backdrop-blur-md rounded-[20px] pointer-events-none transform rotate-[1.5deg]" />

            {/* Main Foreground White Card */}
            <div className="relative z-10 w-full max-w-[295px] bg-white rounded-[18px] p-4 sm:p-4.5 shadow-[0_15px_35px_rgba(0,0,0,0.12)] border border-white/50 text-slate-800">
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                Additional Check
              </h3>
              <p className="text-[10.5px] text-slate-400 mt-0.5">
                Add checks you wish to request.
              </p>

              {/* Item 1 - Qualification Check */}
              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold bg-[#e8f8f0] text-[#12b76a]">
                    Available
                  </span>
                  <div className="w-4 h-4 rounded-full bg-[#12b76a] flex items-center justify-center text-white shadow-sm">
                    <svg
                      className="w-2.5 h-2.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </div>
                </div>
                <h4 className="font-bold text-slate-900 text-xs mt-1">
                  Qualification Check
                </h4>
                <p className="text-[10px] leading-relaxed text-slate-400 mt-0.5">
                  Validate academic credentials using secure verified digital records.
                </p>
              </div>

              <div className="h-px bg-slate-100 my-2" />

              {/* Item 2 - ID Document verification check */}
              <div>
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold bg-[#edf5ff] text-[#2e90fa]">
                    Available
                  </span>
                  <div className="w-4 h-4 rounded-full border-2 border-slate-200" />
                </div>
                <h4 className="font-bold text-slate-900 text-xs mt-1">
                  ID Document verification check
                </h4>
                <p className="text-[10px] leading-relaxed text-slate-400 mt-0.5">
                  Confirm candidate identity through trusted official verification sources.
                </p>
              </div>

              <div className="h-px bg-slate-100 my-2" />

              {/* Item 3 - Police Check */}
              <div>
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold bg-[#fdf2f8] text-[#ee46bc]">
                    Available
                  </span>
                  <div className="w-4 h-4 rounded-full border-2 border-slate-200" />
                </div>
                <h4 className="font-bold text-slate-900 text-xs mt-1">
                  Police Check
                </h4>
                <p className="text-[10px] leading-relaxed text-slate-400 mt-0.5">
                  Ensure background integrity with verified national clearance reports.
                </p>
              </div>
            </div>
          </div>

          {/* Bottom Heading & Subtext */}
          <div className="relative z-10 pt-2">
            <h2 className="text-lg sm:text-[20px] font-bold text-white tracking-tight leading-snug">
              Empower Every Step of Hiring
            </h2>
            <p className="text-[11px] text-blue-100/90 mt-0.5 font-normal">
              Connect and recruit smarter with AI automation.
            </p>
          </div>
        </section>

        {/* Right Form Panel */}
        <section className="w-full lg:w-[55%] flex flex-col justify-center px-4 sm:px-7 lg:px-9 py-2 sm:py-3">
          <div className="w-full max-w-[370px] mx-auto">
            {/* Header Titles */}
            <div className="mb-3">
              <h1 className="text-lg sm:text-[21px] font-bold text-slate-900 tracking-tight leading-snug">
                Create Your Account and Start Recruiting Smarter
              </h1>
              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                Join AI Recruit 360 to streamline hiring, connect candidates, and automate recruitment workflows efficiently.
              </p>
            </div>

            {/* Error & Success Messages */}
            {error && (
              <div
                role="alert"
                className="mb-2 rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-700 font-medium"
              >
                {error}
              </div>
            )}

            {success && (
              <div
                role="status"
                className="mb-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-xs text-emerald-800 font-medium"
              >
                {success}
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-2">
              <div>
                <label
                  htmlFor="fullName"
                  className="mb-0.5 block text-[10.5px] font-normal text-slate-400"
                >
                  Username
                </label>
                <input
                  id="fullName"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="hellojonathan@mail.com"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  maxLength={150}
                  className="w-full rounded-lg border border-slate-200/80 bg-[#fbfcfd] px-3 py-1.5 sm:py-2 text-xs text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0066fe] focus:bg-white focus:ring-2 focus:ring-blue-500/10"
                />
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="mb-0.5 block text-[10.5px] font-normal text-slate-400"
                >
                  Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="hellojonathan@mail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-200/80 bg-[#fbfcfd] px-3 py-1.5 sm:py-2 text-xs text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0066fe] focus:bg-white focus:ring-2 focus:ring-blue-500/10"
                />
              </div>

              <div>
                <label
                  htmlFor="role"
                  className="mb-0.5 block text-[10.5px] font-normal text-slate-400"
                >
                  I want to join as
                </label>
                <select
                  id="role"
                  name="role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as Role)}
                  className="w-full rounded-lg border border-slate-200/80 bg-[#fbfcfd] px-3 py-1.5 sm:py-2 text-xs text-slate-800 outline-none transition focus:border-[#0066fe] focus:bg-white focus:ring-2 focus:ring-blue-500/10 cursor-pointer"
                >
                  <option value="candidate">Candidate — Find opportunities</option>
                  <option value="recruiter">Recruiter — Hire talent</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-0.5 block text-[10.5px] font-normal text-slate-400"
                >
                  Password
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="kYqnsuj128ejsA"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  className="w-full rounded-lg border border-slate-200/80 bg-[#fbfcfd] px-3 py-1.5 sm:py-2 text-xs text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0066fe] focus:bg-white focus:ring-2 focus:ring-blue-500/10"
                />
              </div>

              <div>
                <label
                  htmlFor="confirmPassword"
                  className="mb-0.5 block text-[10.5px] font-normal text-slate-400"
                >
                  Password
                </label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  placeholder="kYqnsuj128ejsA"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={8}
                  className="w-full rounded-lg border border-slate-200/80 bg-[#fbfcfd] px-3 py-1.5 sm:py-2 text-xs text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0066fe] focus:bg-white focus:ring-2 focus:ring-blue-500/10"
                />
              </div>

              <label className="flex cursor-pointer items-start gap-2 text-[10.5px] text-slate-500 pt-0.5">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 h-3 w-3 rounded border-slate-300 accent-[#0066fe]"
                />
                <span>
                  I agree to the Terms and Conditions and Privacy Policy.
                </span>
              </label>

              {/* Primary Sign Up Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-[#0066fe] hover:bg-[#0055d6] active:scale-[0.99] py-2.5 text-xs sm:text-sm font-semibold text-white shadow-md shadow-blue-500/20 transition duration-150 flex items-center justify-center disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? "Creating account..." : "Sign Up"}
              </button>
            </form>

            {/* "or" Divider */}
            <div className="relative my-2 flex items-center justify-center">
              <div className="w-full border-t border-slate-100" />
              <span className="absolute bg-white px-2.5 text-[9.5px] text-slate-400 font-normal">
                or
              </span>
            </div>

            {/* Social Logins */}
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() =>
                  void loginWithProvider("google").catch(() =>
                    setError("Unable to start Google sign-in. Please try again.")
                  )
                }
                className="w-full rounded-lg border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-700 py-1.5 sm:py-2 px-3 text-[11px] font-medium flex items-center justify-center gap-2 transition shadow-sm"
              >
                {/* Google Multi-Color SVG */}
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
                <span>Sign Up with Google</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  void loginWithProvider("linkedin_oauth2").catch(() =>
                    setError("Unable to start LinkedIn sign-in. Please try again.")
                  )
                }
                className="w-full rounded-lg border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-700 py-1.5 sm:py-2 px-3 text-[11px] font-medium flex items-center justify-center gap-2 transition shadow-sm"
              >
                {/* LinkedIn SVG */}
                <svg
                  className="w-3.5 h-3.5 fill-[#0a66c2]"
                  viewBox="0 0 24 24"
                >
                  <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                </svg>
                <span>Sign Up with LinkedIn</span>
              </button>
            </div>

            {/* Already have an account footer */}
            <p className="mt-2 text-center text-[10.5px] text-slate-500">
              Already have an account?{" "}
              <Link
                href="/login"
                className="text-[#0066fe] font-medium hover:underline transition"
              >
                Sign In
              </Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
