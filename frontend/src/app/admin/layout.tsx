"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AuthGuard from "@/components/AuthGuard";
import SmartHireLogo from "@/components/SmartHireLogo";
import { authenticatedFetch, logoutUser, getStoredUser, type AuthUser } from "@/lib/auth";
import { AdminThemeProvider, useAdminTheme } from "@/context/AdminThemeContext";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard requiredRole="admin">
      <AdminThemeProvider>
        <AdminShell>{children}</AdminShell>
      </AdminThemeProvider>
    </AuthGuard>
  );
}

function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme, activeScheme } = useAdminTheme();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);

  // Pin state: true = sidebar pinned open with inner dot visible. false = collapsed, merges to icons.
  const [isPinned, setIsPinned] = useState(true);
  // Hover expansion state when unpinned
  const [isHovered, setIsHovered] = useState(false);

  const [userMenuOpen, setUserMenuOpen] = useState(false);

  // Accordion state
  const [adminMenuOpen, setAdminMenuOpen] = useState(true);

  useEffect(() => {
    setUser(getStoredUser());

    // Load stored pin state
    try {
      const storedPinned = localStorage.getItem("admin_sidebar_pinned");
      if (storedPinned !== null) {
        setIsPinned(storedPinned === "true");
      }
    } catch {}

    async function fetchStats() {
      try {
        const res = await authenticatedFetch("/api/admin/dashboard/");
        if (res.ok) {
          const data = await res.json();
          setPendingCount(data.metrics?.pending_recruiters || 0);
        }
      } catch {
        // fallback
      }
    }
    void fetchStats();
  }, [pathname]);

  function togglePin() {
    setIsPinned((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("admin_sidebar_pinned", String(next));
      } catch {}
      return next;
    });
  }

  // Derived visual expansion state
  const isExpanded = isPinned || isHovered;

  async function handleLogout() {
    await logoutUser();
    router.replace("/login?portal=admin");
  }

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const isDashboardActive = pathname === "/admin" || pathname === "/admin/dashboard";

  return (
    <div className="min-h-screen bg-[#f3f4f8] dark:bg-[#0B1220] text-slate-800 dark:text-slate-100 flex flex-col font-sans antialiased selection:bg-[#0284c7] selection:text-white transition-colors duration-200">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="flex-1 flex">
        {/* Admin Sidebar with Pin/Unpin & Hover Expansion */}
        <aside
          onMouseEnter={() => {
            if (!isPinned) setIsHovered(true);
          }}
          onMouseLeave={() => {
            if (!isPinned) setIsHovered(false);
          }}
          className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[#1B3D3B] bg-[#234E4B] text-[#F3ECE9] transition-all duration-300 ease-in-out lg:static lg:translate-x-0 ${
            isExpanded ? "w-64" : "w-16"
          } ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
        >
          {/* Brand Header */}
          <div className={`h-16 flex items-center border-b border-[#1B3D3B] ${isExpanded ? "px-5 justify-between" : "px-3 justify-center"}`}>
            <Link href="/admin" className="flex items-center gap-2">
              <SmartHireLogo
                variant={isExpanded ? "full" : "icon"}
                theme="dark"
                size="sm"
              />
            </Link>

            {/* Toggle Circle: Shows when expanded. If pinned: circle with dot. If hovered: hollow circle to pin. */}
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

          {/* Navigation Items */}
          <nav className="flex-1 px-2.5 py-4 space-y-1.5 overflow-y-auto overflow-x-hidden">
            {/* Admin Accordion */}
            <div>
              <button
                type="button"
                onClick={() => setAdminMenuOpen(!adminMenuOpen)}
                className={`w-full flex items-center rounded-xl text-xs font-semibold text-[#F3ECE9]/90 hover:bg-[#1B3D3B] hover:text-white transition cursor-pointer ${
                  isExpanded ? "justify-between px-3 py-2.5" : "justify-center p-2.5"
                }`}
                title="Admin"
              >
                <div className="flex items-center gap-3">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="text-[#F3ECE9]/80 shrink-0">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <path d="M9 12l2 2 4-4" />
                  </svg>
                  {isExpanded && <span>Admin</span>}
                </div>
                {isExpanded && (
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className={`text-[#F3ECE9]/70 transition-transform duration-200 ${adminMenuOpen ? "rotate-90" : ""}`}
                  >
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                )}
              </button>

              {/* Sub-links inside Admin */}
              {adminMenuOpen && (
                <div className={`mt-1 space-y-1 ${isExpanded ? "pl-2" : "flex flex-col items-center"}`}>
                  {/* Dashboard link */}
                  <Link
                    href="/admin"
                    onClick={() => setSidebarOpen(false)}
                    title="Dashboard"
                    style={
                      isDashboardActive
                        ? {
                            backgroundColor: activeScheme.activeBg,
                            boxShadow: `0 4px 14px ${activeScheme.glow}`,
                          }
                        : undefined
                    }
                    className={`flex items-center rounded-xl text-xs font-semibold transition ${
                      isExpanded ? "gap-3 px-4 py-2.5" : "justify-center p-2.5 w-10 h-10"
                    } ${
                      isDashboardActive
                        ? "text-white"
                        : "text-[#F3ECE9]/85 hover:bg-[#1B3D3B] hover:text-white"
                    }`}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
                    </svg>
                    {isExpanded && <span>Dashboard</span>}
                  </Link>

                  {/* Job Lists */}
                  <Link
                    href="/admin/jobs"
                    onClick={() => setSidebarOpen(false)}
                    title="Job Lists"
                    style={
                      pathname === "/admin/jobs"
                        ? {
                            backgroundColor: activeScheme.activeBg,
                            boxShadow: `0 4px 14px ${activeScheme.glow}`,
                          }
                        : undefined
                    }
                    className={`flex items-center rounded-xl text-xs font-semibold transition ${
                      isExpanded ? "gap-3 px-4 py-2.5" : "justify-center p-2.5 w-10 h-10"
                    } ${
                      pathname === "/admin/jobs"
                        ? "text-white"
                        : "text-[#F3ECE9]/85 hover:bg-[#1B3D3B] hover:text-white"
                    }`}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="shrink-0">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    </svg>
                    {isExpanded && <span>Job Lists</span>}
                  </Link>

                  {/* Candidate List */}
                  <Link
                    href="/admin/candidates"
                    onClick={() => setSidebarOpen(false)}
                    title="Candidate List"
                    style={
                      pathname === "/admin/candidates"
                        ? {
                            backgroundColor: activeScheme.activeBg,
                            boxShadow: `0 4px 14px ${activeScheme.glow}`,
                          }
                        : undefined
                    }
                    className={`flex items-center rounded-xl text-xs font-semibold transition ${
                      isExpanded ? "gap-3 px-4 py-2.5" : "justify-center p-2.5 w-10 h-10"
                    } ${
                      pathname === "/admin/candidates"
                        ? "text-white"
                        : "text-[#F3ECE9]/85 hover:bg-[#1B3D3B] hover:text-white"
                    }`}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="shrink-0">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                    {isExpanded && <span>Candidate List</span>}
                  </Link>

                  {/* Application List */}
                  <Link
                    href="/admin/applications"
                    onClick={() => setSidebarOpen(false)}
                    title="Application List"
                    style={
                      pathname === "/admin/applications"
                        ? {
                            backgroundColor: activeScheme.activeBg,
                            boxShadow: `0 4px 14px ${activeScheme.glow}`,
                          }
                        : undefined
                    }
                    className={`flex items-center rounded-xl text-xs font-semibold transition ${
                      isExpanded ? "gap-3 px-4 py-2.5" : "justify-center p-2.5 w-10 h-10"
                    } ${
                      pathname === "/admin/applications"
                        ? "text-white"
                        : "text-[#F3ECE9]/85 hover:bg-[#1B3D3B] hover:text-white"
                    }`}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="shrink-0">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      <path d="M9 12h6" />
                      <path d="M9 16h6" />
                    </svg>
                    {isExpanded && <span>Application List</span>}
                  </Link>

                  {/* Recruiter Approval */}
                  <Link
                    href="/admin/recruiters"
                    onClick={() => setSidebarOpen(false)}
                    title="Recruiter Approval"
                    style={
                      pathname === "/admin/recruiters"
                        ? {
                            backgroundColor: activeScheme.activeBg,
                            boxShadow: `0 4px 14px ${activeScheme.glow}`,
                          }
                        : undefined
                    }
                    className={`flex items-center justify-between rounded-xl text-xs font-semibold transition ${
                      isExpanded ? "px-4 py-2.5" : "justify-center p-2.5 w-10 h-10"
                    } ${
                      pathname === "/admin/recruiters"
                        ? "text-white"
                        : "text-[#F3ECE9]/85 hover:bg-[#1B3D3B] hover:text-white"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="shrink-0">
                        <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                        <circle cx="8.5" cy="7" r="4" />
                        <polyline points="17 11 19 13 23 9" />
                      </svg>
                      {isExpanded && <span>Recruiter Approval</span>}
                    </div>
                    {isExpanded && pendingCount > 0 && (
                      <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-black text-white">
                        {pendingCount}
                      </span>
                    )}
                  </Link>

                  {/* Report & Export */}
                  <Link
                    href="/admin/reports"
                    onClick={() => setSidebarOpen(false)}
                    title="Report & Export"
                    style={
                      pathname === "/admin/reports"
                        ? {
                            backgroundColor: activeScheme.activeBg,
                            boxShadow: `0 4px 14px ${activeScheme.glow}`,
                          }
                        : undefined
                    }
                    className={`flex items-center rounded-xl text-xs font-semibold transition ${
                      isExpanded ? "gap-3 px-4 py-2.5" : "justify-center p-2.5 w-10 h-10"
                    } ${
                      pathname === "/admin/reports"
                        ? "text-white"
                        : "text-[#F3ECE9]/85 hover:bg-[#1B3D3B] hover:text-white"
                    }`}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="shrink-0">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                      <line x1="16" y1="13" x2="8" y2="13" />
                      <line x1="16" y1="17" x2="8" y2="17" />
                    </svg>
                    {isExpanded && <span>Report &amp; Export</span>}
                  </Link>

                  {/* Scoring & Settings */}
                  <Link
                    href="/admin/settings"
                    onClick={() => setSidebarOpen(false)}
                    title="Scoring & Settings"
                    style={
                      pathname === "/admin/settings"
                        ? {
                            backgroundColor: activeScheme.activeBg,
                            boxShadow: `0 4px 14px ${activeScheme.glow}`,
                          }
                        : undefined
                    }
                    className={`flex items-center rounded-xl text-xs font-semibold transition ${
                      isExpanded ? "gap-3 px-4 py-2.5" : "justify-center p-2.5 w-10 h-10"
                    } ${
                      pathname === "/admin/settings"
                        ? "text-white"
                        : "text-[#F3ECE9]/85 hover:bg-[#1B3D3B] hover:text-white"
                    }`}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="shrink-0">
                      <circle cx="12" cy="12" r="3" />
                      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                    </svg>
                    {isExpanded && <span>Scoring &amp; Settings</span>}
                  </Link>
                </div>
              )}
            </div>
          </nav>
        </aside>

        {/* Main Content Body */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Navbar */}
          <header className="px-5 sm:px-8 pt-4 pb-2">
            <div className="bg-white dark:bg-[#111C2E] rounded-2xl shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-[#eef2f6] dark:border-[#22324A] px-5 py-3 flex items-center justify-between transition-colors duration-200">
              {/* Left Controls: Sidebar toggle & Theme Mode */}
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

                {/* 3-Mode Theme Selector (Light / Dark / System) */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setThemeMenuOpen((prev) => !prev)}
                    title="Change theme mode"
                    className="p-2 text-slate-600 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-[#1A273D] bg-slate-50 dark:bg-[#1A273D]/80 border border-transparent dark:border-[#22324A] transition cursor-pointer flex items-center justify-center"
                    aria-label="Change theme mode"
                  >
                    {theme === "light" ? (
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
                    ) : theme === "dark" ? (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-amber-400">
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

                  {themeMenuOpen && (
                    <div className="absolute left-0 mt-2 w-40 rounded-2xl bg-white dark:bg-[#111C2E] shadow-xl border border-slate-100 dark:border-[#22324A] p-1.5 z-50">
                      <button
                        type="button"
                        onClick={() => {
                          setTheme("light");
                          setThemeMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                          theme === "light"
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

                      <button
                        type="button"
                        onClick={() => {
                          setTheme("dark");
                          setThemeMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                          theme === "dark"
                            ? "bg-sky-50 text-[#0284c7]"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                        </svg>
                        <span>Dark</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setTheme("system");
                          setThemeMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                          theme === "system"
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
                  className="flex items-center gap-2 focus:outline-hidden"
                >
                  <div className="relative">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#0F1F33] to-[#0B6E6E] flex items-center justify-center text-white shadow-xs">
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
                        {user?.full_name || "Administrator"}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {user?.email || "admin@example.com"}
                      </p>
                    </div>
                    <Link
                      href="/admin/recruiters"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center justify-between px-4 py-2 text-xs text-slate-600 hover:bg-slate-50 transition"
                    >
                      <span>Recruiter Approvals</span>
                      {pendingCount > 0 && (
                        <span className="bg-amber-100 text-amber-700 text-[10px] font-black px-1.5 py-0.5 rounded-full">
                          {pendingCount}
                        </span>
                      )}
                    </Link>
                    <Link
                      href="/admin/settings"
                      onClick={() => setUserMenuOpen(false)}
                      className="block px-4 py-2 text-xs text-slate-600 hover:bg-slate-50 transition"
                    >
                      System Settings
                    </Link>
                    <div className="border-t border-slate-100 my-1" />
                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="w-full text-left px-4 py-2 text-xs text-rose-600 font-semibold hover:bg-rose-50 transition"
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

          {/* Footer */}
          <footer className="px-5 sm:px-8 py-5 text-center text-xs text-slate-400 dark:text-slate-400 border-t border-slate-200/50 dark:border-[#22324A] mt-auto">
            © 2026, Powered by <span className="font-semibold text-slate-600 dark:text-slate-200">SMARTHIRE</span>
          </footer>
        </div>
      </div>

      {/* Floating Scroll-to-Top Button */}
      <button
        type="button"
        onClick={scrollToTop}
        title="Back to Top"
        className="fixed bottom-6 right-6 w-11 h-11 rounded-full bg-[#0284c7] hover:bg-[#0369a1] text-white flex items-center justify-center shadow-lg hover:shadow-xl transition-all duration-200 hover:-translate-y-1 z-40 focus:outline-hidden"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <line x1="12" y1="19" x2="12" y2="5" />
          <polyline points="5 12 12 5 19 12" />
        </svg>
      </button>
    </div>
  );
}
