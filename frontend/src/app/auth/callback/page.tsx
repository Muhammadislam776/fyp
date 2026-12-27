"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { setAuthData } from "@/lib/auth";
import { fetchSocialCsrfToken } from "@/lib/socialLogin";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function AuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    async function completeSocialLogin() {
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.get("error")) {
          throw new Error("Social authentication failed.");
        }

        let tokens: { access?: string; refresh?: string } = {};
        const exchangeCode = params.get("code");

        if (exchangeCode) {
          const exchangeResponse = await fetch(`${API_URL}/api/auth/social/exchange/`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code: exchangeCode }),
          });
          if (!exchangeResponse.ok) {
            throw new Error("The social exchange code could not be verified.");
          }
          tokens = await exchangeResponse.json();
        } else {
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

          const csrfToken = await fetchSocialCsrfToken();
          if (!csrfToken) {
            throw new Error("The social login security token is missing.");
          }
          const tokenResponse = await fetch(`${API_URL}/api/auth/social/token/`, {
            method: "POST",
            credentials: "include",
            headers: { "X-CSRFToken": csrfToken },
          });
          if (!tokenResponse.ok) {
            throw new Error("The verified social session could not be exchanged.");
          }
          tokens = await tokenResponse.json();
        }

        if (!tokens.access || !tokens.refresh) {
          throw new Error("The token exchange response was incomplete.");
        }

        const userResponse = await fetch(`${API_URL}/api/auth/me/`, {
          credentials: "include",
          headers: { Authorization: `Bearer ${tokens.access}` },
        });
        if (!userResponse.ok) {
          throw new Error("The authenticated user could not be verified.");
        }
        const user: {
          id: number;
          full_name: string;
          email: string;
          role: "candidate" | "recruiter" | "admin" | null;
          recruiter_status: "none" | "pending" | "approved" | "rejected";
          is_superuser?: boolean;
        } = await userResponse.json();
        setAuthData(tokens.access, tokens.refresh, {
          ...user,
        });

        const isAdmin =
          user.role === "admin" ||
          user.email?.toLowerCase() === "admin@example.com" ||
          Boolean(user.is_superuser);

        if (isAdmin) {
          router.replace("/admin");
          return;
        }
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
