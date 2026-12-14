"use client";

import React, { useId } from "react";

interface SmartHireLogoProps {
  variant?: "full" | "icon";
  theme?: "light" | "dark" | "auto";
  size?: "sm" | "md" | "lg";
  subtitle?: string;
  className?: string;
}

const ICON_SIZES = {
  sm: 30,
  md: 36,
  lg: 44,
} as const;

const TEXT_SIZES = {
  sm: "text-lg",
  md: "text-xl",
  lg: "text-2xl",
} as const;

export default function SmartHireLogo({
  variant = "full",
  theme = "auto",
  size = "md",
  subtitle,
  className = "",
}: SmartHireLogoProps) {
  const uid = useId().replace(/:/g, "");
  const badgeGradId = `sh-badge-${uid}`;
  const textGradId = `sh-text-${uid}`;
  const px = ICON_SIZES[size];

  const smartTextClass =
    theme === "dark"
      ? "text-white"
      : theme === "light"
      ? "text-[#222629]"
      : "text-[#222629] dark:text-white";

  return (
    <span
      role="img"
      aria-label="SmartHire logo"
      className={`group inline-flex items-center gap-2.5 select-none shrink-0 ${className}`}
    >
      <svg
        width={px}
        height={px}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0 transition-transform duration-200 ease-out group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        style={{ minWidth: px, minHeight: px }}
      >
        <defs>
          <linearGradient
            id={badgeGradId}
            x1="6"
            y1="6"
            x2="58"
            y2="58"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#0B6E6E" />
            <stop offset="100%" stopColor="#4FB3AD" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="56" height="56" rx="16" fill={`url(#${badgeGradId})`} />
        <path
          d="M19 20.5C19 17.4624 21.4624 15 24.5 15H39.5C42.5376 15 45 17.4624 45 20.5V33.5C45 36.5376 42.5376 39 39.5 39H30L22.5 46V39H24.5C21.4624 39 19 36.5376 19 33.5V20.5Z"
          fill="#FFFFFF"
          fillOpacity="0.16"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path
          d="M25.5 27.5L30 32L39 22.5"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="44.5" cy="17.5" r="4.5" fill="#0B1726" stroke="#FFFFFF" strokeWidth="2" />
        <circle cx="44.5" cy="17.5" r="1.6" fill="#F59E0B" />
      </svg>

      {variant === "full" && (
        <span className="flex flex-col leading-none">
          <span className={`${TEXT_SIZES[size]} font-extrabold tracking-tight leading-none`}>
            <span className={smartTextClass}>Smart</span>
            <span
              className={
                theme === "dark"
                  ? "text-[#FFF2B3]"
                  : "bg-gradient-to-r from-[#0B6E6E] to-[#4FB3AD] bg-clip-text text-transparent"
              }
              data-gradient-id={textGradId}
            >
              Hire
            </span>
          </span>
          {subtitle && (
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mt-1 leading-none">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
