export interface JobOpening {
  id: string;
  company: string;
  companyLogoBg?: string;
  title: string;
  location: string;
  department?: string;
  employmentType: "Full Time" | "Part Time" | string;
  workMode: "Remote" | "On Site" | "Hybrid" | string;
  experience: string;
  postedDate?: string;
  expiryStatus?: "Active" | "Expiring soon" | string;
  expiryDate?: string;
  interviewDuration?: string;
  idType?: string;
  description?: string;
  responsibilities?: string[];
  requiredQualifications?: string[];
  technicalSkills?: string[];
  interviewQuestions?: string[];
  preferredQualifications?: string[];
  benefits?: string[];
}

export interface CandidateApplication {
  id: string;
  name: string;
  email: string;
  accountEmail?: string;
  phone?: string;
  location?: string;
  countryId?: number | null;
  cityId?: number | null;
  countryName?: string;
  cityName?: string;
  appliedJobId?: string;
  appliedJobTitle?: string;
  company?: string;
  jobLocation?: string;
  jobDescription?: string;
  jobTechnicalSkills?: string[];
  jobWorkMode?: string;
  workMode?: string;
  employmentType?: string;
  jobDepartment?: string;
  jobExperience?: string;
  jobResponsibilities?: string[];
  jobRequiredQualifications?: string[];
  jobPreferredQualifications?: string[];
  jobBenefits?: string[];
  created_at?: string;
  updated_at?: string;
  experience?: string;
  experienceTitle?: string;
  experienceDesc?: string;
  education?: string;
  educationInstitute?: string;
  careerLevel?: string;
  appliedDate?: string;
  resumeFileName?: string;
  resumeDownloadUrl?: string;
  matchScore?: number;
  skillsMatchScore?: number;
  experienceMatchScore?: number;
  educationMatchScore?: number;
  recommendation?: string;
  eligibility?: string;
  status?: string;
  overallScore?: number;
  recruiterApprovedInterview?: boolean;
  canScheduleInterview?: boolean;
  scheduledInterviewAt?: string | null;
  interviewLanguage?: string;
  interviewStartedAt?: string | null;
  interviewEndedAt?: string | null;
  retellCallId?: string;
  didSessionId?: string;
  retellRecordingUrl?: string;
  skillsMatched?: string[];
  skillsMissing?: string[];
  parsedData?: Record<string, unknown> | null;
  educationAnalysis?: string;
  skillAnalysisText?: string;
  aiFeedback?: string;
  timeline?: { step: string; date: string; completed: boolean }[];
  screenshots?: {
    id?: string | number;
    timestamp?: string;
    label?: string;
    image?: string;
    imageUrl?: string;
  }[];
  transcript?: {
    sender?: string;
    speaker?: string;
    role?: string;
    time?: string;
    timestamp?: string;
    text?: string;
    content?: string;
  }[];
  voluntaryDisclosure?: {
    ageBand?: string | null;
    disability?: string | null;
    ethnicityGroup?: string | null;
    sex?: string | null;
  } | null;
}

export interface CandidateProfile {
  id: string | number;
  name: string;
  email: string;
  phone?: string | null;
  location?: string | null;
  resume?: string | null;
  parsedData?: Record<string, unknown> | null;
  created_at?: string;
}

export const initialJobs: JobOpening[] = [
  {
    id: "job-1",
    company: "ERP",
    companyLogoBg: "bg-blue-600",
    title: "Packaging Engineer",
    location: "London, UK",
    department: "Packaging Engineering",
    employmentType: "Full Time",
    workMode: "Remote",
    experience: "Entry Level (0-3 Months)",
    postedDate: "Sep 08, 2025",
    expiryStatus: "Expiring soon",
    expiryDate: "Sep 18, 2025",
    interviewDuration: "15-20 Mins",
    idType: "Passport / National ID",
    description: "Design and develop innovative packaging solutions for ERP products. This role requires a strong understanding of material science and CAD software to ensure package integrity and sustainability.",
    responsibilities: [
      "Create packaging designs that meet product protection and cost-effectiveness goals.",
      "Collaborate with cross-functional teams to ensure packaging aligns with product specifications.",
      "Perform stress, drop, and sustainability tests on packaging materials."
    ],
    requiredQualifications: [
      "Bachelor's degree in Packaging Engineering, Mechanical Engineering, or related field.",
      "Proficiency in CAD software (e.g. SolidWorks, AutoCAD)."
    ],
    technicalSkills: ["CAD Modeling", "SolidWorks", "AutoCAD", "Material Science", "Stress Testing"],
    preferredQualifications: [
      "Experience with sustainable packaging materials and circular economy standards."
    ],
    benefits: [
      "Competitive salary and comprehensive benefits package including paid time off.",
      "Flexible remote working options and home office allowance."
    ]
  },
  {
    id: "job-2",
    company: "BRDigitech",
    companyLogoBg: "bg-[#0B6E6E]",
    title: "Frontend Developer",
    location: "Bahrain, Manama",
    department: "Engineering",
    employmentType: "Full Time",
    workMode: "Hybrid",
    experience: "Entry Level (3-6 Months)",
    postedDate: "Sep 05, 2025",
    expiryStatus: "Active",
    expiryDate: "Oct 05, 2025",
    interviewDuration: "20-25 Mins",
    idType: "National ID / CPR",
    description: "Build clean, responsive, and performant user interfaces using Next.js, React, and modern TypeScript. Collaborate directly with backend engineers to integrate REST APIs.",
    responsibilities: [
      "Develop responsive client-facing web components using React and Tailwind CSS.",
      "Integrate RESTful APIs and handle asynchronous data streams.",
      "Ensure cross-browser compatibility and optimal performance scores."
    ],
    requiredQualifications: [
      "Bachelor's degree in Computer Science, Software Engineering, or related field.",
      "Solid foundation in HTML5, CSS3, JavaScript (ES6+), and TypeScript."
    ],
    technicalSkills: ["React", "Next.js", "TypeScript", "Tailwind CSS", "REST APIs"],
    preferredQualifications: [
      "Experience with Next.js App Router and state management libraries."
    ],
    benefits: [
      "Health insurance coverage and annual performance bonus.",
      "Hybrid flexibility with 2 days remote per week."
    ]
  },
  {
    id: "job-3",
    company: "DEVSINK",
    companyLogoBg: "bg-[#1A3350]",
    title: "Django Backend & Machine Learning Engineer",
    location: "Remote (Pakistan Preferred)",
    department: "AI & Powered Web Solutions",
    employmentType: "Part Time",
    workMode: "Remote",
    experience: "Fresher (0-2 Months)",
    postedDate: "Sep 01, 2025",
    expiryStatus: "Active",
    expiryDate: "Oct 01, 2025",
    interviewDuration: "25 Mins",
    idType: "CNIC / Passport",
    description: "Develop and deploy scalable backend services using Django REST Framework and integrate machine learning inference pipelines for automated candidate evaluation.",
    responsibilities: [
      "Build secure RESTful endpoints using Django REST Framework.",
      "Deploy and serve machine learning scoring and evaluation models.",
      "Design and maintain PostgreSQL database schemas and migrations."
    ],
    requiredQualifications: [
      "Bachelor's in Computer Science or Software Engineering.",
      "Proficiency with Python, Django, and PostgreSQL."
    ],
    technicalSkills: ["Python", "Django REST Framework", "Machine Learning", "PostgreSQL", "Docker"],
    preferredQualifications: [
      "Knowledge of NLP tokenization, prompt pipelines, and embeddings."
    ],
    benefits: [
      "Work from home with flexible working hours.",
      "Opportunity to work directly on frontier AI interview technology."
    ]
  },
  {
    id: "job-4",
    company: "LBH",
    companyLogoBg: "bg-emerald-600",
    title: "DevOps & Cloud Engineer",
    location: "Bahrain, Manama",
    department: "Infrastructure",
    employmentType: "Full Time",
    workMode: "On Site",
    experience: "Mid Level (2-4 Years)",
    postedDate: "Sep 01, 2025",
    expiryStatus: "Active",
    expiryDate: "Sep 27, 2025",
    interviewDuration: "30 Mins",
    idType: "National ID",
    description: "Manage AWS cloud infrastructure, configure CI/CD deployment pipelines, and optimize containerized microservices for high availability.",
    responsibilities: [
      "Implement automated CI/CD pipelines using GitHub Actions.",
      "Provision and monitor AWS cloud infrastructure via Terraform.",
      "Oversee system security, SSL encryption, and database backups."
    ],
    requiredQualifications: [
      "Bachelor's degree in Information Technology or Computer Engineering.",
      "Demonstrated experience with AWS, Docker, and Linux systems."
    ],
    technicalSkills: ["AWS", "Docker", "Kubernetes", "Terraform", "CI/CD"],
    preferredQualifications: [
      "AWS Solutions Architect certification is a plus."
    ],
    benefits: [
      "Relocation support and full private healthcare package.",
      "Annual training and certification budget."
    ]
  }
];

export const initialCandidates: CandidateApplication[] = [
  {
    id: "cand-1",
    name: "Shanza",
    email: "shanza.dev@gmail.com",
    phone: "+92 301 4589210",
    location: "Lahore, Pakistan",
    appliedJobId: "job-3",
    appliedJobTitle: "Django Backend & Machine Learning Engineer",
    company: "DEVSINK",
    experience: "1 year",
    careerLevel: "Entry Level",
    appliedDate: "Sep 05, 2025",
    resumeFileName: "Shanza_Resume_Backend_ML.pdf",
    matchScore: 75,
    recommendation: "Recommended",
    status: "Interview Completed",
    overallScore: 60,
    skillsMatched: ["Python", "Django REST Framework", "Machine Learning", "PostgreSQL"],
    skillsMissing: ["Docker", "Kubernetes"],
    educationAnalysis: "Bachelor's degree in Computer Science is a strong fit for DEVSINK's AI engineering team.",
    skillAnalysisText: "The candidate possesses strong backend development skills with Python and Django. Good understanding of database schemas and ML fundamentals.",
    timeline: [
      { step: "Application Submitted", date: "September 05, 2025 00:28", completed: true },
      { step: "Resume Screened (AI)", date: "September 05, 2025 00:30", completed: true },
      { step: "Interview Completed", date: "September 07, 2025 14:15", completed: true }
    ],
    screenshots: [
      { id: "s1", timestamp: "12:20:14 PM", label: "Screenshot 01 - ID Verified" },
      { id: "s2", timestamp: "12:24:45 PM", label: "Screenshot 02 - Active Response" },
      { id: "s3", timestamp: "12:29:10 PM", label: "Screenshot 03 - Technical Explanation" }
    ],
    transcript: [
      { speaker: "AI Interviewer", time: "12:20 AM", text: "How would you build scalable APIs using Django REST Framework?" },
      { speaker: "Candidate", time: "12:21 AM", text: "Yes, I will use DRF APIViews and ViewSets, implement token authentication, pagination, and database indexing. For asynchronous tasks, Celery with Redis can handle background emails and ML evaluation." },
      { speaker: "AI Interviewer", time: "12:25 AM", text: "How familiar are you with PostgreSQL and raw SQL queries?" },
      { speaker: "Candidate", time: "12:26 AM", text: "I have worked with PostgreSQL using Django ORM and direct SQL queries. I optimize database queries using select_related and prefetch_related to prevent N+1 query overhead." }
    ]
  },
  {
    id: "cand-2",
    name: "Ali",
    email: "ali.tech@gmail.com",
    phone: "+973 3345 8812",
    location: "Bahrain, Manama",
    appliedJobId: "job-2",
    appliedJobTitle: "Frontend Developer",
    company: "ERP",
    experience: "<1 year",
    careerLevel: "Entry Level",
    appliedDate: "Sep 06, 2025",
    resumeFileName: "Ali_Resume_Web.pdf",
    matchScore: 35,
    recommendation: "Not Recommended",
    status: "Under Review",
    overallScore: 0,
    skillsMatched: ["HTML5", "CSS3"],
    skillsMissing: ["React", "TypeScript", "Next.js", "Tailwind CSS"],
    educationAnalysis: "Bachelor's degree in Information Systems meets minimum educational criteria.",
    skillAnalysisText: "The candidate possesses basic HTML/CSS knowledge, but misses the core frontend stack required for the role (React, TypeScript, Next.js). Overall compatibility is below threshold.",
    timeline: [
      { step: "Application Submitted", date: "September 06, 2025 11:45", completed: true },
      { step: "Resume Screened (AI)", date: "September 06, 2025 11:46", completed: true }
    ],
    screenshots: [],
    transcript: []
  },
  {
    id: "cand-3",
    name: "Hamza Tariq",
    email: "hamza.t@outlook.com",
    phone: "+92 321 7781290",
    location: "Islamabad, Pakistan",
    appliedJobId: "job-3",
    appliedJobTitle: "Django Backend & Machine Learning Engineer",
    company: "DEVSINK",
    experience: "2 years",
    careerLevel: "Mid Level",
    appliedDate: "Sep 07, 2025",
    resumeFileName: "Hamza_Tariq_CV.pdf",
    matchScore: 88,
    recommendation: "Recommended",
    status: "Interview Scheduled",
    overallScore: 0,
    skillsMatched: ["Python", "Django", "PostgreSQL", "Machine Learning", "Docker"],
    skillsMissing: [],
    educationAnalysis: "Master's in Computer Science. Excellent alignment with technical requirements.",
    skillAnalysisText: "Candidate has 2 years of production Python/Django experience and has trained NLP classifiers. Highly recommended.",
    timeline: [
      { step: "Application Submitted", date: "September 07, 2025 09:12", completed: true },
      { step: "Resume Screened (AI)", date: "September 07, 2025 09:15", completed: true },
      { step: "Interview Scheduled", date: "September 08, 2025 10:00", completed: true }
    ],
    screenshots: [],
    transcript: []
  },
  {
    id: "cand-4",
    name: "Ayesha Noor",
    email: "ayesha.noor@gmail.com",
    phone: "+44 7911 123456",
    location: "London, UK",
    appliedJobId: "job-1",
    appliedJobTitle: "Packaging Engineer",
    company: "ERP",
    experience: "1 year",
    careerLevel: "Entry Level",
    appliedDate: "Sep 08, 2025",
    resumeFileName: "Ayesha_Noor_Packaging.pdf",
    matchScore: 82,
    recommendation: "Recommended",
    status: "Interview Scheduled",
    overallScore: 0,
    skillsMatched: ["CAD Modeling", "SolidWorks", "AutoCAD", "Material Science"],
    skillsMissing: ["Stress Testing"],
    educationAnalysis: "BEng in Mechanical & Packaging Engineering from University of London.",
    skillAnalysisText: "Strong portfolio in SolidWorks packaging prototypes and sustainable corrugated designs.",
    timeline: [
      { step: "Application Submitted", date: "September 08, 2025 15:30", completed: true },
      { step: "Resume Screened (AI)", date: "September 08, 2025 15:32", completed: true },
      { step: "Interview Scheduled", date: "September 09, 2025 14:00", completed: true }
    ],
    screenshots: [],
    transcript: []
  }
];
