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
  if (typeof window === "undefined") return null;
  return (
    localStorage.getItem("accessToken") ||
    localStorage.getItem("access_token") ||
    null
  );
}

export function getStoredRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return (
    localStorage.getItem("refreshToken") ||
    localStorage.getItem("refresh_token") ||
    null
  );
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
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
  accessToken: string,
  refreshToken: string,
  user: AuthUser
) {
  if (typeof window === "undefined") return;
  // Canonical keys
  localStorage.setItem("accessToken", accessToken);
  localStorage.setItem("refreshToken", refreshToken);
  localStorage.setItem("authUser", JSON.stringify(user));
  // Legacy keys (used by some legacy pages)
  localStorage.setItem("access_token", accessToken);
  localStorage.setItem("refresh_token", refreshToken);
  localStorage.setItem("user_data", JSON.stringify(user));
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
  setAuthData(result.access, result.refresh, user);
  return user;
}

export async function logoutUser() {
  const accessToken = getStoredToken();
  const refreshToken = getStoredRefreshToken();
  try {
    if (accessToken && refreshToken) {
      await fetch(`${API_URL}/logout/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ refresh: refreshToken }),
      });
    }
  } finally {
    clearAuthData();
  }
}

export async function authenticatedFetch(
  endpoint: string,
  options: RequestInit = {}
) {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (
    !headers.has("Content-Type") &&
    !(options.body instanceof FormData)
  ) {
    headers.set("Content-Type", "application/json");
  }

  const API_BASE =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
  const url = endpoint.startsWith("http")
    ? endpoint
    : `${API_BASE}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`;

  const res = await fetch(url, { ...options, headers });

  // Auto-refresh if 401 — try refresh token
  if (res.status === 401) {
    const refresh = getStoredRefreshToken();
    if (refresh) {
      try {
        const refreshRes = await fetch(`${API_BASE}/api/auth/token/refresh/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh }),
        });
        if (refreshRes.ok) {
          const { access } = await refreshRes.json();
          localStorage.setItem("accessToken", access);
          localStorage.setItem("access_token", access);
          headers.set("Authorization", `Bearer ${access}`);
          return fetch(url, { ...options, headers });
        }
      } catch {
        // refresh failed, fall through
      }
    }
  }
  return res;
}
