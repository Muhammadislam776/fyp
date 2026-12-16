"use client";

import { Suspense, useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import SmartHireLogo from "@/components/SmartHireLogo";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [uid, setUid] = useState("");
  const [token, setToken] = useState("");

  useEffect(() => {
    const paramUid = searchParams.get("uid") || "";
    const paramToken = searchParams.get("token") || "";
    if (paramUid && paramToken) {
      setUid(paramUid);
      setToken(paramToken);
    } else if (typeof window !== "undefined") {
      const qs = new URLSearchParams(window.location.search);
      setUid(qs.get("uid") || "");
      setToken(qs.get("token") || "");
    }
  }, [searchParams]);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submitReset() {
    setError("");
    setSuccess("");

    if (!uid || !token) {
      setError("Invalid or incomplete password reset link. Please request a new one.");
      return;
    }

    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uid,
          token,
          new_password: newPassword,
          confirm_password: confirmPassword,
        }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(data?.detail || "Unable to reset password. Your link may have expired.");
        return;
      }

      setSuccess(
        data?.detail || "Password has been reset successfully. Redirecting to login..."
      );
      setTimeout(() => {
        router.push("/login?reset=1");
      }, 1500);
    } catch {
      setError("Cannot connect to the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitReset();
  }

  return (
    <div className="w-full max-w-[440px] rounded-2xl border border-[#DDD0CB] bg-[#FAF6F4] p-7 sm:p-8 shadow-[0_16px_40px_rgba(35,78,75,0.08)]">
      <div className="mb-6 flex justify-center">
        <SmartHireLogo size="sm" theme="light" />
      </div>

      <div className="text-center mb-6">
        <h1 className="text-2xl font-extrabold text-[#234E4B] tracking-tight">
          Reset Your Password
        </h1>
        <p className="mt-1.5 text-xs text-[#3E6B68] leading-relaxed">
          Enter your new password below and save it to sign in to your account.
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
          className="mb-4 rounded-lg border border-[#234E4B]/30 bg-[#DCE8E6] p-3 text-xs text-[#234E4B] font-medium"
        >
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit} method="post" className="space-y-4">
        <div>
          <label
            htmlFor="newPassword"
            className="mb-1 block text-xs font-semibold text-[#234E4B]"
          >
            New Password
          </label>
          <input
            id="newPassword"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Minimum 8 characters"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full rounded-lg border border-[#C9B8B1] bg-white px-3.5 py-2.5 text-xs sm:text-sm text-[#234E4B] outline-none transition placeholder:text-[#5A827F]/70 focus:border-[#234E4B]"
          />
        </div>

        <div>
          <label
            htmlFor="confirmPassword"
            className="mb-1 block text-xs font-semibold text-[#234E4B]"
          >
            Confirm New Password
          </label>
          <input
            id="confirmPassword"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Repeat new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full rounded-lg border border-[#C9B8B1] bg-white px-3.5 py-2.5 text-xs sm:text-sm text-[#234E4B] outline-none transition placeholder:text-[#5A827F]/70 focus:border-[#234E4B]"
          />
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void submitReset()}
          className="w-full rounded-lg bg-[#EC6745] hover:bg-[#D95636] active:scale-[0.99] py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm transition duration-200 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {loading ? "Saving Password..." : "Save New Password"}
        </button>
      </form>

      <div className="mt-6 text-center text-xs text-[#3E6B68]">
        <Link
          href="/login"
          className="font-bold text-[#234E4B] underline hover:text-[#1B3D3B] transition"
        >
          Back to Sign In
        </Link>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="min-h-screen w-full bg-[#F3ECE9] flex items-center justify-center p-4 antialiased">
      <Suspense fallback={<div className="text-sm text-[#234E4B]">Loading...</div>}>
        <ResetPasswordForm />
      </Suspense>
    </main>
  );
}
