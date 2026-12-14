"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authenticatedFetch, logoutUser } from "@/lib/auth";

export default function RecruiterPendingPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const [statusMessage, setStatusMessage] = useState(
    "Your company recruiter credentials are under review by the platform administrator."
  );

  async function checkStatus() {
    setChecking(true);
    try {
      const response = await authenticatedFetch("/api/auth/me/");
      if (!response.ok) {
        router.replace("/login");
        return;
      }
      const user: { role?: string; recruiter_status?: string } = await response.json();
      if (user.role === "recruiter" && user.recruiter_status === "approved") {
        router.replace("/recruiter");
      } else if (user.recruiter_status === "rejected") {
        router.replace("/recruiter/rejected");
      } else {
        setStatusMessage("Your account is still pending administrator approval. Please check back shortly.");
      }
    } catch {
      setStatusMessage("Unable to connect to server. Please try again.");
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    void checkStatus();
    const interval = setInterval(() => {
      void checkStatus();
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  async function handleLogout() {
    await logoutUser();
    router.replace("/login?portal=recruiter");
  }

  return (
    <main className="min-h-screen bg-[#f8f9fd] flex items-center justify-center p-4 font-sans antialiased">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-100 p-8 sm:p-10 text-center shadow-[0_10px_35px_rgba(0,0,0,0.05)]">
        {/* Animated Icon */}
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#fef3c7] text-[#d97706] mb-5 shadow-xs">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="animate-spin-slow">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
        </div>

        <span className="inline-block rounded-full bg-amber-100 text-amber-800 px-3 py-1 text-xs font-bold mb-3">
          Verification Pending
        </span>

        <h1 className="text-2xl font-black text-slate-900 tracking-tight">
          Awaiting Admin Approval
        </h1>

        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          {statusMessage}
        </p>

        <div className="mt-5 rounded-2xl bg-slate-50 border border-slate-100 p-4 text-left space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            Security & Governance Policy
          </div>
          <p className="text-[11px] leading-relaxed text-slate-500">
            To prevent spam job listings and protect candidate data, all recruiter accounts must be verified by the system administrator before posting jobs.
          </p>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => void checkStatus()}
            disabled={checking}
            className="w-full rounded-lg bg-[#0B6E6E] py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#095858] transition disabled:opacity-60"
          >
            {checking ? "Checking approval status..." : "Refresh Approval Status"}
          </button>

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
          >
            Log Out
          </button>
        </div>
      </div>
    </main>
  );
}
