import { redirect } from "next/navigation";

/**
 * Clerk hosted Sign-Up page.
 *
 * Catch-all at /signup, /signup/verify-email, /signup/sso-callback, etc.
 *
 * The original custom signup at app/page.tsx is preserved.
 * This component is served for /signup/* routes only.
 */
export default function ClerkSignupPage() {
  redirect("/");
}
