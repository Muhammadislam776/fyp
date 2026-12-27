import { showToast } from "@/components/ToastProvider";

const API_URL =
  (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000") + "/api/auth";

export type UserRole = "candidate" | "recruiter" | "admin";

export type AuthUser = {
  id: number;
  full_name: string;
  email: string;
  role: UserRole | null;
  recruiter_status: "none" | "pending" | "approved" | "rejected";
};

export function getStoredToken(): string | null {
  // Tokens are stored in HttpOnly cookies set by the backend (never localStorage).
  return null;
}

export function getStoredRefreshToken(): string | null {
  return null;
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  // Scrub any legacy JWTs that may remain in localStorage from older builds
  ["accessToken", "refreshToken", "access_token", "refresh_token"].forEach((k) => {
    if (localStorage.getItem(k) !== null) localStorage.removeItem(k);
  });
  const raw =
    localStorage.getItem("authUser") || localStorage.getItem("user_data");
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setAuthData(
  _accessToken: string,
  _refreshToken: string,
  user: AuthUser
) {
  if (typeof window === "undefined") return;
  // Store only non-sensitive user profile metadata; JWTs live in HttpOnly cookies.
  localStorage.setItem("authUser", JSON.stringify(user));
  localStorage.setItem("user_data", JSON.stringify(user));
  localStorage.removeItem("accessToken");
  localStorage.removeItem("refreshToken");
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
}

function getCookieValue(name: string): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${name}=`;
  const parts = document.cookie.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return null;
}

export function clearAuthData() {
  if (typeof window === "undefined") return;
  [
    "accessToken", "refreshToken", "authUser",
    "access_token", "refresh_token", "user_data",
  ].forEach((k) => localStorage.removeItem(k));
}

export async function registerUser(data: {
  full_name: string;
  email: string;
  password: string;
  role: "candidate" | "recruiter";
}) {
  const response = await fetch(`${API_URL}/register/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(
      (Object.values(result) as string[][])
        .flat()
        .join(" ") || "Registration failed."
    );
  }
  return result;
}

export async function loginUser(data: { email: string; password: string }) {
  const response = await fetch(`${API_URL}/login/`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(
      result.detail || "Login failed. Check your email and password."
    );
  }
  const user: AuthUser = result.user;
  setAuthData("", "", user);
  return user;
}

export async function logoutUser() {
  try {
    await fetch(`${API_URL}/logout/`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
  } finally {
    clearAuthData();
  }
}

function generateTraceparent(): { traceId: string; traceparent: string } {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const spanId = hex.slice(0, 16);
  return { traceId: hex, traceparent: `00-${hex}-${spanId}-01` };
}

export type AuthenticatedFetchOptions = RequestInit & {
  timeoutMs?: number;
};

export async function authenticatedFetch(
  endpoint: string,
  options: AuthenticatedFetchOptions = {}
) {
  const { timeoutMs = 30_000, signal: externalSignal, ...fetchOptions } = options;
  const headers = new Headers(fetchOptions.headers || {});
  if (!headers.has("traceparent")) {
    const { traceId, traceparent } = generateTraceparent();
    headers.set("traceparent", traceparent);
    headers.set("X-Trace-Id", traceId);
  }
  if (
    !headers.has("Content-Type") &&
    !(fetchOptions.body instanceof FormData)
  ) {
    headers.set("Content-Type", "application/json");
  }
  const method = (fetchOptions.method || "GET").toUpperCase();
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method) && !headers.has("X-CSRFToken")) {
    const csrf = getCookieValue("csrftoken");
    if (csrf) {
      headers.set("X-CSRFToken", csrf);
    }
  }

  const API_BASE =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
  const url = endpoint.startsWith("http")
    ? endpoint
    : `${API_BASE}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`;

  const fetchWithTimeout = async (reqHeaders: Headers): Promise<Response> => {
    const controller = new AbortController();
    const timer =
      typeof window !== "undefined" && timeoutMs > 0
        ? window.setTimeout(() => controller.abort(), timeoutMs)
        : null;
    if (externalSignal) {
      if (externalSignal.aborted) {
        controller.abort();
      } else {
        externalSignal.addEventListener("abort", () => controller.abort(), { once: true });
      }
    }
    try {
      return await fetch(url, {
        ...fetchOptions,
        credentials: "include",
        headers: reqHeaders,
        signal: controller.signal,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        throw new Error("Request timed out. The server took too long to respond — please retry.");
      }
      throw err;
    } finally {
      if (timer !== null) window.clearTimeout(timer);
    }
  };

  const res = await fetchWithTimeout(headers);

  // Auto-refresh if 401 — rotates HttpOnly refresh cookie
  if (res.status === 401) {
    try {
      const refreshRes = await fetch(`${API_BASE}/api/auth/token/refresh/`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (refreshRes.ok) {
        return fetchWithTimeout(headers);
      }
    } catch {
      // refresh failed, fall through
    }
    if (typeof window !== "undefined") {
      showToast("Your session expired. Redirecting to login...", "warning", "Session Expired");
      const currentPath = window.location.pathname;
      if (!currentPath.startsWith("/login") && !currentPath.startsWith("/register")) {
        window.setTimeout(() => {
          window.location.href = `/login?next=${encodeURIComponent(currentPath)}`;
        }, 800);
      }
    }
    return res;
  }

  if (res.status === 429) {
    const retryAfter = res.headers.get("Retry-After");
    showToast(
      retryAfter
        ? `Too many requests. Please wait ${retryAfter}s and retry.`
        : "Too many requests. Please wait a moment and retry.",
      "warning",
      "Rate Limit Reached"
    );
  } else if (res.status === 503 || res.status === 504) {
    showToast(
      "Service is temporarily busy or timed out. Please click Retry.",
      "error",
      "Temporary Service Issue"
    );
  }
  return res;
}
