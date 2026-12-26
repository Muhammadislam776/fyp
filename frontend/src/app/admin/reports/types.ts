export type ReportCategory = "summary" | "recruiters" | "candidates" | "jobs" | "applications";

export type ReportDesignId =
  | "executive-banner"
  | "certificate-royal"
  | "ledger-split"
  | "swiss-editorial";

export type ReportStructureId = "executive-report" | "certificate-attestation" | "board-brief";

export type SignatureMode = "draw" | "type" | "upload";

export interface ReportDesignPreset {
  id: ReportDesignId;
  name: string;
  layoutLabel: string;
  subtitle: string;
  primary: string;
  accent: string;
  surface: string;
  border: string;
  badgeBg: string;
  badgeText: string;
}

export const REPORT_DESIGNS: ReportDesignPreset[] = [
  {
    id: "executive-banner",
    name: "Executive Hero",
    layoutLabel: "Full-Width Banner",
    subtitle: "Dark teal hero header + floating KPI cards",
    primary: "#1E4340",
    accent: "#EC6745",
    surface: "#FFFFFF",
    border: "#D9E2E0",
    badgeBg: "#E6F2F1",
    badgeText: "#1E4340",
  },
  {
    id: "certificate-royal",
    name: "Royal Certificate",
    layoutLabel: "Framed Crest",
    subtitle: "Double gold border, corner ornaments & centered seal",
    primary: "#1C352D",
    accent: "#B4832C",
    surface: "#FFFDF7",
    border: "#D4AF37",
    badgeBg: "#FEF7E6",
    badgeText: "#8A6118",
  },
  {
    id: "ledger-split",
    name: "Split Ledger",
    layoutLabel: "2-Column Rail",
    subtitle: "Left vertical summary rail + right data ledger",
    primary: "#0F172A",
    accent: "#0284C7",
    surface: "#FFFFFF",
    border: "#CBD5E1",
    badgeBg: "#E0F2FE",
    badgeText: "#0369A1",
  },
  {
    id: "swiss-editorial",
    name: "Swiss Editorial",
    layoutLabel: "Numbered Grid",
    subtitle: "Bold masthead, 01/02/03 sections & crisp rules",
    primary: "#292524",
    accent: "#0B6E6E",
    surface: "#FAF7F2",
    border: "#D6CFC7",
    badgeBg: "#F3ECE9",
    badgeText: "#234E4B",
  },
];

export const REPORT_STRUCTURES: {
  id: ReportStructureId;
  name: string;
  description: string;
}[] = [
  {
    id: "executive-report",
    name: "Executive Report",
    description: "Top Org Header -> KPIs -> Summary -> Table -> Signatory",
  },
  {
    id: "certificate-attestation",
    name: "Certificate",
    description: "Centered Crest -> Attestation -> Metrics -> Seal & Sign",
  },
  {
    id: "board-brief",
    name: "Board Brief",
    description: "Compact Top Bar -> Inline KPIs -> Ledger -> Sign-off",
  },
];

export interface ReportConfig {
  design: ReportDesignId;
  structure: ReportStructureId;
  // Custom uploaded design template
  customDesignBgDataUrl: string | null;
  customDesignOpacity: number; // 0.1 to 1
  // Top Organization Header
  organizationName: string;
  orgNameSize: "md" | "lg" | "xl";
  orgHeaderAlign: "left" | "center" | "right";
  departmentTagline: string;
  reportTitle: string;
  referenceId: string;
  executiveSummary: string;
  // Sections
  showKpis: boolean;
  showNarrative: boolean;
  showTable: boolean;
  showSeal: boolean;
  showFooterDate: boolean;
  // Official Seal controls
  sealDataUrl: string | null;
  sealSize: number; // 44 to 130 (px)
  sealSharpness: number; // 60 to 200 (%)
  sealX: number; // 0 to 82 (%)
  sealY: number; // -120 to 120 (px)
  // Logo controls
  logoDataUrl: string | null;
  logoX: number;
  logoY: number;
  logoSize: number;
  // Signature controls
  showSignature: boolean;
  signatureMode: SignatureMode;
  signatureDrawnDataUrl: string | null;
  signatureUploadedDataUrl: string | null;
  signatureTypedName: string;
  signatoryName: string;
  signatoryTitle: string;
  signatureX: number;
  signatureY: number;
}

export const DEFAULT_REPORT_CONFIG: ReportConfig = {
  design: "executive-banner",
  structure: "executive-report",
  customDesignBgDataUrl: null,
  customDesignOpacity: 0.22,
  organizationName: "SmartHire Recruitment Systems",
  orgNameSize: "lg",
  orgHeaderAlign: "left",
  departmentTagline: "Talent Acquisition & AI Assessment Division",
  reportTitle: "Official Platform & Recruitment Audit Report",
  referenceId: "SH-RPT-2026-001",
  executiveSummary:
    "This official report certifies the current operational metrics, recruitment pipeline velocity, and AI-assisted candidate evaluation records across the SmartHire platform. All figures below are verified directly against the live production database.",
  showKpis: true,
  showNarrative: true,
  showTable: true,
  showSeal: true,
  showFooterDate: true,
  sealDataUrl: null,
  sealSize: 68,
  sealSharpness: 110,
  sealX: 0,
  sealY: 0,
  logoDataUrl: null,
  logoX: 0,
  logoY: 0,
  logoSize: 56,
  showSignature: true,
  signatureMode: "type",
  signatureDrawnDataUrl: null,
  signatureUploadedDataUrl: null,
  signatureTypedName: "Muhammad Islam",
  signatoryName: "Muhammad Islam",
  signatoryTitle: "Chief Platform Administrator",
  signatureX: 68,
  signatureY: 0,
};

export interface DashboardMetrics {
  total_candidates: number;
  total_recruiters: number;
  pending_recruiters: number;
  approved_recruiters: number;
  rejected_recruiters: number;
  total_jobs: number;
  active_jobs: number;
  total_applications: number;
  completed_interviews: number;
}

export interface RecruiterRow {
  id: number;
  full_name: string;
  email: string;
  company_name: string;
  designation: string;
  contact_number: string;
  recruiter_status: string;
  date_joined: string;
  job_count: number;
}

export interface CandidateRow {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  location: string;
  experience: string;
  career_level: string;
  date_joined: string;
  application_count: number;
}

export interface JobRow {
  id: string;
  title: string;
  company: string;
  location: string;
  employment_type: string;
  work_mode: string;
  expiry_status: string;
  applicant_count: number;
  posted_date: string;
}

export interface ApplicationRow {
  id: string;
  name: string;
  email: string;
  applied_job_title: string;
  company: string;
  match_score: number;
  overall_score: number;
  recommendation: string;
  status: string;
  applied_date: string;
}
