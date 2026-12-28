"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function ConfirmEmailPage() {
  const [status, setStatus] = useState<"verifying" | "verified" | "invalid">(
    "verifying"
  );
  const [email, setEmail] = useState("");
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState("");
  const [resendError, setResendError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const uid = params.get("uid");
    const token = params.get("token");

    if (!uid || !token) {
      queueMicrotask(() => setStatus("invalid"));
      return;
    }

    void fetch(`${API_URL}/api/auth/verify-email/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uid, token }),
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.detail || "This link is invalid or expired.");
        }
        setStatus("verified");
      })
      .catch(() => setStatus("invalid"));
  }, []);

  async function handleResend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResendMessage("");
    setResendError("");
    setResending(true);

    try {
      const response = await fetch(`${API_URL}/api/auth/resend-verification/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Unable to resend the verification link.");
      }
      setResendMessage(data.detail);
    } catch (error) {
      setResendError(
        error instanceof Error
          ? error.message
          : "Unable to resend the verification link. Please try again."
      );
    } finally {
      setResending(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F3ECE9] p-6">
      <section className="w-full max-w-lg rounded-2xl border border-[#DDD0CB] bg-white p-8 text-center shadow-sm">
        {status === "verifying" ? (
          <p className="text-sm text-[#3E6B68]">Verifying your email...</p>
        ) : status === "verified" ? (
          <>
            <h1 className="text-2xl font-bold text-[#234E4B]">Email verified</h1>
            <p className="mt-3 text-sm text-[#3E6B68]">
              Your email is confirmed. You can now sign in.
            </p>
            <Link
              href="/login"
              className="mt-6 inline-flex rounded-xl bg-[#EC6745] px-6 py-3 text-sm font-semibold text-white"
            >
              Go to sign in
            </Link>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-bold text-[#234E4B]">
              Verification link unavailable
            </h1>
            <p className="mt-3 text-sm text-[#3E6B68]">
              The link may be invalid or expired. Enter your email to request another.
            </p>
            <form onSubmit={handleResend} className="mt-6 space-y-3 text-left">
              <label htmlFor="verification-email" className="block text-sm font-medium text-[#234E4B]">
                Email address
              </label>
              <input
                id="verification-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-xl border border-[#DDD0CB] px-4 py-3 text-sm text-[#234E4B] outline-none focus:border-[#234E4B]"
              />
              {resendMessage && (
                <p role="status" className="text-sm text-[#234E4B]">
                  {resendMessage}
                </p>
              )}
              {resendError && (
                <p role="alert" className="text-sm text-red-700">
                  {resendError}
                </p>
              )}
              <button
                type="submit"
                disabled={resending}
                className="w-full rounded-xl bg-[#EC6745] px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
              >
                {resending ? "Sending..." : "Resend verification email"}
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
