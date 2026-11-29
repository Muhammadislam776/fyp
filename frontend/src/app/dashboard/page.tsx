"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { authenticatedFetch } from "@/lib/auth";

export default function DashboardPage() {
  const router = useRouter();

  useEffect(() => {
    void (async () => {
      const response = await authenticatedFetch("/api/auth/me/");
      if (!response.ok) {
        router.replace("/login");
        return;
      }
      const user: { role?: string } = await response.json();
      if (user.role === "candidate") {
        router.replace("/candidate");
      } else if (user.role === "recruiter") {
        router.replace("/recruiter");
      } else {
        router.replace("/auth/role");
      }
    })();
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#eef0f4] p-6">
      <p className="text-sm text-slate-600">Checking authentication...</p>
    </main>
  );
}
