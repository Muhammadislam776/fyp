"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { authenticatedFetch, getStoredUser, type AuthUser } from "@/lib/auth";

type CandidateProfile = {
  phone?: string;
  location?: string;
  education?: string;
  skills?: string;
  experience?: string;
};

export default function CandidateProfilePage() {
  const [user, setUser] = useState<AuthUser | null>(() => getStoredUser());
  const [profile, setProfile] = useState<CandidateProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, pRes] = await Promise.all([
        authenticatedFetch("/api/auth/me/"),
        authenticatedFetch("/api/auth/profile/candidate/"),
      ]);
      if (uRes.ok) setUser(await uRes.json());
      if (pRes.ok) setProfile(await pRes.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

  const displayName = user?.full_name?.trim() || "Candidate";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">My Profile</h1>
          <p className="text-xs text-slate-500 mt-1">Manage your credentials, contact information, education, and skills.</p>
        </div>
        <Link
          href="/candidate/profile-setup"
          className="inline-flex items-center gap-2 rounded-lg bg-[#0B6E6E] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#095858] transition"
        >
          Edit Profile
        </Link>
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl bg-slate-100 animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Left card: Avatar & summary */}
          <div className="rounded-2xl border border-[#ebeef4] bg-white p-6 shadow-sm text-center">
            <div className="mx-auto h-20 w-20 rounded-full bg-gradient-to-tr from-[#0F1F33] to-[#0B6E6E] flex items-center justify-center text-white text-2xl font-bold shadow-md shadow-[#0B6E6E]/20">
              {displayName.charAt(0).toUpperCase()}
            </div>
            <h2 className="mt-4 text-base font-bold text-slate-900">{displayName}</h2>
            <p className="text-xs text-slate-500">{user?.email}</p>
            <span className="mt-3 inline-block rounded-full bg-[#CCE9E7] text-[#095858] px-3 py-1 text-[11px] font-bold">
              Candidate Account
            </span>

            <div className="mt-6 border-t border-slate-100 pt-5 text-left space-y-3 text-xs">
              <div>
                <span className="text-slate-400 font-medium">Location</span>
                <p className="font-semibold text-slate-700">{profile?.location || "Not specified"}</p>
              </div>
              <div>
                <span className="text-slate-400 font-medium">Phone</span>
                <p className="font-semibold text-slate-700">{profile?.phone || "Not specified"}</p>
              </div>
            </div>
          </div>

          {/* Right card: Education, Skills, Experience */}
          <div className="md:col-span-2 rounded-2xl border border-[#ebeef4] bg-white p-6 shadow-sm space-y-6">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Education</h3>
              <p className="text-sm font-semibold text-slate-800">
                {profile?.education || "No education added yet. Click 'Edit Profile' to add your degree."}
              </p>
            </div>

            <div className="border-t border-slate-100 pt-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Skills & Proficiencies</h3>
              {profile?.skills ? (
                <div className="flex flex-wrap gap-2">
                  {profile.skills.split(",").map((s, idx) => (
                    <span key={idx} className="rounded-xl bg-[#E6F4F3] text-[#0B6E6E] px-3 py-1 text-xs font-semibold">
                      {s.trim()}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No skills added yet.</p>
              )}
            </div>

            <div className="border-t border-slate-100 pt-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Experience Summary</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {profile?.experience || "No work experience summary entered yet."}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
