import os
import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from accounts.models import User
from jobs.models import JobOpening, CandidateApplication

def run_seed():
    print("--- Seeding PostgreSQL Database with Real FYP Data ---")

    # 1. Ensure Recruiter User
    recruiter, created = User.objects.get_or_create(
        email="recruiter@example.com",
        defaults={
            "full_name": "Sarah Jenkins",
            "role": "recruiter",
        }
    )
    if created:
        recruiter.set_password("ExampleStrongPassword123!")
        recruiter.save()
        print("Created Recruiter user: recruiter@example.com")
    else:
        recruiter.role = "recruiter"
        recruiter.full_name = "Sarah Jenkins"
        recruiter.set_password("ExampleStrongPassword123!")
        recruiter.save()
        print("Updated Recruiter user: recruiter@example.com")

    # 2. Ensure Candidate Users
    candidate, created = User.objects.get_or_create(
        email="candidate@example.com",
        defaults={
            "full_name": "Muhammad Islam",
            "role": "candidate",
        }
    )
    if created:
        candidate.set_password("ExampleStrongPassword123!")
        candidate.save()
        print("Created Candidate user: candidate@example.com")
    else:
        candidate.role = "candidate"
        candidate.full_name = "Muhammad Islam"
        candidate.set_password("ExampleStrongPassword123!")
        candidate.save()
        print("Updated Candidate user: candidate@example.com")

    student, created = User.objects.get_or_create(
        email="student@example.com",
        defaults={
            "full_name": "Student Candidate",
            "role": "candidate",
        }
    )
    if created:
        student.set_password("ExampleStrongPassword123!")
        student.save()

    # 3. Seed Job Openings
    jobs_data = [
        {
            "id": "job-1",
            "company": "ERP",
            "company_logo_bg": "bg-blue-600",
            "title": "Packaging Engineer",
            "location": "London, UK",
            "department": "Packaging Engineering",
            "employment_type": "Full Time",
            "work_mode": "Remote",
            "experience": "Entry Level (0-3 Months)",
            "posted_date": "Sep 08, 2025",
            "expiry_status": "Expiring soon",
            "expiry_date": "Sep 18, 2025",
            "interview_duration": "15-20 Mins",
            "id_type": "Passport / National ID",
            "description": "Design and develop innovative packaging solutions for ERP products. This role requires a strong understanding of material science and CAD software to ensure package integrity and sustainability.",
            "responsibilities": [
                "Create packaging designs that meet product protection and cost-effectiveness goals.",
                "Collaborate with cross-functional teams to ensure packaging aligns with product specifications.",
                "Perform stress, drop, and sustainability tests on packaging materials."
            ],
            "required_qualifications": [
                "Bachelor's degree in Packaging Engineering, Mechanical Engineering, or related field.",
                "Proficiency in CAD software (e.g. SolidWorks, AutoCAD)."
            ],
            "technical_skills": ["CAD Modeling", "SolidWorks", "AutoCAD", "Material Science", "Stress Testing"],
            "preferred_qualifications": [
                "Experience with sustainable packaging materials and circular economy standards."
            ],
            "benefits": [
                "Competitive salary and comprehensive benefits package including paid time off.",
                "Flexible remote working options and home office allowance."
            ],
            "created_by": recruiter,
        },
        {
            "id": "job-2",
            "company": "BRDigitech",
            "company_logo_bg": "bg-indigo-600",
            "title": "Frontend Developer",
            "location": "Bahrain, Manama",
            "department": "Engineering",
            "employment_type": "Full Time",
            "work_mode": "Hybrid",
            "experience": "Entry Level (3-6 Months)",
            "posted_date": "Sep 05, 2025",
            "expiry_status": "Active",
            "expiry_date": "Oct 05, 2025",
            "interview_duration": "20-25 Mins",
            "id_type": "National ID / CPR",
            "description": "Build clean, responsive, and performant user interfaces using Next.js, React, and modern TypeScript. Collaborate directly with backend engineers to integrate REST APIs.",
            "responsibilities": [
                "Develop responsive client-facing web components using React and Tailwind CSS.",
                "Integrate RESTful APIs and handle asynchronous data streams.",
                "Ensure cross-browser compatibility and optimal performance scores."
            ],
            "required_qualifications": [
                "Bachelor's degree in Computer Science, Software Engineering, or related field.",
                "Solid foundation in HTML5, CSS3, JavaScript (ES6+), and TypeScript."
            ],
            "technical_skills": ["React", "Next.js", "TypeScript", "Tailwind CSS", "REST APIs"],
            "preferred_qualifications": [
                "Experience with Next.js App Router and state management libraries."
            ],
            "benefits": [
                "Health insurance coverage and annual performance bonus.",
                "Hybrid flexibility with 2 days remote per week."
            ],
            "created_by": recruiter,
        },
        {
            "id": "job-3",
            "company": "DEVSINK",
            "company_logo_bg": "bg-purple-600",
            "title": "Django Backend & Machine Learning Engineer",
            "location": "Remote (Pakistan Preferred)",
            "department": "AI & Powered Web Solutions",
            "employment_type": "Part Time",
            "work_mode": "Remote",
            "experience": "Fresher (0-2 Months)",
            "posted_date": "Sep 01, 2025",
            "expiry_status": "Active",
            "expiry_date": "Oct 01, 2025",
            "interview_duration": "25 Mins",
            "id_type": "CNIC / Passport",
            "description": "Develop and deploy scalable backend services using Django REST Framework and integrate machine learning inference pipelines for automated candidate evaluation.",
            "responsibilities": [
                "Build secure RESTful endpoints using Django REST Framework.",
                "Deploy and serve machine learning scoring and evaluation models.",
                "Design and maintain PostgreSQL database schemas and migrations."
            ],
            "required_qualifications": [
                "Bachelor's in Computer Science or Software Engineering.",
                "Proficiency with Python, Django, and PostgreSQL."
            ],
            "technical_skills": ["Python", "Django REST Framework", "Machine Learning", "PostgreSQL", "Docker"],
            "preferred_qualifications": [
                "Knowledge of NLP tokenization, prompt pipelines, and embeddings."
            ],
            "benefits": [
                "Work from home with flexible working hours.",
                "Opportunity to work directly on frontier AI interview technology."
            ],
            "created_by": recruiter,
        },
        {
            "id": "job-4",
            "company": "LBH",
            "company_logo_bg": "bg-emerald-600",
            "title": "DevOps & Cloud Engineer",
            "location": "Bahrain, Manama",
            "department": "Infrastructure",
            "employment_type": "Full Time",
            "work_mode": "On Site",
            "experience": "Mid Level (2-4 Years)",
            "posted_date": "Sep 01, 2025",
            "expiry_status": "Active",
            "expiry_date": "Sep 27, 2025",
            "interview_duration": "30 Mins",
            "id_type": "National ID",
            "description": "Manage AWS cloud infrastructure, configure CI/CD deployment pipelines, and optimize containerized microservices for high availability.",
            "responsibilities": [
                "Implement automated CI/CD pipelines using GitHub Actions.",
                "Provision and monitor AWS cloud infrastructure via Terraform.",
                "Oversee system security, SSL encryption, and database backups."
            ],
            "required_qualifications": [
                "Bachelor's degree in Information Technology or Computer Engineering.",
                "Demonstrated experience with AWS, Docker, and Linux systems."
            ],
            "technical_skills": ["AWS", "Docker", "Kubernetes", "Terraform", "CI/CD"],
            "preferred_qualifications": [
                "AWS Solutions Architect certification is a plus."
            ],
            "benefits": [
                "Relocation support and full private healthcare package.",
                "Annual training and certification budget."
            ],
            "created_by": recruiter,
        }
    ]

    for item in jobs_data:
        obj, created = JobOpening.objects.update_or_create(id=item["id"], defaults=item)
        print(f"{'Created' if created else 'Updated'} Job: {obj.title} ({obj.id})")

    # 4. Seed Candidate Applications
    applications_data = [
        {
            "id": "cand-1",
            "name": "Shanza",
            "email": "shanza.dev@gmail.com",
            "phone": "+92 301 4589210",
            "location": "Lahore, Pakistan",
            "job_id": "job-3",
            "experience": "1 year",
            "career_level": "Entry Level",
            "applied_date": "Sep 05, 2025",
            "resume_file_name": "Shanza_Resume_Backend_ML.pdf",
            "match_score": 75,
            "recommendation": "Recommended",
            "status": "Interview Completed",
            "overall_score": 60,
            "skills_matched": ["Python", "Django REST Framework", "Machine Learning", "PostgreSQL"],
            "skills_missing": ["Docker", "Kubernetes"],
            "education_analysis": "Bachelor's degree in Computer Science is a strong fit for DEVSINK's AI engineering team.",
            "skill_analysis_text": "The candidate possesses strong backend development skills with Python and Django. Good understanding of database schemas and ML fundamentals.",
            "timeline": [
                {"step": "Application Submitted", "date": "September 05, 2025 00:28", "completed": True},
                {"step": "Resume Screened (AI)", "date": "September 05, 2025 00:30", "completed": True},
                {"step": "Interview Completed", "date": "September 07, 2025 14:15", "completed": True}
            ],
            "screenshots": [
                {"id": "s1", "timestamp": "12:20:14 PM", "label": "Screenshot 01 - ID Verified"},
                {"id": "s2", "timestamp": "12:24:45 PM", "label": "Screenshot 02 - Active Response"},
                {"id": "s3", "timestamp": "12:29:10 PM", "label": "Screenshot 03 - Technical Explanation"}
            ],
            "transcript": [
                {"speaker": "AI Interviewer", "time": "12:20 AM", "text": "How would you build scalable APIs using Django REST Framework?"},
                {"speaker": "Candidate", "time": "12:21 AM", "text": "Yes, I will use DRF APIViews and ViewSets, implement token authentication, pagination, and database indexing. For asynchronous tasks, Celery with Redis can handle background emails and ML evaluation."},
                {"speaker": "AI Interviewer", "time": "12:25 AM", "text": "How familiar are you with PostgreSQL and raw SQL queries?"},
                {"speaker": "Candidate", "time": "12:26 AM", "text": "I have worked with PostgreSQL using Django ORM and direct SQL queries. I optimize database queries using select_related and prefetch_related to prevent N+1 query overhead."}
            ]
        },
        {
            "id": "cand-2",
            "name": "Ali",
            "email": "ali.tech@gmail.com",
            "phone": "+973 3345 8812",
            "location": "Bahrain, Manama",
            "job_id": "job-2",
            "experience": "<1 year",
            "career_level": "Entry Level",
            "applied_date": "Sep 06, 2025",
            "resume_file_name": "Ali_Resume_Web.pdf",
            "match_score": 35,
            "recommendation": "Not Recommended",
            "status": "Under Review",
            "overall_score": 0,
            "skills_matched": ["HTML5", "CSS3"],
            "skills_missing": ["React", "TypeScript", "Next.js", "Tailwind CSS"],
            "education_analysis": "Bachelor's degree in Information Systems meets minimum educational criteria.",
            "skill_analysis_text": "The candidate possesses basic HTML/CSS knowledge, but misses the core frontend stack required for the role (React, TypeScript, Next.js). Overall compatibility is below threshold.",
            "timeline": [
                {"step": "Application Submitted", "date": "September 06, 2025 11:45", "completed": True},
                {"step": "Resume Screened (AI)", "date": "September 06, 2025 11:46", "completed": True}
            ],
            "screenshots": [],
            "transcript": []
        },
        {
            "id": "cand-3",
            "name": "Hamza Tariq",
            "email": "hamza.t@outlook.com",
            "phone": "+92 321 7781290",
            "location": "Islamabad, Pakistan",
            "job_id": "job-3",
            "experience": "2 years",
            "career_level": "Mid Level",
            "applied_date": "Sep 07, 2025",
            "resume_file_name": "Hamza_Tariq_CV.pdf",
            "match_score": 88,
            "recommendation": "Recommended",
            "status": "Interview Scheduled",
            "overall_score": 0,
            "skills_matched": ["Python", "Django", "PostgreSQL", "Machine Learning", "Docker"],
            "skills_missing": [],
            "education_analysis": "Master's in Computer Science. Excellent alignment with technical requirements.",
            "skill_analysis_text": "Candidate has 2 years of production Python/Django experience and has trained NLP classifiers. Highly recommended.",
            "timeline": [
                {"step": "Application Submitted", "date": "September 07, 2025 09:12", "completed": True},
                {"step": "Resume Screened (AI)", "date": "September 07, 2025 09:15", "completed": True},
                {"step": "Interview Scheduled", "date": "September 08, 2025 10:00", "completed": True}
            ],
            "screenshots": [],
            "transcript": []
        },
        {
            "id": "cand-4",
            "name": "Ayesha Noor",
            "email": "ayesha.noor@gmail.com",
            "phone": "+44 7911 123456",
            "location": "London, UK",
            "job_id": "job-1",
            "experience": "1 year",
            "career_level": "Entry Level",
            "applied_date": "Sep 08, 2025",
            "resume_file_name": "Ayesha_Noor_Packaging.pdf",
            "match_score": 82,
            "recommendation": "Recommended",
            "status": "Interview Scheduled",
            "overall_score": 0,
            "skills_matched": ["CAD Modeling", "SolidWorks", "AutoCAD", "Material Science"],
            "skills_missing": ["Stress Testing"],
            "education_analysis": "BEng in Mechanical & Packaging Engineering from University of London.",
            "skill_analysis_text": "Strong portfolio in SolidWorks packaging prototypes and sustainable corrugated designs.",
            "timeline": [
                {"step": "Application Submitted", "date": "September 08, 2025 15:30", "completed": True},
                {"step": "Resume Screened (AI)", "date": "September 08, 2025 15:32", "completed": True},
                {"step": "Interview Scheduled", "date": "September 09, 2025 14:00", "completed": True}
            ],
            "screenshots": [],
            "transcript": []
        },
        {
            "id": "cand-5",
            "name": "Muhammad Islam",
            "email": "candidate@example.com",
            "candidate": candidate,
            "phone": "+92 300 9876543",
            "location": "Lahore, Pakistan",
            "job_id": "job-2",
            "experience": "1.5 years",
            "career_level": "Entry Level",
            "applied_date": "Sep 10, 2025",
            "resume_file_name": "Muhammad_Islam_Frontend.pdf",
            "match_score": 92,
            "recommendation": "Recommended",
            "status": "Interview Scheduled",
            "overall_score": 0,
            "skills_matched": ["React", "Next.js", "TypeScript", "Tailwind CSS"],
            "skills_missing": ["REST APIs"],
            "education_analysis": "Bachelor's in Computer Science. Strong modern web development portfolio.",
            "skill_analysis_text": "Candidate demonstrates high expertise with React 19, Next.js App Router, and responsive design systems.",
            "timeline": [
                {"step": "Application Submitted", "date": "September 10, 2025 11:20", "completed": True},
                {"step": "Resume Screened (AI)", "date": "September 10, 2025 11:22", "completed": True},
                {"step": "Interview Scheduled", "date": "September 12, 2025 16:00", "completed": True}
            ],
            "screenshots": [],
            "transcript": []
        }
    ]

    for item in applications_data:
        obj, created = CandidateApplication.objects.update_or_create(id=item["id"], defaults=item)
        print(f"{'Created' if created else 'Updated'} Application: {obj.name} -> {obj.job.title} ({obj.id})")

    print("\n[SUCCESS] PostgreSQL Database Seeded Successfully!")

if __name__ == "__main__":
    run_seed()
