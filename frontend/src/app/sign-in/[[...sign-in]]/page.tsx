import { redirect } from "next/navigation";

/**
 * Clerk hosted Sign-In — /sign-in and /sign-in/sso-callback etc.
 *
 * The custom email+password login page at /login is unchanged.
 * This page handles OAuth (Google, LinkedIn, Microsoft) via Clerk.
 */
export default function ClerkSignInPage() {
  redirect("/login");
}
