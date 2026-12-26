import { DashboardMetrics, REPORT_DESIGNS, ReportCategory, ReportConfig } from "./types";

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function exportReportAsPng(params: {
  config: ReportConfig;
  category: ReportCategory;
  headers: string[];
  rows: (string | number)[][];
  metrics: DashboardMetrics | null;
  filename: string;
}) {
  const { config, category, headers, rows, metrics, filename } = params;
  const design = REPORT_DESIGNS.find((d) => d.id === config.design) || REPORT_DESIGNS[0];
  const isHero = config.design === "executive-banner";
  const isCert = config.structure === "certificate-attestation" || config.design === "certificate-royal";

  const width = 1200;
  const pad = 56;
  const contentW = width - pad * 2;
  const maxRows = Math.min(rows.length, 25);

  // Measure height dynamically
  const headerH = isHero ? 210 : 195;
  const narrativeH = config.showNarrative ? 95 : 0;
  const kpiH = config.showKpis ? 115 : 0;
  const tableH = config.showTable ? 76 + Math.max(1, maxRows) * 38 : 0;
  const footerH = 200;
  const height = Math.max(820, pad + headerH + narrativeH + kpiH + tableH + footerH + pad);

  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(scale, scale);

  // Surface background
  ctx.fillStyle = design.surface;
  ctx.fillRect(0, 0, width, height);

  // Custom uploaded background
  if (config.customDesignBgDataUrl) {
    const bgImg = await loadImage(config.customDesignBgDataUrl);
    if (bgImg) {
      ctx.save();
      ctx.globalAlpha = config.customDesignOpacity;
      ctx.drawImage(bgImg, 0, 0, width, height);
      ctx.restore();
    }
  }

  // Outer border
  ctx.strokeStyle = design.border;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, width - 4, height - 4);

  if (isCert && !isHero) {
    ctx.strokeStyle = design.accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(20, 20, width - 40, height - 40);
  }

  let y = 0;

  // Header
  if (isHero) {
    const grad = ctx.createLinearGradient(0, 0, width, 210);
    grad.addColorStop(0, design.primary);
    grad.addColorStop(1, "#132C2A");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, 210);
    y = 28;
  } else {
    if (!isCert) {
      ctx.fillStyle = design.primary;
      ctx.fillRect(pad, 28, contentW, 7);
    }
    y = 48;
  }

  // Logo
  const logoImg = config.logoDataUrl ? await loadImage(config.logoDataUrl) : null;
  const logoXPos = pad + ((contentW - config.logoSize) * config.logoX) / 100;
  const logoYPos = y + Math.max(-8, Math.min(20, config.logoY * 0.5));
  if (logoImg) {
    const ratio = logoImg.width / Math.max(1, logoImg.height);
    const lw = config.logoSize * ratio;
    ctx.drawImage(logoImg, logoXPos, logoYPos, lw, config.logoSize);
  } else {
    ctx.fillStyle = isHero ? design.accent : design.primary;
    ctx.beginPath();
    ctx.roundRect(logoXPos, logoYPos, config.logoSize, config.logoSize, 12);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `900 ${Math.max(16, Math.round(config.logoSize * 0.36))}px Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      config.organizationName.slice(0, 2).toUpperCase() || "SH",
      logoXPos + config.logoSize / 2,
      logoYPos + config.logoSize / 2
    );
  }

  y += config.logoSize + 20;

  // Organization Name & Report Title
  const textAlign = isCert || config.orgHeaderAlign === "center"
    ? "center"
    : config.orgHeaderAlign === "right"
    ? "right"
    : "left";
  const textX = textAlign === "center" ? width / 2 : textAlign === "right" ? width - pad : pad;

  ctx.textAlign = textAlign;
  ctx.textBaseline = "top";
  ctx.fillStyle = isHero ? "#FDBA9E" : design.accent;
  ctx.font = "bold 12px Arial, sans-serif";
  ctx.fillText((config.departmentTagline || "OFFICIAL AUDIT").toUpperCase(), textX, y);

  y += 18;
  ctx.fillStyle = isHero ? "#FFFFFF" : design.primary;
  ctx.font = "900 28px Arial, sans-serif";
  ctx.fillText(config.organizationName || "SmartHire Recruitment Systems", textX, y);

  y += 36;
  ctx.fillStyle = isHero ? "#E2ECEA" : "#334155";
  ctx.font = "bold 16px Arial, sans-serif";
  ctx.fillText(config.reportTitle || "Platform Executive Report", textX, y);

  y = isHero ? 236 : y + 36;

  // Reference & Date line
  const generatedDate = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  ctx.textAlign = "left";
  ctx.fillStyle = "#64748B";
  ctx.font = "bold 12px Arial, sans-serif";
  ctx.fillText(
    `Dataset: ${category.toUpperCase()}   |   Ref: ${config.referenceId}${config.showFooterDate ? `   |   Issued: ${generatedDate}` : ""}`,
    pad,
    y
  );
  y += 28;

  // Narrative
  if (config.showNarrative && config.executiveSummary) {
    ctx.fillStyle = "rgba(248, 250, 252, 0.94)";
    ctx.fillRect(pad, y, contentW, 74);
    ctx.fillStyle = design.accent;
    ctx.fillRect(pad, y, 5, 74);

    ctx.fillStyle = "#334155";
    ctx.font = "13px Arial, sans-serif";
    const lines = wrapText(ctx, config.executiveSummary, contentW - 36).slice(0, 3);
    lines.forEach((ln, i) => {
      ctx.fillText(ln, pad + 18, y + 14 + i * 19);
    });
    y += 94;
  }

  // KPI Strip
  if (config.showKpis) {
    const kpis = [
      ["Total Recruiters", metrics?.total_recruiters ?? 0],
      ["Approved", metrics?.approved_recruiters ?? 0],
      ["Candidates", metrics?.total_candidates ?? 0],
      ["Active Jobs", metrics?.active_jobs ?? 0],
      ["Applications", metrics?.total_applications ?? 0],
      ["Interviews", metrics?.completed_interviews ?? 0],
    ];
    const gap = 12;
    const cardW = (contentW - gap * 5) / 6;
    kpis.forEach(([label, val], idx) => {
      const cx = pad + idx * (cardW + gap);
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = design.border;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(cx, y, cardW, 78, 10);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = design.primary;
      ctx.font = "900 24px Arial, sans-serif";
      ctx.fillText(String(val), cx + cardW / 2, y + 16);

      ctx.fillStyle = "#64748B";
      ctx.font = "bold 10px Arial, sans-serif";
      ctx.fillText(String(label).toUpperCase(), cx + cardW / 2, y + 50);
    });
    y += 100;
  }

  // Table
  if (config.showTable) {
    ctx.textAlign = "left";
    ctx.fillStyle = design.primary;
    ctx.font = "bold 13px Arial, sans-serif";
    ctx.fillText(`VERIFIED RECORDS (${rows.length})`, pad, y);
    y += 22;

    const colCount = Math.max(1, headers.length);
    const colW = contentW / colCount;

    // Header row
    ctx.fillStyle = design.primary;
    ctx.fillRect(pad, y, contentW, 34);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 11px Arial, sans-serif";
    headers.forEach((h, i) => {
      ctx.fillText(String(h).slice(0, 18), pad + i * colW + 8, y + 11);
    });
    y += 34;

    // Data rows
    rows.slice(0, maxRows).forEach((row, rIdx) => {
      ctx.fillStyle = rIdx % 2 === 0 ? "#FFFFFF" : "#F8FAFC";
      ctx.fillRect(pad, y, contentW, 34);
      ctx.strokeStyle = "#E2E8F0";
      ctx.lineWidth = 1;
      ctx.strokeRect(pad, y, contentW, 34);

      ctx.fillStyle = "#1E293B";
      ctx.font = "11px Arial, sans-serif";
      row.forEach((cell, cIdx) => {
        ctx.fillText(String(cell ?? "-").slice(0, 22), pad + cIdx * colW + 8, y + 11);
      });
      y += 34;
    });
    y += 24;
  }

  // Footer Divider
  ctx.strokeStyle = design.border;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(width - pad, y);
  ctx.stroke();

  const footerTop = y + 20;

  // Seal
  if (config.showSeal) {
    const sx = pad + ((contentW - config.sealSize - 160) * config.sealX) / 100;
    const sy = footerTop + Math.max(-20, Math.min(40, config.sealY * 0.4));
    const sealImg = config.sealDataUrl ? await loadImage(config.sealDataUrl) : null;

    ctx.save();
    ctx.filter = `contrast(${config.sealSharpness}%)`;
    if (sealImg) {
      ctx.drawImage(sealImg, sx, sy, config.sealSize, config.sealSize);
    } else {
      ctx.fillStyle = design.badgeBg;
      ctx.strokeStyle = design.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx + config.sealSize / 2, sy + config.sealSize / 2, config.sealSize / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = design.primary;
      ctx.textAlign = "center";
      ctx.font = "bold 10px Arial, sans-serif";
      ctx.fillText("OFFICIAL", sx + config.sealSize / 2, sy + config.sealSize / 2 - 5);
    }
    ctx.restore();
  }

  // Signature
  if (config.showSignature) {
    const sigW = 190;
    const sigX = pad + ((contentW - sigW) * config.signatureX) / 100;
    const sigY = footerTop + Math.max(-20, Math.min(40, config.signatureY * 0.4));
    const sigSrc =
      config.signatureMode === "draw"
        ? config.signatureDrawnDataUrl
        : config.signatureMode === "upload"
        ? config.signatureUploadedDataUrl
        : null;
    const sigImg = sigSrc ? await loadImage(sigSrc) : null;

    if (sigImg) {
      const ratio = sigImg.width / Math.max(1, sigImg.height);
      const drawH = 44;
      const drawW = Math.min(sigW, drawH * ratio);
      ctx.drawImage(sigImg, sigX + (sigW - drawW) / 2, sigY, drawW, drawH);
    } else {
      ctx.textAlign = "center";
      ctx.fillStyle = design.primary;
      ctx.font = "italic 26px Georgia, serif";
      ctx.fillText(config.signatureTypedName || config.signatoryName || "Authorized", sigX + sigW / 2, sigY + 10);
    }

    ctx.strokeStyle = design.primary;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sigX, sigY + 52);
    ctx.lineTo(sigX + sigW, sigY + 52);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = design.primary;
    ctx.font = "bold 12px Arial, sans-serif";
    ctx.fillText(config.signatoryName || "Authorized Signatory", sigX + sigW / 2, sigY + 60);

    ctx.fillStyle = "#64748B";
    ctx.font = "11px Arial, sans-serif";
    ctx.fillText(config.signatoryTitle || "Platform Administrator", sigX + sigW / 2, sigY + 76);
  }

  // Trigger PNG Download
  const dataUrl = canvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = `${filename}.png`;
  a.click();
}
