"use client";

import { useState } from "react";

export default function CandidateSettingsPage() {
  const [emailUpdates, setEmailUpdates] = useState(true);
  const [interviewReminders, setInterviewReminders] = useState(true);
  const [aiSuggestions, setAiSuggestions] = useState(true);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Settings</h1>
        <p className="text-xs text-slate-500 mt-1">Manage your candidate account preferences, notifications, and privacy.</p>
      </div>

      <div className="rounded-2xl border border-[#ebeef4] bg-white p-6 shadow-sm space-y-5">
        <h2 className="text-sm font-bold text-slate-900">Notification Preferences</h2>

        <div className="space-y-4 divide-y divide-slate-100">
          <label className="flex cursor-pointer items-center justify-between gap-4 pt-2">
            <div>
              <span className="block text-xs font-bold text-slate-800">Email Updates</span>
              <span className="text-[11px] text-slate-400">Receive application updates and status changes by email.</span>
            </div>
            <input
              type="checkbox"
              checked={emailUpdates}
              onChange={(e) => setEmailUpdates(e.target.checked)}
              className="h-4 w-4 rounded-md accent-[#5841ed] cursor-pointer"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-4 pt-4">
            <div>
              <span className="block text-xs font-bold text-slate-800">AI Interview Reminders</span>
              <span className="text-[11px] text-slate-400">Receive alerts 30 minutes before your scheduled AI interview sessions.</span>
            </div>
            <input
              type="checkbox"
              checked={interviewReminders}
              onChange={(e) => setInterviewReminders(e.target.checked)}
              className="h-4 w-4 rounded-md accent-[#5841ed] cursor-pointer"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-4 pt-4">
            <div>
              <span className="block text-xs font-bold text-slate-800">AI Job Recommendations</span>
              <span className="text-[11px] text-slate-400">Get notified when new jobs match your skills profile.</span>
            </div>
            <input
              type="checkbox"
              checked={aiSuggestions}
              onChange={(e) => setAiSuggestions(e.target.checked)}
              className="h-4 w-4 rounded-md accent-[#5841ed] cursor-pointer"
            />
          </label>
        </div>
      </div>

      <div className="rounded-2xl border border-[#ebeef4] bg-white p-6 shadow-sm">
        <h2 className="text-sm font-bold text-slate-900">Account Security</h2>
        <p className="mt-1 text-xs text-slate-500">
          Your account is secured with JWT authentication and PostgreSQL credentials.
        </p>
      </div>
    </div>
  );
}
