"use client";

import { useEffect, useState } from "react";

export type ToastVariant = "info" | "warning" | "error" | "success";

export interface ToastMessage {
  id: string;
  title?: string;
  message: string;
  variant: ToastVariant;
}

const TOAST_EVENT = "smarthire:toast";

export function showToast(
  message: string,
  variant: ToastVariant = "info",
  title?: string
) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(TOAST_EVENT, {
      detail: {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title,
        message,
        variant,
      } satisfies ToastMessage,
    })
  );
}

export default function ToastProvider() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<ToastMessage>).detail;
      if (!detail?.message) return;
      setToasts((prev) => [...prev.slice(-3), detail]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== detail.id));
      }, 5000);
    };

    window.addEventListener(TOAST_EVENT, handler);
    return () => window.removeEventListener(TOAST_EVENT, handler);
  }, []);

  if (toasts.length === 0) return null;

  const styles: Record<ToastVariant, string> = {
    info: "border-sky-200 bg-sky-50 text-sky-900",
    warning: "border-amber-200 bg-amber-50 text-amber-900",
    error: "border-rose-200 bg-rose-50 text-rose-900",
    success: "border-emerald-200 bg-emerald-50 text-emerald-900",
  };

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-[9999] flex flex-col gap-2.5 max-w-sm w-full px-4 sm:px-0 pointer-events-none"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role="alert"
          className={`pointer-events-auto rounded-xl border px-4 py-3 shadow-lg text-xs flex items-start justify-between gap-3 ${styles[t.variant]}`}
        >
          <div className="space-y-0.5">
            {t.title && <p className="font-bold">{t.title}</p>}
            <p className="leading-snug">{t.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
            className="font-bold opacity-60 hover:opacity-100 cursor-pointer"
            aria-label="Dismiss notification"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
