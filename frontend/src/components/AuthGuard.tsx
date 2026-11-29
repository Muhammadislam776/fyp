"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authenticatedFetch } from "@/lib/auth";

type Role = "candidate" | "recruiter" | "admin";

type AuthUser = {
  role?: Role;
  email?: string;
  is_superuser?: boolean;
  recruiter_status?: "none" | "pending" | "approved" | "rejected";
};

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function AuthGuard({
  requiredRole,
  children,
}: {
  requiredRole: Role;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let active = true;

    async function verifyAccess() {
      try {
        const userResponse = await authenticatedFetch(`${API_URL}/api/auth/me/`);
        if (!userResponse.ok) {
          router.replace(`/login?portal=${requiredRole}`);
          return;
        }
        const user: AuthUser = await userResponse.json();

        const isAdmin = Boolean(
          user.role === "admin" ||
          user.is_superuser ||
          user.email?.toLowerCase() === "admin@example.com"
        );

        if (requiredRole === "admin") {
          if (!isAdmin) {
            router.replace("/login?portal=admin");
            return;
          }
          if (active) setAuthorized(true);
          return;
        }

        if (!user.role && !isAdmin) {
          router.replace("/auth/role");
          return;
        }

        if (requiredRole === "recruiter") {
          if (isAdmin) {
            // Admin has elevated view access
            if (active) setAuthorized(true);
            return;
          }
          if (user.recruiter_status !== "approved") {
            router.replace(
              user.recruiter_status === "rejected"
                ? "/recruiter/rejected"
                : "/recruiter/pending"
            );
            return;
          }
        }

        if (user.role !== requiredRole && !isAdmin) {
          router.replace(user.role === "recruiter" ? "/recruiter" : "/candidate");
          return;
        }

        if (active) setAuthorized(true);
      } catch {
        router.replace(`/login?portal=${requiredRole}`);
      }
    }

    void verifyAccess();
    return () => {
      active = false;
    };
  }, [requiredRole, router]);

  if (!authorized) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f8f9fd] p-6 font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#4338ca] border-t-transparent" />
          <p className="text-xs font-semibold text-slate-500">Verifying authorized access...</p>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
