"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authenticatedFetch, setAuthData } from "@/lib/auth";

type Role = "candidate" | "recruiter";

export default function RoleSelectionPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<Role | null>(null);

  useEffect(() => {
    void (async () => {
      const response = await authenticatedFetch("/api/auth/me/");
      if (!response.ok) {
        router.replace("/login?error=social");
      }
    })();
  }, [router]);

  async function chooseRole(role: Role) {
    setError("");
    setSaving(role);
    try {
      const response = await authenticatedFetch("/api/auth/role/", {
        method: "POST",
        body: JSON.stringify({ role }),
      });
      if (!response.ok) {
        const data: { detail?: string } = await response.json().catch(() => ({}));
        throw new Error(data.detail || "We could not save your role.");
      }
      const user = await response.json();
      const accessToken = localStorage.getItem("accessToken");
      const refreshToken = localStorage.getItem("refreshToken");
      if (!accessToken || !refreshToken) {
        throw new Error("Your verified login tokens are missing.");
      }
      setAuthData(accessToken, refreshToken, user);
      router.replace(
        role === "recruiter" ? "/recruiter/pending" : "/candidate"
      );
    } catch (selectionError) {
      setError(
        selectionError instanceof Error
          ? selectionError.message
          : "We could not save your role."
      );
    } finally {
      setSaving(null);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#eef0f4] p-6">
      <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">How will you use InterviewAI?</h1>
        <p className="mt-2 text-sm text-slate-600">
          Choose a role to finish setting up your account.
        </p>
        <div className="mt-6 grid gap-3">
          {(["candidate", "recruiter"] as const).map((role) => (
            <button
              key={role}
              type="button"
              disabled={saving !== null}
              onClick={() => void chooseRole(role)}
              className="rounded-xl border border-slate-200 px-4 py-3 text-left font-semibold capitalize text-slate-800 hover:bg-slate-50 disabled:opacity-60"
            >
              {saving === role ? "Saving..." : `I am a ${role}`}
            </button>
          ))}
        </div>
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      </section>
    </main>
  );
}
