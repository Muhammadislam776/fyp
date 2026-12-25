"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import type { JobOpening } from "@/lib/interviewData";
import { authenticatedFetch } from "@/lib/auth";

interface SocialShareModalProps {
  job: JobOpening;
  onClose: () => void;
}

type PlatformId = "linkedin" | "facebook" | "x" | "whatsapp";
type PosterTheme = {
  id: string;
  label: string;
  swatch: string;
  gradStart: string;
  gradEnd: string;
  accent: string;
};

const POSTER_THEMES: PosterTheme[] = [
  {
    id: "teal",
    label: "SmartHire Teal",
    swatch: "#0E5A52",
    gradStart: "#0B3F3A",
    gradEnd: "#136F63",
    accent: "#A3E635",
  },
  {
    id: "indigo",
    label: "Deep Slate",
    swatch: "#3730A3",
    gradStart: "#1E1B4B",
    gradEnd: "#4338CA",
    accent: "#38BDF8",
  },
  {
    id: "berry",
    label: "Crimson Plum",
    swatch: "#881337",
    gradStart: "#4C0519",
    gradEnd: "#9F1239",
    accent: "#FBBF24",
  },
];

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3
): number {
  const words = text.split(/\s+/);
  let line = "";
  let lineCount = 0;
  let currY = y;

  for (let n = 0; n < words.length; n++) {
    const testLine = line ? `${line} ${words[n]}` : words[n];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currY);
      line = words[n];
      currY += lineHeight;
      lineCount += 1;
      if (lineCount >= maxLines - 1) {
        const remaining = words.slice(n).join(" ");
        let trimmed = remaining;
        while (ctx.measureText(`${trimmed}...`).width > maxWidth && trimmed.length > 0) {
          trimmed = trimmed.slice(0, -1);
        }
        ctx.fillText(trimmed.length < remaining.length ? `${trimmed}...` : trimmed, x, currY);
        return currY + lineHeight;
      }
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currY);
    currY += lineHeight;
  }
  return currY;
}

function drawRoleIllustration(
  ctx: CanvasRenderingContext2D,
  title: string,
  theme: PosterTheme,
  x: number,
  y: number,
  w: number,
  h: number
) {
  // Browser / Workspace Mockup Window
  ctx.save();
  ctx.fillStyle = "#F8FAFC";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 20);
  ctx.fill();

  // Top title bar
  ctx.fillStyle = "#E2E8F0";
  ctx.beginPath();
  ctx.roundRect(x, y, w, 34, [20, 20, 0, 0]);
  ctx.fill();

  // Window dots
  const dotColors = ["#EF4444", "#F59E0B", "#10B981"];
  dotColors.forEach((c, idx) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(x + 22 + idx * 18, y + 17, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Left sidebar skeleton inside mockup
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(x + 14, y + 48, 86, h - 64, 12);
  ctx.fill();

  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i === 1 ? theme.gradEnd : "#CBD5E1";
    ctx.beginPath();
    ctx.roundRect(x + 26, y + 66 + i * 26, i % 2 === 0 ? 58 : 44, 10, 5);
    ctx.fill();
  }

  const lower = title.toLowerCase();
  const mainX = x + 114;
  const mainW = w - 128;

  if (lower.includes("dev") || lower.includes("engineer") || lower.includes("stack") || lower.includes("backend") || lower.includes("frontend")) {
    // Code editor blocks
    ctx.fillStyle = "#0F172A";
    ctx.beginPath();
    ctx.roundRect(mainX, y + 48, mainW, 128, 12);
    ctx.fill();

    const codeLines = [
      { w: 0.55, c: "#38BDF8" },
      { w: 0.78, c: "#A3E635" },
      { w: 0.42, c: "#EC6745" },
      { w: 0.68, c: "#E2E8F0" },
    ];
    codeLines.forEach((cl, idx) => {
      ctx.fillStyle = cl.c;
      ctx.beginPath();
      ctx.roundRect(mainX + 18, y + 68 + idx * 24, (mainW - 36) * cl.w, 10, 5);
      ctx.fill();
    });

    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.roundRect(mainX, y + 188, mainW * 0.48, h - 204, 12);
    ctx.fill();

    ctx.fillStyle = "#EC6745";
    ctx.beginPath();
    ctx.roundRect(mainX + mainW * 0.53, y + 188, mainW * 0.47, h - 204, 12);
    ctx.fill();
  } else {
    // Design / Product Wireframe blocks (matches reference style)
    ctx.fillStyle = theme.gradEnd;
    ctx.beginPath();
    ctx.roundRect(mainX, y + 48, mainW, 122, 12);
    ctx.fill();

    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.roundRect(mainX, y + 184, mainW * 0.48, h - 200, 12);
    ctx.fill();

    ctx.fillStyle = "#EC6745";
    ctx.beginPath();
    ctx.roundRect(mainX + mainW * 0.53, y + 184, mainW * 0.47, h - 200, 12);
    ctx.fill();
  }

  // Flowing bezier curve + node highlight
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 18, y + h - 20);
  ctx.bezierCurveTo(x + 60, y + h - 60, mainX + 30, y + 140, mainX + 95, y + 112);
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(mainX + 86, y + 102, 18, 18, 4);
  ctx.fill();
  ctx.restore();
}

export default function SocialShareModal({ job, onClose }: SocialShareModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedTheme, setSelectedTheme] = useState<PosterTheme>(POSTER_THEMES[0]);
  const [loadingAi, setLoadingAi] = useState(true);
  const [summary, setSummary] = useState(
    `Join ${job.company || "our team"} as a ${job.title} and help build impactful products with modern workflows.`
  );
  const [requirements, setRequirements] = useState<string[]>(
    job.technicalSkills && job.technicalSkills.length > 0
      ? job.technicalSkills.slice(0, 3)
      : [
          `${job.experience || "Relevant"} experience in related role`,
          "Strong problem-solving & technical communication",
          "Collaborative mindset and ownership",
        ]
  );
  const [hashtags, setHashtags] = useState<string[]>([
    "#Hiring",
    `#${(job.title || "Careers").replace(/[^a-zA-Z0-9]/g, "").slice(0, 22) || "Careers"}`,
    "#SmartHire",
  ]);
  const [postText, setPostText] = useState("");
  const [posterDataUrl, setPosterDataUrl] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  const publicOrigin =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (typeof window !== "undefined" ? window.location.origin : "https://smarthire.app");
  const isLocalhostUrl = publicOrigin.includes("localhost") || publicOrigin.includes("127.0.0.1");
  const jobLink = `${publicOrigin.replace(/\/$/, "")}/jobs/${encodeURIComponent(job.id)}`;

  const buildPostText = useCallback(
    (sum: string, reqs: string[], tags: string[]) => {
      return [
        `We're Hiring: ${job.title} at ${job.company}`,
        `${job.location || "Remote"} · ${job.workMode || "Remote"} · ${job.employmentType || "Full-time"}`,
        "",
        sum,
        "",
        "What We're Looking For:",
        ...reqs.map((r) => `• ${r}`),
        "",
        "Apply directly on SmartHire:",
        jobLink,
        "",
        tags.join(" "),
      ].join("\n");
    },
    [job.title, job.company, job.location, job.workMode, job.employmentType, jobLink]
  );

  const fetchShareContent = useCallback(async () => {
    setLoadingAi(true);
    try {
      const res = await authenticatedFetch(`/api/jobs/${encodeURIComponent(job.id)}/social-share/`, {
        method: "POST",
      });
      if (res.ok) {
        const data = await res.json();
        const nextSummary = data.summary || summary;
        const nextReqs =
          Array.isArray(data.requirements) && data.requirements.length > 0
            ? data.requirements.slice(0, 4)
            : requirements;
        const nextTags =
          Array.isArray(data.hashtags) && data.hashtags.length > 0
            ? data.hashtags
            : hashtags;
        setSummary(nextSummary);
        setRequirements(nextReqs);
        setHashtags(nextTags);
        setPostText(buildPostText(nextSummary, nextReqs, nextTags));
        setLoadingAi(false);
        return;
      }
    } catch {
      // fallback below
    }
    setPostText(buildPostText(summary, requirements, hashtags));
    setLoadingAi(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job.id, buildPostText]);

  useEffect(() => {
    setPostText(buildPostText(summary, requirements, hashtags));
    void fetchShareContent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job.id]);

  // Draw the high-resolution social card image with AI Hiring Bot artwork
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let cancelled = false;

    const renderPoster = (botImg?: HTMLImageElement | null) => {
      if (cancelled) return;
      const W = 1080;
      const H = 1040;
      canvas.width = W;
      canvas.height = H;

      // Outer Rounded Poster Background
      const grad = ctx.createLinearGradient(0, 0, W, H * 0.55);
      grad.addColorStop(0, selectedTheme.gradStart);
      grad.addColorStop(1, selectedTheme.gradEnd);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Subtle glow circle top-right
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.beginPath();
      ctx.arc(W - 90, 90, 240, 0, Math.PI * 2);
      ctx.fill();

      // Brand Header: SmartHire
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 32px sans-serif";
      ctx.fillText("SmartHire", 56, 78);

      // "WE'RE HIRING" pill
      ctx.fillStyle = "rgba(236, 103, 69, 0.2)";
      ctx.beginPath();
      ctx.roundRect(56, 126, 200, 42, 21);
      ctx.fill();
      ctx.fillStyle = selectedTheme.accent;
      ctx.font = "bold 22px sans-serif";
      ctx.fillText("WE'RE HIRING", 82, 154);

      // Large Job Title (Left column)
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 58px sans-serif";
      const titleBottom = wrapText(ctx, job.title || "Open Role", 56, 234, 480, 68, 3);

      // Company + Location subtitle
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.font = "500 25px sans-serif";
      wrapText(
        ctx,
        `${job.company || "SmartHire"} · ${job.location || "Remote"}`,
        56,
        Math.max(titleBottom + 14, 385),
        470,
        34,
        2
      );

      // Right-side AI Hiring Bot Illustration Card
      const imgX = 580;
      const imgY = 64;
      const imgW = 440;
      const imgH = 365;
      if (botImg) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(imgX, imgY, imgW, imgH, 28);
        ctx.clip();
        ctx.drawImage(botImg, imgX, imgY, imgW, imgH);
        ctx.restore();

        ctx.strokeStyle = "rgba(255,255,255,0.22)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(imgX, imgY, imgW, imgH, 28);
        ctx.stroke();
      } else {
        drawRoleIllustration(ctx, job.title || "", selectedTheme, imgX, imgY + 12, imgW, imgH - 24);
      }

      // Bottom White Content Card
      const cardX = 48;
      const cardY = 470;
      const cardW = W - 96;
      const cardH = H - cardY - 48;

      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(cardX, cardY, cardW, cardH, 28);
      ctx.fill();

      // Description inside white card
      ctx.fillStyle = "#1E293B";
      ctx.font = "500 27px sans-serif";
      const afterDescY = wrapText(ctx, summary, cardX + 42, cardY + 62, cardW - 84, 38, 3);

      // 3 Pill Badges (Experience, Work Mode, Employment Type)
      const pills = [
        job.experience || "Mid-Level",
        job.workMode || "Remote",
        job.employmentType || "Full-time",
      ].filter(Boolean);

      let pillX = cardX + 42;
      const pillY = afterDescY + 14;
      ctx.font = "bold 21px sans-serif";
      pills.forEach((pill) => {
        const textW = ctx.measureText(pill).width;
        const pw = textW + 34;
        ctx.fillStyle = "#F1F5F9";
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pw, 42, 21);
        ctx.fill();
        ctx.strokeStyle = "#CBD5E1";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = "#0F172A";
        ctx.fillText(pill, pillX + 17, pillY + 28);
        pillX += pw + 14;
      });

      // "What you need" heading
      const reqHeadingY = pillY + 86;
      ctx.fillStyle = "#0F172A";
      ctx.font = "bold 29px sans-serif";
      ctx.fillText("What you need", cardX + 42, reqHeadingY);

      // Bullet points with green square bullets
      ctx.font = "500 24px sans-serif";
      requirements.slice(0, 3).forEach((req, idx) => {
        const rowY = reqHeadingY + 46 + idx * 44;
        if (rowY < cardY + cardH - 115) {
          ctx.fillStyle = "#15803D";
          ctx.beginPath();
          ctx.roundRect(cardX + 44, rowY - 15, 13, 13, 3);
          ctx.fill();

          ctx.fillStyle = "#334155";
          const clean = req.length > 68 ? `${req.slice(0, 65)}...` : req;
          ctx.fillText(clean, cardX + 72, rowY);
        }
      });

      // Full-width Coral CTA Bar
      const ctaY = cardY + cardH - 96;
      ctx.fillStyle = "#EC6745";
      ctx.beginPath();
      ctx.roundRect(cardX + 42, ctaY, cardW - 84, 62, 16);
      ctx.fill();

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 26px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Apply now on SmartHire", W / 2, ctaY + 40);
      ctx.textAlign = "left";

      setPosterDataUrl(canvas.toDataURL("image/png"));
    };

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => renderPoster(img);
    img.onerror = () => renderPoster(null);
    img.src = "/images/ai-hiring-bot.jpg";

    return () => {
      cancelled = true;
    };
  }, [job.title, job.company, job.location, job.experience, job.workMode, job.employmentType, summary, requirements, selectedTheme]);

  async function copyPosterImage(): Promise<boolean> {
    if (!canvasRef.current) return false;
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvasRef.current?.toBlob((b) => resolve(b), "image/png")
      );
      if (blob && typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        return true;
      }
    } catch {
      // fallback to download
    }
    return false;
  }

  async function copyText(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setStatusMsg(`${label} copied to clipboard!`);
      window.setTimeout(() => setStatusMsg(""), 3000);
    } catch {
      setStatusMsg("Copy failed — please copy manually.");
    }
  }

  function downloadPoster() {
    if (!posterDataUrl) return;
    const a = document.createElement("a");
    a.href = posterDataUrl;
    a.download = `${(job.title || "job").replace(/[^a-z0-9-_]/gi, "_")}-smarthire-post.png`;
    a.click();
  }

  async function shareToPlatform(platform: PlatformId) {
    // Copy the PNG poster image to clipboard so user can press Ctrl+V directly inside LinkedIn/X/Facebook,
    // or auto-download if clipboard image write is unsupported.
    const imageCopied = await copyPosterImage();
    if (!imageCopied) {
      downloadPoster();
    }

    const encodedUrl = encodeURIComponent(jobLink);
    const encodedText = encodeURIComponent(postText);

    // X (Twitter) enforces a strict 280-character limit; fit concise post + link if longer
    let xText = postText;
    if (xText.length > 265) {
      const topReqs = requirements.slice(0, 3).join(", ");
      const candidateTweet = [
        `Hiring: ${job.title} at ${job.company} (${job.location || "Remote"})`,
        topReqs ? `Skills: ${topReqs}` : "",
        `Apply: ${jobLink}`,
        "#Hiring #SmartHire",
      ]
        .filter(Boolean)
        .join("\n");
      xText = candidateTweet.length <= 275 ? candidateTweet : `${candidateTweet.slice(0, 272)}...`;
    }

    let url = "";
    if (platform === "linkedin") {
      url = `https://www.linkedin.com/feed/?shareActive=true&text=${encodedText}`;
    } else if (platform === "facebook") {
      url = `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`;
    } else if (platform === "x") {
      url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(xText)}`;
    } else if (platform === "whatsapp") {
      url = `https://wa.me/?text=${encodedText}`;
    }

    if (url) {
      window.open(url, "_blank", "noopener,noreferrer");
      setStatusMsg(
        imageCopied
          ? `Opening ${platform.toUpperCase()} — Poster image copied! Press Ctrl+V in the compose box to attach the image.`
          : `Opening ${platform.toUpperCase()} — Poster image downloaded! Click the photo icon in the compose box to attach it.`
      );
      window.setTimeout(() => setStatusMsg(""), 7000);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="social-share-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl my-auto rounded-3xl bg-white dark:bg-slate-900 border border-[#DDD0CB] dark:border-slate-700 shadow-2xl overflow-hidden max-h-[94vh] overflow-y-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Column: Poster Preview & Controls */}
          <div className="lg:col-span-6 bg-[#F4F7F6] dark:bg-slate-950/60 p-5 sm:p-6 flex flex-col justify-between gap-4 border-b lg:border-b-0 lg:border-r border-[#E2E8F0] dark:border-slate-800">
            <div>
              <h2 id="social-share-title" className="text-xl font-extrabold text-[#0F172A] dark:text-white">
                Share this job
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                {job.title} at {job.company}
              </p>
            </div>

            <div className="overflow-hidden rounded-2xl shadow-lg border border-slate-200/80 dark:border-slate-700">
              <canvas ref={canvasRef} className="w-full h-auto block" />
            </div>

            {/* Theme Swatches + Regenerate + Download */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2">
                {POSTER_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTheme(t)}
                    title={t.label}
                    aria-label={`Select ${t.label} theme`}
                    style={{ backgroundColor: t.swatch }}
                    className={`h-7 w-7 rounded-full transition cursor-pointer ${
                      selectedTheme.id === t.id
                        ? "ring-2 ring-offset-2 ring-[#0E5A52] scale-110"
                        : "opacity-80 hover:opacity-100"
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void fetchShareContent()}
                  disabled={loadingAi}
                  className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
                >
                  {loadingAi ? "Generating..." : "Regenerate"}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyPosterImage();
                    setStatusMsg(
                      ok
                        ? "Poster image copied! Paste it with Ctrl+V inside LinkedIn, X, or Facebook."
                        : "Clipboard image copy not supported in this browser — use Download image instead."
                    );
                    window.setTimeout(() => setStatusMsg(""), 4000);
                  }}
                  disabled={!posterDataUrl}
                  className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
                >
                  Copy image
                </button>
                <button
                  type="button"
                  onClick={downloadPoster}
                  disabled={!posterDataUrl}
                  className="rounded-lg bg-[#0E5A52] hover:bg-[#09423C] px-4 py-2 text-xs font-bold text-white shadow-xs transition cursor-pointer disabled:opacity-50"
                >
                  Download image
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Post Text, Job Link & Social Buttons */}
          <div className="lg:col-span-6 p-5 sm:p-6 flex flex-col justify-between gap-4 relative">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close share dialog"
              className="absolute right-4 top-4 rounded-lg px-2.5 py-1 text-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
            >
              ×
            </button>

            <div className="space-y-4">
              {/* Post Text */}
              <div className="space-y-2 pr-6">
                <label className="block text-sm font-bold text-[#0F172A] dark:text-white">
                  Post text
                </label>
                <textarea
                  rows={8}
                  value={postText}
                  onChange={(e) => setPostText(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-3.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed outline-none focus:border-[#0E5A52]"
                />
                <button
                  type="button"
                  onClick={() => void copyText(postText, "Post text")}
                  className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition cursor-pointer"
                >
                  Copy post
                </button>
              </div>

              {/* Job Link */}
              <div className="space-y-2">
                <label className="block text-sm font-bold text-[#0F172A] dark:text-white">
                  Job link
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={jobLink}
                    className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void copyText(jobLink, "Job link")}
                    className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition cursor-pointer shrink-0"
                  >
                    Copy link
                  </button>
                </div>
              </div>

              {statusMsg && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800">
                  {statusMsg}
                </div>
              )}

              {/* Share On Grid */}
              <div className="space-y-2.5 pt-1">
                <div className="text-sm font-bold text-[#0F172A] dark:text-white">Share on</div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => void shareToPlatform("linkedin")}
                    className="flex items-center gap-2.5 rounded-xl bg-[#0A66C2] hover:bg-[#0954A0] px-4 py-3 text-xs font-bold text-white shadow-xs transition cursor-pointer"
                  >
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-white/20 text-[11px] font-black">in</span>
                    <span>LinkedIn</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void shareToPlatform("facebook")}
                    className="flex items-center gap-2.5 rounded-xl bg-[#1877F2] hover:bg-[#1465D1] px-4 py-3 text-xs font-bold text-white shadow-xs transition cursor-pointer"
                  >
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-white/20 text-[11px] font-black">f</span>
                    <span>Facebook</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void shareToPlatform("x")}
                    className="flex items-center gap-2.5 rounded-xl bg-[#0F172A] hover:bg-black px-4 py-3 text-xs font-bold text-white shadow-xs transition cursor-pointer"
                  >
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-white/15 text-[11px] font-black">𝕏</span>
                    <span>X</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void shareToPlatform("whatsapp")}
                    className="flex items-center gap-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-4 py-3 text-xs font-bold text-white shadow-xs transition cursor-pointer"
                  >
                    <svg className="h-4 w-4 shrink-0 fill-current" viewBox="0 0 24 24">
                      <path d="M12.03 2a9.94 9.94 0 0 0-8.46 15.16L2 22l4.98-1.53A9.95 9.95 0 1 0 12.03 2zm5.8 14.12c-.25.7-1.45 1.33-2 1.41-.51.08-1.15.11-1.85-.11-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.21-1.61-1.21-3.07s.77-2.18 1.04-2.48c.27-.3.59-.38.79-.38h.57c.18 0 .43-.07.67.51.25.6.85 2.07.92 2.22.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.3.76 1.25 1.63 2.03 1.12 1 2.07 1.31 2.37 1.46.3.15.48.13.65-.08.18-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.34.07.12.07.7-.18 1.4z" />
                    </svg>
                    <span>WhatsApp</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
