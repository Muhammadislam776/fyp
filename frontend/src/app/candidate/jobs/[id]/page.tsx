"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { authenticatedFetch, getStoredUser, type AuthUser } from "@/lib/auth";
import LocationPicker, { type SelectedLocation } from "@/components/LocationPicker";

export type JobDetail = {
  id: string;
  title: string;
  company: string;
  location: string;
  department?: string;
  postedDate?: string;
  salaryRange?: string;
  employmentType?: string;
  workMode?: string;
  experience?: string;
  interviewDuration?: string;
  description?: string;
  responsibilities?: string[];
  requiredQualifications?: string[];
  technicalSkills?: string[];
  preferredQualifications?: string[];
  benefits?: string[];
};

export default function JobDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();

  const [job, setJob] = useState<JobDetail | null>(null);
  const [user, setUser] = useState<AuthUser | null>(() => getStoredUser());
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"description" | "requirements">("description");

  // Apply Modal State
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [applicantName, setApplicantName] = useState("");
  const [applicantEmail, setApplicantEmail] = useState("");
  const [applicantPhone, setApplicantPhone] = useState("");
  const [applicantLocation, setApplicantLocation] = useState<SelectedLocation | null>(null);
  const [conductedLanguage, setConductedLanguage] = useState("English");
  const [ageBand, setAgeBand] = useState("");
  const [resumeFileName, setResumeFileName] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  // Smart Matching in Progress State
  const [isMatching, setIsMatching] = useState(false);
  const [matchProgress, setMatchProgress] = useState(15);
  const [matchStep, setMatchStep] = useState<"skills" | "optimizing" | "qualifications">("skills");
  const [submitError, setSubmitError] = useState("");
  const [formTouched, setFormTouched] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 150);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const loadJob = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authenticatedFetch(`/api/jobs/${params.id}/`);
      if (res.ok) {
        const data = await res.json();
        setJob({
          ...data,
          department: data.department || "Development",
          interviewDuration: data.interviewDuration || "5 minutes",
          postedDate: data.postedDate || "November 09, 2026",
          description:
            data.description ||
            `${data.company || "BRDigitech"} is seeking an enthusiastic ${data.experience || "Entry-Level"} ${data.title} to join our ${data.workMode || "remote"} ${data.department || "Development"} team. This role is ideal for individuals eager to build and maintain robust web applications, contributing to innovative projects from concept to deployment.`,
          responsibilities:
            data.responsibilities && data.responsibilities.length > 0
              ? data.responsibilities
              : [
                  "Develop, test, and deploy web applications primarily using Python and the Django framework.",
                  "Collaborate closely with senior developers and team members to understand project requirements and deliver high-quality solutions.",
                  "Contribute to the full software development lifecycle, ensuring code quality and maintainability.",
                ],
          requiredQualifications:
            data.requiredQualifications && data.requiredQualifications.length > 0
              ? data.requiredQualifications
              : [
                  "A minimum of 3–6 months of practical experience in Python development, specifically with Django.",
                  "Solid understanding of Python programming basics and object-oriented principles.",
                  "Demonstrated knowledge of Django's MVT (Model-View-Template) architecture.",
                  "Familiarity with PostgreSQL fundamentals for database management.",
                ],
          technicalSkills:
            data.technicalSkills && data.technicalSkills.length > 0
              ? data.technicalSkills
              : ["Python", "Django", "PostgreSQL", "REST APIs", "Git"],
        });
        return;
      }
    } catch {
      // fallback
    } finally {
      setLoading(false);
    }

    // Default matching reference
    setJob({
      id: params.id || "job-default",
      title: "Python (Django) Developer",
      company: "BRDigitech",
      location: "Dammam, Saudi Arabia",
      department: "Development",
      employmentType: "Full Time",
      workMode: "Remote",
      experience: "Entry Level (3–6 Months)",
      interviewDuration: "5 minutes",
      postedDate: "November 09, 2026",
      description:
        "BRDigitech is seeking an enthusiastic Entry-Level Python (Django) Developer to join our remote Development team. This role is ideal for individuals eager to build and maintain robust web applications, contributing to innovative projects from concept to deployment.",
      responsibilities: [
        "Develop, test, and deploy web applications primarily using Python and the Django framework.",
        "Collaborate closely with senior developers and team members to understand project requirements and deliver high-quality solutions.",
        "Contribute to the full software development lifecycle, ensuring code quality and maintainability.",
      ],
      requiredQualifications: [
        "A minimum of 3–6 months of practical experience in Python development, specifically with Django.",
        "Solid understanding of Python programming basics and object-oriented principles.",
        "Demonstrated knowledge of Django's MVT (Model-View-Template) architecture.",
        "Familiarity with PostgreSQL fundamentals for database management.",
      ],
      technicalSkills: ["Python", "Django", "PostgreSQL", "REST APIs", "Git"],
    });
  }, [params.id]);

  useEffect(() => {
    loadJob();
    const stored = getStoredUser();
    setUser(stored);
    if (stored) {
      setApplicantName(stored.full_name || "");
      setApplicantEmail(stored.email || "");
    }
  }, [loadJob]);

  // Validation helpers
  const validateForm = () => {
    const errors: Record<string, string> = {};
    if (!applicantName.trim()) errors.name = "Full Name is required.";
    if (!applicantEmail.trim()) {
      errors.email = "Email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(applicantEmail.trim())) {
      errors.email = "Please enter a valid email address.";
    }
    if (!applicantPhone.trim()) errors.phone = "Phone number is required.";
    if (!applicantLocation || !applicantLocation.countryId || !applicantLocation.cityId) {
      errors.location = "Please select both a country and a city.";
    }
    if (!resumeFile) errors.resume = "Please upload your resume.";
    return errors;
  };

  const isFormValid =
    applicantName.trim() !== "" &&
    applicantEmail.trim() !== "" &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(applicantEmail.trim()) &&
    applicantPhone.trim() !== "" &&
    applicantLocation !== null &&
    applicantLocation.countryId > 0 &&
    applicantLocation.cityId > 0 &&
    resumeFile !== null;

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!job) return;
    setFormTouched(true);

    const errors = validateForm();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitError("");
    setIsMatching(true);
    setMatchProgress(25);
    setMatchStep("skills");

    const timer1 = setTimeout(() => {
      setMatchStep("optimizing");
      setMatchProgress(60);
    }, 1400);

    const timer2 = setTimeout(() => {
      setMatchStep("qualifications");
      setMatchProgress(88);
    }, 2800);

    try {
      const formData = new FormData();
      const targetJobId = job.id || params.id;
      formData.append("job_id", targetJobId);
      formData.append("appliedJobId", targetJobId);
      formData.append("name", applicantName || user?.full_name || "Candidate");
      formData.append("email", applicantEmail || user?.email || "candidate@example.com");
      formData.append("phone", applicantPhone);
      formData.append("location", applicantLocation ? applicantLocation.formatted : "");
      if (applicantLocation) {
        formData.append("country_id", String(applicantLocation.countryId));
        formData.append("city_id", String(applicantLocation.cityId));
      }
      formData.append("experience", job.experience || "Entry Level");
      formData.append("careerLevel", job.experience || "Entry Level");
      formData.append("resumeFileName", resumeFileName || "Resume.pdf");
      formData.append("conductedLanguage", conductedLanguage);
      if (ageBand) {
        formData.append("age_band", ageBand);
      }
      if (resumeFile) {
        formData.append("resumeFile", resumeFile);
      }

      const res = await authenticatedFetch("/api/applications/", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        let errMsg = data.detail || data.error;
        if (!errMsg && typeof data === "object" && data !== null) {
          const firstVal = Object.values(data)[0];
          if (Array.isArray(firstVal) && firstVal.length > 0) {
            errMsg = String(firstVal[0]);
          } else if (typeof firstVal === "string") {
            errMsg = firstVal;
          }
        }
        throw new Error(errMsg || "Failed to submit application");
      }

      const created = await res.json();

      setTimeout(() => {
        setMatchProgress(100);
        setTimeout(() => {
          router.push(`/candidate/applications/${created.id || ""}`);
        }, 600);
      }, 4000);
    } catch (err: unknown) {
      clearTimeout(timer1);
      clearTimeout(timer2);
      setIsMatching(false);
      const message = err instanceof Error ? err.message : "Error applying for this job";
      setSubmitError(message);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="w-9 h-9 border-3 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="p-8 text-center text-slate-500 dark:text-slate-400">
        <p className="text-base font-medium">Job not found.</p>
        <Link
          href="/candidate"
          className="inline-block mt-4 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
        >
          ← Back to Jobs
        </Link>
      </div>
    );
  }

  const basicRequirementsText =
    job.requiredQualifications && job.requiredQualifications.length > 0
      ? job.requiredQualifications.join(". ")
      : "Python programming basics., Django MVT architecture., PostgreSQL fundamentals.";

  return (
    <div className="space-y-6 pb-12 relative text-slate-800 dark:text-slate-200">
      {/* Top Breadcrumb & Job Header */}
      <div>
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
          <Link
            href="/candidate"
            className="flex items-center gap-1.5 text-sky-600 dark:text-sky-400 hover:text-sky-500 dark:hover:text-sky-300 transition-colors"
          >
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Jobs
          </Link>
          <span className="text-slate-400 dark:text-slate-500">/</span>
          <span className="text-slate-700 dark:text-slate-300 font-medium truncate max-w-md">{job.title}</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-2">
          {job.title}
        </h1>

        <div className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">{job.company}</div>
        <div className="text-xs text-slate-500 dark:text-slate-400 mb-3">
          Organisation: <span className="text-slate-700 dark:text-slate-300 font-medium">SmartHire</span>
        </div>

        {/* Header Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1 rounded-md text-xs font-medium bg-slate-100 dark:bg-[#1e293b]/70 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60 shadow-xs">
            {job.employmentType || "Full Time"}
          </span>
          <span className="px-3 py-1 rounded-md text-xs font-medium bg-slate-100 dark:bg-[#1e293b]/70 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60 shadow-xs">
            {job.workMode || "Remote"}
          </span>
          <span className="px-3 py-1 rounded-md text-xs font-medium bg-cyan-50 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-400 border border-cyan-300 dark:border-cyan-500/60 shadow-xs dark:shadow-[0_0_10px_rgba(6,182,212,0.15)]">
            {job.experience || "Entry Level (3–6 Months)"}
          </span>
        </div>
      </div>

      {/* 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (Tabs + Content) */}
        <div className="lg:col-span-8 bg-white dark:bg-[#151f32]/90 border border-slate-200/90 dark:border-slate-800/80 rounded-2xl p-6 shadow-sm dark:shadow-xl backdrop-blur-sm transition-colors duration-200">
          {/* Tabs Navigation */}
          <div className="flex items-center gap-8 border-b border-slate-200 dark:border-slate-800 pb-4 mb-6">
            <button
              type="button"
              onClick={() => setActiveTab("description")}
              className={`flex items-center gap-2 text-xs sm:text-sm font-semibold transition-all relative pb-2 cursor-pointer ${
                activeTab === "description"
                  ? "text-sky-600 dark:text-sky-400"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
              <span>Job Description</span>
              {activeTab === "description" && (
                <div className="absolute bottom-[-17px] left-0 right-0 h-[2.5px] bg-sky-500 rounded-full" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("requirements")}
              className={`flex items-center gap-2 text-xs sm:text-sm font-semibold transition-all relative pb-2 cursor-pointer ${
                activeTab === "requirements"
                  ? "text-sky-600 dark:text-sky-400"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Requirements</span>
              {activeTab === "requirements" && (
                <div className="absolute bottom-[-17px] left-0 right-0 h-[2.5px] bg-sky-500 rounded-full" />
              )}
            </button>
          </div>

          {/* Tab 1: Job Description */}
          {activeTab === "description" && (
            <div className="space-y-6 text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {/* Summary key-values */}
              <div className="space-y-2">
                <div>
                  <span className="font-bold text-slate-900 dark:text-white">Job Title: </span>
                  <span className="text-slate-700 dark:text-slate-300">{job.title}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-900 dark:text-white">Company: </span>
                  <span className="text-slate-700 dark:text-slate-300">{job.company}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-900 dark:text-white">Department: </span>
                  <span className="text-slate-700 dark:text-slate-300">{job.department || "Development"}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-900 dark:text-white">Location: </span>
                  <span className="text-slate-700 dark:text-slate-300">
                    {job.location} ({job.workMode || "Remote"})
                  </span>
                </div>
                <div>
                  <span className="font-bold text-slate-900 dark:text-white">Employment Type: </span>
                  <span className="text-slate-700 dark:text-slate-300">{job.employmentType || "Full Time"}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-900 dark:text-white">Experience Level: </span>
                  <span className="text-slate-700 dark:text-slate-300">{job.experience || "Entry Level (3–6 Months)"}</span>
                </div>
              </div>

              {/* Job Summary */}
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">Job Summary</h3>
                <p className="text-slate-700 dark:text-slate-300">
                  {job.description ||
                    `${job.company} is seeking an enthusiastic Entry-Level ${job.title} to join our remote ${job.department || "Development"} team. This role is ideal for individuals eager to build and maintain robust web applications, contributing to innovative projects from concept to deployment.`}
                </p>
              </div>

              {/* Key Responsibilities */}
              {job.responsibilities && job.responsibilities.length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">Key Responsibilities</h3>
                  <ul className="space-y-2 pl-4 list-disc marker:text-slate-400">
                    {job.responsibilities.map((resp, idx) => (
                      <li key={idx} className="text-slate-700 dark:text-slate-300 pl-1">
                        {resp}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Required Qualifications */}
              {job.requiredQualifications && job.requiredQualifications.length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">Required Qualifications</h3>
                  <ul className="space-y-2 pl-4 list-disc marker:text-slate-400">
                    {job.requiredQualifications.map((qual, idx) => (
                      <li key={idx} className="text-slate-700 dark:text-slate-300 pl-1">
                        {qual}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Technical Skills */}
              {job.technicalSkills && job.technicalSkills.length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">Technical Skills</h3>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {job.technicalSkills.map((skill, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 text-xs rounded-md bg-slate-100 dark:bg-slate-800 text-sky-700 dark:text-sky-400 border border-slate-200 dark:border-slate-700 font-semibold"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Requirements */}
          {activeTab === "requirements" && (
            <div className="space-y-4 text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              <h3 className="text-sm font-bold text-sky-600 dark:text-sky-400">Basic Requirements</h3>
              <p className="text-slate-700 dark:text-slate-300 leading-loose">{basicRequirementsText}</p>
            </div>
          )}
        </div>

        {/* Right Column (Stacked Cards) */}
        <div className="lg:col-span-4 space-y-6">
          {/* Card 1: Accelerate Your Career */}
          <div className="bg-white dark:bg-[#151f32]/90 border border-slate-200/90 dark:border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-sm dark:shadow-xl backdrop-blur-sm relative overflow-hidden transition-colors duration-200">
            {/* Top Rocket Header */}
            <div className="flex items-start gap-3.5 mb-4">
              <div className="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/20 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
                <svg className="w-5 h-5 -rotate-45" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15.59 14.37a6 6 0 01-5.84 7.38v-4.8m5.84-2.58a14.98 14.98 0 006.16-12.12A14.98 14.98 0 009.63 8.41m5.96 5.96a14.926 14.926 0 01-5.841 2.58m-.119-8.54a6 6 0 00-7.381 5.84h4.8m2.58-5.84a14.927 14.927 0 00-2.58 5.84m2.699 2.7c-.103.021-.207.041-.311.06a15.09 15.09 0 01-2.448-2.448 14.9 14.9 0 01.06-.312m0 0a6.003 6.003 0 00-1.42 2.58m3.808.18a6.002 6.002 0 012.58-1.42"
                  />
                </svg>
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Accelerate Your Career</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Apply now and get matched instantly</p>
              </div>
            </div>

            {/* Benefit Points */}
            <div className="space-y-3.5 mb-6 text-xs text-slate-700 dark:text-slate-300">
              <div className="flex items-start gap-2.5">
                <div className="w-5 h-5 rounded-md bg-emerald-100 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white">Smart Matching: </span>
                  <span className="text-slate-600 dark:text-slate-400">Our AI analyzes your fit</span>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <div className="w-5 h-5 rounded-md bg-cyan-100 dark:bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0 mt-0.5">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                  </svg>
                </div>
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white">Priority Consideration: </span>
                  <span className="text-slate-600 dark:text-slate-400">Applications processed faster</span>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <div className="w-5 h-5 rounded-md bg-amber-100 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                    />
                  </svg>
                </div>
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white">Direct Access: </span>
                  <span className="text-slate-600 dark:text-slate-400">Connect with hiring managers</span>
                </div>
              </div>
            </div>

            {/* Apply Button */}
            <button
              type="button"
              onClick={() => setShowApplyModal(true)}
              className="w-full py-2.5 px-4 rounded-xl font-semibold text-xs sm:text-sm text-white bg-[#0284c7] hover:bg-[#0369a1] transition-all shadow-[0_4px_16px_rgba(2,132,199,0.35)] flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
            >
              <span>✦</span>
              <span>Apply Now</span>
            </button>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center mt-2.5">Quick application process</p>
          </div>

          {/* Card 2: Job Details */}
          <div className="bg-white dark:bg-[#151f32]/90 border border-slate-200/90 dark:border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-sm dark:shadow-xl backdrop-blur-sm space-y-4 transition-colors duration-200">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">Job Details</h3>

            {/* Location */}
            <div className="flex items-start gap-3 text-xs">
              <div className="w-7 h-7 rounded-lg bg-sky-100 dark:bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                  />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Location</div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">{job.location}</div>
              </div>
            </div>

            {/* Department */}
            <div className="flex items-start gap-3 text-xs">
              <div className="w-7 h-7 rounded-lg bg-sky-100 dark:bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                  />
                </svg>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Department</div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">{job.department || "Development"}</div>
              </div>
            </div>

            {/* Employment Type */}
            <div className="flex items-start gap-3 text-xs">
              <div className="w-7 h-7 rounded-lg bg-sky-100 dark:bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                  />
                </svg>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Employment Type</div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">{job.employmentType || "Full Time"}</div>
              </div>
            </div>

            {/* Work Mode */}
            <div className="flex items-start gap-3 text-xs">
              <div className="w-7 h-7 rounded-lg bg-sky-100 dark:bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                  />
                </svg>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Work Mode</div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">{job.workMode || "Remote"}</div>
              </div>
            </div>

            {/* Experience Level */}
            <div className="flex items-start gap-3 text-xs">
              <div className="w-7 h-7 rounded-lg bg-sky-100 dark:bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path d="M12 14l9-5-9-5-9 5 9 5z" />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5l4-2.222"
                  />
                </svg>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Experience Level</div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">{job.experience || "Entry Level (3–6 Months)"}</div>
              </div>
            </div>

            {/* Interview Duration */}
            <div className="flex items-start gap-3 text-xs">
              <div className="w-7 h-7 rounded-lg bg-sky-100 dark:bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Interview Duration</div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">{job.interviewDuration || "5 minutes"}</div>
              </div>
            </div>

            {/* Posted On */}
            <div className="flex items-start gap-3 text-xs">
              <div className="w-7 h-7 rounded-lg bg-sky-100 dark:bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Posted On</div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">{job.postedDate || "November 09, 2026"}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Floating Scroll-To-Top Button */}
      {showScrollTop && (
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="Scroll to top"
          className="fixed bottom-6 right-6 w-11 h-11 rounded-full bg-[#0284c7] hover:bg-sky-500 text-white shadow-xl flex items-center justify-center transition-all z-40 active:scale-95 cursor-pointer"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 10l7-7m0 0l7 7m-7-7v18" />
          </svg>
        </button>
      )}

      {/* Apply Modal */}
      {showApplyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#151f32] border border-slate-200 dark:border-slate-700/80 rounded-2xl w-full max-w-2xl p-6 sm:p-7 shadow-2xl relative my-8 animate-in fade-in zoom-in-95 duration-200 text-slate-800 dark:text-slate-200">
            {/* Modal Title & Org */}
            <div className="mb-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Apply for {job.title}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{job.company}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Organisation: <span className="text-slate-700 dark:text-slate-300 font-medium">SmartHire</span>
              </p>
            </div>

            {/* Smart Matching Loading View */}
            {isMatching ? (
              <div className="py-12 px-4 flex flex-col items-center justify-center text-center space-y-6 animate-in fade-in duration-300">
                {/* Circular Spinner with Sparkle */}
                <div className="relative w-20 h-20 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-4 border-slate-200 dark:border-slate-700/50 border-t-[#0284c7] border-r-[#0284c7] animate-spin" />
                  <div className="text-[#0284c7] text-2xl font-bold animate-pulse">
                    ✦
                  </div>
                </div>

                {/* Status Title */}
                <div>
                  <h4 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    Smart Matching in Progress
                  </h4>

                  {/* Dynamic Step Text & Icon */}
                  <div className="flex items-center justify-center gap-2 mt-3 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                    {matchStep === "skills" && (
                      <>
                        <span className="text-sky-600 dark:text-sky-400">💡</span>
                        <span>Matching skills with requirements...</span>
                      </>
                    )}
                    {matchStep === "optimizing" && (
                      <>
                        <span className="text-cyan-600 dark:text-cyan-400">📈</span>
                        <span>Optimizing your application...</span>
                      </>
                    )}
                    {matchStep === "qualifications" && (
                      <>
                        <span className="text-[#0B6E6E] dark:text-[#4FB3AD]">📊</span>
                        <span>Analyzing your qualifications...</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="w-full max-w-lg">
                  <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-sky-500 to-cyan-400 rounded-full transition-all duration-700 ease-out"
                      style={{ width: `${matchProgress}%` }}
                    />
                  </div>
                </div>

                {/* Footer Subtext */}
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md leading-relaxed">
                  Our AI is carefully analyzing your qualifications against the job requirements to give you the best chance.
                </p>
              </div>
            ) : (
              /* Modal Form */
              <form onSubmit={handleApplySubmit} className="space-y-4">
                {/* Section Indicator: 1 Candidate Information */}
                <div className="flex items-center gap-2.5 pb-2">
                  <div className="w-6 h-6 rounded-full bg-[#0284c7] text-white font-bold text-xs flex items-center justify-center shrink-0">
                    1
                  </div>
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">Candidate Information</span>
                </div>

                {submitError && (
                  <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs">
                    {submitError}
                  </div>
                )}

                {/* Full Name & Email */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <input
                      type="text"
                      value={applicantName}
                      onChange={(e) => {
                        setApplicantName(e.target.value);
                        if (formTouched) setFieldErrors((prev) => ({ ...prev, name: e.target.value.trim() ? "" : "Full Name is required." }));
                      }}
                      placeholder="Full Name *"
                      className={`w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-[#131c2d] border ${formTouched && fieldErrors.name ? "border-red-500" : "border-slate-300 dark:border-slate-700/80"} text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-sky-500 transition-colors`}
                    />
                    {formTouched && fieldErrors.name && (
                      <p className="text-[11px] text-red-500 mt-1 ml-1">{fieldErrors.name}</p>
                    )}
                  </div>
                  <div>
                    <input
                      type="email"
                      value={applicantEmail}
                      onChange={(e) => {
                        setApplicantEmail(e.target.value);
                        if (formTouched) {
                          const val = e.target.value.trim();
                          setFieldErrors((prev) => ({
                            ...prev,
                            email: !val ? "Email is required." : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val) ? "Please enter a valid email." : "",
                          }));
                        }
                      }}
                      placeholder="Email *"
                      className={`w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-[#131c2d] border ${formTouched && fieldErrors.email ? "border-red-500" : "border-slate-300 dark:border-slate-700/80"} text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-sky-500 transition-colors`}
                    />
                    {formTouched && fieldErrors.email && (
                      <p className="text-[11px] text-red-500 mt-1 ml-1">{fieldErrors.email}</p>
                    )}
                  </div>
                </div>

                {/* Phone & Your Location */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <input
                      type="tel"
                      value={applicantPhone}
                      onChange={(e) => {
                        setApplicantPhone(e.target.value);
                        if (formTouched) setFieldErrors((prev) => ({ ...prev, phone: e.target.value.trim() ? "" : "Phone number is required." }));
                      }}
                      placeholder="Phone *"
                      className={`w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-[#131c2d] border ${formTouched && fieldErrors.phone ? "border-red-500" : "border-slate-300 dark:border-slate-700/80"} text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-sky-500 transition-colors`}
                    />
                    {formTouched && fieldErrors.phone && (
                      <p className="text-[11px] text-red-500 mt-1 ml-1">{fieldErrors.phone}</p>
                    )}
                  </div>
                  <div>
                    <LocationPicker
                      value={applicantLocation}
                      onChange={(loc) => {
                        setApplicantLocation(loc);
                        if (formTouched) {
                          setFieldErrors((prev) => ({
                            ...prev,
                            location:
                              loc && loc.countryId && loc.cityId
                                ? ""
                                : "Please select both a country and a city.",
                          }));
                        }
                      }}
                      error={formTouched ? fieldErrors.location : ""}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Interview Conducted Language Dropdown */}
                  <div className="relative">
                    <span className="absolute -top-2.5 left-3 px-1 text-[11px] font-medium bg-white dark:bg-[#151f32] text-slate-600 dark:text-slate-400 z-10">
                      Interview Conducted Language *
                    </span>
                    <div className="relative">
                      <select
                        value={conductedLanguage}
                        onChange={(e) => setConductedLanguage(e.target.value)}
                        className="w-full appearance-none px-4 py-3 rounded-xl bg-slate-50 dark:bg-[#131c2d] border border-slate-300 dark:border-slate-700/80 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500 transition-colors pr-10 cursor-pointer"
                      >
                        <option value="English">English</option>
                        <option value="Arabic">Arabic</option>
                        <option value="Urdu">Urdu</option>
                      </select>
                      <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                    </div>
                  </div>

                  {/* Age Group (Optional Demographic Cohort) */}
                  <div className="relative">
                    <span className="absolute -top-2.5 left-3 px-1 text-[11px] font-medium bg-white dark:bg-[#151f32] text-slate-600 dark:text-slate-400 z-10">
                      Age Group (Optional)
                    </span>
                    <div className="relative">
                      <select
                        value={ageBand}
                        onChange={(e) => setAgeBand(e.target.value)}
                        className="w-full appearance-none px-4 py-3 rounded-xl bg-slate-50 dark:bg-[#131c2d] border border-slate-300 dark:border-slate-700/80 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500 transition-colors pr-10 cursor-pointer"
                      >
                        <option value="">Auto-detect / Prefer not to say</option>
                        <option value="u19">19 and under</option>
                        <option value="20_29">20–29 Years</option>
                        <option value="30_39">30–39 Years</option>
                        <option value="40_49">40–49 Years</option>
                        <option value="50_59">50+ Years</option>
                      </select>
                      <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Upload Resume or File (Dashed Blue Box) */}
                <div>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setResumeFile(file);
                        setResumeFileName(file.name);
                        if (formTouched) setFieldErrors((prev) => ({ ...prev, resume: "" }));
                      }
                    }}
                    className="hidden"
                    id="modal-resume-file"
                  />
                  <label
                    htmlFor="modal-resume-file"
                    className={`cursor-pointer flex items-center justify-center gap-2 w-full py-4 px-4 rounded-xl border border-dashed ${formTouched && fieldErrors.resume ? "border-red-500 bg-red-50 dark:bg-red-500/5" : "border-sky-400/80 hover:border-sky-500 bg-sky-50 dark:bg-sky-500/5 hover:bg-sky-100 dark:hover:bg-sky-500/10"} transition-all text-[#0284c7] font-semibold text-xs sm:text-sm text-center`}
                  >
                    <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                    <span>{resumeFileName ? resumeFileName : "Upload Resume or File"}</span>
                  </label>
                  {formTouched && fieldErrors.resume && (
                    <p className="text-[11px] text-red-500 mt-1 ml-1">{fieldErrors.resume}</p>
                  )}
                </div>

                {/* Modal Actions: Cancel & Submit Application */}
                <div className="pt-3 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setShowApplyModal(false);
                      setFormTouched(false);
                      setFieldErrors({});
                    }}
                    className="text-xs sm:text-sm font-semibold text-sky-600 dark:text-sky-400 hover:text-sky-500 dark:hover:text-sky-300 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={formTouched && !isFormValid}
                    className={`px-6 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer active:scale-95 ${
                      formTouched && !isFormValid
                        ? "bg-slate-400 dark:bg-slate-600 text-slate-200 dark:text-slate-400 cursor-not-allowed shadow-none"
                        : "bg-[#0284c7] hover:bg-[#0369a1] text-white shadow-[0_4px_16px_rgba(2,132,199,0.35)]"
                    }`}
                  >
                    Submit Application
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
