"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type ThemeMode = "light" | "dark" | "system";
export type ColorScheme = "blue" | "emerald" | "teal" | "rose" | "orange" | "cyan";
export type CursorStyle = "simple" | "circular" | "dot" | "crosshair";

export interface ColorSchemeOption {
  id: ColorScheme;
  name: string;
  nameUrdu: string;
  primary: string;
  primaryHover: string;
  activeBg: string;
  lightBg: string;
  badgeBg: string;
  badgeText: string;
  glow: string;
}

export const COLOR_SCHEMES: Record<ColorScheme, ColorSchemeOption> = {
  blue: {
    id: "blue",
    name: "Ivory & Deep Teal",
    nameUrdu: "آئیوری اور گہرا فیروزی",
    primary: "#234E4B",
    primaryHover: "#1B3D3B",
    activeBg: "#EC6745",
    lightBg: "#F3ECE9",
    badgeBg: "#EAE0DC",
    badgeText: "#234E4B",
    glow: "rgba(35, 78, 75, 0.25)",
  },
  emerald: {
    id: "emerald",
    name: "Emerald Green",
    nameUrdu: "زمردی سبز",
    primary: "#16A34A",
    primaryHover: "#15803D",
    activeBg: "#22C55E",
    lightBg: "#DCFCE7",
    badgeBg: "#D1FAE5",
    badgeText: "#065F46",
    glow: "rgba(22, 163, 74, 0.35)",
  },
  teal: {
    id: "teal",
    name: "Ocean Teal",
    nameUrdu: "سمندری نیلا",
    primary: "#0E8A85",
    primaryHover: "#0B6E6E",
    activeBg: "#4FB3AD",
    lightBg: "#E6F4F3",
    badgeBg: "#CCE9E7",
    badgeText: "#095858",
    glow: "rgba(79, 179, 173, 0.35)",
  },
  rose: {
    id: "rose",
    name: "Crimson Rose",
    nameUrdu: "گلابی سرخ",
    primary: "#e11d48",
    primaryHover: "#be123c",
    activeBg: "#f43f5e",
    lightBg: "#fff1f2",
    badgeBg: "#ffe4e6",
    badgeText: "#9f1239",
    glow: "rgba(244, 63, 94, 0.35)",
  },
  orange: {
    id: "orange",
    name: "Sunset Orange",
    nameUrdu: "غروب نارنجی",
    primary: "#ea580c",
    primaryHover: "#c2410c",
    activeBg: "#f97316",
    lightBg: "#fff7ed",
    badgeBg: "#ffedd5",
    badgeText: "#9a3412",
    glow: "rgba(249, 115, 22, 0.35)",
  },
  cyan: {
    id: "cyan",
    name: "Cyber Cyan",
    nameUrdu: "سائبر فیروزی",
    primary: "#0891b2",
    primaryHover: "#0e7490",
    activeBg: "#06b6d4",
    lightBg: "#ecfeff",
    badgeBg: "#cffafe",
    badgeText: "#155e75",
    glow: "rgba(6, 182, 212, 0.35)",
  },
};

interface AdminThemeContextType {
  theme: ThemeMode;
  appliedDark: boolean;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
  colorScheme: ColorScheme;
  setColorScheme: (scheme: ColorScheme) => void;
  activeScheme: ColorSchemeOption;
  cursorStyle: CursorStyle;
  setCursorStyle: (style: CursorStyle) => void;
}

const AdminThemeContext = createContext<AdminThemeContextType | undefined>(undefined);

export function AdminThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const [appliedDark, setAppliedDark] = useState(false);
  const [colorScheme, setColorSchemeState] = useState<ColorScheme>("blue");
  const [cursorStyle, setCursorStyleState] = useState<CursorStyle>("simple");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Read from localStorage on client mount
    try {
      const storedTheme = localStorage.getItem("admin_theme_mode") as ThemeMode | null;
      if (storedTheme === "light" || storedTheme === "dark" || storedTheme === "system") {
        setThemeState(storedTheme);
      }
      const storedScheme = localStorage.getItem("admin_color_scheme") as ColorScheme | null;
      if (storedScheme && COLOR_SCHEMES[storedScheme]) {
        setColorSchemeState(storedScheme);
      }
      const storedCursor = localStorage.getItem("admin_cursor_style") as CursorStyle | null;
      if (storedCursor && ["simple", "circular", "dot", "crosshair"].includes(storedCursor)) {
        setCursorStyleState(storedCursor);
      }
    } catch {
      // LocalStorage access fallback
    }
    setMounted(true);
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const updateResolved = () => {
      const isDark = theme === "dark" || (theme === "system" && mediaQuery.matches);
      setAppliedDark(isDark);
      document.documentElement.classList.toggle("dark", isDark);
    };
    updateResolved();
    mediaQuery.addEventListener("change", updateResolved);
    return () => mediaQuery.removeEventListener("change", updateResolved);
  }, [theme]);

  const setTheme = (mode: ThemeMode) => {
    setThemeState(mode);
    try {
      localStorage.setItem("admin_theme_mode", mode);
    } catch {}
  };

  const toggleTheme = () => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === "light" ? "dark" : prev === "dark" ? "system" : "light";
      try {
        localStorage.setItem("admin_theme_mode", next);
      } catch {}
      return next;
    });
  };

  const setColorScheme = (scheme: ColorScheme) => {
    setColorSchemeState(scheme);
    try {
      localStorage.setItem("admin_color_scheme", scheme);
    } catch {}
  };

  const setCursorStyle = (style: CursorStyle) => {
    setCursorStyleState(style);
    try {
      localStorage.setItem("admin_cursor_style", style);
    } catch {}
  };

  const activeScheme = COLOR_SCHEMES[colorScheme] || COLOR_SCHEMES.blue;

  return (
    <AdminThemeContext.Provider
      value={{
        theme,
        appliedDark,
        toggleTheme,
        setTheme,
        colorScheme,
        setColorScheme,
        activeScheme,
        cursorStyle,
        setCursorStyle,
      }}
    >
      <div
        className={appliedDark ? "admin-dark-mode" : "admin-light-mode"}
        style={
          {
            "--admin-primary": activeScheme.primary,
            "--admin-primary-hover": activeScheme.primaryHover,
            "--admin-active-bg": activeScheme.activeBg,
            "--admin-light-bg": activeScheme.lightBg,
            "--admin-glow": activeScheme.glow,
            cursor: cursorStyle === "crosshair" ? "crosshair" : "auto",
          } as React.CSSProperties
        }
      >
        {children}
        {mounted && (cursorStyle === "circular" || cursorStyle === "dot") && (
          <InteractiveCustomCursor styleType={cursorStyle} accentColor={activeScheme.activeBg} />
        )}
      </div>
    </AdminThemeContext.Provider>
  );
}

export function useAdminTheme() {
  const ctx = useContext(AdminThemeContext);
  if (!ctx) {
    throw new Error("useAdminTheme must be used within AdminThemeProvider");
  }
  return ctx;
}

// ─── Interactive Custom Cursor Component ─────────────────────────────────────
function InteractiveCustomCursor({
  styleType,
  accentColor,
}: {
  styleType: "circular" | "dot";
  accentColor: string;
}) {
  const [pos, setPos] = useState({ x: -100, y: -100 });
  const [isHovered, setIsHovered] = useState(false);
  const [isClicking, setIsClicking] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      setPos({ x: e.clientX, y: e.clientY });
      if (!isVisible) setIsVisible(true);

      // Check if hovering over interactive element
      const target = e.target as HTMLElement | null;
      if (target) {
        const interactive = target.closest("button, a, input, select, textarea, [role='button'], .clickable");
        setIsHovered(!!interactive);
      }
    };

    const onMouseDown = () => setIsClicking(true);
    const onMouseUp = () => setIsClicking(false);
    const onMouseLeave = () => setIsVisible(false);
    const onMouseEnter = () => setIsVisible(true);

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    document.addEventListener("mouseleave", onMouseLeave);
    document.addEventListener("mouseenter", onMouseEnter);

    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      document.removeEventListener("mouseleave", onMouseLeave);
      document.removeEventListener("mouseenter", onMouseEnter);
    };
  }, [isVisible]);

  if (!isVisible) return null;

  if (styleType === "dot") {
    return (
      <div
        className="pointer-events-none fixed z-[99999] rounded-full transition-transform duration-75 ease-out shadow-lg"
        style={{
          left: `${pos.x}px`,
          top: `${pos.y}px`,
          width: isHovered ? "20px" : "12px",
          height: isHovered ? "20px" : "12px",
          backgroundColor: accentColor,
          boxShadow: `0 0 15px ${accentColor}`,
          transform: `translate(-50%, -50%) scale(${isClicking ? 0.75 : 1})`,
        }}
      />
    );
  }

  // Circular cursor: trailing ring + precision center dot
  return (
    <>
      {/* Outer Ring */}
      <div
        className="pointer-events-none fixed z-[99998] rounded-full border-2 transition-all duration-150 ease-out"
        style={{
          left: `${pos.x}px`,
          top: `${pos.y}px`,
          width: isHovered ? "42px" : "30px",
          height: isHovered ? "42px" : "30px",
          borderColor: accentColor,
          backgroundColor: isHovered ? `${accentColor}20` : "transparent",
          transform: `translate(-50%, -50%) scale(${isClicking ? 0.8 : 1})`,
          boxShadow: `0 0 12px ${accentColor}40`,
        }}
      />
      {/* Center Dot */}
      <div
        className="pointer-events-none fixed z-[99999] rounded-full"
        style={{
          left: `${pos.x}px`,
          top: `${pos.y}px`,
          width: "6px",
          height: "6px",
          backgroundColor: accentColor,
          transform: "translate(-50%, -50%)",
        }}
      />
    </>
  );
}
