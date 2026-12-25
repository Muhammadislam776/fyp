import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";

export const runtime = "edge";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

  let title = "Open Position";
  let company = "SmartHire";
  let location = "Remote";
  let workMode = "Remote";
  let employmentType = "Full Time";
  let experience = "Mid Level";
  let skills: string[] = [];

  try {
    const res = await fetch(`${apiUrl}/api/jobs/${encodeURIComponent(id)}/`, {
      next: { revalidate: 60 },
    });
    if (res.ok) {
      const job = await res.json();
      title = job.title || title;
      company = job.company || company;
      location = job.location || location;
      workMode = job.workMode || job.work_mode || workMode;
      employmentType = job.employmentType || job.employment_type || employmentType;
      experience = job.experience || experience;
      skills = Array.isArray(job.technicalSkills || job.technical_skills)
        ? (job.technicalSkills || job.technical_skills).slice(0, 4)
        : [];
    }
  } catch {
    // Use defaults if backend is unreachable during OG preview
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #0B3F3A 0%, #234E4B 60%, #0E8A85 100%)",
          padding: "48px 56px",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontSize: "28px", fontWeight: 800, letterSpacing: "-0.02em" }}>
            SmartHire
          </div>
          <div
            style={{
              background: "rgba(236, 103, 69, 0.22)",
              border: "2px solid #EC6745",
              color: "#FBBF24",
              padding: "8px 20px",
              borderRadius: "999px",
              fontSize: "18px",
              fontWeight: 800,
            }}
          >
            WE&apos;RE HIRING
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div style={{ fontSize: "58px", fontWeight: 900, lineHeight: 1.1 }}>
            {title}
          </div>
          <div style={{ fontSize: "26px", color: "#F3ECE9", fontWeight: 600 }}>
            {company} · {location} · {workMode} · {employmentType}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            background: "#FAF6F4",
            color: "#0F172A",
            borderRadius: "20px",
            padding: "22px 28px",
          }}
        >
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <div
              style={{
                background: "#E6F4F3",
                color: "#095858",
                padding: "8px 16px",
                borderRadius: "999px",
                fontSize: "18px",
                fontWeight: 700,
              }}
            >
              {experience}
            </div>
            {skills.map((skill) => (
              <div
                key={skill}
                style={{
                  background: "#EEF2F6",
                  color: "#234E4B",
                  padding: "8px 16px",
                  borderRadius: "999px",
                  fontSize: "18px",
                  fontWeight: 700,
                }}
              >
                {skill}
              </div>
            ))}
          </div>

          <div
            style={{
              background: "#EC6745",
              color: "#FFFFFF",
              padding: "12px 26px",
              borderRadius: "12px",
              fontSize: "20px",
              fontWeight: 800,
            }}
          >
            Apply on SmartHire →
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
