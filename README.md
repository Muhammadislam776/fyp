<p align="center">
  <img src="frontend/public/brand/logo-full-light.svg" alt="SmartHire logo" width="240" />
</p>
# AI-Powered Automated Recruitment System

**A Comprehensive Software Engineering & AI Solution for Automated Talent Acquisition, Resume Intelligence, and Voice-Driven Technical Interviews**

[![COMSATS University Islamabad](https://img.shields.io/badge/COMSATS_University_Islamabad-Vehari_Campus-003366.svg)](https://vehari.comsats.edu.pk/)
[![Degree](https://img.shields.io/badge/Degree-BS_Computer_Science-green.svg)](#)
[![Python](https://img.shields.io/badge/Backend-Django_5.2_|_DRF-092E20.svg?logo=django)](https://docs.djangoproject.com/)
[![Next.js](https://img.shields.io/badge/Frontend-Next.js_16_|_React_19-black.svg?logo=next.js)](https://nextjs.org/)
[![Database](https://img.shields.io/badge/Database-PostgreSQL-336791.svg?logo=postgresql)](https://www.postgresql.org/)
[![Cloud Storage](https://img.shields.io/badge/Cloud_Storage-Cloudflare_R2-F38020.svg?logo=cloudflare)](https://www.cloudflare.com/products/r2/)
[![AI Engine](https://img.shields.io/badge/AI_Engine-Google_Gemini_3.5_Flash-4285F4.svg?logo=google)](https://ai.google.dev/)
[![Voice Agent](https://img.shields.io/badge/Voice_AI-Retell_AI_|_Web_Speech-6C5CE7.svg)](#)

---

## 🎓 Academic Affiliation & Project Metadata

* **Institution:** Department of Computer Science, COMSATS University Islamabad, Vehari Campus, Pakistan
* **Project Type:** Final Year Project (FYP) — Software Requirements Specification (SRS) & Software Design Document (SDD)
* **Project Title:** AI-Powered Automated Recruitment System
* **Session:** Fall 2023 – 2027
* **Project Team:**
  * **Muhammad Islam** — Registration No: `FA23-BCS-035`
  * **Ahmad Hafeez** — Registration No: `FA23-BCS-016`
* **Project Supervisor:** **Syed Ammar Yasir**, Lecturer, Department of Computer Science

---

## 📋 Table of Contents

1. [Executive Summary](#-executive-summary)
2. [Vision Statement & System Scope](#-vision-statement--system-scope)
3. [System Architecture & Design Methodology](#-system-architecture--design-methodology)
   * [3.1 Design Methodology (SOLID, DRY, Layered)](#31-design-methodology)
   * [3.2 Software Process Model (Agile / Iterative)](#32-software-process-model)
   * [3.3 High-Level System Architecture Diagram](#33-high-level-system-architecture-diagram)
4. [Functional Modules Breakdown (SRS & SDD Aligned)](#-functional-modules-breakdown)
   * [Module 1: Authentication & Access Control (RBAC)](#module-1-authentication--access-management)
   * [Module 2: Job & Candidate Management](#module-2-job-and-candidate-management)
   * [Module 3: Resume Processing & Gemini ATS Screening](#module-3-resume-processing--compatibility-scoring)
   * [Module 4: AI Voice Interview Room (Sophia Vance)](#module-4-ai-voice-interview-management)
   * [Module 5: Interview Evaluation & Cloudflare R2 Sync](#module-5-interview-evaluation-and-cloud-storage)
5. [UML Design Models & Behavioral Workflows](#-uml-design-models--behavioral-workflows)
   * [5.1 Context Diagram](#51-context-diagram)
   * [5.2 Sequence Diagram: End-to-End Recruitment Cycle](#52-sequence-diagram-end-to-end-recruitment-cycle)
   * [5.3 State Transition Diagram: Candidate Application Lifecycle](#53-state-transition-diagram-candidate-application-lifecycle)
   * [5.4 Activity Diagram: AI Video Interview Room](#54-activity-diagram-ai-video-interview-room)
6. [Data Design & Database Architecture](#-data-design--database-architecture)
   * [6.1 Entity-Relationship Diagram (ERD)](#61-entity-relationship-diagram-erd)
   * [6.2 Data Dictionary](#62-data-dictionary)
   * [6.3 Cloudflare R2 Storage Architecture](#63-cloudflare-r2-storage-architecture)
7. [API Specification & Endpoints](#-api-specification--endpoints)
8. [Installation & Deployment Guide](#-installation--deployment-guide)
9. [Requirement Traceability Matrix (RTM)](#-requirement-traceability-matrix-rtm)

---

## 📖 Executive Summary

Recruitment teams expend substantial human capital screening voluminous unorganized resumes, comparing applicant credentials against evolving job descriptions, and scheduling preliminary screening calls. Manual pipelines are inherently vulnerable to human fatigue, inconsistent subjective scoring, and extended hiring latencies.

The **AI-Powered Automated Recruitment System** is an end-to-end cloud-native platform that automates the preliminary hiring lifecycle. When a recruiter creates an opening, applicants submit resumes in PDF, DOCX, or image formats. The system extracts raw text via multi-engine extractors (`pdfplumber`, `python-docx`, Tesseract OCR) and parses credentials into a normalized schema via **Google Gemini 3.5 Flash**. The engine automatically compares the candidate against job qualifications to compute an objective **4-Tier Compatibility Score** (Overall, Skills Match, Experience Match, Education Match).

Shortlisted applicants enter the **AI Video Interview Room** hosted by **Sophia Vance**, an autonomous AI voice recruiter. The interview delivers speech-driven technical questions, monitors live candidate webcam and microphone streams, enforces automatic question progression, transcribes speech-to-text in real time, and securely archives video recordings and transcripts directly to **Cloudflare R2** object storage.

---

## 🎯 Vision Statement & System Scope

### Vision
To empower modern hiring organizations with a fair, standardized, and fully automated recruitment workflow that cuts screening turnaround time from weeks to minutes, while delivering an interactive, voice-driven interview experience for candidates.

### System Scope
* **In-Scope:**
  * Multi-role authentication (Admin, Recruiter, Candidate) with Role-Based Access Control (RBAC).
  * Automated resume text extraction and semantic parsing via Google Gemini 3.5 Flash.
  * Algorithmic 4-Tier compatibility analysis (Overall, Skills, Experience, Education).
  * AI Interview Room featuring Sophia Vance with real-time TTS, STT, webcam stream, and countdown timers.
  * Configurable interview durations (5 minutes = 5 questions; 10 minutes = 10 questions).
  * Automated per-question progression (no manual submit button required; mic permanently unmuted).
  * Anti-retake enforcement (interview locks upon completion).
  * Future interview scheduling with automated "Start Interview" unlock logic.
  * Direct storage of candidate resumes, video chunks, and audio recordings in Cloudflare R2 buckets.
* **Out-of-Scope:**
  * Physical on-premise hardware biometric scanning.
  * Direct integration with legacy ERP systems without REST APIs.

---

## 🏗️ System Architecture & Design Methodology

### 3.1 Design Methodology
The platform follows a **Layered Model-View-Template / Model-View-Controller (MVT/MVC)** architectural pattern adhering to **SOLID** and **DRY** design principles:

1. **Presentation Layer (Frontend):** Next.js 16 (App Router), React 19, TypeScript, and Tailwind CSS.
2. **Application / API Layer (Backend):** Django REST Framework (DRF) exposing stateless RESTful endpoints secured by JWT authentication.
3. **Business Logic & AI Layer:** Modular service layer (`gemini_service.py`, `r2.py`) encapsulating LLM prompts, similarity scoring, and S3-compatible cloud storage SDKs.
4. **Data Persistence Layer:** PostgreSQL 16 relational database for transactional integrity, foreign key cascades, and ACID compliance.
5. **External Cloud Ecosystem:** Google Cloud Gemini API, Cloudflare R2 S3 storage, and Clerk Identity Provider.

### 3.2 Software Process Model
The project was engineered using the **Agile Scrum Methodology** across two-week iterative sprints:
* **Sprint 1:** Architecture setup, PostgreSQL schema, authentication, and job posting CRUD.
* **Sprint 2:** Resume parsing engine (`pdfplumber`/OCR) and Google Gemini ATS compatibility scoring.
* **Sprint 3:** Cloudflare R2 integration for resumes, candidate profile avatars, and presigned URLs.
* **Sprint 4:** AI Interview Room with Retell/WebSpeech TTS, live candidate camera, and real-time STT chat feed.
* **Sprint 5:** Automatic interview progression, anti-retake locks, schedule timer unlocks, and completion dashboards.

### 3.3 High-Level System Architecture Diagram

```mermaid
flowchart TD
    subgraph ClientLayer["🖥️ Presentation Layer (Next.js 16 / React 19)"]
        UI_Recruiter["Recruiter Dashboard<br/>(Job Posting, Candidate Review, ATS Scores)"]
        UI_Candidate["Candidate Portal<br/>(Job Search, Apply, Schedule)"]
        UI_Interview["AI Video Interview Room<br/>(Sophia Vance Voice, Webcam Feed, Live Transcript)"]
    end

    subgraph APILayer["🛡️ API & Security Layer (Django REST Framework)"]
        AUTH_MW["JWT Auth & Role-Based Middleware"]
        API_JOBS["/api/jobs/ (CRUD & Requirements)"]
        API_APPS["/api/applications/ (Apply, Screening, Scoring)"]
        API_INTERVIEW["/api/applications/{id}/interview/ (Session, Answers, Eval)"]
        API_STORAGE["/api/jobs/storage/ (Presigned R2 URLs)"]
    end

    subgraph BusinessLogic["⚙️ Business Logic & AI Services"]
        PARSE_ENG["Multi-Engine Parser<br/>(pdfplumber, python-docx, pytesseract)"]
        GEMINI_ENG["Google Gemini 3.5 Flash Engine<br/>(Resume Parsing, ATS 4-Tier Match, Question Generator)"]
        VOICE_ENG["Retell Voice & Speech Synthesis<br/>(Sophia Vance Autonomous Agent)"]
        R2_SERVICE["Cloudflare R2 Boto3 Service<br/>(Upload, Stream, Presigned URLs)"]
    end

    subgraph DataLayer["💾 Persistence Layer"]
        POSTGRES[("🐘 PostgreSQL Database<br/>(Users, Profiles, Jobs, Applications, Transcripts)")]
        R2_BUCKET[("☁️ Cloudflare R2 Bucket<br/>'ai-interview-recording'<br/>(Resumes, Video Chunks, Avatars)")]
    end

    ClientLayer <==>|HTTPS / JSON REST| APILayer
    APILayer --> BusinessLogic
    BusinessLogic --> POSTGRES
    BusinessLogic --> R2_BUCKET
```

---

## 🧩 Functional Modules Breakdown

### Module 1: Authentication & Access Management
* **Token-Based Authentication:** Employs JWT session verification on all protected endpoints.
* **Role-Based Access Control (RBAC):** Strictly bifurcates permissions across `Admin`, `Recruiter`, and `Candidate`.
* **Profile Management:** Auto-creates linked `RecruiterProfile` or `CandidateProfile` upon user registration.

### Module 2: Job and Candidate Management
* **Job Posting Engine:** Enables recruiters to define title, department, employment type, salary range, technical skills, and interview duration (5 vs. 10 minutes).
* **Application Intake:** Allows candidates to browse active openings and apply with resume attachments.

### Module 3: Resume Processing & Compatibility Scoring
* **Multi-Format Ingestion:** Ingests PDF, DOCX, PNG, and JPG resumes.
* **Gemini 3.5 Flash Parsing:** Extracts candidate name, email, education, experience, and skills into normalized JSON.
* **4-Tier Compatibility Evaluation:**
  1. **Overall Match Score:** Weighted aggregate suitability percentage.
  2. **Skills Match Score:** Exact and semantic alignment with job's technical stack.
  3. **Experience Match Score:** Seniority and domain-specific work history match.
  4. **Education Match Score:** Academic degrees and university qualification match.

### Module 4: AI Voice Interview Management
* **Sophia Vance AI Recruiter:** Autonomous recruiter personality with natural voice synthesis and animated talking soundwaves.
* **Dynamic Questions:** Automatically generates 5 questions for 5-minute interviews or 10 questions for 10-minute interviews based on candidate resume and job criteria.
* **Live Media & Video Stream:** Direct WebRTC webcam capture with automatic binding to `<video ref={videoRef}>`.
* **Automatic Progression:** Eliminates manual next buttons. When AI finishes speaking, candidate microphone automatically activates with a 60-second countdown progress bar.
* **Permanent Live Microphone:** Mic remains unmuted throughout the session to emulate a real interview.
* **Schedule Lock:** If an interview is scheduled in the future, the "Start Interview Now" button remains hidden until the scheduled date/time arrives.

### Module 5: Interview Evaluation and Cloud Storage
* **Cloudflare R2 Integration:** Stores candidate resumes, video response chunks, audio streams, and profile pictures in the `ai-interview-recording` bucket.
* **Anti-Retake Enforcement:** Once submitted, the application transitions to `Interview Completed` and rejects subsequent retake attempts with HTTP 409 Conflict.
* **Interview Results Dashboard:** Displays the finalized score, 4-tier compatibility breakdown, Sophia Vance's recruiter assessment notes, transcript archives, and R2 recording confirmation.

---

## 📊 UML Design Models & Behavioral Workflows

### 5.1 Context Diagram

```mermaid
flowchart LR
    Candidate["👤 Candidate"]
    Recruiter["👔 Recruiter / HR"]
    Admin["🛡️ System Admin"]

    System(("🤖 AI-Powered Automated<br/>Recruitment System"))

    Gemini["☁️ Google Gemini 3.5 Flash"]
    R2["☁️ Cloudflare R2 Storage"]
    Retell["🎙️ Retell AI / Speech API"]

    Candidate -->|Submits Resume, Attends Voice Interview| System
    System -->|Returns ATS Scores, Interview Questions, Results| Candidate

    Recruiter -->|Creates Jobs, Reviews Applications, Evaluates| System
    System -->|Provides Transcripts, Recordings, Candidate Profiles| Recruiter

    Admin -->|System Configuration, User Management| System

    System <-->|Prompt & Resume Text / JSON Extraction & Scoring| Gemini
    System <-->|Secure Media Upload & Presigned Streaming| R2
    System <-->|Voice Synthesis & Audio Transcription| Retell
```

### 5.2 Sequence Diagram: End-to-End Recruitment Cycle

```mermaid
sequenceDiagram
    autonumber
    actor C as Candidate
    actor R as Recruiter
    participant FE as Next.js 16 Frontend
    participant BE as Django REST API
    participant AI as Gemini 3.5 Flash
    participant R2 as Cloudflare R2
    participant DB as PostgreSQL

    R->>FE: Create Job Opening (Title, Skills, 5/10 min duration)
    FE->>BE: POST /api/jobs/
    BE->>DB: INSERT INTO jobs_jobopening
    DB-->>BE: Job Created
    BE-->>FE: HTTP 201 Created

    C->>FE: Submit Application & Upload Resume
    FE->>BE: POST /api/applications/
    BE->>R2: Upload Resume (boto3 -> ai-interview-recording)
    R2-->>BE: Resume Object Key & URL
    BE->>AI: Extract Text & Parse Candidate Profile
    AI-->>BE: Parsed JSON Profile (Skills, Edu, Exp)
    BE->>AI: Evaluate 4-Tier Match Score (Overall, Skills, Exp, Edu)
    AI-->>BE: {overall: 85, skills: 80, exp: 60, edu: 100}
    BE->>DB: INSERT INTO jobs_candidateapplication
    DB-->>BE: Application Saved
    BE-->>FE: Return Application with ATS Breakdown

    C->>FE: Open AI Interview Room
    FE->>BE: GET /api/applications/{id}/interview/session/
    BE->>DB: Query Application & Job
    BE-->>FE: Return Session (5 or 10 Questions, Duration, Status)

    loop Each Question
        FE->>FE: Sophia Vance Speaks Question (TTS)
        FE->>FE: AI End -> Candidate Mic Auto-Starts (60s countdown)
        C->>FE: Speaks Answer (Webcam Live Stream)
        FE->>FE: Live STT Real-Time Transcript in Chat
        FE->>BE: POST /api/applications/{id}/interview/answer/ (Video Blob + Transcript)
        BE->>R2: Stream Video Chunk to R2
        BE->>DB: INSERT INTO jobs_interviewanswer
        FE->>FE: Auto-advance to Next Question
    end

    FE->>BE: POST /api/applications/{id}/interview/ (Finish Session)
    BE->>DB: UPDATE status = 'Interview Completed', overall_score = 86
    BE-->>FE: Interview Finalized & Locked
    FE->>C: Render Dedicated Results & Evaluation Dashboard
```

### 5.3 State Transition Diagram: Candidate Application Lifecycle

```mermaid
stateDiagram-v2
    [*] --> ApplicationSubmitted: Candidate Applies with Resume
    ApplicationSubmitted --> ResumeScreened: Text Extraction & Gemini Parsing
    ResumeScreened --> InterviewScheduled: ATS Match Score >= 60%
    InterviewScheduled --> RoomLocked: Scheduled for Future Time
    RoomLocked --> InterviewInProgress: Scheduled Time Arrives / Unlocked
    InterviewScheduled --> InterviewInProgress: Instant Start Triggered
    InterviewInProgress --> InterviewCompleted: All Questions Answered (Timer Reached)
    InterviewCompleted --> [*]: Results Finalized (Retakes Blocked)
```

### 5.4 Activity Diagram: AI Video Interview Room

```mermaid
flowchart TD
    Start([Candidate Enters Interview Room]) --> CheckStatus{Is Interview Already Completed?}
    CheckStatus -- Yes --> ShowResults[Render Final Results & Evaluation Dashboard<br/>Retakes Blocked]
    CheckStatus -- No --> InitMedia[Initialize Camera & Microphone Stream]
    InitMedia --> BindVideo[Bind stream to HTML5 Video Element]
    BindVideo --> ClickStart[Click 'Start Interview Now']
    ClickStart --> FetchQuestions[Load Dynamic Questions 5 or 10 based on Duration]
    
    FetchQuestions --> SophiaSpeak[Sophia Vance Speaks Current Question]
    SophiaSpeak --> TextToChat[Write Question in Right Chat Window ONLY]
    TextToChat --> ListenEnd{AI Finished Speaking?}
    
    ListenEnd -- Yes --> CandidateTurn[Microphone Unmuted & Live Recording Starts]
    CandidateTurn --> TimerCount[Start 60-Second Question Countdown Bar]
    TimerCount --> SpeechTranscribe[Real-Time Candidate STT into Chat Feed]
    
    SpeechTranscribe --> TimeoutCheck{60s Elapsed or 'Done Speaking' clicked?}
    TimeoutCheck -- Yes --> UploadAnswer[Stop Chunk Recorder & Upload Video/Audio to R2]
    UploadAnswer --> SaveAnswerDB[Store Answer Transcript in PostgreSQL]
    
    SaveAnswerDB --> MoreQCheck{More Questions Remaining?}
    MoreQCheck -- Yes --> NextQ[Increment Question Index]
    NextQ --> SophiaSpeak
    MoreQCheck -- No --> Finalize[POST /interview/ & Set Status = Interview Completed]
    Finalize --> ShowResults
    ShowResults --> End([Interview Finished])
```

---

## 🗄️ Data Design & Database Architecture

### 6.1 Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    User ||--o| CandidateProfile : "1:1 owns"
    User ||--o| RecruiterProfile : "1:1 owns"
    User ||--o{ JobOpening : "1:N creates"
    User ||--o{ CandidateApplication : "1:N submits"
    JobOpening ||--o{ CandidateApplication : "1:N receives"
    CandidateApplication ||--o{ InterviewAnswer : "1:N contains"

    User {
        int id PK
        string email UK
        string full_name
        string role
        string recruiter_status
        boolean is_active
        datetime date_joined
    }

    CandidateProfile {
        int id PK
        int user_id FK
        string phone
        string location
        string education
        text skills
        text experience
        string avatar_r2_key
        string avatar_url
    }

    RecruiterProfile {
        int id PK
        int user_id FK
        string company_name
        string designation
        string company_website
        string avatar_r2_key
    }

    JobOpening {
        string id PK
        string title
        string company
        string department
        string employment_type
        string work_mode
        string experience
        string interview_duration
        text description
        json technical_skills
        json required_qualifications
        int created_by_id FK
        datetime created_at
    }

    CandidateApplication {
        string id PK
        int candidate_id FK
        string job_id FK
        string name
        string email
        string phone
        string status
        int match_score
        int skills_match_score
        int experience_match_score
        int education_match_score
        int overall_score
        datetime scheduled_interview_at
        text ai_feedback
        string resume_r2_key
        string resume_r2_url
        json timeline
        json transcript
        datetime created_at
    }

    InterviewAnswer {
        int id PK
        string application_id FK
        string question_id
        text transcript
        string recording_object_key
        string recording_content_type
        bigint recording_size
        string upload_status
        datetime created_at
    }
```

### 6.2 Data Dictionary

#### Table 1: `accounts_user`
| Column Name | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | BigInt | Primary Key, Auto-increment | Unique user identity |
| `email` | VarChar(254) | Unique, Not Null | Official login email address |
| `full_name` | VarChar(150) | Nullable | Full name of recruiter or candidate |
| `role` | VarChar(20) | `admin`, `recruiter`, `candidate` | System role for access control |
| `recruiter_status` | VarChar(20) | `none`, `pending`, `approved` | Approval state for recruiters |

#### Table 2: `jobs_jobopening`
| Column Name | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | VarChar(64) | Primary Key (`job-xxxxxxxx`) | Unique identifier for job opening |
| `title` | VarChar(200) | Not Null | Designation title |
| `company` | VarChar(150) | Not Null | Sponsoring company name |
| `interview_duration`| VarChar(50) | Default: `"5 minutes"` | Dictates interview duration & question count |
| `technical_skills` | JSONB | Default: `[]` | Required technical toolstack |

#### Table 3: `jobs_candidateapplication`
| Column Name | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | VarChar(64) | Primary Key (`cand-xxxxxxxx`) | Application reference |
| `job_id` | VarChar(64) | Foreign Key -> `JobOpening.id` | Target job reference |
| `candidate_id` | BigInt | Foreign Key -> `User.id` | Applicant user reference |
| `status` | VarChar(50) | Default: `"Application Submitted"` | Stage in recruitment pipeline |
| `match_score` | Integer | Range: 0–100 | Gemini ATS Overall Compatibility Score |
| `skills_match_score`| Integer | Range: 0–100 | Gemini Technical Skills Alignment Score |
| `experience_match_score`| Integer | Range: 0–100 | Gemini Experience Compatibility Score |
| `education_match_score` | Integer | Range: 0–100 | Gemini Academic Qualifications Score |
| `overall_score` | Integer | Range: 0–100 | Final evaluated interview performance |
| `scheduled_interview_at`| DateTime | Nullable | Date & time for scheduled interview |
| `resume_r2_key` | VarChar(500) | Blank allowed | Cloudflare R2 object path for resume |
| `transcript` | JSONB | Default: `[]` | Real-time chat dialogue history |

#### Table 4: `jobs_interviewanswer`
| Column Name | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | BigInt | Primary Key, Auto-increment | Answer record identity |
| `application_id` | VarChar(64) | Foreign Key -> `CandidateApplication.id` | Associated application |
| `question_id` | VarChar(150) | Not Null | Question identifier |
| `transcript` | Text | Blank allowed | Speech-to-text response string |
| `recording_object_key`| VarChar(500)| Blank allowed | Cloudflare R2 object key for video blob |
| `recording_size`| BigInt | Nullable | File size in bytes |
| `upload_status` | VarChar(20) | `pending`, `uploaded`, `failed` | Cloudflare R2 upload verification |

### 6.3 Cloudflare R2 Storage Architecture
All binary assets are stored in Cloudflare R2 bucket `ai-interview-recording`:
* **Resumes:** `resumes/{application_id}_{safe_filename}`
* **Video/Audio Chunks:** `interviews/{application_id}/cand_video_{question_id}.webm`
* **Profile Avatars:** `avatars/{user_id}_{safe_filename}`
* **Secure Access:** Presigned URLs generated on demand with strict 3600-second TTL via `generate_presigned_url(object_key)`.

---

## 🔌 API Specification & Endpoints

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register/` | Public | Register new candidate or recruiter |
| `POST` | `/api/auth/login/` | Public | Authenticate user & return JWT tokens |
| `GET` | `/api/auth/profile/` | Authenticated | Retrieve current user profile |
| `POST` | `/api/auth/profile/avatar/` | Authenticated | Upload profile avatar to Cloudflare R2 |
| `GET` | `/api/jobs/` | Public | List active job openings |
| `POST` | `/api/jobs/` | Recruiter | Create a new job opening |
| `GET` | `/api/applications/` | Recruiter/Cand | List candidate applications |
| `POST` | `/api/applications/` | Candidate | Submit job application with resume |
| `GET` | `/api/applications/{id}/` | Recruiter/Cand | Retrieve application details & ATS scores |
| `POST` | `/api/applications/{id}/schedule-interview/` | Candidate | Schedule interview date/time |
| `GET` | `/api/applications/{id}/interview/session/` | Candidate | Start/fetch interview room session |
| `POST` | `/api/applications/{id}/interview/answer/` | Candidate | Upload question video chunk to Cloudflare R2 |
| `POST` | `/api/applications/{id}/interview/` | Candidate | Finalize interview & compute overall score |
| `GET` | `/api/jobs/storage/secure-url/?key={key}` | Authenticated | Generate presigned Cloudflare R2 stream URL |

---

## 💻 Installation & Deployment Guide

### Prerequisites
* **Python:** 3.11+
* **Node.js:** 20.x or 22.x LTS
* **PostgreSQL:** 15+ running on port 5432
* **Cloudflare R2 Account:** Active bucket `ai-interview-recording`
* **Google Gemini API Key:** Gemini 3.5 Flash enabled

### Step 1: Backend Setup
```bash
# 1. Navigate to backend directory
cd F:\fyp\backend

# 2. Activate virtual environment
.\venv\Scripts\Activate.ps1

# 3. Install dependencies
pip install -r requirements.txt

# 4. Create .env using backend/.env.example and set your credentials

# 5. Apply migrations
python manage.py migrate

# 6. Seed demo jobs and users
python seed_data.py

# 7. Start Django development server
python manage.py runserver 127.0.0.1:8000
```

### Deploy the backend to Render

The root `render.yaml` configures the backend service to use `backend` as its root,
install `backend/requirements.txt`, and launch Daphne with Render's assigned port.
For an existing Render service, set the Root Directory to `backend`, the Build
Command to `pip install -r requirements.txt`, and the Start Command to
`python -m daphne -b 0.0.0.0 -p $PORT config.asgi:application` (or sync the service
from the Blueprint).

Add the backend's required environment variables in Render's Environment settings.
At minimum, configure `DATABASE_URL` and a strong `DJANGO_SECRET_KEY`; configure
the AI and storage keys used by your enabled features as needed. Do not commit
`backend/.env` or paste credentials into documentation.

### Step 2: Frontend Setup
```bash
# 1. Navigate to frontend directory
cd F:\fyp\frontend

# 2. Install Node dependencies
npm install

# 3. Verify .env.local
# NEXT_PUBLIC_API_URL=http://127.0.0.1:8000

# 4. Start Next.js development server
npm run dev
```
Open **`http://localhost:3000`** in Google Chrome or Microsoft Edge with webcam and microphone permissions enabled.

---

## 🎯 Requirement Traceability Matrix (RTM)

| Business Objective | SRS Use Case | SRS Functional Req | Implementation Entity | SDD Section |
| :--- | :--- | :--- | :--- | :--- |
| **BO-1: User & Job Management** | UC-1.1, UC-2.1 | FR-1.1, FR-2.1, FR-2.2 | `User`, `JobOpening`, `accounts/views.py` | Section 1.5.1.1, 1.9.1 |
| **BO-2: Resume Ingestion** | UC-2.2, UC-3.1 | FR-2.3, FR-3.1, FR-3.2 | `jobs/gemini_service.py`, `pdfplumber` | Section 1.5.1.2, 1.6.1 |
| **BO-3: ATS Compatibility Scoring** | UC-3.2, UC-3.3 | FR-3.3, FR-3.4, FR-3.6 | `CandidateApplication` (4-Tier Score) | Section 1.4, 1.9.2 |
| **BO-4: AI Voice Interview Room** | UC-4.1, UC-4.2 | FR-4.1, FR-4.2, FR-4.4 | `InterviewRoomPage` (Sophia Vance) | Section 1.5.1.3, 1.5.3 |
| **BO-5: Cloud Storage & Evaluation** | UC-4.3, UC-5.1 | FR-4.6, FR-5.1, FR-5.2 | `InterviewAnswer`, `jobs/r2.py` | Section 1.7.2, 1.9.4 |

---

## 📄 License & Academic Integrity

Developed for academic fulfillment of the Bachelor of Science in Computer Science / Software Engineering degree at **COMSATS University Islamabad, Vehari Campus**. All rights reserved © 2026.


## Location seed data (countries and cities)

- **Dataset**: Exported from [country-state-city](https://www.npmjs.com/package/country-state-city) (**GPL-3.0** license) into `backend/seeds/countries.json` (250 countries) and `backend/seeds/cities.json` (148,038 cities) for offline seeding.
- **Run migrations and seed (idempotent):**

```powershell
cd backend
..\.venv\Scripts\python.exe manage.py migrate
..\.venv\Scripts\python.exe manage.py seed_locations
```

Or via npm from `frontend/`:

```powershell
cd frontend
npm run seed:locations
```

---

## 🔐 Role-Based Access Control (Permissions Matrix)

All API endpoints default to **deny** (`rest_framework.permissions.IsAuthenticated`). Unauthenticated requests receive `401 Unauthorized`; authenticated users without the required role or resource ownership receive `403 Forbidden`.

| Resource / Endpoint | Unauthenticated | Candidate | Recruiter (Pending) | Recruiter (Approved) | Admin |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Public Job Listings (`GET /api/jobs/`) | ✅ Read | ✅ Read | ✅ Read | ✅ Read | ✅ Read |
| Create Job (`POST /api/jobs/`) | ❌ 401 | ❌ 403 | ❌ 403 | ✅ Own Jobs | ✅ |
| Edit / Delete Job (`PATCH/DELETE /api/jobs/<id>/`) | ❌ 401 | ❌ 403 | ❌ 403 | ✅ Own Jobs Only (403 others) | ✅ |
| Apply to Job (`POST /api/applications/`) | ❌ 401 | ✅ | ❌ 403 | ❌ 403 | ❌ 403 |
| View Applications (`GET /api/applications/`) | ❌ 401 | ✅ Own Only | ❌ 403 | ✅ Own Job Applicants Only | ✅ |
| Application Detail (`GET /api/applications/<id>/`) | ❌ 401 | ✅ Own Only | ❌ 403 | ❌ 403 | ❌ 403 |
| AI Interview Start / Save / End (`/api/interviews/*`) | ❌ 401 | ✅ Own Eligible Only | ❌ 403 | ❌ 403 | ❌ 403 |
| Approve / Decline Interview (`/api/applications/<id>/approve|decline/`) | ❌ 401 | ❌ 403 | ❌ 403 | ✅ Own Job Applicants Only | ❌ 403 |
| Recruiter Analytics (`GET /api/recruiter/analytics/`) | ❌ 401 | ❌ 403 | ❌ 403 | ✅ Own Jobs & Applicants | ❌ 403 |
| Secure Document Presigned URL (`GET /api/documents/presign/`) | ❌ 401 | ✅ Own Docs Only | ❌ 403 | ✅ Own Job Docs Only | ✅ All |
| Admin Governance (`/api/admin/*`) | ❌ 401 | ❌ 403 | ❌ 403 | ❌ 403 | ✅ All |

---

## 💾 Automated Backups & Restore Procedure

Daily compressed backups (`smarthire-backup-YYYYMMDD-HHMMSS.tar.gz`) include the database dump (`database.sql` via `pg_dump`, or `database.json` fallback) and uploaded files (`resumes/`, `backend/interviews/`, `backend/media/`), retaining **7 daily** and **4 weekly** archives locally and in Cloudflare R2 (`backups/daily/` and `backups/weekly/`).

### Create a Backup Manually
```powershell
cd backend
.\venv\Scripts\python.exe manage.py backup_platform
```
Use `--weekly` to also copy into the weekly tier, or `--skip-upload` for local-only testing.

### Automated Daily Schedule
- **GitHub Actions:** `.github/workflows/daily-backup.yml` runs daily at `02:00 UTC`.
- **Windows Task Scheduler (local/on-prem):** Schedule daily execution of `f:\fyp\backend\venv\Scripts\python.exe f:\fyp\backend\manage.py backup_platform`.

### Restore from a Backup Archive (Tested)
1. **Verify archive integrity first (dry-run, no mutations):**
   ```powershell
   cd backend
   .\venv\Scripts\python.exe manage.py restore_platform backups\daily\smarthire-backup-YYYYMMDD-HHMMSS.tar.gz --dry-run
   ```
2. **Run full restore (database + uploaded files):**
   ```powershell
   cd backend
   .\venv\Scripts\python.exe manage.py restore_platform backups\daily\smarthire-backup-YYYYMMDD-HHMMSS.tar.gz
   ```
   *(If restoring from Cloudflare R2, download the `.tar.gz` archive from `backups/daily/` or `backups/weekly/` first, then run the command above.)*
