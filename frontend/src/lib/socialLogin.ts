const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

type SocialProvider = "google" | "linkedin_oauth2";

function getCookie(name: string): string | undefined {
  return document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`))
    ?.split("=")
    .slice(1)
    .join("=");
}

export async function fetchSocialCsrfToken(): Promise<string> {
  const csrfRes = await fetch(`${API_URL}/api/auth/csrf/`, {
    credentials: "include",
  });
  if (csrfRes.ok) {
    const data: { csrfToken?: string } = await csrfRes.json();
    if (data.csrfToken) {
      return data.csrfToken;
    }
  }
  const cookieToken = getCookie("csrftoken");
  return cookieToken ? decodeURIComponent(cookieToken) : "";
}

export async function loginWithProvider(provider: SocialProvider): Promise<void> {
  const configResponse = await fetch(`${API_URL}/_allauth/browser/v1/config`, {
    credentials: "include",
  });
  if (!configResponse.ok) {
    throw new Error("Unable to initialize social sign-in.");
  }

  const csrfToken = await fetchSocialCsrfToken();
  if (!csrfToken) {
    throw new Error("Unable to initialize social sign-in security.");
  }

  const frontendOrigin =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_FRONTEND_URL || "http://localhost:3000";

  const frontendCallback = `${frontendOrigin}/auth/callback`;
  const backendCompleteUrl = `${API_URL}/api/auth/social/complete/?next=${encodeURIComponent(
    frontendCallback
  )}`;

  const form = document.createElement("form");
  form.method = "POST";
  form.action = `${API_URL}/_allauth/browser/v1/auth/provider/redirect`;

  const fields = {
    provider,
    callback_url: backendCompleteUrl,
    process: "login",
    csrfmiddlewaretoken: csrfToken,
  };

  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }

  document.body.appendChild(form);
  form.submit();
}
