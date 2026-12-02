"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AuthGuard from "@/components/AuthGuard";
import { getStoredUser, logoutUser, type AuthUser } from "@/lib/auth";

export default function CandidateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard requiredRole="candidate">
      <CandidateShell>{children}</CandidateShell>
    </AuthGuard>
  );
}

function CandidateShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Pin state: true = sidebar pinned open with inner dot visible. false = collapsed, merges to icons.
  const [isPinned, setIsPinned] = useState(true);
  // Hover expansion state when unpinned
  const [isHovered, setIsHovered] = useState(false);

  const [candidatesMenuOpen, setCandidatesMenuOpen] = useState(true);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  // Theme state: "light" | "dark" | "system"
  const [themeMode, setThemeMode] = useState<"light" | "dark" | "system">("system");
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [appliedDark, setAppliedDark] = useState(false);

  useEffect(() => {
    setUser(getStoredUser());

    // Load stored pin state
    try {
      const storedPinned = localStorage.getItem("candidate_sidebar_pinned");
      if (storedPinned !== null) {
        setIsPinned(storedPinned === "true");
      }
    } catch {}

    // Load stored theme or default to system
    try {
      const stored = localStorage.getItem("candidate_theme_mode") as "light" | "dark" | "system" | null;
      if (stored && ["light", "dark", "system"].includes(stored)) {
        setThemeMode(stored);
      }
    } catch {}
  }, []);

  function togglePin() {
    setIsPinned((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("candidate_sidebar_pinned", String(next));
      } catch {}
      return next;
    });
  }

  // Derived sidebar visual state: expanded if pinned OR currently hovered
  const isExpanded = isPinned || isHovered;

  // Handle system preference listener and dark mode class application
  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    const updateTheme = () => {
      let isDark = false;
      if (themeMode === "dark") {
        isDark = true;
      } else if (themeMode === "light") {
        isDark = false;
      } else {
        isDark = mediaQuery.matches;
      }
      setAppliedDark(isDark);
      if (typeof document !== "undefined") {
        if (isDark) {
          document.documentElement.classList.add("dark");
        } else {
          document.documentElement.classList.remove("dark");
        }
      }
    };

    updateTheme();
    mediaQuery.addEventListener("change", updateTheme);
    return () => mediaQuery.removeEventListener("change", updateTheme);
  }, [themeMode]);

  function handleSelectTheme(mode: "light" | "dark" | "system") {
    setThemeMode(mode);
    setThemeMenuOpen(false);
    try {
      localStorage.setItem("candidate_theme_mode", mode);
    } catch {}
  }

  async function handleLogout() {
    await logoutUser();
    router.replace("/login");
  }

  const displayName = user?.full_name?.trim() || "Candidate";
  const userEmail = user?.email || "candidate@example.com";

  // Check active navigation routes
  const isJobListsActive = pathname === "/candidate" || pathname.startsWith("/candidate/jobs");
  const isInterviewRoom =
    pathname.startsWith("/candidate/interviews/") &&
    pathname !== "/candidate/interviews";

  if (isInterviewRoom) {
    return (
      <div
        className={`min-h-screen ${
          appliedDark ? "dark admin-dark-mode bg-[#090d16] text-slate-100" : "bg-[#090d16] text-slate-100"
        } font-sans antialiased selection:bg-sky-500 selection:text-white`}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen ${
        appliedDark ? "dark admin-dark-mode bg-[#0b1120] text-slate-100" : "bg-[#f3f4f8] text-slate-800"
      } flex flex-col font-sans antialiased selection:bg-[#0284c7] selection:text-white transition-colors duration-200`}
    >
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="flex-1 flex">
        {/* Candidate Sidebar matching bRd system theme with Pin/Unpin Dot Toggle & Hover Expansion */}
        <aside
          onMouseEnter={() => {
            if (!isPinned) setIsHovered(true);
          }}
          onMouseLeave={() => {
            if (!isPinned) setIsHovered(false);
          }}
          className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[#e8ecf2] bg-white transition-all duration-300 ease-in-out lg:static lg:translate-x-0 ${
            isExpanded ? "w-64" : "w-16"
          } ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
        >
          {/* Brand Header */}
          <div className={`h-16 flex items-center border-b border-[#f0f3f7] ${isExpanded ? "px-5 justify-between" : "px-3 justify-center"}`}>
            <Link href="/candidate" className="flex items-center gap-2">
              <span className="text-[32px] font-black tracking-tight font-sans leading-none text-[#0284c7]">
                bRd
              </span>
            </Link>

            {/* Toggle Circle: Shows when expanded (either pinned OR hovered).
                If pinned: circle with dot inside (locked).
                If hovered (unpinned): hollow circle waiting to be clicked and locked/filled.
                If collapsed and unhovered: totally hidden/merged! */}
            {isExpanded && (
              <button
                type="button"
                onClick={togglePin}
                title={isPinned ? "Unpin sidebar (auto-collapse)" : "Pin sidebar"}
                className="hidden lg:flex items-center justify-center w-7 h-7 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition cursor-pointer"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="8" />
                  {isPinned && <circle cx="12" cy="12" r="2.5" fill="currentColor" />}
                </svg>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Navigation Menu */}
          <nav className="flex-1 px-2.5 py-4 space-y-1.5 overflow-y-auto overflow-x-hidden">
            {/* Candidates Accordion Button */}
            <div>
              <button
                type="button"
                onClick={() => setCandidatesMenuOpen(!candidatesMenuOpen)}
                className={`w-full flex items-center rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 transition cursor-pointer ${
                  isExpanded ? "justify-between px-3 py-2.5" : "justify-center p-2.5"
                }`}
                title="Candidates"
              >
                <div className="flex items-center gap-3">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="text-slate-500 shrink-0">
                    <polyline points="17 1 21 5 17 9" />
                    <path d="M3 11V9a4 4 0 0 1 4-4h14" />
                    <polyline points="7 23 3 19 7 15" />
                    <path d="M21 13v2a4 4 0 0 1-4 4H3" />
                  </svg>
                  {isExpanded && <span>Candidates</span>}
                </div>
                {isExpanded && (
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className={`text-slate-400 transition-transform ${candidatesMenuOpen ? "rotate-180" : ""}`}
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                )}
              </button>

              {/* Sub-Items */}
              {candidatesMenuOpen && (
                <div className={`mt-1 space-y-1 ${isExpanded ? "pl-2" : "flex justify-center"}`}>
                  {/* Job Lists Link */}
                  <Link
                    href="/candidate"
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center rounded-xl text-xs font-semibold bg-[#0284c7] text-white shadow-[0_4px_14px_rgba(2,132,199,0.35)] transition ${
                      isExpanded ? "gap-3 px-4 py-2.5" : "justify-center p-2.5 w-10 h-10"
                    }`}
                    title="Job Lists"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                      <line x1="16" y1="13" x2="8" y2="13" />
                      <line x1="16" y1="17" x2="8" y2="17" />
                      <polyline points="10 9 9 9 8 9" />
                    </svg>
                    {isExpanded && <span>Job Lists</span>}
                  </Link>
                </div>
              )}
            </div>
          </nav>
        </aside>

        {/* Main Content Body */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Navbar Header */}
          <header className="px-5 sm:px-8 pt-4 pb-2">
            <div className="bg-white rounded-2xl shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-[#eef2f6] px-5 py-3 flex items-center justify-between">
              {/* Left Controls: Sidebar toggle & Theme Mode Dropdown */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  className="p-1.5 text-slate-500 rounded-lg lg:hidden hover:bg-slate-100"
                  aria-label="Open sidebar"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="3" y1="12" x2="21" y2="12" />
                    <line x1="3" y1="6" x2="21" y2="6" />
                    <line x1="3" y1="18" x2="21" y2="18" />
                  </svg>
                </button>

                {/* Theme Selector Button & Dropdown matching user screenshot */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setThemeMenuOpen(!themeMenuOpen)}
                    title="Change theme mode"
                    className="p-2 text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-100 transition cursor-pointer flex items-center justify-center bg-slate-50"
                  >
                    {/* Icon changes based on current selection */}
                    {themeMode === "light" ? (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="12" cy="12" r="5" />
                        <line x1="12" y1="1" x2="12" y2="3" />
                        <line x1="12" y1="21" x2="12" y2="23" />
                        <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                        <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                        <line x1="1" y1="12" x2="3" y2="12" />
                        <line x1="21" y1="12" x2="23" y2="12" />
                        <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                        <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                      </svg>
                    ) : themeMode === "dark" ? (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                      </svg>
                    ) : (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect width="20" height="14" x="2" y="3" rx="2" />
                        <line x1="8" y1="21" x2="16" y2="21" />
                        <line x1="12" y1="17" x2="12" y2="21" />
                      </svg>
                    )}
                  </button>

                  {/* Dropdown Menu (Exact match of screenshot: Light, Dark, System) */}
                  {themeMenuOpen && (
                    <div className="absolute left-0 mt-2 w-40 rounded-2xl bg-white shadow-xl border border-slate-100 p-1.5 z-50 animate-in fade-in slide-in-from-top-2">
                      {/* Light Option */}
                      <button
                        type="button"
                        onClick={() => handleSelectTheme("light")}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                          themeMode === "light"
                            ? "bg-sky-50 text-[#0284c7]"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                          <circle cx="12" cy="12" r="5" />
                          <line x1="12" y1="1" x2="12" y2="3" />
                          <line x1="12" y1="21" x2="12" y2="23" />
                          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                          <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                          <line x1="1" y1="12" x2="3" y2="12" />
                          <line x1="21" y1="12" x2="23" y2="12" />
                          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                          <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                        </svg>
                        <span>Light</span>
                      </button>

                      {/* Dark Option */}
                      <button
                        type="button"
                        onClick={() => handleSelectTheme("dark")}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                          themeMode === "dark"
                            ? "bg-sky-50 text-[#0284c7]"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                        </svg>
                        <span>Dark</span>
                      </button>

                      {/* System Option */}
                      <button
                        type="button"
                        onClick={() => handleSelectTheme("system")}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                          themeMode === "system"
                            ? "bg-sky-50 text-[#0284c7]"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                          <rect width="20" height="14" x="2" y="3" rx="2" />
                          <line x1="8" y1="21" x2="16" y2="21" />
                          <line x1="12" y1="17" x2="12" y2="21" />
                        </svg>
                        <span>System</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Profile Avatar */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 focus:outline-hidden cursor-pointer"
                >
                  <div className="relative">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#8b5cf6] via-[#a855f7] to-[#c084fc] flex items-center justify-center text-white shadow-xs">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                      </svg>
                    </div>
                    {/* Green online dot */}
                    <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white" />
                  </div>
                </button>

                {/* Dropdown Menu */}
                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white shadow-xl border border-slate-100 py-2 z-50 animate-in fade-in slide-in-from-top-2">
                    <div className="px-4 py-2 border-b border-slate-100">
                      <p className="text-xs font-bold text-slate-800">
                        {displayName}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {userEmail}
                      </p>
                    </div>
                    <Link
                      href="/candidate/profile"
                      onClick={() => setUserMenuOpen(false)}
                      className="block px-4 py-2 text-xs text-slate-600 hover:bg-slate-50 transition"
                    >
                      My Profile
                    </Link>
                    <Link
                      href="/candidate/applications"
                      onClick={() => setUserMenuOpen(false)}
                      className="block px-4 py-2 text-xs text-slate-600 hover:bg-slate-50 transition"
                    >
                      Application History
                    </Link>
                    <div className="border-t border-slate-100 my-1" />
                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="w-full text-left px-4 py-2 text-xs text-rose-600 font-semibold hover:bg-rose-50 transition cursor-pointer"
                    >
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Main Content Area */}
          <main className="flex-1 px-5 sm:px-8 py-5 max-w-[1550px] w-full mx-auto">
            {children}
          </main>

          {/* Footer matching screenshot: © 2026, Powered by BRDIGITECH */}
          <footer className="px-5 sm:px-8 py-5 text-left text-xs text-slate-400 mt-auto">
            © 2026, Powered by <span className="font-semibold text-slate-600">BRDIGITECH</span>
          </footer>
        </div>
      </div>
    </div>
  );
}
