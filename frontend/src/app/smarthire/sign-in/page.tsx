"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { setAuthData } from "@/lib/auth";
import SmartHireLogo from "@/components/SmartHireLogo";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function SmartHireSignInPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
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
        headers: { "Content-Type": "application/json" },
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
        role: "candidate",
      };

      setAuthData(data.access, data.refresh, user);
      setSuccess("Welcome back! Redirecting to Candidate Dashboard...");

      setTimeout(() => {
        window.location.href = "/candidate";
      }, 700);
    } catch {
      setError("Cannot connect to backend server. Please verify Django is running.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen w-full bg-[#f8f9fd] flex items-center justify-center p-4 antialiased">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-[0_10px_40px_rgba(0,0,0,0.06)] border border-slate-100 p-8 sm:p-10">
        {/* Brand Header */}
        <div className="mb-8">
          <SmartHireLogo size="md" theme="light" subtitle="Candidate portal" />
        </div>

        {/* Heading */}
        <div className="mb-6">
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">
            Sign in to your account
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Access your job applications, match scores, and AI interviews.
          </p>
        </div>

        {/* Alerts */}
        {error && (
          <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-700">
            {success}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Email address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="candidate@example.com"
              required
              className="w-full rounded-lg border border-slate-200 bg-[#f8f9fd] px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#0E8A85] focus:bg-white transition"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Password
              </label>
              <Link href="/forgot-password" className="text-[11px] font-semibold text-[#0B6E6E] hover:text-[#095858] hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              required
              className="w-full rounded-lg border border-slate-200 bg-[#f8f9fd] px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#0E8A85] focus:bg-white transition"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="remember"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#0B6E6E] focus:ring-[#0E8A85]"
            />
            <label htmlFor="remember" className="text-xs text-slate-600 cursor-pointer">
              Remember me for 30 days
            </label>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#0B6E6E] py-3 text-xs font-semibold text-white shadow-xs hover:bg-[#095858] transition disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign in to Candidate Portal"}
          </button>
        </form>

        <div className="mt-6 text-center text-xs text-slate-500">
          Don&apos;t have an account?{" "}
          <Link href="/signup" className="font-bold text-[#0B6E6E] hover:text-[#095858] hover:underline">
            Create an account
          </Link>
        </div>
      </div>
    </main>
  );
}
