"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { authenticatedFetch } from "@/lib/auth";

type Recruiter = {
  id: number;
  full_name: string;
  email: string;
  company_name: string;
  designation: string;
  company_website: string;
  contact_number: string;
  recruiter_status: "pending" | "approved" | "rejected" | "none";
  date_joined: string;
  reviewed_at: string | null;
  job_count: number;
};

export default function AdminRecruitersPage() {
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get("status") || "all";

  const [recruiters, setRecruiters] = useState<Recruiter[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(initialStatus);
  const [searchQuery, setSearchQuery] = useState(searchParams.get("q") || "");
  const [toast, setToast] = useState<string>("");
  const [contactTarget, setContactTarget] = useState<Recruiter | null>(null);
  const [contactSubject, setContactSubject] = useState("Update from SmartHire Administration");
  const [contactMessage, setContactMessage] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Recruiter | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchRecruiters = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (activeTab !== "all") params.set("status", activeTab);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());

      const res = await authenticatedFetch(`/api/admin/recruiters/?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setRecruiters(Array.isArray(data) ? data : []);
      }
    } catch {
      // Keep state resilient
    } finally {
      setLoading(false);
    }
  }, [activeTab, searchQuery]);

  useEffect(() => {
    void fetchRecruiters();
  }, [fetchRecruiters]);

  async function handleApprove(id: number, name: string) {
    try {
      const res = await authenticatedFetch(`/api/admin/recruiters/${id}/approve/`, {
        method: "POST",
      });
      if (res.ok) {
        setToast(`✓ Approved recruiter "${name}" successfully.`);
        setRecruiters((prev) =>
          prev.map((r) =>
            r.id === id ? { ...r, recruiter_status: "approved" } : r
          )
        );
      }
    } catch {
      setToast("Failed to approve recruiter.");
    }
  }

  async function handleReject(id: number, name: string) {
    try {
      const res = await authenticatedFetch(`/api/admin/recruiters/${id}/reject/`, {
        method: "POST",
      });
      if (res.ok) {
        setToast(`Recruiter "${name}" has been rejected.`);
        setRecruiters((prev) =>
          prev.map((r) =>
            r.id === id ? { ...r, recruiter_status: "rejected" } : r
          )
        );
      }
    } catch {
      setToast("Failed to reject recruiter.");
    }
  }

  async function handleSendEmail() {
    if (!contactTarget || !contactMessage.trim()) return;
    setSendingEmail(true);
    try {
      const res = await authenticatedFetch(`/api/admin/recruiters/${contactTarget.id}/contact/`, {
        method: "POST",
        body: JSON.stringify({
          subject: contactSubject.trim() || "Message from SmartHire Administration",
          message: contactMessage.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setToast(`Email sent to ${contactTarget.email}.`);
        setContactTarget(null);
        setContactMessage("");
      } else {
        setToast(data?.error || "Could not send email via server. You can use Direct Email App below.");
      }
    } catch {
      setToast("Could not reach email server.");
    } finally {
      setSendingEmail(false);
    }
  }

  async function handleDeleteRecruiter() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await authenticatedFetch(`/api/admin/recruiters/${deleteTarget.id}/delete/`, {
        method: "DELETE",
      });
      if (res.ok) {
        setToast(`Recruiter "${deleteTarget.full_name}" has been removed.`);
        setRecruiters((prev) => prev.filter((r) => r.id !== deleteTarget.id));
        setDeleteTarget(null);
      } else {
        const data = await res.json().catch(() => ({}));
        setToast(data?.error || "Failed to delete recruiter.");
      }
    } catch {
      setToast("Server unreachable while deleting recruiter.");
    } finally {
      setDeleting(false);
    }
  }

  function openWhatsApp(recruiter: Recruiter, customText?: string) {
    const digits = (recruiter.contact_number || "").replace(/[^\d]/g, "");
    const text = encodeURIComponent(
      customText?.trim() ||
        `Hello ${recruiter.full_name}, this is SmartHire Administration regarding your recruiter account (${recruiter.company_name}).`
    );
    const url = digits ? `https://wa.me/${digits}?text=${text}` : `https://wa.me/?text=${text}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  const pendingCount = recruiters.filter((r) => r.recruiter_status === "pending").length;
  const approvedCount = recruiters.filter((r) => r.recruiter_status === "approved").length;

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">
            Recruiter Approvals & Accounts
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Review company credentials, verify work emails, and grant hiring access.
          </p>
        </div>
      </div>

      {/* Toast Alert */}
      {toast && (
        <div className="rounded-2xl border border-[#4FB3AD]/40 bg-[#E6F4F3] p-4 text-xs font-bold text-[#095858] flex items-center justify-between shadow-xs">
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast("")}
            className="text-slate-400 hover:text-slate-700 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Filters & Search Bar */}
      <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "all", label: "All Recruiters" },
            { id: "pending", label: `Pending ${pendingCount > 0 ? `(${pendingCount})` : ""}` },
            { id: "approved", label: "Approved" },
            { id: "rejected", label: "Rejected" },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? "bg-[#0B6E6E] text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div className="relative w-full md:w-72">
          <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by recruiter or company..."
            className="w-full rounded-lg border border-slate-200 bg-[#f8f9fd] py-2 pl-9 pr-4 text-xs text-slate-800 outline-none focus:border-[#0E8A85] focus:bg-white"
          />
        </div>
      </div>

      {/* Recruiters List Table */}
      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading recruiters directory...</div>
        ) : recruiters.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-xs font-bold text-slate-700">No recruiters found</p>
            <p className="text-[11px] text-slate-400 mt-1">Try switching tabs or resetting your search filter.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 overflow-x-auto">
            <div className="grid grid-cols-12 pb-3 text-[11px] font-semibold text-slate-400 uppercase tracking-wider min-w-[960px] gap-2">
              <div className="col-span-3">Recruiter & Company</div>
              <div className="col-span-3">Contact & Email</div>
              <div className="col-span-1">Joined</div>
              <div className="col-span-2">Status</div>
              <div className="col-span-3 text-right">Approval Actions</div>
            </div>

            {recruiters.map((recruiter) => {
              const isPending = recruiter.recruiter_status === "pending";
              const isApproved = recruiter.recruiter_status === "approved";
              const isRejected = recruiter.recruiter_status === "rejected";

              return (
                <div key={recruiter.id} className="grid grid-cols-12 py-4 items-center gap-2 min-w-[960px]">
                  {/* Recruiter & Company */}
                  <div className="col-span-3 flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-xl bg-[#0B6E6E] text-white flex items-center justify-center font-bold text-sm shrink-0">
                      {recruiter.company_name ? recruiter.company_name[0].toUpperCase() : "R"}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {recruiter.full_name}
                      </p>
                      <p className="text-[11px] text-slate-500 font-medium truncate">
                        {recruiter.company_name} · <span className="text-slate-400">{recruiter.designation}</span>
                      </p>
                    </div>
                  </div>

                  {/* Email & Contact */}
                  <div className="col-span-3 text-xs text-slate-600 min-w-0">
                    <p className="truncate font-medium">{recruiter.email}</p>
                    <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
                      <span>{recruiter.contact_number || "No phone"}</span>
                      {recruiter.company_website && (
                        <a
                          href={recruiter.company_website}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#0B6E6E] hover:text-[#095858] underline truncate"
                        >
                          Website
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Date Joined */}
                  <div className="col-span-1 text-xs text-slate-500 font-medium whitespace-nowrap">
                    {recruiter.date_joined}
                  </div>

                  {/* Status Badge */}
                  <div className="col-span-2">
                    {isPending && (
                      <span className="inline-block rounded-full bg-amber-100 text-amber-800 px-3 py-1 text-[11px] font-bold animate-pulse">
                        ● Pending Approval
                      </span>
                    )}
                    {isApproved && (
                      <span className="inline-block rounded-full bg-emerald-100 text-emerald-800 px-3 py-1 text-[11px] font-bold">
                        ✓ Approved
                      </span>
                    )}
                    {isRejected && (
                      <span className="inline-block rounded-full bg-rose-100 text-rose-800 px-3 py-1 text-[11px] font-bold">
                        ✕ Rejected
                      </span>
                    )}
                    {!isPending && !isApproved && !isRejected && (
                      <span className="inline-block rounded-full bg-slate-100 text-slate-600 px-3 py-1 text-[11px] font-medium">
                        Standard
                      </span>
                    )}
                  </div>

                  {/* Approval & Contact Actions */}
                  <div className="col-span-3 flex flex-nowrap items-center justify-end gap-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        setContactTarget(recruiter);
                        setContactSubject(`SmartHire Administration — ${recruiter.company_name}`);
                        setContactMessage(`Hello ${recruiter.full_name},\n\n`);
                      }}
                      className="inline-flex items-center justify-center rounded-lg border border-[#234E4B]/25 bg-[#F3ECE9]/70 px-3 py-1.5 text-xs font-semibold text-[#234E4B] whitespace-nowrap transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#234E4B] hover:text-white hover:shadow-sm active:scale-95 cursor-pointer"
                    >
                      Message
                    </button>
                    {isPending ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleApprove(recruiter.id, recruiter.full_name)}
                          className="inline-flex items-center justify-center rounded-lg bg-[#059669] px-3 py-1.5 text-xs font-bold text-white shadow-xs whitespace-nowrap transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#047857] hover:shadow-sm active:scale-95 cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleReject(recruiter.id, recruiter.full_name)}
                          className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 whitespace-nowrap transition-all duration-200 hover:-translate-y-0.5 hover:bg-rose-600 hover:border-rose-600 hover:text-white hover:shadow-sm active:scale-95 cursor-pointer"
                        >
                          Reject
                        </button>
                      </>
                    ) : isApproved ? (
                      <button
                        type="button"
                        onClick={() => void handleReject(recruiter.id, recruiter.full_name)}
                        className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 whitespace-nowrap transition-all duration-200 hover:-translate-y-0.5 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 hover:shadow-sm active:scale-95 cursor-pointer"
                      >
                        Revoke
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleApprove(recruiter.id, recruiter.full_name)}
                        className="inline-flex items-center justify-center rounded-lg bg-[#059669] px-3 py-1.5 text-xs font-bold text-white shadow-xs whitespace-nowrap transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#047857] hover:shadow-sm active:scale-95 cursor-pointer"
                      >
                        Re-Approve
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(recruiter)}
                      title={`Delete ${recruiter.full_name}`}
                      aria-label={`Delete ${recruiter.full_name}`}
                      className="inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-lg border border-rose-200 bg-rose-50/70 text-rose-600 transition-all duration-200 hover:-translate-y-0.5 hover:border-rose-600 hover:bg-rose-600 hover:text-white hover:shadow-sm active:scale-95 cursor-pointer"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                        <path d="M10 11v6M14 11v6" />
                        <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                      </svg>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Delete Recruiter Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setDeleteTarget(null);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">Delete Recruiter Account</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to permanently remove <strong>{deleteTarget.full_name}</strong> ({deleteTarget.email})? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDeleteRecruiter()}
                className="rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
              >
                {deleting ? "Deleting..." : "Delete Recruiter"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contact Recruiter Modal (Email & WhatsApp) */}
      {contactTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setContactTarget(null);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Contact Recruiter</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {contactTarget.full_name} ({contactTarget.company_name}) · {contactTarget.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setContactTarget(null)}
                className="rounded-lg px-2.5 py-1 text-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                ×
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email Subject</label>
                <input
                  type="text"
                  value={contactSubject}
                  onChange={(e) => setContactSubject(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 outline-none focus:border-[#234E4B]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Message</label>
                <textarea
                  rows={4}
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="Write your message for this recruiter..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:border-[#234E4B]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openWhatsApp(contactTarget, contactMessage)}
                  className="rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white transition cursor-pointer"
                >
                  Message on WhatsApp
                </button>
                <a
                  href={`mailto:${contactTarget.email}?subject=${encodeURIComponent(contactSubject)}&body=${encodeURIComponent(contactMessage)}`}
                  className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                >
                  Open Mail App
                </a>
              </div>

              <button
                type="button"
                disabled={sendingEmail || !contactMessage.trim()}
                onClick={() => void handleSendEmail()}
                className="rounded-xl bg-[#234E4B] hover:bg-[#193B39] px-4 py-2 text-xs font-bold text-white disabled:opacity-50 transition cursor-pointer"
              >
                {sendingEmail ? "Sending..." : "Send Email"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
