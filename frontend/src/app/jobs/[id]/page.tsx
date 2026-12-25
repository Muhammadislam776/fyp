import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

type Props = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  "use cache";
  const { id } = await params;
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

  let title = "Open Position — SmartHire";
  let description = "Explore this opportunity and apply with AI-powered screening on SmartHire.";

  try {
    const res = await fetch(`${apiUrl}/api/jobs/${encodeURIComponent(id)}/`);
    if (res.ok) {
      const job = await res.json();
      title = `We're Hiring: ${job.title} at ${job.company || "SmartHire"}`;
      description = `${job.location || "Remote"} · ${job.workMode || job.work_mode || "Remote"} · ${
        job.employmentType || job.employment_type || "Full Time"
      }. Apply now on SmartHire.`;
    }
  } catch {
    // fallback metadata
  }

  const ogImageUrl = `${siteUrl}/api/og/job/${encodeURIComponent(id)}`;
  const pageUrl = `${siteUrl}/jobs/${encodeURIComponent(id)}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: pageUrl,
      type: "website",
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

async function RedirectToJob({ params }: Props) {
  const { id } = await params;
  redirect(`/candidate/jobs/${encodeURIComponent(id)}`);
  return null;
}

export default function PublicJobShareRedirectPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F3ECE9]" />}>
      <RedirectToJob params={params} />
    </Suspense>
  );
}
