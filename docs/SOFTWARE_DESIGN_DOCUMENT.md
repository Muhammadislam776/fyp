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

### Figure 4.7: Entity Relationship Diagram

```mermaid
erDiagram
    User ||--o| CandidateProfile : "1:1"
    User ||--o| RecruiterProfile : "1:1"
    User ||--o{ JobOpening : "1:N"
    User ||--o{ CandidateApplication : "1:N"
    JobOpening ||--o{ CandidateApplication : "1:N"
    CandidateApplication ||--o{ InterviewAnswer : "1:N"

    User {
        bigint id PK
        varchar email UK
        varchar password
        varchar full_name
        varchar role
        varchar recruiter_status
        boolean is_active
        datetime date_joined
    }

    CandidateProfile {
        bigint id PK
        bigint user_id FK
        varchar phone
        varchar location
        varchar education
        text skills
        text experience
        varchar avatar_r2_key
        varchar avatar_url
    }

    RecruiterProfile {
        bigint id PK
        bigint user_id FK
        varchar company_name
        varchar designation
        varchar company_website
        varchar contact_number
        varchar avatar_r2_key
        varchar avatar_url
    }

    JobOpening {
        varchar id PK
        varchar title
        varchar company
        varchar department
        varchar employment_type
        varchar work_mode
        varchar experience
        varchar interview_duration
        varchar salary_range
        text description
        jsonb technical_skills
        jsonb required_qualifications
        bigint created_by_id FK
        datetime created_at
    }

    CandidateApplication {
        varchar id PK
        bigint candidate_id FK
        varchar job_id FK
        varchar name
        varchar email
        varchar phone
        varchar status
        integer match_score
        integer skills_match_score
        integer experience_match_score
        integer education_match_score
        integer overall_score
        datetime scheduled_interview_at
        text ai_feedback
        varchar resume_r2_key
        varchar resume_r2_url
        jsonb timeline
        jsonb transcript
        datetime created_at
    }

    InterviewAnswer {
        bigint id PK
        varchar application_id FK
        varchar question_id
        text transcript
        varchar recording_object_key
        varchar recording_content_type
        bigint recording_size
        varchar upload_status
        datetime created_at
    }
```

### 4.7.2 Database Architecture
The platform combines a relational database with cloud object storage:
1. **Primary Relational Store (PostgreSQL 16):**
   * Manages relational integrity across users, roles, jobs, applications, and answer foreign keys.
   * Leverages JSONB fields for unstructured audit logs (`timeline`), dynamic skills arrays (`technical_skills`), and dialogue messages (`transcript`).
   * Enforces composite unique constraints, e.g., `unique_interview_answer_question` on `(application_id, question_id)` preventing duplicate answer corruption.
2. **Cloud Object Store (Cloudflare R2):**
   * Zero-egress fee S3-compatible storage bucket `ai-interview-recording`.
   * Directly stores large binary payloads (multi-page resumes, WebM candidate video chunks, profile pictures).
   * Generates time-bounded presigned URLs (TTL 3600 seconds) for secure viewing and downloading by authorized recruiters and candidates.

---

## 4.8 Database Schema Diagram & Data Dictionary

### 4.8.1 Data Dictionary

#### Table 4.1: `accounts_user`
| Field Name | Data Type | Size / Constraint | Description |
| :--- | :--- | :--- | :--- |
| `id` | BigInt | Primary Key, Auto | Unique user identity |
| `email` | VarChar | 254, Unique, Not Null | Login email address |
| `password` | VarChar | 128, Not Null | PBKDF2/SHA-256 hashed password |
| `full_name` | VarChar | 150, Blank | Full name of the user |
| `role` | VarChar | 20, Choices (`admin`, `recruiter`, `candidate`) | System access role |
| `recruiter_status` | VarChar | 20, Choices (`none`, `pending`, `approved`, `rejected`) | Administrative recruiter verification |
| `is_active` | Boolean | Default True | User account active flag |
| `date_joined` | DateTime | Auto now add | Account creation timestamp |

#### Table 4.2: `accounts_candidateprofile`
| Field Name | Data Type | Size / Constraint | Description |
| :--- | :--- | :--- | :--- |
| `id` | BigInt | Primary Key, Auto | Profile identity |
| `user_id` | BigInt | OneToOneField -> `accounts_user.id` | Associated candidate user |
| `phone` | VarChar | 20, Blank | Contact telephone number |
| `location` | VarChar | 150, Blank | City and country of residence |
| `education` | VarChar | 200, Blank | Primary academic degree |
| `skills` | Text | Blank | Semicolon-separated skill tags |
| `experience` | Text | Blank | Summary of professional experience |
| `avatar_r2_key` | VarChar | 500, Blank | Cloudflare R2 object key for avatar |
| `avatar_url` | VarChar | 1000, Blank | Public or presigned URL for avatar |

#### Table 4.3: `jobs_jobopening`
| Field Name | Data Type | Size / Constraint | Description |
| :--- | :--- | :--- | :--- |
| `id` | VarChar | 64, Primary Key (`job-xxxxxxxx`) | Unique job opening identifier |
| `company` | VarChar | 150, Not Null | Hiring organization name |
| `title` | VarChar | 200, Not Null | Job designation title |
| `location` | VarChar | 150, Default "Remote" | Job location / work mode |
| `department` | VarChar | 150, Default "Engineering" | Department name |
| `employment_type` | VarChar | 50, Default "Full Time" | Contract type |
| `experience` | VarChar | 100, Default "Entry Level" | Seniority requirement |
| `interview_duration`| VarChar | 50, Default "5 minutes" | Dictates interview question count |
| `description` | Text | Blank | Full job description text |
| `technical_skills` | JSONB | Default `[]` | List of required technical tools |
| `created_by_id` | BigInt | ForeignKey -> `accounts_user.id` | Recruiter who posted the job |
| `created_at` | DateTime | Auto now add | Record creation timestamp |

#### Table 4.4: `jobs_candidateapplication`
| Field Name | Data Type | Size / Constraint | Description |
| :--- | :--- | :--- | :--- |
| `id` | VarChar | 64, Primary Key (`cand-xxxxxxxx`) | Unique application reference |
| `job_id` | VarChar | 64, ForeignKey -> `jobs_jobopening.id` | Target job requisition |
| `candidate_id` | BigInt | ForeignKey -> `accounts_user.id` | Applicant user |
| `name` | VarChar | 150, Not Null | Candidate full name |
| `email` | VarChar | 254, Not Null | Candidate email |
| `status` | VarChar | 50, Default "Application Submitted" | Current recruitment stage |
| `match_score` | Integer | Range: 0–100, Default 75 | Gemini ATS Overall Compatibility Score |
| `skills_match_score`| Integer | Range: 0–100, Default 80 | Gemini ATS Skills Alignment Score |
| `experience_match_score`| Integer | Range: 0–100, Default 60 | Gemini ATS Work Experience Score |
| `education_match_score`| Integer | Range: 0–100, Default 100 | Gemini ATS Education Qualification Score |
| `overall_score` | Integer | Range: 0–100, Default 0 | Evaluated interview performance score |
| `scheduled_interview_at`| DateTime | Nullable | Scheduled interview date and time |
| `ai_feedback` | Text | Blank | Sophia Vance evaluation summary |
| `resume_r2_key` | VarChar | 500, Blank | Cloudflare R2 object path for resume |
| `resume_r2_url` | VarChar | 1000, Blank | Direct URL for resume download |
| `timeline` | JSONB | Default `[]` | Array of milestone audit events |
| `transcript` | JSONB | Default `[]` | Real-time chat dialogue history |
| `created_at` | DateTime | Auto now add | Submission timestamp |

#### Table 4.5: `jobs_interviewanswer`
| Field Name | Data Type | Size / Constraint | Description |
| :--- | :--- | :--- | :--- |
| `id` | BigInt | Primary Key, Auto | Answer record identity |
| `application_id` | VarChar | 64, ForeignKey -> `jobs_candidateapplication.id` | Linked candidate application |
| `question_id` | VarChar | 150, Not Null | Question identity string |
| `transcript` | Text | Blank | Speech-to-text response string |
| `recording_object_key`| VarChar | 500, Blank | Cloudflare R2 key for video chunk |
| `recording_size` | BigInt | Nullable | Recording chunk size in bytes |
| `upload_status` | VarChar | 20, Choices (`pending`, `uploaded`, `failed`) | Cloudflare R2 verification status |
| `created_at` | DateTime | Auto now add | Upload timestamp |

---

## 4.9 Database Tables / Collections Details

### 4.9.1 User Collection / Table
Stores authentication credentials, user role assignments, and links to specialized `CandidateProfile` and `RecruiterProfile` records. Enforces RBAC permissions at the view level through Django's custom permission classes (`IsCandidate`, `IsApprovedRecruiter`, `IsAdmin`).

### 4.9.2 Core Data Collection
1. **`jobs_jobopening`:** Stores corporate job posts, qualifications, and the `interview_duration` field which controls interview length and question count (5 questions for 5 minutes; 10 questions for 10 minutes).
2. **`jobs_candidateapplication`:** Central operational record tracking the candidate's journey from initial resume screening to final interview evaluation. Holds the 4-tier match score generated by Google Gemini 3.5 Flash and Cloudflare R2 storage keys.
3. **`jobs_interviewanswer`:** Granular per-question recording table storing video chunks in Cloudflare R2 and transcribed answers in PostgreSQL.

### 4.9.3 Relationships Between Tables
* **1:1 Relationships:** `User` to `CandidateProfile`; `User` to `RecruiterProfile`.
* **1:N Relationships:** `User` (Recruiter) to `JobOpening`; `JobOpening` to `CandidateApplication`; `CandidateApplication` to `InterviewAnswer`.
* **Referential Integrity:** `on_delete=models.CASCADE` ensures that deleting a candidate application automatically purges associated interview answers; `on_delete=models.SET_NULL` retains job openings if a recruiter account is archived.

### 4.9.4 Security and Data Integrity
* **Password Hashing:** Passwords are encrypted using Django's default PBKDF2 with SHA-256 and salt.
* **Presigned Cloudflare R2 URLs:** Raw R2 bucket credentials are never exposed to the client. All access to private resumes and interview video recordings is brokered through time-bounded presigned URLs.
* **Input Validation & Anti-Tampering:** Unique constraints (`unique_interview_answer_question`) prevent overwriting previous answers. Interview completion status permanently locks subsequent submissions.

### 4.9.5 Scalability Considerations
* **Zero Database File Bloat:** Resumes and video chunks are stored directly in Cloudflare R2, keeping the PostgreSQL database lightweight and fast.
* **Stateless API:** Django REST Framework APIs are stateless, allowing horizontal scaling across multiple Gunicorn workers behind a reverse proxy (Nginx).
* **Indexed Queries:** Primary keys (`id`), foreign keys (`job_id`, `candidate_id`), and status columns are indexed to optimize queries on large candidate pools.

---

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
