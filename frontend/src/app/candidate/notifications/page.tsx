"use client";

import Link from "next/link";
import { useState } from "react";

type NotificationItem = {
  id: string;
  title: string;
  description: string;
  time: string;
  read: boolean;
  type: "interview" | "review" | "profile";
  link: string;
};

const initialNotifications: NotificationItem[] = [
  {
    id: "notif-1",
    title: "AI Interview Scheduled",
    description: "Your technical interview for Frontend Developer has been scheduled. Prepare your webcam and microphone.",
    time: "2 hours ago",
    read: false,
    type: "interview",
    link: "/candidate/interviews",
  },
  {
    id: "notif-2",
    title: "Resume Screened (AI)",
    description: "AI Resume Screening completed with an 84% compatibility match for TechCorp.",
    time: "Yesterday",
    read: false,
    type: "review",
    link: "/candidate/applications",
  },
  {
    id: "notif-3",
    title: "Complete Your Profile",
    description: "Adding your work experience and portfolio increases recruiter contact rate by 3x.",
    time: "2 days ago",
    read: false,
    type: "profile",
    link: "/candidate/profile-setup",
  },
];

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationItem[]>(initialNotifications);

  function markAllAsRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Notifications</h1>
          <p className="text-xs text-slate-500 mt-1">
            Stay updated with your interview invitations, AI screening progress, and application status.
          </p>
        </div>
        <button
          type="button"
          onClick={markAllAsRead}
          className="text-xs font-semibold text-[#0B6E6E] hover:text-[#095858] hover:underline"
        >
          Mark all as read
        </button>
      </div>

      <div className="rounded-2xl border border-[#ebeef4] bg-white p-6 shadow-sm divide-y divide-slate-100">
        {notifications.map((n) => (
          <div
            key={n.id}
            className={`py-4 first:pt-0 last:pb-0 flex items-start justify-between gap-4 transition ${
              !n.read ? "bg-[#E6F4F3]/60 -mx-6 px-6 rounded-xl" : ""
            }`}
          >
            <div className="flex items-start gap-3.5">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  n.type === "interview"
                    ? "bg-[#CCE9E7] text-[#095858]"
                    : n.type === "review"
                    ? "bg-[#e0f2fe] text-[#0284c7]"
                    : "bg-[#fef3c7] text-[#d97706]"
                }`}
              >
                {n.type === "interview" ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                  </svg>
                ) : n.type === "review" ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                )}
              </div>
              <div>
                <p className="text-xs font-bold text-slate-800">{n.title}</p>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{n.description}</p>
                <span className="text-[10px] text-slate-400 mt-1 block">{n.time}</span>
              </div>
            </div>

            <Link
              href={n.link}
              className="shrink-0 text-xs font-semibold text-[#0B6E6E] hover:text-[#095858] hover:underline"
            >
              View &rarr;
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
