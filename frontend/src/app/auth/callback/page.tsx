"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { setAuthData } from "@/lib/auth";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

function getCookie(name: string): string | undefined {
  return document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`))
    ?.split("=")
    .slice(1)
    .join("=");
}

export default function AuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    async function completeSocialLogin() {
      try {
        const sessionResponse = await fetch(
          `${API_URL}/_allauth/browser/v1/auth/session`,
          { credentials: "include" }
        );
        const sessionData: {
          status?: number;
          data?: { user?: { email?: string } };
        } = await sessionResponse.json();
        if (
          sessionResponse.status !== 200 ||
          sessionData.status !== 200 ||
          !sessionData.data?.user
        ) {
          throw new Error("The social login session could not be verified.");
        }

        const csrfToken = getCookie("csrftoken");
        if (!csrfToken) {
          throw new Error("The social login security token is missing.");
        }
        const tokenResponse = await fetch(`${API_URL}/api/auth/social/token/`, {
          method: "POST",
          credentials: "include",
          headers: { "X-CSRFToken": decodeURIComponent(csrfToken) },
        });
        if (!tokenResponse.ok) {
          throw new Error("The verified social session could not be exchanged.");
        }
        const tokens: { access?: string; refresh?: string } =
          await tokenResponse.json();
        if (!tokens.access || !tokens.refresh) {
          throw new Error("The token exchange response was incomplete.");
        }

        const userResponse = await fetch(`${API_URL}/api/auth/me/`, {
          headers: { Authorization: `Bearer ${tokens.access}` },
        });
        if (!userResponse.ok) {
          throw new Error("The authenticated user could not be verified.");
        }
        const user: {
          id: number;
          full_name: string;
          email: string;
          role: "candidate" | "recruiter" | null;
          recruiter_status: "none" | "pending" | "approved" | "rejected";
        } = await userResponse.json();
        setAuthData(tokens.access, tokens.refresh, {
          ...user,
        });

        if (!user.role) {
          router.replace("/auth/role");
          return;
        }
        if (user.role === "recruiter") {
          router.replace(
            user.recruiter_status === "approved"
              ? "/recruiter"
              : user.recruiter_status === "rejected"
                ? "/recruiter/rejected"
                : "/recruiter/pending"
          );
          return;
        }
        router.replace("/candidate");
      } catch {
        router.replace("/login?error=social");
      }
    }

    void completeSocialLogin();
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#eef0f4] p-6">
      <p className="text-sm text-slate-600">Signing you in...</p>
    </main>
  );
}
