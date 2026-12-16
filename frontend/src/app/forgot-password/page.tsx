"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import SmartHireLogo from "@/components/SmartHireLogo";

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

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(data?.detail || "Unable to send reset link. Please check your email.");
        return;
      }

      setSuccess(
        data?.detail || "Password reset link has been sent to your email address."
      );
    } catch {
      setError("Cannot connect to the server. Please make sure Django is running.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen w-full bg-[#F3ECE9] flex items-center justify-center p-4 antialiased">
      <div className="w-full max-w-[440px] rounded-2xl border border-[#DDD0CB] bg-[#FAF6F4] p-7 sm:p-8 shadow-[0_16px_40px_rgba(35,78,75,0.08)]">
        <div className="mb-6 flex justify-center">
          <SmartHireLogo size="sm" theme="light" />
        </div>

        <div className="text-center mb-6">
          <h1 className="text-2xl font-extrabold text-[#234E4B] tracking-tight">
            Forgot Password
          </h1>
          <p className="mt-1.5 text-xs text-[#3E6B68] leading-relaxed">
            Enter your registered email address and we&apos;ll send you a link to reset your password.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-700 font-medium"
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="mb-4 rounded-lg border border-[#234E4B]/30 bg-[#DCE8E6] p-3 text-xs text-[#234E4B] font-medium leading-relaxed"
          >
            {success} Please check your inbox (and spam folder) and click the reset link.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="email"
              className="mb-1 block text-xs font-semibold text-[#234E4B]"
            >
              Email Address
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-[#C9B8B1] bg-white px-3.5 py-2.5 text-xs sm:text-sm text-[#234E4B] outline-none transition placeholder:text-[#5A827F]/70 focus:border-[#234E4B]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#EC6745] hover:bg-[#D95636] active:scale-[0.99] py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm transition duration-200 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? "Sending Reset Link..." : "Send Reset Link"}
          </button>
        </form>

        <div className="mt-6 text-center text-xs text-[#3E6B68]">
          Remembered your password?{" "}
          <Link
            href="/login"
            className="font-bold text-[#234E4B] underline hover:text-[#1B3D3B] transition"
          >
            Back to Sign In
          </Link>
        </div>
      </div>
    </main>
  );
}
