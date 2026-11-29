"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authenticatedFetch } from "@/lib/auth";

export default function RecruiterRejectedPage() {
  const router = useRouter();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    void (async () => {
      const response = await authenticatedFetch("/api/auth/me/");
      if (!response.ok) {
        router.replace("/login");
        return;
      }
      const user: { recruiter_status?: string } = await response.json();
      if (user.recruiter_status === "approved") {
        router.replace("/recruiter");
        return;
      }
      setChecked(true);
    })();
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#eef0f4] p-6">
      {checked && (
        <section className="max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
          <h1 className="text-2xl font-bold text-slate-900">Recruiter request rejected</h1>
          <p className="mt-3 text-slate-600">
            Your recruiter request was not approved. You can continue using the candidate portal.
          </p>
          <button
            type="button"
            onClick={() => router.replace("/candidate")}
            className="mt-6 rounded-xl bg-slate-900 px-5 py-3 font-semibold text-white"
          >
            Continue as candidate
          </button>
        </section>
      )}
    </main>
  );
}
