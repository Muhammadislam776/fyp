const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const FRONTEND_URL =
  process.env.NEXT_PUBLIC_FRONTEND_URL || "http://localhost:3000";

type SocialProvider = "google" | "linkedin_oauth2";

function getCookie(name: string): string | undefined {
  return document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`))
    ?.split("=")
    .slice(1)
    .join("=");
}

export async function loginWithProvider(provider: SocialProvider): Promise<void> {
  const configResponse = await fetch(`${API_URL}/_allauth/browser/v1/config`, {
    credentials: "include",
  });
  if (!configResponse.ok) {
    throw new Error("Unable to initialize social sign-in.");
  }

  const csrfToken = getCookie("csrftoken");
  if (!csrfToken) {
    throw new Error("Unable to initialize social sign-in security.");
  }

  const form = document.createElement("form");
  form.method = "POST";
  form.action = `${API_URL}/_allauth/browser/v1/auth/provider/redirect`;

  const fields = {
    provider,
    callback_url: `${FRONTEND_URL}/auth/callback`,
    process: "login",
    csrfmiddlewaretoken: decodeURIComponent(csrfToken),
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
