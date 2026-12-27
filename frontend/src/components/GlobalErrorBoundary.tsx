"use client";

import React from "react";
import Link from "next/link";

interface State {
  hasError: boolean;
  message: string;
}

export default class GlobalErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || "An unexpected interface error occurred.",
    };
  }

  componentDidCatch(error: Error) {
    if (process.env.NODE_ENV !== "production") {
      console.error("GlobalErrorBoundary caught error:", error);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F3ECE9] p-6">
          <div className="max-w-md w-full rounded-2xl border border-[#DDD0CB] bg-white p-6 shadow-md text-center space-y-4">
            <h1 className="text-lg font-black text-[#234E4B]">Something went wrong</h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              We encountered an unexpected error while rendering this view. Your session and saved work are safe.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, message: "" });
                  if (typeof window !== "undefined") window.location.reload();
                }}
                className="rounded-xl bg-[#234E4B] px-4 py-2 text-xs font-bold text-white hover:bg-[#193B39] transition cursor-pointer"
              >
                Retry Page
              </button>
              <Link
                href="/"
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
              >
                Go Home
              </Link>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
