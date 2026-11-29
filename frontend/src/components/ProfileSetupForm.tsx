"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authenticatedFetch } from "@/lib/auth";

type Field = {
  key: string;
  label: string;
  multiline?: boolean;
  type?: "text" | "url";
  maxLength?: number;
  placeholder?: string;
};

export default function ProfileSetupForm({
  endpoint,
  title,
  description,
  fields,
  successMessage,
}: {
  endpoint: string;
  title: string;
  description: string;
  fields: Field[];
  successMessage: string;
}) {
  const router = useRouter();
  const [form, setForm] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    async function loadProfile() {
      try {
        const response = await authenticatedFetch(endpoint);
        if (response.status === 401 || response.status === 403) {
          router.replace("/login");
          return;
        }
        if (!response.ok) {
          throw new Error("Could not load your profile.");
        }
        const data = await response.json();
        setForm(
          fields.reduce<Record<string, string>>((values, field) => {
            values[field.key] = data[field.key] || "";
            return values;
          }, {})
        );
      } catch {
        setError(true);
        setMessage("Could not load your profile. Please try again.");
      } finally {
        setLoading(false);
      }
    }

    void loadProfile();
  }, [endpoint, fields, router]);

  function updateField(key: string, value: string) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(false);
    setMessage("");

    try {
      const response = await authenticatedFetch(endpoint, {
        method: "PUT",
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (response.status === 401 || response.status === 403) {
        router.replace("/login");
        return;
      }
      if (!response.ok) {
        throw new Error(data.detail || "Could not save your profile.");
      }
      setForm(data);
      setMessage(successMessage);
    } catch (saveError) {
      setError(true);
      setMessage(
        saveError instanceof Error
          ? saveError.message
          : "Could not save your profile."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <p className="text-sm text-slate-600">Loading profile...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10">
      <form
        onSubmit={handleSubmit}
        className="mx-auto max-w-2xl space-y-5 rounded-2xl bg-white p-6 shadow-lg sm:p-8"
      >
        <div>
          <p className="font-semibold text-blue-600">AI Interview System</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">{title}</h1>
          <p className="mt-2 text-slate-600">{description}</p>
        </div>

        {fields.map((field) => (
          <label key={field.key} className="block space-y-2">
            <span className="font-medium text-slate-800">{field.label}</span>
            {field.multiline ? (
              <textarea
                className="w-full rounded-lg border border-slate-200 p-3"
                rows={field.key === "experience" ? 4 : 3}
                placeholder={field.placeholder}
                value={form[field.key] || ""}
                onChange={(event) => updateField(field.key, event.target.value)}
                maxLength={field.maxLength}
              />
            ) : (
              <input
                className="w-full rounded-lg border border-slate-200 p-3"
                type={field.type || "text"}
                placeholder={field.placeholder}
                value={form[field.key] || ""}
                onChange={(event) => updateField(field.key, event.target.value)}
                maxLength={field.maxLength}
              />
            )}
          </label>
        ))}

        {message && (
          <p
            role="status"
            className={error ? "text-sm text-red-600" : "text-sm text-blue-700"}
          >
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-blue-600 p-3 font-semibold text-white disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Profile"}
        </button>
      </form>
    </main>
  );
}
