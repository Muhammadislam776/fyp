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
    <main className="min-h-screen w-full bg-[#F3ECE9] flex flex-col lg:flex-row antialiased">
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
              {success}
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="password"
                  className="mb-1 block text-xs font-semibold text-[#234E4B]"
                >
                  Password
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="8+ characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  className="w-full rounded-lg border border-[#C9B8B1] bg-white px-3.5 py-2 text-xs text-[#234E4B] outline-none transition placeholder:text-[#5A827F]/70 focus:border-[#234E4B]"
                />
              </div>

              <div>
                <label
                  htmlFor="confirmPassword"
                  className="mb-1 block text-xs font-semibold text-[#234E4B]"
                >
                  Confirm password
                </label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Repeat password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={8}
                  className="w-full rounded-lg border border-[#C9B8B1] bg-white px-3.5 py-2 text-xs text-[#234E4B] outline-none transition placeholder:text-[#5A827F]/70 focus:border-[#234E4B]"
                />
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
    </main>
  );
}
