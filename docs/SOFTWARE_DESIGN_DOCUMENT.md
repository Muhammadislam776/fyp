# SOFTWARE DESIGN DOCUMENT (SDD)
## AI-Powered Automated Recruitment System

**Degree:** Bachelor of Science in Computer Science / Software Engineering  
**Department:** Department of Computer Science  
**Institution:** COMSATS University Islamabad, Vehari Campus, Pakistan  
**Session:** Fall 2023 – 2027  

**Submitted By:**
* **Muhammad Islam** (Registration Number: `FA23-BCS-035`)
* **Ahmad Hafeez** (Registration Number: `FA23-BCS-016`)

**Project Supervisor:**
* **Syed Ammar Yasir**, Lecturer, Department of Computer Science

---

## Executive Summary

Recruitment teams expend substantial human effort manually reviewing resumes, mapping applicant skill sets against job descriptions, and conducting initial screening interviews. These traditional practices are inherently slow, error-prone, subjective, and labor-intensive when handling large candidate pools.

The **AI-Powered Automated Recruitment System** is an end-to-end software platform designed to automate the initial phases of talent acquisition through artificial intelligence, natural language processing, and autonomous conversational agents. The system allows recruiters to post job requisitions with specific technical criteria and interview durations (5 minutes or 10 minutes). Candidates apply by uploading resumes in PDF, DOCX, or image formats. The system uses multi-format document parsers (`pdfplumber`, `python-docx`, Tesseract OCR) combined with **Google Gemini 3.5 Flash** to extract resume text, synthesize a structured profile, and calculate an objective **4-Tier Compatibility Score** (Overall Score, Skills Match, Experience Match, and Education Match).

Candidates who meet initial criteria proceed to an automated **AI Video Interview Room** hosted by **Sophia Vance**, an autonomous AI voice recruiter. The interview system conducts a real-time voice interview with live speech synthesis (TTS) and speech-to-text (STT), captures candidate video via WebRTC, manages automatic question progression with per-question countdown timers, permanently unmuted microphone streams, and prevents retakes. Audio and video recordings, candidate resumes, and profile pictures are securely streamed and stored in **Cloudflare R2** object storage.

The backend is developed using **Django 5.2** and **Django REST Framework (DRF)** with **PostgreSQL 16** as the relational database. Authentication and role-based access control are enforced via JWT tokens. The frontend is built with **Next.js 16 (App Router)**, **React 19**, and **Tailwind CSS**.

---

## Table of Abbreviations

| Abbreviation | Full Form |
| :--- | :--- |
| **SRS** | Software Requirements Specification |
| **SDD** | Software Design Document |
| **AI** | Artificial Intelligence |
| **LLM** | Large Language Model |
| **ATS** | Applicant Tracking System |
| **API** | Application Programming Interface |
| **REST** | Representational State Transfer |
| **DRF** | Django REST Framework |
| **JWT** | JSON Web Token |
| **JSON** | JavaScript Object Notation |
| **RBAC** | Role-Based Access Control |
| **TTS** | Text-to-Speech |
| **STT** | Speech-to-Text |
| **OCR** | Optical Character Recognition |
| **ERD** | Entity Relationship Diagram |
| **DFD** | Data Flow Diagram |
| **UML** | Unified Modeling Language |
| **R2** | Cloudflare R2 Object Storage (S3-Compatible) |
| **RTM** | Requirement Traceability Matrix |

---

# CHAPTER 4: SOFTWARE DESIGN

## 4.1 Introduction to Software Design
This chapter presents the comprehensive software design of the **AI-Powered Automated Recruitment System**. It translates the business and functional requirements specified in Chapter 3 (SRS) into structured architectural, behavioral, and data models. The primary objective is to establish an authoritative technical blueprint for system implementation, ensuring modularity, loose coupling, maintainability, scalability, and security across all layers.

The design encompasses high-level architectural patterns, Unified Modeling Language (UML) models (Activity Diagrams, Class Diagram, Sequence Diagrams, State Transition Diagrams), Data Flow Diagrams (Level 1 and Level 2), and relational database schemas with detailed data dictionaries.

---

## 4.2 Design Methodology and Software Process Model

### 4.2.1 Design Methodology
The system adopts an **Object-Oriented Design (OOD)** and **Layered Client-Server Architecture** adhering to the **Model-View-Template / Model-View-Controller (MVT/MVC)** architectural style. 

The rationale for this selection includes:
1. **Separation of Concerns:** Clear demarcation between presentation logic (Next.js 16), API dispatching/routing (Django REST Framework), business logic/AI synthesis (`gemini_service.py`, `r2.py`), and persistence (PostgreSQL & Cloudflare R2).
2. **SOLID Principles:**
   * *Single Responsibility Principle (SRP):* Each module and class has one clear responsibility (e.g., `GeminiService` handles LLM inferences exclusively; `R2Client` encapsulates object uploads).
   * *Open/Closed Principle (OCP):* Cloud storage and voice agent interfaces can accommodate new storage backends (AWS S3, MinIO) without modifying the view controllers.
   * *Liskov Substitution Principle (LSP):* Custom user models extend Django's `AbstractUser` without breaking standard Django ORM authentication behavior.
   * *Interface Segregation Principle (ISP):* Granular REST API serializers expose only the attributes required by respective candidate and recruiter views.
   * *Dependency Inversion Principle (DIP):* High-level interview orchestration controllers depend on service abstractions rather than raw HTTP clients.
3. **DRY (Don't Repeat Yourself):** Reusable serialization utilities, presigned URL generators, and centralized authentication middlewares prevent duplication.

### 4.2.2 Software Process Model
The project followed an **Agile Scrum Framework** organized into two-week development iterations:
* **Sprint 1 (Architecture & Authentication):** Initialized Django and Next.js repositories, PostgreSQL database setup, custom `User` model with RBAC (`admin`, `recruiter`, `candidate`), and JWT authentication.
* **Sprint 2 (Job & Resume Ingestion):** Implemented `JobOpening` CRUD, resume upload endpoints with multi-format text extractors (`pdfplumber`, `python-docx`, Tesseract OCR), and initial Gemini parser.
* **Sprint 3 (ATS Compatibility Engine):** Integrated Google Gemini 3.5 Flash for semantic parsing and algorithmic 4-tier match scoring (Overall, Skills, Experience, Education).
* **Sprint 4 (Cloudflare R2 Integration):** Replaced local file storage with Cloudflare R2 bucket `ai-interview-recording` for resumes, candidate avatars, and presigned streaming URLs.
* **Sprint 5 (AI Video Interview Room):** Built Sophia Vance autonomous AI recruiter, WebRTC candidate camera binding, real-time STT chat feed, auto-progression countdowns, and schedule unlock mechanisms.
* **Sprint 6 (Testing & Finalization):** Integration testing, anti-retake locks, dedicated results dashboard, and system documentation.

---

## 4.3 System Overview

The system operates across three primary actors: **Recruiter**, **Candidate**, and **Administrator**, interacting with three external cloud ecosystems: **Google Gemini API**, **Cloudflare R2 Storage**, and **Retell AI / Web Speech API**.

### Figure 4.1: System Context Diagram

```mermaid
flowchart TD
    subgraph External_Actors["External Actors"]
        Recruiter["👔 Recruiter / HR Specialist"]
        Candidate["👤 Job Candidate"]
        Admin["🛡️ System Administrator"]
    end

    subgraph Core_System["System Boundary: AI-Powered Automated Recruitment System"]
        SystemCore["🤖 Automated Recruitment Platform<br/>(Django REST Backend + Next.js Frontend)"]
    end

    subgraph External_Cloud_Services["External Cloud & AI Services"]
        GeminiAPI["☁️ Google Gemini 3.5 Flash<br/>(Resume Parsing, ATS Scoring, Question Gen)"]
        R2Storage["☁️ Cloudflare R2 Object Store<br/>(ai-interview-recording)"]
        VoiceAgent["🎙️ Retell AI / Web Speech Voice Engine<br/>(Speech Synthesis & STT)"]
    end

    Recruiter -->|Post Jobs, Review Applicants, Inspect Results| SystemCore
    Candidate -->|Search Jobs, Submit Resume, Take AI Interview| SystemCore
    Admin -->|System Configuration, User Management| SystemCore

    SystemCore <-->|Prompts & Extracted Text / Structured JSON| GeminiAPI
    SystemCore <-->|Binary Streaming (Resumes, Video Chunks, Avatars)| R2Storage
    SystemCore <-->|Voice Prompts & Real-Time Audio Transcription| VoiceAgent
```

---

## 4.4 Architectural Design

The system employs a 5-tier layered architecture ensuring decoupling between user interfaces, API routing, business computation, relational persistence, and cloud storage.

### Figure 4.2: Layered System Architecture

```mermaid
flowchart TD
    subgraph Presentation_Layer["1. Presentation Layer (Next.js 16 / React 19)"]
        RecruiterUI["Recruiter Dashboard<br/>(Job Posting, ATS Tables, Review)"]
        CandidateUI["Candidate Portal<br/>(Job Listing, Detail & Apply, Applications)"]
        InterviewRoomUI["AI Interview Room<br/>(Sophia Vance, Camera Stream, Live Transcript)"]
    end

    subgraph API_Layer["2. API & Security Layer (Django REST Framework)"]
        JWTMiddleware["JWT Authentication & RBAC Filter"]
        JobRouter["/api/jobs/ (Job Endpoints)"]
        AppRouter["/api/applications/ (Application Endpoints)"]
        InterviewRouter["/api/applications/{id}/interview/ (Session & Answer Endpoints)"]
        StorageRouter["/api/jobs/storage/ (Presigned R2 URL Endpoints)"]
    end

    subgraph Business_Layer["3. Business Logic & AI Services Layer"]
        ExtractorService["Multi-Format Text Extractor<br/>(pdfplumber, docx, pytesseract)"]
        GeminiService["Google Gemini 3.5 Flash Engine<br/>(Resume Parsing, 4-Tier Match Score, Question Generator)"]
        InterviewManager["Interview Orchestration Manager<br/>(5/10 min duration, auto-progression, retake lock)"]
        R2ClientService["Cloudflare R2 Boto3 Service<br/>(Secure Uploads, Presigned URLs)"]
    end

    subgraph Database_Layer["4. Relational Database Layer"]
        PostgresDB[("🐘 PostgreSQL 16 Database<br/>• User Accounts & Profiles<br/>• Job Openings & Qualifications<br/>• Applications & ATS Scores<br/>• Interview Transcripts & Answers")]
    end

    subgraph Storage_Layer["5. Cloud Object Storage Layer"]
        CloudflareBucket[("☁️ Cloudflare R2 Bucket: 'ai-interview-recording'<br/>• Candidate Resumes (PDF/DOCX)<br/>• Video Chunks (.webm)<br/>• Audio Recordings<br/>• Profile Avatars")]
    end

    Presentation_Layer <==>|JSON over HTTPS| API_Layer
    API_Layer --> Business_Layer
    Business_Layer --> Database_Layer
    Business_Layer --> Storage_Layer
```

---

## 4.5 Design Models

### 4.5.1 Activity Diagrams

#### 4.5.1.1 Activity Diagram – User Management & Authentication (Module 1)
Illustrates registration, role assignment, login credential verification, and JWT issuance.

```mermaid
flowchart TD
    A([User Initiates Login / Register]) --> B{Existing User?}
    B -- No --> C[Enter Full Name, Email, Password, Role]
    C --> D[Submit Registration Request]
    D --> E{Validation Successful?}
    E -- No --> F[Display Validation Error]
    E -- Yes --> G[Hash Password & Create User Record]
    G --> H[Create Linked Candidate/Recruiter Profile]
    H --> I[Issue JWT Access & Refresh Tokens]
    
    B -- Yes --> J[Enter Email and Password]
    J --> K[Submit to /api/auth/login/]
    K --> L{Credentials Match?}
    L -- No --> M[Return 401 Unauthorized Error]
    L -- Yes --> N{Account Active?}
    N -- No --> O[Return Account Inactive Error]
    N -- Yes --> I
    I --> P([Redirect to Role-Specific Dashboard])
```

#### 4.5.1.2 Activity Diagram – Job & Candidate Resume Screening (Modules 2 & 3)
Illustrates recruiter job creation, candidate resume submission, text extraction, Gemini parsing, and 4-tier match score calculation.

```mermaid
flowchart TD
    Start([Candidate Selects Job Opening]) --> Apply[Click 'Apply Now' & Attach Resume]
    Apply --> CheckFormat{Format Supported?<br/>PDF, DOCX, PNG, JPG}
    CheckFormat -- No --> RejectFormat[Return Error: Unsupported File Type]
    CheckFormat -- Yes --> UploadR2[Upload Resume File to Cloudflare R2 Bucket]
    
    UploadR2 --> TextExtract[Extract Raw Text via pdfplumber / python-docx / OCR]
    TextExtract --> GeminiParse[Send Raw Text to Google Gemini 3.5 Flash]
    GeminiParse --> StructProfile[Gemini Synthesizes Normalized Candidate Profile]
    
    StructProfile --> GeminiMatch[Evaluate 4-Tier ATS Compatibility against Job Description]
    GeminiMatch --> Scores[Compute Overall (0-100%), Skills (0-100%), Experience (0-100%), Education (0-100%)]
    Scores --> SaveApp[Store CandidateApplication Record in PostgreSQL]
    
    SaveApp --> ScoreCheck{Overall Match >= 60%?}
    ScoreCheck -- Yes --> SetSched[Status: 'Interview Scheduled' & Generate 5/10 Questions]
    ScoreCheck -- No --> SetReview[Status: 'Application Submitted' / Under Review]
    SetSched --> End([Candidate Receives Application Confirmation & Timeline])
    SetReview --> End
```

#### 4.5.1.3 Activity Diagram – AI Video Interview Room (Modules 4 & 5)
Illustrates candidate interview initialization, live camera binding, automatic question progression, speech recognition, Cloudflare R2 answer chunk upload, anti-retake lock, and results rendering.

```mermaid
flowchart TD
    Start([Candidate Opens Interview Room]) --> CheckCompleted{Is Application Status<br/>'Interview Completed'?}
    CheckCompleted -- Yes --> RenderDashboard[Render Final Results & Compatibility Breakdown<br/>Retakes Blocked]
    CheckCompleted -- No --> CheckSchedule{Scheduled in Future?}
    CheckSchedule -- Yes --> LockRoom[Hide 'Start Interview Now' Button<br/>Show Scheduled Date Banner]
    
    CheckSchedule -- No --> InitMedia[Initialize Camera & Microphone Permissions]
    InitMedia --> MountVideo[Bind WebRTC MediaStream to video ref]
    MountVideo --> ClickStart[Candidate Clicks 'Start Interview Now']
    
    ClickStart --> LoadQ[Fetch Dynamic Questions: 5 for 5-min, 10 for 10-min]
    LoadQ --> AskQ[Sophia Vance Speaks Question via TTS Voice Engine]
    AskQ --> WriteChat[Display Question in Right Live Chat Feed ONLY]
    
    WriteChat --> SpeakEnd{Sophia Voice Finished?}
    SpeakEnd -- Yes --> CandidateTurn[Microphone Unmuted & Live Recording Starts]
    CandidateTurn --> TimerBar[Start 60-Second Question Answering Countdown Bar]
    CandidateTurn --> LiveSTT[Stream Candidate Speech-to-Text into Chat]
    
    LiveSTT --> AdvCheck{60s Elapsed OR<br/>'Done Speaking' Clicked?}
    AdvCheck -- Yes --> StopRec[Stop MediaRecorder Video Blob Chunk]
    StopRec --> UploadChunk[POST to /api/applications/{id}/interview/answer/<br/>Upload Chunk to Cloudflare R2]
    UploadChunk --> SaveAnswer[Save Transcript & R2 Object Key in PostgreSQL]
    
    SaveAnswer --> MoreQ{More Questions Remaining?}
    MoreQ -- Yes --> NextIdx[Increment Question Index] --> AskQ
    MoreQ -- No --> Finalize[POST /api/applications/{id}/interview/<br/>Set Status = 'Interview Completed']
    Finalize --> RenderDashboard
    RenderDashboard --> End([Interview Finished])
```

---

### 4.5.2 Class Diagram

The class diagram captures the static structure, domain entities, attributes, methods, and relationships of the system.

### Figure 4.3: System Class Diagram

```mermaid
classDiagram
    class User {
        +BigInt id
        +String email
        +String full_name
        +String role
        +String recruiter_status
        +Boolean is_active
        +DateTime date_joined
        +save()
        +get_full_name()
    }

    class CandidateProfile {
        +BigInt id
        +String phone
        +String location
        +String education
        +Text skills
        +Text experience
        +String avatar_r2_key
        +String avatar_url
        +save()
    }

    class RecruiterProfile {
        +BigInt id
        +String company_name
        +String designation
        +String company_website
        +String contact_number
        +String avatar_r2_key
        +String avatar_url
        +save()
    }

    class JobOpening {
        +String id
        +String company
        +String title
        +String location
        +String department
        +String employment_type
        +String work_mode
        +String experience
        +String salary_range
        +String interview_duration
        +Text description
        +JSON technical_skills
        +JSON required_qualifications
        +save()
    }

    class CandidateApplication {
        +String id
        +String name
        +String email
        +String status
        +Integer match_score
        +Integer skills_match_score
        +Integer experience_match_score
        +Integer education_match_score
        +Integer overall_score
        +DateTime scheduled_interview_at
        +Text ai_feedback
        +String resume_r2_key
        +String resume_r2_url
        +JSON timeline
        +JSON transcript
        +save()
    }

    class InterviewAnswer {
        +BigInt id
        +String question_id
        +Text transcript
        +String recording_object_key
        +String recording_content_type
        +BigInt recording_size
        +String upload_status
        +save()
    }

    class GeminiService {
        +parse_resume(file_bytes, ext) JSON
        +calculate_compatibility(resume_data, job_data) JSON
        +generate_questions(job_data, candidate_data, count) List
        +evaluate_interview(transcript, job_data) JSON
    }

    class CloudflareR2Service {
        +upload_file(file, path) Dict
        +upload_recording(app_id, q_id, file) Dict
        +generate_presigned_url(key, ttl) String
        +delete_file(key) Boolean
    }

    User "1" <--> "1" CandidateProfile : owns
    User "1" <--> "1" RecruiterProfile : owns
    User "1" --> "0..*" JobOpening : creates
    User "1" --> "0..*" CandidateApplication : submits
    JobOpening "1" --> "0..*" CandidateApplication : receives
    CandidateApplication "1" --> "0..*" InterviewAnswer : contains
    CandidateApplication ..> GeminiService : uses
    CandidateApplication ..> CloudflareR2Service : uses
    InterviewAnswer ..> CloudflareR2Service : stores chunk
```

---

### 4.5.3 Sequence Diagrams

#### 4.5.3.1 Sequence Diagram – User Login (UC-1.1)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Frontend as Next.js 16 Client
    participant Controller as AuthController (/api/auth/login/)
    participant UserDAO as User Model (PostgreSQL)
    participant JWTService as SimpleJWT Token Engine

    User->>Frontend: Enter Email and Password
    Frontend->>Controller: POST /api/auth/login/ {email, password}
    Controller->>UserDAO: User.objects.get(email=email)
    UserDAO-->>Controller: User Record Found
    Controller->>Controller: check_password(password, user.password_hash)
    
    alt Password Invalid
        Controller-->>Frontend: HTTP 401 Unauthorized {detail: "Invalid credentials"}
        Frontend-->>User: Display Error Alert
    else Password Valid
        Controller->>JWTService: generate_tokens_for_user(user)
        JWTService-->>Controller: {access_token, refresh_token}
        Controller-->>Frontend: HTTP 200 OK {tokens, user: {email, role, full_name}}
        Frontend->>Frontend: Store tokens in local storage / secure cookies
        Frontend-->>User: Redirect to Role Dashboard
    end
```

#### 4.5.3.2 Sequence Diagram – Core Recruitment Operation (Resume Screening & AI Voice Interview)

```mermaid
sequenceDiagram
    autonumber
    actor Candidate
    participant UI as Next.js Interview Room
    participant API as Django REST API
    participant Gemini as Google Gemini 3.5 Flash
    participant R2 as Cloudflare R2 Bucket
    participant DB as PostgreSQL 16

    Candidate->>UI: Submit Application with Resume File
    UI->>API: POST /api/applications/
    API->>R2: upload_resume(resume_file)
    R2-->>API: {key: "resumes/cand_123.pdf", url: "https://r2..."}
    API->>Gemini: parse_resume(extracted_text)
    Gemini-->>API: {skills: [...], education: "BS", experience: "2 Years"}
    API->>Gemini: calculate_compatibility(candidate_profile, job_requirements)
    Gemini-->>API: {matchScore: 85, skillsMatch: 80, expMatch: 60, eduMatch: 100}
    API->>DB: INSERT INTO jobs_candidateapplication
    DB-->>API: Application Stored (Status: 'Interview Scheduled')
    API-->>UI: Return Application Details

    Candidate->>UI: Open AI Interview Room
    UI->>API: GET /api/applications/{id}/interview/session/
    API->>DB: Fetch Application and Job (Interview Duration: 5 mins)
    API-->>UI: Return Session (5 Questions, 300s total, 60s per Q)

    loop For each Question (1 to 5)
        UI->>UI: Sophia Vance Speaks Question via TTS
        UI->>UI: Question Appears in Right Chat ONLY
        UI->>UI: Speech Ends -> Candidate Mic Activates & 60s Countdown Starts
        Candidate->>UI: Speaks Verbal Answer (Live Webcam Active)
        UI->>UI: Speech Recognition streams transcript to chat
        UI->>API: POST /api/applications/{id}/interview/answer/ (Video Blob + Transcript)
        API->>R2: Stream Video Chunk to Cloudflare R2
        R2-->>API: Stored Key: interviews/{id}/cand_video_q1.webm
        API->>DB: INSERT INTO jobs_interviewanswer
        DB-->>API: Stored
        UI->>UI: Auto-advance to next question
    end

    UI->>API: POST /api/applications/{id}/interview/ (Finish Session)
    API->>DB: UPDATE CandidateApplication SET status = 'Interview Completed', overall_score = 86
    DB-->>API: Application Locked
    API-->>UI: Final Confirmation
    UI-->>Candidate: Display Dedicated Results & Evaluation Screen (Retakes Blocked)
```

---

### 4.5.4 State Transition Diagrams

### Figure 4.4: Candidate Application State Machine

```mermaid
stateDiagram-v2
    [*] --> ApplicationSubmitted: Candidate submits application with resume
    ApplicationSubmitted --> ResumeScreened: Document text extracted & Gemini parses profile
    ResumeScreened --> UnderReview: ATS match score < 60%
    ResumeScreened --> InterviewScheduled: ATS match score >= 60%
    
    InterviewScheduled --> ScheduledTimeLocked: Candidate selects future date/time
    ScheduledTimeLocked --> InterviewUnlocked: Wall-clock time reaches scheduled interview time
    InterviewScheduled --> InterviewUnlocked: Immediate interview initiated
    
    InterviewUnlocked --> InterviewInProgress: Candidate enters room & starts interview
    InterviewInProgress --> InterviewCompleted: All questions answered / 5-min timer ends
    InterviewCompleted --> [*]: Results finalized & retakes permanently locked
    UnderReview --> [*]: Final disposition by recruiter
```

---

## 4.6 Data Flow Diagrams (DFD)

### 4.6.1 Level 1 Data Flow Diagram
Decomposes the system into its five core functional modules, external entities, and data stores.

### Figure 4.5: Level 1 DFD

```mermaid
flowchart TD
    Candidate["👤 Candidate"]
    Recruiter["👔 Recruiter"]
    Admin["🛡️ Administrator"]

    P1(("1.0<br/>Authentication &<br/>Access Management"))
    P2(("2.0<br/>Job & Candidate<br/>Management"))
    P3(("3.0<br/>Resume Processing &<br/>ATS Compatibility"))
    P4(("4.0<br/>AI Voice Interview<br/>Orchestration"))
    P5(("5.0<br/>Evaluation & Cloud<br/>Storage Management"))

    D1[("D1: User Accounts & Profiles")]
    D2[("D2: Job Openings & Requirements")]
    D3[("D3: Candidate Applications & Scores")]
    D4[("D4: Cloudflare R2 Storage (Resumes & Recordings)")]
    D5[("D5: Interview Answers & Transcripts")]

    Candidate -->|Registration & Login Credentials| P1
    Recruiter -->|Registration & Login Credentials| P1
    Admin -->|System Admin Commands| P1
    P1 <-->|Read / Write User Credentials| D1
    P1 -->|JWT Claims & User Identity| P2
    P1 -->|JWT Claims & User Identity| P4

    Recruiter -->|Job Post Information| P2
    P2 <-->|CRUD Job Records| D2
    Candidate -->|Resume File & Job Application| P2
    P2 -->|Raw Resume & Job Specs| P3

    P3 -->|Store Raw Resume File| D4
    P3 <-->|Fetch Job Criteria| D2
    P3 -->|Write Application, 4-Tier Match Score| D3

    Candidate -->|Webcam Video, Audio Stream, Answers| P4
    P4 <-->|Fetch Application & Questions| D3
    P4 -->|Candidate Video Chunks & Audio| P5
    P5 -->|Store Video Blobs & Presigned Keys| D4
    P5 -->|Store Transcripts & Per-Question Answers| D5
    P5 -->|Update Final Score & Status = 'Interview Completed'| D3

    D3 -->|Application Reviews, ATS Scores, Transcripts| Recruiter
```

### 4.6.2 Level 2 Data Flow Diagram: Process 3.0 & 4.0 (Resume Parsing & AI Interview)

### Figure 4.6: Level 2 DFD (AI Screening & Interview Processing)

```mermaid
flowchart LR
    ResumeFile["Uploaded Resume<br/>(PDF / DOCX / Image)"] --> P3_1(("3.1<br/>Text Extraction<br/>(pdfplumber/OCR)"))
    P3_1 -->|Raw Text String| P3_2(("3.2<br/>Gemini 3.5<br/>Profile Parsing"))
    P3_2 -->|Structured JSON Profile| P3_3(("3.3<br/>4-Tier ATS<br/>Compatibility Scoring"))
    
    JobData[("D2: Job Opening Requirements")] --> P3_3
    P3_3 -->|Overall, Skills, Exp, Edu Scores| AppStore[("D3: CandidateApplication")]

    AppStore --> P4_1(("4.1<br/>Dynamic Question<br/>Generation (5/10 Qs)"))
    P4_1 -->|Question Sequence| P4_2(("4.2<br/>Sophia Vance TTS<br/>Speech Synthesis"))
    P4_2 -->|Vocal Delivery & Right Chat Display| CandidateAudio["Candidate Audio/Visual Output"]
    
    CandidateMic["Candidate Microphone & Webcam"] --> P4_3(("4.3<br/>Live STT &<br/>Chunk Recorder"))
    P4_3 -->|Live Transcript| TranscriptStore[("D5: Interview Transcript")]
    P4_3 -->|WebM Video Blob| P4_4(("4.4<br/>Cloudflare R2<br/>Streaming Upload"))
    P4_4 --> R2Store[("D4: Cloudflare R2 Bucket")]
```

---

## 4.7 Data Design

### 4.7.1 Entity Relationship Diagram (ERD)

The logical data model enforces relational integrity across **26 active PostgreSQL tables** (3 in `accounts`, 23 in `jobs`). The abstract base class `OrgScoped` is not a database table; it contributes the indexed `organization_id` column to eight multi-tenant tables (`jobs_jobpost`, `jobs_candidateinfo`, `jobs_applicationquestionnaire`, `jobs_voluntarydisclosure`, `jobs_application`, `jobs_interview`, `jobs_didechosession`, and `jobs_organizationsubscription`).

### Figure 4.7: Entity Relationship Diagram

```mermaid
erDiagram
    accounts_user ||--o| accounts_candidateprofile : "1:1"
    accounts_user ||--o| accounts_recruiterprofile : "1:1"
    accounts_user o|--o{ accounts_user : "reviews (self)"
    accounts_user o|--o{ jobs_jobopening : "creates (SET_NULL)"
    accounts_user o|--o{ jobs_candidateapplication : "submits (SET_NULL)"

    countries ||--o{ cities : "contains"
    countries o|--o{ jobs_candidateapplication : "country (SET_NULL)"
    cities o|--o{ jobs_candidateapplication : "city (SET_NULL)"

    jobs_jobopening ||--o{ jobs_candidateapplication : "receives"
    jobs_candidateapplication ||--o{ jobs_interviewanswer : "records"
    jobs_candidateapplication o|--o{ jobs_didechosession : "streams_avatar"
    jobs_applicationquestionnaire o|--o| jobs_candidateapplication : "1:1"
    jobs_voluntarydisclosure o|--o| jobs_candidateapplication : "1:1"

    jobs_candidateinfo ||--o{ jobs_application : "submits"
    jobs_jobpost ||--o{ jobs_application : "receives"
    jobs_applicationquestionnaire o|--o| jobs_application : "1:1"
    jobs_voluntarydisclosure o|--o| jobs_application : "1:1"
    jobs_application o|--o| jobs_interview : "schedules"

    jobs_interview ||--o{ jobs_interviewquestion : "contains"
    jobs_interview ||--o{ jobs_interviewinvitation : "issues"
    jobs_interview ||--o| jobs_interviewtranscript : "generates"
    jobs_interview ||--o| jobs_interviewresult : "produces"
    jobs_interview o|--o{ jobs_didechosession : "uses"
    jobs_interviewresult ||--o{ jobs_interviewresultimage : "attaches"

    jobs_plan ||--o{ jobs_planfeature : "includes"
    jobs_plan ||--o{ jobs_organizationsubscription : "selected_by"
    jobs_organizationsubscription ||--o| jobs_apikey : "owns"

    accounts_user {
        bigint id PK
        varchar email UK
        varchar full_name
        varchar role
        varchar recruiter_status
        bigint recruiter_reviewed_by_id FK
    }

    accounts_candidateprofile {
        bigint id PK
        bigint user_id FK
        varchar phone
        varchar location
        varchar avatar_r2_key
    }

    accounts_recruiterprofile {
        bigint id PK
        bigint user_id FK
        varchar company_name
        varchar designation
        varchar avatar_r2_key
    }

    countries {
        bigint id PK
        varchar name
        varchar iso2 UK
        varchar iso3
        varchar phone_code
    }

    cities {
        bigint id PK
        bigint country_id FK
        varchar name
        varchar state
        numeric latitude
        numeric longitude
    }

    jobs_jobtitle {
        bigint id PK
        varchar title UK
        varchar department
        varchar seniority
        varchar normalized
    }

    jobs_location {
        bigint id PK
        varchar country
        varchar area
        varchar normalized
    }

    jobs_jobpost {
        bigint id PK
        varchar organization_id
        varchar company_name
        varchar job_title
        integer interview_duration
        boolean is_active
    }

    jobs_candidateinfo {
        bigint id PK
        varchar organization_id
        varchar name
        varchar email
        jsonb parsed_data
    }

    jobs_applicationquestionnaire {
        bigint id PK
        varchar organization_id
        varchar right_to_work_uk_ie
        varchar communication_preference
    }

    jobs_voluntarydisclosure {
        bigint id PK
        varchar organization_id
        varchar age_band
        varchar ethnicity_group
        varchar sex
    }

    jobs_application {
        bigint id PK
        varchar organization_id
        bigint candidate_id FK
        bigint job_post_id FK
        bigint questionnaire_id FK
        bigint voluntary_disclosure_id FK
        float similarity_score
        varchar status
    }

    jobs_interview {
        bigint id PK
        varchar organization_id
        bigint application_id FK
        varchar status
        varchar retell_call_id UK
        boolean forced
    }

    jobs_didechosession {
        bigint id PK
        varchar organization_id
        bigint interview_id FK
        varchar candidate_application_id FK
        varchar retell_call_id
        varchar session_id UK
        varchar bridge_token_hash UK
        varchar status
    }

    jobs_interviewquestion {
        bigint id PK
        bigint interview_id FK
        text question_text
        integer order
        text answer_text
    }

    jobs_interviewinvitation {
        bigint id PK
        bigint interview_id FK
        varchar token UK
        timestamptz expires_at
        boolean is_active
    }

    jobs_interviewtranscript {
        bigint id PK
        bigint interview_id FK
        text text_version
        jsonb json_version
    }

    jobs_interviewresult {
        bigint id PK
        bigint interview_id FK
        float overall_score
        varchar recommendation
    }

    jobs_interviewresultimage {
        bigint id PK
        bigint result_id FK
        varchar image
        timestamptz uploaded_at
    }

    jobs_plan {
        bigint id PK
        varchar name UK
        integer price_cents
        varchar billing_cycle
        varchar status
    }

    jobs_planfeature {
        bigint id PK
        bigint plan_id FK
        varchar feature_key
        varchar feature_value
    }

    jobs_organizationsubscription {
        bigint id PK
        varchar organization_id
        bigint plan_id FK
        boolean is_active
    }

    jobs_apikey {
        bigint id PK
        bigint organization_id FK
        varchar key UK
        boolean is_active
    }

    jobs_jobopening {
        varchar id PK
        varchar company
        varchar title
        jsonb technical_skills
        jsonb interview_questions
        bigint created_by_id FK
    }

    jobs_candidateapplication {
        varchar id PK
        bigint candidate_id FK
        varchar job_id FK
        bigint country_id FK
        bigint city_id FK
        varchar retell_call_id
        varchar did_session_id
        varchar resume_r2_key
        integer match_score
        integer overall_score
        bigint questionnaire_id FK
        bigint voluntary_disclosure_id FK
    }

    jobs_interviewanswer {
        bigint id PK
        varchar application_id FK
        varchar question_id
        varchar recording_object_key
        varchar upload_status
    }
```

### 4.7.2 Database Architecture

The platform combines a relational PostgreSQL database with S3-compatible cloud object storage:
1. **Primary Relational Store (PostgreSQL / Supabase):**
   * Enforces referential integrity across all 26 active application tables (`accounts_*`, `jobs_*`, `countries`, `cities`).
   * Uses `JSONB` columns for semi-structured AI outputs (`parsed_data`, `compatibility_analysis`, `timeline`, `transcript`, `technical_skills`, `interview_questions`, `json_version`).
   * Stores only integration identifiers and metadata for external AI/voice/avatar services (such as `retell_call_id`, `did_session_id`, `DIDEchoSession.encrypted_echo_token`, and Cloudflare R2 object keys) without duplicating third-party infrastructure tables.
2. **Cloud Object Store (Cloudflare R2):**
   * Stores uploaded resumes, profile avatars, and interview answer recordings in bucket `ai-interview-recording`.
   * Access is brokered via time-bounded presigned URLs using `resume_r2_key`, `avatar_r2_key`, and `recording_object_key`.

---

## 4.8 Database Schema Diagram & Data Dictionary

### 4.8.1 Active Database Tables Summary

1. **Identity & Profiles (`accounts`)**: `accounts_user`, `accounts_candidateprofile`, `accounts_recruiterprofile`
2. **Global Locations & Catalogs (`jobs`)**: `countries`, `cities`, `jobs_jobtitle`, `jobs_location`
3. **Multi-Tenant Recruitment & Forms (`jobs`)**: `jobs_jobpost`, `jobs_candidateinfo`, `jobs_applicationquestionnaire`, `jobs_voluntarydisclosure`, `jobs_application`
4. **Interviews, AI Voice/Avatar & Results (`jobs`)**: `jobs_interview`, `jobs_didechosession`, `jobs_interviewquestion`, `jobs_interviewinvitation`, `jobs_interviewtranscript`, `jobs_interviewresult`, `jobs_interviewresultimage`
5. **Subscriptions & API Access (`jobs`)**: `jobs_plan`, `jobs_planfeature`, `jobs_organizationsubscription`, `jobs_apikey`
6. **Core Candidate Portal & Recordings (`jobs`)**: `jobs_jobopening`, `jobs_candidateapplication`, `jobs_interviewanswer`

### 4.8.2 Complete Data Dictionary

| Table Name | Field Name | Data Type | Key | Constraints | Description |
|------------|------------|-----------|-----|-------------|-------------|
| `accounts_user` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | Unique user identifier |
| `accounts_user` | `password` | `VARCHAR(128)` | — | NOT NULL | Salted password hash |
| `accounts_user` | `last_login` | `TIMESTAMPTZ` | — | NULL, Blank | Last authentication timestamp |
| `accounts_user` | `is_superuser` | `BOOLEAN` | — | NOT NULL, Default `False` | Superuser privilege flag |
| `accounts_user` | `first_name` | `VARCHAR(150)` | — | NOT NULL, Blank | Optional inherited given name |
| `accounts_user` | `last_name` | `VARCHAR(150)` | — | NOT NULL, Blank | Optional inherited family name |
| `accounts_user` | `is_staff` | `BOOLEAN` | — | NOT NULL, Default `False` | Django admin access flag |
| `accounts_user` | `is_active` | `BOOLEAN` | — | NOT NULL, Default `True` | Account active status |
| `accounts_user` | `date_joined` | `TIMESTAMPTZ` | — | NOT NULL | Registration timestamp |
| `accounts_user` | `email` | `VARCHAR(254)` | UNIQUE | NOT NULL, Login identifier | Unique user email address |
| `accounts_user` | `full_name` | `VARCHAR(150)` | — | NOT NULL, Blank, Default `""` | User display full name |
| `accounts_user` | `role` | `VARCHAR(20)` | — | NULL, Blank, Choices (`recruiter`, `candidate`, `admin`) | Assigned portal role |
| `accounts_user` | `recruiter_status` | `VARCHAR(20)` | — | NOT NULL, Default `"none"`, Choices (`none`, `pending`, `approved`, `rejected`) | Admin approval state for recruiters |
| `accounts_user` | `recruiter_reviewed_at` | `TIMESTAMPTZ` | — | NULL, Blank | Timestamp of recruiter review |
| `accounts_user` | `recruiter_reviewed_by_id` | `BIGINT` | FK | NULL, Blank, Indexed, `ON DELETE SET NULL` -> `accounts_user.id` | Admin who reviewed recruiter |
| `accounts_candidateprofile` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | Candidate profile identifier |
| `accounts_candidateprofile` | `user_id` | `BIGINT` | FK / UNIQUE | NOT NULL, OneToOne, Indexed, `ON DELETE CASCADE` -> `accounts_user.id` | Linked candidate user |
| `accounts_candidateprofile` | `phone` | `VARCHAR(20)` | — | NOT NULL, Blank | Candidate phone number |
| `accounts_candidateprofile` | `location` | `VARCHAR(150)` | — | NOT NULL, Blank | Candidate location text |
| `accounts_candidateprofile` | `education` | `VARCHAR(200)` | — | NOT NULL, Blank | Candidate education summary |
| `accounts_candidateprofile` | `skills` | `TEXT` | — | NOT NULL, Blank | Candidate skills summary |
| `accounts_candidateprofile` | `experience` | `TEXT` | — | NOT NULL, Blank | Candidate experience summary |
| `accounts_candidateprofile` | `avatar_r2_key` | `VARCHAR(500)` | — | NOT NULL, Blank, Default `""` | Cloudflare R2 avatar object key |
| `accounts_candidateprofile` | `avatar_url` | `VARCHAR(1000)` | — | NOT NULL, Blank, Default `""` | Resolved avatar URL |
| `accounts_candidateprofile` | `created_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now_add` | Creation timestamp |
| `accounts_candidateprofile` | `updated_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now` | Last update timestamp |
| `accounts_recruiterprofile` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | Recruiter profile identifier |
| `accounts_recruiterprofile` | `user_id` | `BIGINT` | FK / UNIQUE | NOT NULL, OneToOne, Indexed, `ON DELETE CASCADE` -> `accounts_user.id` | Linked recruiter user |
| `accounts_recruiterprofile` | `company_name` | `VARCHAR(200)` | — | NOT NULL, Blank | Recruiter company name |
| `accounts_recruiterprofile` | `designation` | `VARCHAR(150)` | — | NOT NULL, Blank | Recruiter job title |
| `accounts_recruiterprofile` | `company_website` | `VARCHAR(200)` | — | NOT NULL, Blank | Company website URL |
| `accounts_recruiterprofile` | `contact_number` | `VARCHAR(20)` | — | NOT NULL, Blank | Recruiter phone number |
| `accounts_recruiterprofile` | `avatar_r2_key` | `VARCHAR(500)` | — | NOT NULL, Blank, Default `""` | Cloudflare R2 avatar object key |
| `accounts_recruiterprofile` | `avatar_url` | `VARCHAR(1000)` | — | NOT NULL, Blank, Default `""` | Resolved avatar URL |
| `accounts_recruiterprofile` | `created_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now_add` | Creation timestamp |
| `accounts_recruiterprofile` | `updated_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now` | Last update timestamp |
| `countries` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | Country identifier |
| `countries` | `name` | `VARCHAR(150)` | — | NOT NULL, Indexed | Country display name |
| `countries` | `iso2` | `VARCHAR(2)` | UNIQUE | NOT NULL, Indexed | Two-letter ISO country code |
| `countries` | `iso3` | `VARCHAR(3)` | — | NOT NULL, Blank, Default `""` | Three-letter ISO country code |
| `countries` | `phone_code` | `VARCHAR(32)` | — | NOT NULL, Blank, Default `""` | International dialing code |
| `countries` | `aliases` | `VARCHAR(255)` | — | NOT NULL, Blank, Default `""` | Search aliases (e.g., `USA`, `UK`) |
| `cities` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | City identifier |
| `cities` | `name` | `VARCHAR(150)` | — | NOT NULL, Indexed, Composite index `(country_id, name)` | City name |
| `cities` | `country_id` | `BIGINT` | FK | NOT NULL, Indexed, `ON DELETE CASCADE` -> `countries.id` | Parent country |
| `cities` | `state` | `VARCHAR(150)` | — | NOT NULL, Blank, Default `""` | State or province name |
| `cities` | `latitude` | `NUMERIC(10,7)` | — | NULL, Blank | Geographic latitude |
| `cities` | `longitude` | `NUMERIC(10,7)` | — | NULL, Blank | Geographic longitude |
| `jobs_jobtitle` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | Job title catalog ID |
| `jobs_jobtitle` | `title` | `VARCHAR(120)` | UNIQUE | NOT NULL | Standardized job title |
| `jobs_jobtitle` | `department` | `VARCHAR(50)` | — | NOT NULL, Indexed | Functional department |
| `jobs_jobtitle` | `seniority` | `VARCHAR(10)` | — | NOT NULL, Blank, Indexed, Default `""`, Choices (`junior`, `mid`, `senior`, `""`) | Seniority tag |
| `jobs_jobtitle` | `normalized` | `VARCHAR(120)` | — | NOT NULL, Indexed, Non-editable | Normalized search string |
| `jobs_location` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | Legacy location catalog ID |
| `jobs_location` | `country` | `VARCHAR(80)` | — | NOT NULL, Indexed, Unique with `area` | Country name |
| `jobs_location` | `area` | `VARCHAR(140)` | — | NOT NULL, Unique with `country` | Area or city name |
| `jobs_location` | `normalized` | `VARCHAR(160)` | — | NOT NULL, Indexed, Non-editable | Normalized search string |
| `jobs_jobpost` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | Multi-tenant job post ID |
| `jobs_jobpost` | `organization_id` | `VARCHAR(64)` | — | NOT NULL, Indexed, Default `"default_org"` | Clerk organization identifier |
| `jobs_jobpost` | `company_name` | `VARCHAR(255)` | — | NOT NULL | Hiring company name |
| `jobs_jobpost` | `job_title` | `VARCHAR(255)` | — | NOT NULL | Job title |
| `jobs_jobpost` | `department` | `VARCHAR(255)` | — | NULL, Blank | Department name |
| `jobs_jobpost` | `location` | `VARCHAR(255)` | — | NOT NULL | Job location |
| `jobs_jobpost` | `interview_duration` | `INTEGER` | — | NOT NULL, >= 0, Default `30` | Interview duration in minutes |
| `jobs_jobpost` | `jd_type` | `VARCHAR(20)` | — | NOT NULL, Default `"basic"`, Choices (`basic`, `intermediate`, `advanced`) | Job description tier |
| `jobs_jobpost` | `employment_type` | `VARCHAR(50)` | — | NOT NULL, Choices (`full_time`, `part_time`, `contract`, `internship`, `temporary`) | Employment type |
| `jobs_jobpost` | `work_mode` | `VARCHAR(50)` | — | NOT NULL, Choices (`remote`, `on_site`, `hybrid`) | Workplace arrangement |
| `jobs_jobpost` | `experience_level` | `VARCHAR(50)` | — | NOT NULL, Choices (`fresher`, `entry_level`, `mid_level`, `senior_level`) | Required experience band |
| `jobs_jobpost` | `basic_requirements` | `TEXT` | — | NOT NULL, Blank, Default `""` | Base qualification text |
| `jobs_jobpost` | `recruiter_questions` | `JSONB` | — | NOT NULL, Blank, Default `[]` | Custom recruiter questions |
| `jobs_jobpost` | `generated_description` | `TEXT` | — | NULL, Blank | AI or manual job description |
| `jobs_jobpost` | `description_source` | `VARCHAR(10)` | — | NOT NULL, Default `"ai"`, Choices (`ai`, `manual`) | Origin of job description |
| `jobs_jobpost` | `description_version` | `INTEGER` | — | NOT NULL, >= 0, Default `0` | Description revision counter |
| `jobs_jobpost` | `extracted_requirements` | `JSONB` | — | NULL, Blank | Parsed structured requirements |
| `jobs_jobpost` | `expiry_date` | `DATE` | — | NULL, Blank | Job closing date (UTC) |
| `jobs_jobpost` | `is_active` | `BOOLEAN` | — | NOT NULL, Default `True` | Active listing flag |
| `jobs_jobpost` | `created_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now_add` | Creation timestamp |
| `jobs_jobpost` | `updated_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now` | Last update timestamp |
| `jobs_candidateinfo` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | Multi-tenant candidate ID |
| `jobs_candidateinfo` | `organization_id` | `VARCHAR(64)` | — | NOT NULL, Indexed, Default `"default_org"` | Clerk organization identifier |
| `jobs_candidateinfo` | `name` | `VARCHAR(255)` | — | NOT NULL | Candidate full name |
| `jobs_candidateinfo` | `email` | `VARCHAR(254)` | — | NOT NULL, Unique per `organization_id` (`uniq_candidate_email_per_org`) | Candidate email |
| `jobs_candidateinfo` | `phone` | `VARCHAR(20)` | — | NULL, Blank | Contact phone number |
| `jobs_candidateinfo` | `location` | `VARCHAR(255)` | — | NULL, Blank | Candidate location |
| `jobs_candidateinfo` | `interview_conducted_language` | `VARCHAR(50)` | — | NOT NULL, Default `"english"`, Choices (`english`) | Preferred interview language |
| `jobs_candidateinfo` | `resume` | `VARCHAR(100)` (`FileField`) | — | NULL, Blank, Extensions (`pdf`, `doc`, `docx`, `jpg`, `jpeg`, `png`) | Uploaded resume file path |
| `jobs_candidateinfo` | `resume_text` | `TEXT` | — | NULL, Blank | Extracted plain resume text |
| `jobs_candidateinfo` | `parsed_data` | `JSONB` | — | NULL, Blank | Structured AI-parsed resume JSON |
| `jobs_candidateinfo` | `created_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now_add` | Creation timestamp |
| `jobs_candidateinfo` | `updated_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now` | Last update timestamp |
| `jobs_applicationquestionnaire` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | Questionnaire record ID |
| `jobs_applicationquestionnaire` | `organization_id` | `VARCHAR(64)` | — | NOT NULL, Indexed, Default `"default_org"` | Clerk organization identifier |
| `jobs_applicationquestionnaire` | `right_to_work_uk_ie` | `VARCHAR(100)` | — | NULL, Blank, Choices (4 right-to-work options) | UK/Ireland work eligibility answer |
| `jobs_applicationquestionnaire` | `communication_preference` | `VARCHAR(100)` | — | NULL, Blank, Choices (`email_only`, `email_sms_whatsapp`, `email_sms`, `email_whatsapp`) | Preferred contact channel |
| `jobs_applicationquestionnaire` | `created_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now_add` | Creation timestamp |
| `jobs_applicationquestionnaire` | `updated_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now` | Last update timestamp |
| `jobs_voluntarydisclosure` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | Diversity disclosure record ID |
| `jobs_voluntarydisclosure` | `organization_id` | `VARCHAR(64)` | — | NOT NULL, Indexed, Default `"default_org"` | Clerk organization identifier |
| `jobs_voluntarydisclosure` | `age_band` | `VARCHAR(32)` | — | NULL, Blank, Choices (8 age bands) | Age bracket response |
| `jobs_voluntarydisclosure` | `disability` | `VARCHAR(32)` | — | NULL, Blank, Choices (`yes`, `no`, `pnts`) | Disability disclosure |
| `jobs_voluntarydisclosure` | `ethnicity_group` | `VARCHAR(32)` | — | NULL, Blank, Choices (6 ethnicity groups) | Primary ethnicity group |
| `jobs_voluntarydisclosure` | `ethnicity_detail` | `VARCHAR(40)` | — | NULL, Blank | Sub-group ethnicity detail |
| `jobs_voluntarydisclosure` | `ethnicity_self_description` | `VARCHAR(200)` | — | NULL, Blank | Free-text ethnicity description |
| `jobs_voluntarydisclosure` | `religion_or_belief` | `VARCHAR(32)` | — | NULL, Blank, Choices (9 belief options) | Religion or belief selection |
| `jobs_voluntarydisclosure` | `religion_self_description` | `VARCHAR(150)` | — | NULL, Blank | Free-text religion description |
| `jobs_voluntarydisclosure` | `sex` | `VARCHAR(30)` | — | NULL, Blank, Choices (`female`, `male`, `self_desc`, `pnts`) | Sex selection |
| `jobs_voluntarydisclosure` | `sex_self_description` | `VARCHAR(80)` | — | NULL, Blank | Free-text sex description |
| `jobs_voluntarydisclosure` | `gender_same_as_sex_at_birth` | `VARCHAR(32)` | — | NULL, Blank, Choices (`yes`, `no`, `pnts`) | Gender identity alignment |
| `jobs_voluntarydisclosure` | `sexual_orientation` | `VARCHAR(32)` | — | NULL, Blank, Choices (9 orientation options) | Sexual orientation selection |
| `jobs_voluntarydisclosure` | `sexual_orientation_self_description` | `VARCHAR(120)` | — | NULL, Blank | Free-text orientation description |
| `jobs_voluntarydisclosure` | `created_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now_add` | Creation timestamp |
| `jobs_voluntarydisclosure` | `updated_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now` | Last update timestamp |
| `jobs_application` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | Multi-tenant application ID |
| `jobs_application` | `organization_id` | `VARCHAR(64)` | — | NOT NULL, Indexed, Default `"default_org"` | Clerk organization identifier |
| `jobs_application` | `candidate_id` | `BIGINT` | FK | NOT NULL, Indexed, Unique with `job_post_id`, `ON DELETE CASCADE` -> `jobs_candidateinfo.id` | Applicant record |
| `jobs_application` | `job_post_id` | `BIGINT` | FK | NOT NULL, Indexed, Unique with `candidate_id`, `ON DELETE CASCADE` -> `jobs_jobpost.id` | Target job post |
| `jobs_application` | `questionnaire_id` | `BIGINT` | FK / UNIQUE | NULL, Blank, OneToOne, Indexed, `ON DELETE SET NULL` -> `jobs_applicationquestionnaire.id` | Linked questionnaire |
| `jobs_application` | `voluntary_disclosure_id` | `BIGINT` | FK / UNIQUE | NULL, Blank, OneToOne, Indexed, `ON DELETE SET NULL` -> `jobs_voluntarydisclosure.id` | Linked diversity disclosure |
| `jobs_application` | `compatibility_analysis` | `JSONB` | — | NULL, Blank | AI compatibility breakdown JSON |
| `jobs_application` | `similarity_score` | `DOUBLE PRECISION` | — | NULL, Blank | Numeric resume match score |
| `jobs_application` | `recommendation` | `VARCHAR(50)` | — | NULL, Blank, Choices (`strongly_recommended`, `recommended`, `conditional`, `not_recommended`) | AI screening recommendation |
| `jobs_application` | `status` | `VARCHAR(50)` | — | NOT NULL, Default `"pending"`, Choices (`pending`, `under_review`, `interview_scheduled`, `selected`, `rejected`) | Application workflow status |
| `jobs_application` | `applied_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now_add` | Submission timestamp |
| `jobs_application` | `updated_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now` | Last update timestamp |
| `jobs_interview` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | Interview session identifier |
| `jobs_interview` | `organization_id` | `VARCHAR(64)` | — | NOT NULL, Indexed, Default `"default_org"` | Clerk organization identifier |
| `jobs_interview` | `application_id` | `BIGINT` | FK / UNIQUE | NULL, Blank, OneToOne, Indexed, `ON DELETE CASCADE` -> `jobs_application.id` | Linked org application |
| `jobs_interview` | `status` | `VARCHAR(20)` | — | NOT NULL, Indexed, Default `"scheduled"`, Choices (`scheduled`, `in_progress`, `completed`, `cancelled`, `timeout`) | Interview lifecycle state |
| `jobs_interview` | `scheduled_start` | `TIMESTAMPTZ` | — | NULL, Blank | Scheduled window start |
| `jobs_interview` | `scheduled_end` | `TIMESTAMPTZ` | — | NULL, Blank | Scheduled window end |
| `jobs_interview` | `timezone_name` | `VARCHAR(64)` | — | NULL, Blank | Candidate/session timezone |
| `jobs_interview` | `conducted_language` | `VARCHAR(64)` | — | NULL, Blank | Interview language |
| `jobs_interview` | `start_time` | `TIMESTAMPTZ` | — | NULL, Blank | Actual start timestamp |
| `jobs_interview` | `end_time` | `TIMESTAMPTZ` | — | NULL, Blank | Actual completion timestamp |
| `jobs_interview` | `current_question_index` | `INTEGER` | — | NOT NULL, >= 0, Default `0` | Current question pointer |
| `jobs_interview` | `retell_call_id` | `VARCHAR(64)` | UNIQUE | NULL, Blank | External Retell AI call ID |
| `jobs_interview` | `forced` | `BOOLEAN` | — | NOT NULL, Default `False` | Recruiter override eligibility flag |
| `jobs_interview` | `created_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now_add` | Creation timestamp |
| `jobs_interview` | `updated_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now` | Last update timestamp |
| `jobs_didechosession` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | D-ID Echo session record ID |
| `jobs_didechosession` | `organization_id` | `VARCHAR(64)` | — | NOT NULL, Indexed, Default `"default_org"` | Clerk organization identifier |
| `jobs_didechosession` | `interview_id` | `BIGINT` | FK | NULL, Blank, Indexed, `ON DELETE CASCADE` -> `jobs_interview.id` | Linked multi-tenant interview |
| `jobs_didechosession` | `candidate_application_id` | `VARCHAR(64)` | FK | NULL, Blank, Indexed, `ON DELETE CASCADE` -> `jobs_candidateapplication.id` | Linked candidate application |
| `jobs_didechosession` | `retell_call_id` | `VARCHAR(128)` | — | NOT NULL, Blank, Default `""` | Associated Retell AI call ID |
| `jobs_didechosession` | `session_id` | `VARCHAR(128)` | UNIQUE | NOT NULL, Indexed | D-ID Echo session identifier |
| `jobs_didechosession` | `session_url` | `VARCHAR(1000)` | — | NOT NULL | D-ID LiveKit room URL |
| `jobs_didechosession` | `encrypted_echo_token` | `TEXT` | — | NOT NULL | Fernet-encrypted D-ID echo token |
| `jobs_didechosession` | `bridge_token_hash` | `VARCHAR(64)` | UNIQUE | NOT NULL, Indexed | SHA-256 hash of WebSocket bridge token |
| `jobs_didechosession` | `status` | `VARCHAR(32)` | — | NOT NULL, Default `"created"` | Session lifecycle status |
| `jobs_didechosession` | `expires_at` | `TIMESTAMPTZ` | — | NOT NULL | Session expiration timestamp |
| `jobs_didechosession` | `created_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now_add` | Creation timestamp |
| `jobs_interviewquestion` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | Interview question ID |
| `jobs_interviewquestion` | `interview_id` | `BIGINT` | FK | NOT NULL, Indexed, Unique with `order`, `ON DELETE CASCADE` -> `jobs_interview.id` | Parent interview |
| `jobs_interviewquestion` | `question_text` | `TEXT` | — | NOT NULL | Question prompt text |
| `jobs_interviewquestion` | `order` | `INTEGER` | — | NOT NULL, >= 0, Unique with `interview_id` | Zero-based display sequence |
| `jobs_interviewquestion` | `answer_text` | `TEXT` | — | NULL, Blank | Candidate response text |
| `jobs_interviewquestion` | `answered_at` | `TIMESTAMPTZ` | — | NULL, Blank | Timestamp when answered |
| `jobs_interviewquestion` | `created_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now_add` | Creation timestamp |
| `jobs_interviewinvitation` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | Invitation record ID |
| `jobs_interviewinvitation` | `interview_id` | `BIGINT` | FK | NOT NULL, Indexed, `ON DELETE CASCADE` -> `jobs_interview.id` | Target interview |
| `jobs_interviewinvitation` | `token` | `VARCHAR(150)` | UNIQUE | NOT NULL, Indexed | One-time invitation token |
| `jobs_interviewinvitation` | `expires_at` | `TIMESTAMPTZ` | — | NOT NULL | Token expiration timestamp |
| `jobs_interviewinvitation` | `used_at` | `TIMESTAMPTZ` | — | NULL, Blank | Timestamp when redeemed |
| `jobs_interviewinvitation` | `is_active` | `BOOLEAN` | — | NOT NULL, Default `True` | Active token flag |
| `jobs_interviewinvitation` | `created_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now_add` | Creation timestamp |
| `jobs_interviewtranscript` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | Transcript record ID |
| `jobs_interviewtranscript` | `interview_id` | `BIGINT` | FK / UNIQUE | NOT NULL, OneToOne, Indexed, `ON DELETE CASCADE` -> `jobs_interview.id` | Parent interview |
| `jobs_interviewtranscript` | `text_version` | `TEXT` | — | NOT NULL, Blank, Default `""` | Plain-text interview transcript |
| `jobs_interviewtranscript` | `json_version` | `JSONB` | — | NOT NULL, Blank, Default `{}` | Structured turn-by-turn transcript |
| `jobs_interviewtranscript` | `created_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now_add` | Creation timestamp |
| `jobs_interviewresult` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | Evaluation result ID |
| `jobs_interviewresult` | `interview_id` | `BIGINT` | FK / UNIQUE | NOT NULL, OneToOne, Indexed, `ON DELETE CASCADE` -> `jobs_interview.id` | Parent interview |
| `jobs_interviewresult` | `overall_score` | `DOUBLE PRECISION` | — | NOT NULL, Default `0.0` | Final interview score |
| `jobs_interviewresult` | `recommendation` | `VARCHAR(64)` | — | NOT NULL, Default `"conditional"`, Choices (`strongly_recommended`, `recommended`, `conditional`, `not_recommended`) | Hiring recommendation tier |
| `jobs_interviewresult` | `created_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now_add` | Creation timestamp |
| `jobs_interviewresultimage` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | Result snapshot image ID |
| `jobs_interviewresultimage` | `result_id` | `BIGINT` | FK | NOT NULL, Indexed, `ON DELETE CASCADE` -> `jobs_interviewresult.id` | Linked interview result |
| `jobs_interviewresultimage` | `image` | `VARCHAR(100)` (`FileField`) | — | NOT NULL, Extensions (`jpg`, `jpeg`, `png`, `webp`) | Stored snapshot image path |
| `jobs_interviewresultimage` | `uploaded_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now_add` | Upload timestamp |
| `jobs_plan` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | Subscription plan ID |
| `jobs_plan` | `name` | `VARCHAR(100)` | UNIQUE | NOT NULL | Plan name (Free, Basic, Standard, Unlimited) |
| `jobs_plan` | `price_cents` | `INTEGER` | — | NOT NULL, >= 0, Default `0` | Price in minor currency units |
| `jobs_plan` | `billing_cycle` | `VARCHAR(50)` | — | NOT NULL, Default `"monthly"`, Choices (`monthly`, `yearly`) | Billing interval |
| `jobs_plan` | `status` | `VARCHAR(50)` | — | NOT NULL, Default `"active"`, Choices (`active`, `deprecated`) | Plan availability status |
| `jobs_plan` | `created_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now_add` | Creation timestamp |
| `jobs_planfeature` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | Plan feature row ID |
| `jobs_planfeature` | `plan_id` | `BIGINT` | FK | NOT NULL, Indexed, Unique with `feature_key`, `ON DELETE CASCADE` -> `jobs_plan.id` | Parent subscription plan |
| `jobs_planfeature` | `feature_key` | `VARCHAR(100)` | — | NOT NULL, Unique with `plan_id` | Feature entitlement key |
| `jobs_planfeature` | `feature_value` | `VARCHAR(255)` | — | NOT NULL | Feature quota or flag value |
| `jobs_organizationsubscription` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | Subscription assignment ID |
| `jobs_organizationsubscription` | `organization_id` | `VARCHAR(64)` | — | NOT NULL, Indexed, Partial unique (`is_active=True`), Default `"default_org"` | Clerk organization identifier |
| `jobs_organizationsubscription` | `plan_id` | `BIGINT` | FK | NOT NULL, Indexed, `ON DELETE PROTECT` -> `jobs_plan.id` | Subscribed plan |
| `jobs_organizationsubscription` | `start_date` | `TIMESTAMPTZ` | — | NOT NULL, Default `timezone.now` | Subscription start timestamp |
| `jobs_organizationsubscription` | `end_date` | `TIMESTAMPTZ` | — | NULL, Blank | Subscription end timestamp |
| `jobs_organizationsubscription` | `is_active` | `BOOLEAN` | — | NOT NULL, Default `True` | Active subscription flag |
| `jobs_organizationsubscription` | `created_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now_add` | Creation timestamp |
| `jobs_apikey` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | API key record ID |
| `jobs_apikey` | `organization_id` | `BIGINT` | FK / UNIQUE | NOT NULL, OneToOne, Indexed, `ON DELETE CASCADE` -> `jobs_organizationsubscription.id` | Owning organization subscription |
| `jobs_apikey` | `key` | `VARCHAR(255)` | UNIQUE | NOT NULL, Non-editable (`sk_live_...`) | Generated API secret key |
| `jobs_apikey` | `created_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now_add` | Creation timestamp |
| `jobs_apikey` | `is_active` | `BOOLEAN` | — | NOT NULL, Default `True` | Active key flag |
| `jobs_apikey` | `expires_at` | `TIMESTAMPTZ` | — | NULL, Blank | Optional expiration timestamp |
| `jobs_jobopening` | `id` | `VARCHAR(64)` | PK | NOT NULL, Default `job-<8 hex>` | Job opening identifier |
| `jobs_jobopening` | `company` | `VARCHAR(150)` | — | NOT NULL, Default `"BRDigitech"` | Hiring company name |
| `jobs_jobopening` | `company_logo_bg` | `VARCHAR(50)` | — | NOT NULL, Default `"bg-indigo-600"` | UI badge color class |
| `jobs_jobopening` | `title` | `VARCHAR(200)` | — | NOT NULL | Job title |
| `jobs_jobopening` | `location` | `VARCHAR(150)` | — | NOT NULL, Default `"Remote"` | Job location |
| `jobs_jobopening` | `department` | `VARCHAR(150)` | — | NOT NULL, Default `"Engineering"` | Department name |
| `jobs_jobopening` | `employment_type` | `VARCHAR(50)` | — | NOT NULL, Default `"Full Time"` | Employment type |
| `jobs_jobopening` | `work_mode` | `VARCHAR(50)` | — | NOT NULL, Default `"Remote"` | Work arrangement |
| `jobs_jobopening` | `experience` | `VARCHAR(100)` | — | NOT NULL, Default `"Entry Level"` | Experience level |
| `jobs_jobopening` | `salary_range` | `VARCHAR(100)` | — | NOT NULL, Blank, Default `""` | Salary band text |
| `jobs_jobopening` | `posted_date` | `VARCHAR(50)` | — | NOT NULL, Blank | Formatted posting date |
| `jobs_jobopening` | `expiry_status` | `VARCHAR(50)` | — | NOT NULL, Default `"Active"` | Listing status (`Active`/`Closed`) |
| `jobs_jobopening` | `expiry_date` | `VARCHAR(50)` | — | NOT NULL, Blank | Formatted closing date |
| `jobs_jobopening` | `interview_duration` | `VARCHAR(50)` | — | NOT NULL, Default `"20 Mins"` | Target interview duration |
| `jobs_jobopening` | `id_type` | `VARCHAR(100)` | — | NOT NULL, Default `"Passport / National ID"` | Required ID verification type |
| `jobs_jobopening` | `description` | `TEXT` | — | NOT NULL, Blank | Full job description |
| `jobs_jobopening` | `responsibilities` | `JSONB` | — | NOT NULL, Blank, Default `[]` | List of job responsibilities |
| `jobs_jobopening` | `required_qualifications` | `JSONB` | — | NOT NULL, Blank, Default `[]` | Required qualifications list |
| `jobs_jobopening` | `technical_skills` | `JSONB` | — | NOT NULL, Blank, Default `[]` | Required technical skills list |
| `jobs_jobopening` | `interview_questions` | `JSONB` | — | NOT NULL, Blank, Default `[]` | Recruiter interview questions |
| `jobs_jobopening` | `preferred_qualifications` | `JSONB` | — | NOT NULL, Blank, Default `[]` | Preferred qualifications list |
| `jobs_jobopening` | `benefits` | `JSONB` | — | NOT NULL, Blank, Default `[]` | Job benefits list |
| `jobs_jobopening` | `created_by_id` | `BIGINT` | FK | NULL, Blank, Indexed, `ON DELETE SET NULL` -> `accounts_user.id` | Creator recruiter account |
| `jobs_jobopening` | `created_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now_add` | Creation timestamp |
| `jobs_candidateapplication` | `id` | `VARCHAR(64)` | PK | NOT NULL, Default `cand-<8 hex>` | Candidate application ID |
| `jobs_candidateapplication` | `candidate_id` | `BIGINT` | FK | NULL, Blank, Indexed, `ON DELETE SET NULL` -> `accounts_user.id` | Applicant user account |
| `jobs_candidateapplication` | `job_id` | `VARCHAR(64)` | FK | NOT NULL, Indexed, `ON DELETE CASCADE` -> `jobs_jobopening.id` | Target job opening |
| `jobs_candidateapplication` | `name` | `VARCHAR(150)` | — | NOT NULL | Candidate full name |
| `jobs_candidateapplication` | `email` | `VARCHAR(254)` | — | NOT NULL | Candidate email address |
| `jobs_candidateapplication` | `phone` | `VARCHAR(50)` | — | NOT NULL, Blank | Candidate phone number |
| `jobs_candidateapplication` | `location` | `VARCHAR(150)` | — | NOT NULL, Blank | Formatted `"City, Country"` string |
| `jobs_candidateapplication` | `country_id` | `BIGINT` | FK | NULL, Blank, Indexed, `ON DELETE SET NULL` -> `countries.id` | Selected country |
| `jobs_candidateapplication` | `city_id` | `BIGINT` | FK | NULL, Blank, Indexed, `ON DELETE SET NULL` -> `cities.id` | Selected city |
| `jobs_candidateapplication` | `experience` | `VARCHAR(100)` | — | NOT NULL, Blank | Experience level summary |
| `jobs_candidateapplication` | `experience_title` | `VARCHAR(255)` | — | NOT NULL, Blank, Default `""` | Extracted recent job title |
| `jobs_candidateapplication` | `experience_desc` | `TEXT` | — | NOT NULL, Blank, Default `""` | Extracted experience summary |
| `jobs_candidateapplication` | `education` | `VARCHAR(255)` | — | NOT NULL, Blank, Default `""` | Extracted degree title |
| `jobs_candidateapplication` | `education_institute` | `VARCHAR(255)` | — | NOT NULL, Blank, Default `""` | Extracted university/institute |
| `jobs_candidateapplication` | `career_level` | `VARCHAR(100)` | — | NOT NULL, Default `"Entry Level"` | Career seniority tier |
| `jobs_candidateapplication` | `interview_language` | `VARCHAR(50)` | — | NOT NULL, Default `"English"` | Selected interview language |
| `jobs_candidateapplication` | `applied_date` | `VARCHAR(50)` | — | NOT NULL, Blank | Formatted submission date |
| `jobs_candidateapplication` | `resume_file_name` | `VARCHAR(255)` | — | NOT NULL, Default `"Resume.pdf"` | Original resume filename |
| `jobs_candidateapplication` | `resume_file` | `VARCHAR(100)` (`FileField`) | — | NULL, Blank | Local/storage resume path |
| `jobs_candidateapplication` | `resume_r2_key` | `VARCHAR(500)` | — | NOT NULL, Blank, Default `""` | Cloudflare R2 resume key |
| `jobs_candidateapplication` | `resume_r2_url` | `VARCHAR(1000)` | — | NOT NULL, Blank, Default `""` | Presigned/stored R2 URL |
| `jobs_candidateapplication` | `match_score` | `INTEGER` | — | NOT NULL, Default `0` | Overall Gemini ATS match score |
| `jobs_candidateapplication` | `skills_match_score` | `INTEGER` | — | NOT NULL, Default `0` | Gemini ATS skills score |
| `jobs_candidateapplication` | `experience_match_score` | `INTEGER` | — | NOT NULL, Default `0` | Gemini ATS experience score |
| `jobs_candidateapplication` | `education_match_score` | `INTEGER` | — | NOT NULL, Default `0` | Gemini ATS education score |
| `jobs_candidateapplication` | `recommendation` | `VARCHAR(50)` | — | NOT NULL, Default `"Not Recommended"` | Hiring recommendation tier |
| `jobs_candidateapplication` | `eligibility` | `VARCHAR(50)` | — | NOT NULL, Default `"Not Eligible"` | Interview eligibility status |
| `jobs_candidateapplication` | `status` | `VARCHAR(50)` | — | NOT NULL, Default `"Application Submitted"` | Pipeline stage |
| `jobs_candidateapplication` | `overall_score` | `INTEGER` | — | NOT NULL, Default `0` | Final evaluated interview score |
| `jobs_candidateapplication` | `scheduled_interview_at` | `TIMESTAMPTZ` | — | NULL, Blank | Scheduled interview timestamp |
| `jobs_candidateapplication` | `interview_started_at` | `TIMESTAMPTZ` | — | NULL, Blank | Live interview start time |
| `jobs_candidateapplication` | `interview_ended_at` | `TIMESTAMPTZ` | — | NULL, Blank | Live interview end time |
| `jobs_candidateapplication` | `retell_call_id` | `VARCHAR(128)` | — | NOT NULL, Blank, Indexed, Default `""` | Retell AI Web Call ID |
| `jobs_candidateapplication` | `did_session_id` | `VARCHAR(128)` | — | NOT NULL, Blank, Default `""` | D-ID Echo session ID |
| `jobs_candidateapplication` | `retell_recording_url` | `VARCHAR(1000)` | — | NOT NULL, Blank, Default `""` | Retell AI call recording URL |
| `jobs_candidateapplication` | `recruiter_approved_interview` | `BOOLEAN` | — | NOT NULL, Default `False` | Recruiter interview approval flag |
| `jobs_candidateapplication` | `ai_feedback` | `TEXT` | — | NOT NULL, Blank, Default `""` | Post-interview Gemini feedback |
| `jobs_candidateapplication` | `skills_matched` | `JSONB` | — | NOT NULL, Blank, Default `[]` | Matched required skills |
| `jobs_candidateapplication` | `skills_missing` | `JSONB` | — | NOT NULL, Blank, Default `[]` | Missing required skills |
| `jobs_candidateapplication` | `parsed_data` | `JSONB` | — | NOT NULL, Blank, Default `{}` | Structured resume profile |
| `jobs_candidateapplication` | `interview_questions` | `JSONB` | — | NOT NULL, Blank, Default `[]` | Generated/assigned interview questions |
| `jobs_candidateapplication` | `education_analysis` | `TEXT` | — | NOT NULL, Blank | Education alignment rationale |
| `jobs_candidateapplication` | `skill_analysis_text` | `TEXT` | — | NOT NULL, Blank | Skills alignment rationale |
| `jobs_candidateapplication` | `timeline` | `JSONB` | — | NOT NULL, Blank, Default `[]` | Milestone audit timeline |
| `jobs_candidateapplication` | `screenshots` | `JSONB` | — | NOT NULL, Blank, Default `[]` | Captured session snapshot refs |
| `jobs_candidateapplication` | `transcript` | `JSONB` | — | NOT NULL, Blank, Default `[]` | Full interview dialogue history |
| `jobs_candidateapplication` | `questionnaire_id` | `BIGINT` | FK / UNIQUE | NULL, Blank, OneToOne, Indexed, `ON DELETE SET NULL` -> `jobs_applicationquestionnaire.id` | Linked questionnaire |
| `jobs_candidateapplication` | `voluntary_disclosure_id` | `BIGINT` | FK / UNIQUE | NULL, Blank, OneToOne, Indexed, `ON DELETE SET NULL` -> `jobs_voluntarydisclosure.id` | Linked diversity disclosure |
| `jobs_candidateapplication` | `created_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now_add` | Submission timestamp |
| `jobs_candidateapplication` | `updated_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now` | Last update timestamp |
| `jobs_interviewanswer` | `id` | `BIGINT` (`BigAutoField`) | PK | NOT NULL, Auto-increment | Interview answer row ID |
| `jobs_interviewanswer` | `application_id` | `VARCHAR(64)` | FK | NOT NULL, Indexed, Unique with `question_id`, `ON DELETE CASCADE` -> `jobs_candidateapplication.id` | Linked candidate application |
| `jobs_interviewanswer` | `question_id` | `VARCHAR(150)` | — | NOT NULL, Unique with `application_id` | Question identifier |
| `jobs_interviewanswer` | `transcript` | `TEXT` | — | NOT NULL, Blank | Transcribed spoken answer |
| `jobs_interviewanswer` | `recording_object_key` | `VARCHAR(500)` | — | NOT NULL, Blank | Cloudflare R2 recording key |
| `jobs_interviewanswer` | `recording_content_type` | `VARCHAR(100)` | — | NOT NULL, Blank | Recording MIME content type |
| `jobs_interviewanswer` | `recording_size` | `BIGINT` | — | NULL, Blank, >= 0 | Recording byte size |
| `jobs_interviewanswer` | `upload_status` | `VARCHAR(20)` | — | NOT NULL, Default `"pending"`, Choices (`pending`, `uploaded`, `failed`) | R2 upload verification state |
| `jobs_interviewanswer` | `created_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now_add` | Creation timestamp |
| `jobs_interviewanswer` | `updated_at` | `TIMESTAMPTZ` | — | NOT NULL, `auto_now` | Last update timestamp |

### 4.8.3 PostgreSQL Schema Definitions (DDL Reference)

The following PostgreSQL DDL mirrors the active Django models and migrations (`JSONField` maps to `JSONB`, `AutoField`/`BigAutoField` to `BIGINT GENERATED BY DEFAULT AS IDENTITY`, and `DateTimeField` to `TIMESTAMPTZ`):

```sql
CREATE TABLE countries (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    iso2 VARCHAR(2) NOT NULL UNIQUE,
    iso3 VARCHAR(3) NOT NULL DEFAULT '',
    phone_code VARCHAR(32) NOT NULL DEFAULT '',
    aliases VARCHAR(255) NOT NULL DEFAULT ''
);
CREATE INDEX countries_name_idx ON countries (name);

CREATE TABLE cities (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    country_id BIGINT NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
    state VARCHAR(150) NOT NULL DEFAULT '',
    latitude NUMERIC(10,7),
    longitude NUMERIC(10,7),
    CONSTRAINT uniq_city_country_name_state UNIQUE (country_id, name, state)
);
CREATE INDEX cities_country_name_idx ON cities (country_id, name);

CREATE TABLE accounts_user (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    password VARCHAR(128) NOT NULL,
    last_login TIMESTAMPTZ,
    is_superuser BOOLEAN NOT NULL DEFAULT FALSE,
    first_name VARCHAR(150) NOT NULL DEFAULT '',
    last_name VARCHAR(150) NOT NULL DEFAULT '',
    is_staff BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    date_joined TIMESTAMPTZ NOT NULL,
    email VARCHAR(254) NOT NULL UNIQUE,
    full_name VARCHAR(150) NOT NULL DEFAULT '',
    role VARCHAR(20),
    recruiter_status VARCHAR(20) NOT NULL DEFAULT 'none',
    recruiter_reviewed_at TIMESTAMPTZ,
    recruiter_reviewed_by_id BIGINT REFERENCES accounts_user(id) ON DELETE SET NULL
);

CREATE TABLE accounts_candidateprofile (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE REFERENCES accounts_user(id) ON DELETE CASCADE,
    phone VARCHAR(20) NOT NULL DEFAULT '',
    location VARCHAR(150) NOT NULL DEFAULT '',
    education VARCHAR(200) NOT NULL DEFAULT '',
    skills TEXT NOT NULL DEFAULT '',
    experience TEXT NOT NULL DEFAULT '',
    avatar_r2_key VARCHAR(500) NOT NULL DEFAULT '',
    avatar_url VARCHAR(1000) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE accounts_recruiterprofile (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE REFERENCES accounts_user(id) ON DELETE CASCADE,
    company_name VARCHAR(200) NOT NULL DEFAULT '',
    designation VARCHAR(150) NOT NULL DEFAULT '',
    company_website VARCHAR(200) NOT NULL DEFAULT '',
    contact_number VARCHAR(20) NOT NULL DEFAULT '',
    avatar_r2_key VARCHAR(500) NOT NULL DEFAULT '',
    avatar_url VARCHAR(1000) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE jobs_plan (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    price_cents INTEGER NOT NULL DEFAULT 0 CHECK (price_cents >= 0),
    billing_cycle VARCHAR(50) NOT NULL DEFAULT 'monthly',
    status VARCHAR(50) NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE jobs_planfeature (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    plan_id BIGINT NOT NULL REFERENCES jobs_plan(id) ON DELETE CASCADE,
    feature_key VARCHAR(100) NOT NULL,
    feature_value VARCHAR(255) NOT NULL,
    UNIQUE (plan_id, feature_key)
);

CREATE TABLE jobs_organizationsubscription (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    organization_id VARCHAR(64) NOT NULL DEFAULT 'default_org',
    plan_id BIGINT NOT NULL REFERENCES jobs_plan(id) ON DELETE PROTECT,
    start_date TIMESTAMPTZ NOT NULL,
    end_date TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL
);
CREATE UNIQUE INDEX uniq_active_subscription_per_org ON jobs_organizationsubscription (organization_id) WHERE is_active = TRUE;

CREATE TABLE jobs_apikey (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    organization_id BIGINT NOT NULL UNIQUE REFERENCES jobs_organizationsubscription(id) ON DELETE CASCADE,
    key VARCHAR(255) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    expires_at TIMESTAMPTZ
);

CREATE TABLE jobs_jobpost (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    organization_id VARCHAR(64) NOT NULL DEFAULT 'default_org',
    company_name VARCHAR(255) NOT NULL,
    job_title VARCHAR(255) NOT NULL,
    department VARCHAR(255),
    location VARCHAR(255) NOT NULL,
    interview_duration INTEGER NOT NULL DEFAULT 30 CHECK (interview_duration >= 0),
    jd_type VARCHAR(20) NOT NULL DEFAULT 'basic',
    employment_type VARCHAR(50) NOT NULL,
    work_mode VARCHAR(50) NOT NULL,
    experience_level VARCHAR(50) NOT NULL,
    basic_requirements TEXT NOT NULL DEFAULT '',
    recruiter_questions JSONB NOT NULL DEFAULT '[]'::jsonb,
    generated_description TEXT,
    description_source VARCHAR(10) NOT NULL DEFAULT 'ai',
    description_version INTEGER NOT NULL DEFAULT 0 CHECK (description_version >= 0),
    extracted_requirements JSONB,
    expiry_date DATE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE jobs_candidateinfo (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    organization_id VARCHAR(64) NOT NULL DEFAULT 'default_org',
    name VARCHAR(255) NOT NULL,
    email VARCHAR(254) NOT NULL,
    phone VARCHAR(20),
    location VARCHAR(255),
    interview_conducted_language VARCHAR(50) NOT NULL DEFAULT 'english',
    resume VARCHAR(100),
    resume_text TEXT,
    parsed_data JSONB,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uniq_candidate_email_per_org UNIQUE (organization_id, email)
);

CREATE TABLE jobs_applicationquestionnaire (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    organization_id VARCHAR(64) NOT NULL DEFAULT 'default_org',
    right_to_work_uk_ie VARCHAR(100),
    communication_preference VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE jobs_voluntarydisclosure (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    organization_id VARCHAR(64) NOT NULL DEFAULT 'default_org',
    age_band VARCHAR(32),
    disability VARCHAR(32),
    ethnicity_group VARCHAR(32),
    ethnicity_detail VARCHAR(40),
    ethnicity_self_description VARCHAR(200),
    religion_or_belief VARCHAR(32),
    religion_self_description VARCHAR(150),
    sex VARCHAR(30),
    sex_self_description VARCHAR(80),
    gender_same_as_sex_at_birth VARCHAR(32),
    sexual_orientation VARCHAR(32),
    sexual_orientation_self_description VARCHAR(120),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE jobs_application (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    organization_id VARCHAR(64) NOT NULL DEFAULT 'default_org',
    candidate_id BIGINT NOT NULL REFERENCES jobs_candidateinfo(id) ON DELETE CASCADE,
    job_post_id BIGINT NOT NULL REFERENCES jobs_jobpost(id) ON DELETE CASCADE,
    questionnaire_id BIGINT UNIQUE REFERENCES jobs_applicationquestionnaire(id) ON DELETE SET NULL,
    voluntary_disclosure_id BIGINT UNIQUE REFERENCES jobs_voluntarydisclosure(id) ON DELETE SET NULL,
    compatibility_analysis JSONB,
    similarity_score DOUBLE PRECISION,
    recommendation VARCHAR(50),
    status VARCHAR(50) NOT NULL DEFAULT 'pending',
    applied_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    UNIQUE (candidate_id, job_post_id)
);

CREATE TABLE jobs_interview (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    organization_id VARCHAR(64) NOT NULL DEFAULT 'default_org',
    application_id BIGINT UNIQUE REFERENCES jobs_application(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'scheduled',
    scheduled_start TIMESTAMPTZ,
    scheduled_end TIMESTAMPTZ,
    timezone_name VARCHAR(64),
    conducted_language VARCHAR(64),
    start_time TIMESTAMPTZ,
    end_time TIMESTAMPTZ,
    current_question_index INTEGER NOT NULL DEFAULT 0 CHECK (current_question_index >= 0),
    retell_call_id VARCHAR(64) UNIQUE,
    forced BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE jobs_interviewquestion (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    interview_id BIGINT NOT NULL REFERENCES jobs_interview(id) ON DELETE CASCADE,
    question_text TEXT NOT NULL,
    "order" INTEGER NOT NULL CHECK ("order" >= 0),
    answer_text TEXT,
    answered_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    UNIQUE (interview_id, "order")
);

CREATE TABLE jobs_interviewinvitation (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    interview_id BIGINT NOT NULL REFERENCES jobs_interview(id) ON DELETE CASCADE,
    token VARCHAR(150) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE jobs_interviewtranscript (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    interview_id BIGINT NOT NULL UNIQUE REFERENCES jobs_interview(id) ON DELETE CASCADE,
    text_version TEXT NOT NULL DEFAULT '',
    json_version JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE jobs_interviewresult (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    interview_id BIGINT NOT NULL UNIQUE REFERENCES jobs_interview(id) ON DELETE CASCADE,
    overall_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    recommendation VARCHAR(64) NOT NULL DEFAULT 'conditional',
    created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE jobs_interviewresultimage (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    result_id BIGINT NOT NULL REFERENCES jobs_interviewresult(id) ON DELETE CASCADE,
    image VARCHAR(100) NOT NULL,
    uploaded_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE jobs_jobopening (
    id VARCHAR(64) PRIMARY KEY,
    company VARCHAR(150) NOT NULL DEFAULT 'BRDigitech',
    company_logo_bg VARCHAR(50) NOT NULL DEFAULT 'bg-indigo-600',
    title VARCHAR(200) NOT NULL,
    location VARCHAR(150) NOT NULL DEFAULT 'Remote',
    department VARCHAR(150) NOT NULL DEFAULT 'Engineering',
    employment_type VARCHAR(50) NOT NULL DEFAULT 'Full Time',
    work_mode VARCHAR(50) NOT NULL DEFAULT 'Remote',
    experience VARCHAR(100) NOT NULL DEFAULT 'Entry Level',
    salary_range VARCHAR(100) NOT NULL DEFAULT '',
    posted_date VARCHAR(50) NOT NULL DEFAULT '',
    expiry_status VARCHAR(50) NOT NULL DEFAULT 'Active',
    expiry_date VARCHAR(50) NOT NULL DEFAULT '',
    interview_duration VARCHAR(50) NOT NULL DEFAULT '20 Mins',
    id_type VARCHAR(100) NOT NULL DEFAULT 'Passport / National ID',
    description TEXT NOT NULL DEFAULT '',
    responsibilities JSONB NOT NULL DEFAULT '[]'::jsonb,
    required_qualifications JSONB NOT NULL DEFAULT '[]'::jsonb,
    technical_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
    interview_questions JSONB NOT NULL DEFAULT '[]'::jsonb,
    preferred_qualifications JSONB NOT NULL DEFAULT '[]'::jsonb,
    benefits JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_by_id BIGINT REFERENCES accounts_user(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE jobs_candidateapplication (
    id VARCHAR(64) PRIMARY KEY,
    candidate_id BIGINT REFERENCES accounts_user(id) ON DELETE SET NULL,
    job_id VARCHAR(64) NOT NULL REFERENCES jobs_jobopening(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    email VARCHAR(254) NOT NULL,
    phone VARCHAR(50) NOT NULL DEFAULT '',
    location VARCHAR(150) NOT NULL DEFAULT '',
    country_id BIGINT REFERENCES countries(id) ON DELETE SET NULL,
    city_id BIGINT REFERENCES cities(id) ON DELETE SET NULL,
    experience VARCHAR(100) NOT NULL DEFAULT '',
    experience_title VARCHAR(255) NOT NULL DEFAULT '',
    experience_desc TEXT NOT NULL DEFAULT '',
    education VARCHAR(255) NOT NULL DEFAULT '',
    education_institute VARCHAR(255) NOT NULL DEFAULT '',
    career_level VARCHAR(100) NOT NULL DEFAULT 'Entry Level',
    interview_language VARCHAR(50) NOT NULL DEFAULT 'English',
    applied_date VARCHAR(50) NOT NULL DEFAULT '',
    resume_file_name VARCHAR(255) NOT NULL DEFAULT 'Resume.pdf',
    resume_file VARCHAR(100),
    resume_r2_key VARCHAR(500) NOT NULL DEFAULT '',
    resume_r2_url VARCHAR(1000) NOT NULL DEFAULT '',
    match_score INTEGER NOT NULL DEFAULT 0,
    skills_match_score INTEGER NOT NULL DEFAULT 0,
    experience_match_score INTEGER NOT NULL DEFAULT 0,
    education_match_score INTEGER NOT NULL DEFAULT 0,
    recommendation VARCHAR(50) NOT NULL DEFAULT 'Not Recommended',
    eligibility VARCHAR(50) NOT NULL DEFAULT 'Not Eligible',
    status VARCHAR(50) NOT NULL DEFAULT 'Application Submitted',
    overall_score INTEGER NOT NULL DEFAULT 0,
    scheduled_interview_at TIMESTAMPTZ,
    interview_started_at TIMESTAMPTZ,
    interview_ended_at TIMESTAMPTZ,
    retell_call_id VARCHAR(128) NOT NULL DEFAULT '',
    did_session_id VARCHAR(128) NOT NULL DEFAULT '',
    retell_recording_url VARCHAR(1000) NOT NULL DEFAULT '',
    recruiter_approved_interview BOOLEAN NOT NULL DEFAULT FALSE,
    ai_feedback TEXT NOT NULL DEFAULT '',
    skills_matched JSONB NOT NULL DEFAULT '[]'::jsonb,
    skills_missing JSONB NOT NULL DEFAULT '[]'::jsonb,
    parsed_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    interview_questions JSONB NOT NULL DEFAULT '[]'::jsonb,
    education_analysis TEXT NOT NULL DEFAULT '',
    skill_analysis_text TEXT NOT NULL DEFAULT '',
    timeline JSONB NOT NULL DEFAULT '[]'::jsonb,
    screenshots JSONB NOT NULL DEFAULT '[]'::jsonb,
    transcript JSONB NOT NULL DEFAULT '[]'::jsonb,
    questionnaire_id BIGINT UNIQUE REFERENCES jobs_applicationquestionnaire(id) ON DELETE SET NULL,
    voluntary_disclosure_id BIGINT UNIQUE REFERENCES jobs_voluntarydisclosure(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE jobs_didechosession (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    organization_id VARCHAR(64) NOT NULL DEFAULT 'default_org',
    interview_id BIGINT REFERENCES jobs_interview(id) ON DELETE CASCADE,
    candidate_application_id VARCHAR(64) REFERENCES jobs_candidateapplication(id) ON DELETE CASCADE,
    retell_call_id VARCHAR(128) NOT NULL DEFAULT '',
    session_id VARCHAR(128) NOT NULL UNIQUE,
    session_url VARCHAR(1000) NOT NULL,
    encrypted_echo_token TEXT NOT NULL,
    bridge_token_hash VARCHAR(64) NOT NULL UNIQUE,
    status VARCHAR(32) NOT NULL DEFAULT 'created',
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE jobs_interviewanswer (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    application_id VARCHAR(64) NOT NULL REFERENCES jobs_candidateapplication(id) ON DELETE CASCADE,
    question_id VARCHAR(150) NOT NULL,
    transcript TEXT NOT NULL DEFAULT '',
    recording_object_key VARCHAR(500) NOT NULL DEFAULT '',
    recording_content_type VARCHAR(100) NOT NULL DEFAULT '',
    recording_size BIGINT CHECK (recording_size >= 0),
    upload_status VARCHAR(20) NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT unique_interview_answer_question UNIQUE (application_id, question_id)
);

CREATE TABLE jobs_jobtitle (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    title VARCHAR(120) NOT NULL UNIQUE,
    department VARCHAR(50) NOT NULL,
    seniority VARCHAR(10) NOT NULL DEFAULT '',
    normalized VARCHAR(120) NOT NULL
);

CREATE TABLE jobs_location (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    country VARCHAR(80) NOT NULL,
    area VARCHAR(140) NOT NULL,
    normalized VARCHAR(160) NOT NULL,
    UNIQUE (country, area)
);
```

---

## 4.9 Database Tables / Collections Details

### 4.9.1 User & Profile Tables (`accounts`)
* **`accounts_user`**: Custom `AbstractUser` with email-based authentication (`USERNAME_FIELD = "email"`), role assignments (`recruiter`, `candidate`, `admin`), recruiter approval state (`recruiter_status`), and self-referential audit link (`recruiter_reviewed_by_id`).
* **`accounts_candidateprofile` & `accounts_recruiterprofile`**: One-to-One profile extensions storing candidate resume metadata, recruiter company details, and Cloudflare R2 avatar keys (`avatar_r2_key`).

### 4.9.2 Multi-Tenant Recruitment, Interview & Subscription Tables (`jobs`)
* **Catalogs & Locations**: `countries` and `cities` (composite index `(country_id, name)` and unique constraint `uniq_city_country_name_state`) power structured candidate location selection; `jobs_jobtitle` and `jobs_location` provide global autocomplete catalogs.
* **Multi-Tenant Recruitment**: `jobs_jobpost`, `jobs_candidateinfo` (unique email per `organization_id`), `jobs_applicationquestionnaire`, `jobs_voluntarydisclosure`, and `jobs_application` (unique `(candidate_id, job_post_id)`) isolate organization data via `organization_id`.
* **Interview & AI Media**: `jobs_interview` (tracks `retell_call_id` and timing), `jobs_didechosession` (stores `session_id`, `session_url`, Fernet-encrypted `encrypted_echo_token`, `bridge_token_hash`, and `retell_call_id` for both `Interview` and `CandidateApplication`), `jobs_interviewquestion`, `jobs_interviewinvitation`, `jobs_interviewtranscript`, `jobs_interviewresult`, and `jobs_interviewresultimage`.
* **Subscriptions & API Access**: `jobs_plan`, `jobs_planfeature`, `jobs_organizationsubscription` (partial unique constraint `uniq_active_subscription_per_org` where `is_active = True`), and `jobs_apikey` (`OneToOneField` to `OrganizationSubscription`).
* **Core Portal**: `jobs_jobopening`, `jobs_candidateapplication` (stores Gemini 4-tier ATS match scores, `country_id`/`city_id`, `retell_call_id`, `did_session_id`, `retell_recording_url`, R2 resume keys, and `transcript`), and `jobs_interviewanswer` (`unique_interview_answer_question`).

### 4.9.3 Relationships Between Tables
* **1:1 Relationships**: `accounts_user` ↔ `accounts_candidateprofile`; `accounts_user` ↔ `accounts_recruiterprofile`; `jobs_application` ↔ `jobs_applicationquestionnaire`; `jobs_application` ↔ `jobs_voluntarydisclosure`; `jobs_candidateapplication` ↔ `jobs_applicationquestionnaire`; `jobs_candidateapplication` ↔ `jobs_voluntarydisclosure`; `jobs_application` ↔ `jobs_interview`; `jobs_interview` ↔ `jobs_interviewtranscript`; `jobs_interview` ↔ `jobs_interviewresult`; `jobs_organizationsubscription` ↔ `jobs_apikey`.
* **1:N Relationships**: `countries` → `cities`; `countries` → `jobs_candidateapplication`; `cities` → `jobs_candidateapplication`; `accounts_user` → `jobs_jobopening`; `accounts_user` → `jobs_candidateapplication`; `jobs_jobopening` → `jobs_candidateapplication`; `jobs_candidateapplication` → `jobs_interviewanswer`; `jobs_candidateapplication` → `jobs_didechosession`; `jobs_candidateinfo` → `jobs_application`; `jobs_jobpost` → `jobs_application`; `jobs_interview` → `jobs_interviewquestion`, `jobs_interviewinvitation`, `jobs_didechosession`; `jobs_interviewresult` → `jobs_interviewresultimage`; `jobs_plan` → `jobs_planfeature`, `jobs_organizationsubscription`.

### 4.9.4 Security and Data Integrity
* **Credential & Token Security**: Passwords use Django's PBKDF2/SHA-256 hashing; D-ID Echo tokens are Fernet-encrypted (`encrypted_echo_token`) and WebSocket bridge tokens are stored as SHA-256 hashes (`bridge_token_hash`).
* **Presigned Cloudflare R2 URLs**: Resumes, avatars, and recordings are stored in Cloudflare R2 and served via time-bounded presigned URLs.
* **Constraint Enforcement**: Unique constraints (`uniq_candidate_email_per_org`, `uniq_city_country_name_state`, `uniq_active_subscription_per_org`, `unique_interview_answer_question`) prevent duplicate or conflicting records.

### 4.9.5 Scalability Considerations
* **Zero Database File Bloat**: Binary resumes, avatars, and media recordings reside in Cloudflare R2 rather than PostgreSQL BLOBs.
* **Indexed Multi-Tenant & Location Queries**: Composite indexes on `(organization_id, created_at)`, `(country_id, name)`, `retell_call_id`, and `status` keep high-volume queries fast.

## 4.10 Chapter Summary

This chapter presented the comprehensive software design of the **AI-Powered Automated Recruitment System**. The layered architecture separates presentation, API dispatching, business/AI computation, relational storage, and cloud object hosting. Detailed UML behavioral and structural models (Activity Diagrams, Class Diagram, Sequence Diagrams, State Transition Diagrams) and Data Flow Diagrams (Level 1 and Level 2) provide a formal engineering specification for the platform.

The data design establishes the schema for user accounts, job requisitions, candidate applications, and granular interview answers, supported by comprehensive data dictionaries, ER diagrams, and Cloudflare R2 cloud storage workflows. This design fully realizes the requirements specified in the SRS document and provides the authoritative foundation for system verification and deployment.

---

## Bibliography

1. Django Software Foundation, "Django documentation," https://docs.djangoproject.com/, accessed: Oct. 2026.
2. Encode OSS Ltd., "Django REST framework," https://www.django-rest-framework.org/, accessed: Oct. 2026.
3. Google, "Gemini API documentation," https://ai.google.dev/gemini-api/docs, accessed: Oct. 2026.
4. Cloudflare Inc., "Cloudflare R2 documentation," https://developers.cloudflare.com/r2/, accessed: Nov. 2026.
5. Retell AI, "Retell AI Voice documentation," https://docs.retellai.com/, accessed: Oct. 2026.
6. PostgreSQL Global Development Group, "PostgreSQL 16 documentation," https://www.postgresql.org/docs/, accessed: Oct. 2026.
7. Vercel Inc., "Next.js documentation," https://nextjs.org/docs, accessed: Nov. 2026.
