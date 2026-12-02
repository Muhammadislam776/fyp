import os
import json
import logging
import re
from django.conf import settings

logger = logging.getLogger(__name__)


def classify_match_score(score: int) -> tuple[str, str, bool]:
    """
    Candidate Resume Match Tiers:
    - <= 60: Not Recommended / Not Eligible (No interview)
    - 61 to 70: Conditional / Conditional (Recruiter Discretion) (Interview only if recruiter approves)
    - 71 to 80: Recommended / Eligible (Interview allowed)
    - 81 to 100: Highly Recommended / Directly Eligible (Priority) (Mandatory/priority interview)
    Returns: (recommendation, eligibility, can_schedule_by_default)
    """
    s = int(score or 0)
    if s <= 60:
        return ("Not Recommended", "Not Eligible", False)
    elif 61 <= s <= 70:
        return ("Conditional", "Conditional (Recruiter Discretion)", False)
    elif 71 <= s <= 80:
        return ("Recommended", "Eligible", True)
    else:
        return ("Highly Recommended", "Directly Eligible (Priority)", True)


def get_gemini_client():
    api_key = getattr(settings, "GEMINI_API_KEY", "") or os.getenv("GEMINI_API_KEY", "")
    if not api_key:
        return None
    try:
        from google import genai
        return genai.Client(api_key=api_key)
    except Exception as e:
        logger.warning(f"Could not initialize Gemini Client: {e}")
        return None


def _clean_phone(raw_phone: str) -> str:
    """
    Validate and clean a phone number string.
    Returns the cleaned number or empty string if invalid.
    """
    if not raw_phone:
        return ""
    # Remove all non-digit characters except leading +
    cleaned = re.sub(r'[^\d+]', '', raw_phone.strip())
    if not cleaned:
        return ""
    # Basic validation: should be 7-15 digits (ITU-T E.164)
    digits_only = re.sub(r'[^\d]', '', cleaned)
    if len(digits_only) < 7 or len(digits_only) > 15:
        return ""
    return cleaned


def _extract_contact_from_resume(resume_text: str) -> dict:
    """
    Extract contact information (name, email, phone) directly from resume text
    using regex patterns. This provides real data from the actual CV.
    """
    result = {
        "extracted_name": "",
        "extracted_email": "",
        "extracted_phone": "",
        "extracted_location": "",
    }

    if not resume_text:
        return result

    # Extract email
    email_pattern = r'[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}'
    emails = re.findall(email_pattern, resume_text)
    if emails:
        result["extracted_email"] = emails[0]

    # Extract phone number - multiple patterns for international formats
    phone_patterns = [
        r'(?:\+?\d{1,3}[\s\-]?)?\(?\d{2,4}\)?[\s\-]?\d{3,4}[\s\-]?\d{3,4}',  # General international
        r'\b0\d{3}[\s\-]?\d{7}\b',  # Pakistan format: 0300-1234567
        r'\b\+?\d{10,13}\b',        # Continuous digits
    ]
    for pattern in phone_patterns:
        phones = re.findall(pattern, resume_text)
        for phone in phones:
            cleaned = _clean_phone(phone)
            if cleaned:
                result["extracted_phone"] = cleaned
                break
        if result["extracted_phone"]:
            break

    # Extract name: typically first non-empty line or line before email/phone
    lines = [l.strip() for l in resume_text.split('\n') if l.strip()]
    if lines:
        # First meaningful line is usually the name
        for line in lines[:5]:
            # Skip lines that are emails, phones, URLs, or section headers
            if '@' in line or re.match(r'^[\d\+\(]', line):
                continue
            if re.match(r'^(http|www\.)', line, re.I):
                continue
            # Skip common section headers
            if re.match(r'^(objective|summary|profile|experience|education|skills|contact|address|curriculum|resume|cv)\b', line, re.I):
                continue
            # Name is typically 2-5 words, all capitalized or title case
            words = line.split()
            if 1 <= len(words) <= 5 and all(len(w) >= 2 for w in words):
                result["extracted_name"] = line
                break

    return result


def analyze_resume_and_match(candidate_data: dict, job_data: dict, resume_text: str = "") -> dict:
    """
    Uses Gemini AI to:
    1. Parse the candidate's actual resume text (extracted via pdfplumber or python-docx).
    2. Extract the candidate's real professional profile (name, degree, institute, role, skills, contacts).
    3. Calculate real match percentages by comparing resume content directly against the job requirements.

    CRITICAL RULES:
    - ALL extracted data must come from the actual resume text. No fake/invented data.
    - If information is not found in the resume, return empty string "" (never invent data).
    - Phone numbers must be real numbers from the resume (not form-submitted garbage).
    - Scores must reflect ACTUAL alignment, not inflated/generous estimates.
    """
    # First, extract contacts directly from resume text using regex (reliable, no AI needed)
    contact_info = _extract_contact_from_resume(resume_text)

    client = get_gemini_client()
    if not client:
        return _fallback_match(candidate_data, job_data, resume_text, contact_info)

    # Build list of required skills for precise matching
    required_skills = job_data.get('technical_skills', [])
    required_skills_str = ', '.join(required_skills) if required_skills else 'Not specified'
    required_quals = job_data.get('required_qualifications', [])
    required_quals_str = ', '.join(required_quals) if required_quals else 'Not specified'

    # Advanced Prompt Engineering:
    # 1. Persona & Role Definition (Expert ATS Technical Evaluator)
    # 2. Context Delimiters (Grounding inputs)
    # 3. Chain-of-Thought (Step-by-step reasoning before final score)
    # 4. Domain Alignment Matrix (Discipline mapping: CS vs Engineering vs IT)
    # 5. Few-Shot Exemplars for Calibration
    # 6. Anti-Hallucination & Strict Arithmetic Guardrails
    prompt = f"""You are an Elite Technical Recruiter and ATS Evaluation Engine specializing in semantic candidate-job matching.
Your objective is to extract VERIFIABLE information from the candidate's resume and calculate mathematically rigorous, objective match scores against the target job description.

=========================
[CONTEXT 1: TARGET JOB SPECIFICATION]
=========================
Job Title: {job_data.get('title', '')}
Hiring Company: {job_data.get('company', '')}
Department: {job_data.get('department', '')}
Required Experience Level: {job_data.get('experience', '')}
Required Technical Skills: {required_skills_str}
Required Qualifications: {required_quals_str}
Job Responsibilities: {', '.join(job_data.get('responsibilities', []))}
Full Job Description: {job_data.get('description', '')}

=========================
[CONTEXT 2: CANDIDATE RAW RESUME TEXT]
=========================
\"\"\"
{resume_text if resume_text else "NO RESUME TEXT AVAILABLE - If empty, all scores MUST be 0."}
\"\"\"

=========================
[PROMPT ENGINEERING INSTRUCTIONS & REASONING PIPELINE]
=========================

Follow this step-by-step Chain of Thought before concluding any score:

STEP 1: FACTUAL ENTITY EXTRACTION (ZERO-HALLUCINATION)
- Extract candidate's full name, email, phone number, location, exact degree title, university name, and graduation year directly from the resume text.
- If an entity is NOT explicitly present in the resume text, leave it as an empty string (""). NEVER fabricate, guess, or invent details.

STEP 2: EDUCATION & DISCIPLINE ALIGNMENT EVALUATION (0-100)
Compare the candidate's degree discipline against the job's domain using this strict alignment matrix:
- Exact Discipline Match (e.g. BS Computer Science / Software Engineering for Software/Web/CS roles): 90-100%
- Closely Related Discipline (e.g. BS Data Science / Information Technology for Software/CS roles): 70-85%
- Partially Adjacent Engineering (e.g. Electrical Engineering for low-level firmware or Software roles): 40-55%
- Complete Discipline Mismatch (e.g. Computer Science degree for Civil / Mechanical / Electrical Hardware roles; or Non-technical degree for technical engineering): 15-30%
- No degree or completely unrelated field (e.g. Arts / Humanities for Technical Lead): 0-15%

STEP 3: TECHNICAL SKILLS AUDIT (0-100)
- Compare the required skills ({required_skills_str}) against skills explicitly mentioned in the candidate's resume.
- Account for standard industry aliases (e.g. JS = JavaScript, Postgres = PostgreSQL, React.js = React, Python3 = Python).
- Calculate skills_match mathematically:
  skills_match = round((Count of matched required skills / Total count of required skills) * 100)
  Example: If 5 skills required and candidate has 1 -> skills_match is 20, NOT 80.
- Explicitly list skills_matched and skills_missing.

STEP 4: EXPERIENCE & SENIORITY LEVEL EVALUATION (0-100)
- Evaluate years of experience, past job titles, and hands-on projects vs the job's requirement ({job_data.get('experience', 'Entry Level')}).
- Fresh graduate / Academic projects only for Mid-Senior role: 15-35%
- Relevant internship / Entry level for Entry Level role: 65-80%
- Direct industry experience matching job responsibilities: 80-100%

STEP 5: COMPOSITE SCORE SYNTHESIS
Calculate the overall weighted score using this exact formula:
overall_score = round((0.40 * skills_match) + (0.35 * experience_match) + (0.25 * education_match))

STEP 6: CLASSIFICATION TIERS (MANDATORY THRESHOLDS)
- overall_score <= 60: recommendation = "Not Recommended", eligibility = "Not Eligible"
- overall_score 61-70: recommendation = "Conditional", eligibility = "Conditional (Recruiter Discretion)"
- overall_score 71-80: recommendation = "Recommended", eligibility = "Eligible"
- overall_score 81-100: recommendation = "Highly Recommended", eligibility = "Directly Eligible (Priority)"

=========================
[FEW-SHOT CALIBRATION EXEMPLARS]
=========================
Example A (Discipline Mismatch):
Target Job: "Hardware Design Engineer" (requires PCB, Altium, Circuit Design)
Candidate Resume: "BS Computer Science with Python, React, Web Development"
Reasoning: Candidate has 0 hardware skills. Degree is software, not electrical hardware.
Scores: skills_match = 0, experience_match = 10, education_match = 20 -> overall_score = 9.
Result: "Not Recommended", "Not Eligible".

Example B (Strong Alignment):
Target Job: "Full Stack Web Developer" (requires Python, Django, React, SQL)
Candidate Resume: "BSCS graduate with Django, React, PostgreSQL projects"
Reasoning: 4 of 4 skills matched. Degree directly aligns. Strong portfolio.
Scores: skills_match = 95, experience_match = 75, education_match = 95 -> overall_score = 88.
Result: "Highly Recommended", "Directly Eligible (Priority)".

=========================
[OUTPUT FORMAT SPECIFICATION]
=========================
Return strictly valid JSON only with no markdown formatting or commentary:
{{
  "chain_of_thought": {{
    "education_alignment_analysis": "Concise reasoning of degree vs job discipline",
    "skills_alignment_analysis": "Exact count and analysis of matched vs missing skills",
    "experience_alignment_analysis": "Assessment of candidate's past work/projects vs requirements",
    "score_calculation_breakdown": "Formula breakdown proving overall_score calculation"
  }},
  "full_name": "string",
  "extracted_email": "string",
  "extracted_phone": "string",
  "extracted_location": "string",
  "education": "string",
  "education_institute": "string",
  "experience_title": "string",
  "experience_desc": "string",
  "career_level": "string",
  "extracted_skills": ["string"],
  "skills_match": 0,
  "experience_match": 0,
  "education_match": 0,
  "overall_score": 0,
  "skills_matched": ["string"],
  "skills_missing": ["string"],
  "recommendation": "string",
  "eligibility": "string",
  "education_analysis": "string",
  "skill_analysis_text": "string"
}}"""

    models_to_try = ["gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.5-flash"]
    text = ""
    for model_name in models_to_try:
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
            )
            text = response.text.strip()
            if text:
                break
        except Exception as e:
            logger.warning(f"Gemini model {model_name} attempt failed: {e}")

    if not text:
        return _fallback_match(candidate_data, job_data, resume_text, contact_info)

    try:
        # Clean markdown code blocks if any
        if text.startswith("```json"):
            text = text[7:]
        elif text.startswith("```"):
            text = text[3:]
        if text.endswith("```"):
            text = text[:-3]
        text = text.strip()

        # Parse JSON
        result = json.loads(text)

        # Extract scores - NO generous defaults. If AI returns nothing, score is 0.
        overall = int(result.get("overall_score", 0))
        skills_m = int(result.get("skills_match", 0))
        exp_m = int(result.get("experience_match", 0))
        edu_m = int(result.get("education_match", 0))

        # Clamp to valid range 0-100 (allow 0, don't inflate)
        overall = max(0, min(100, overall))
        skills_m = max(0, min(100, skills_m))
        exp_m = max(0, min(100, exp_m))
        edu_m = max(0, min(100, edu_m))

        # Recalculate overall to verify AI's math
        recalculated = round(0.40 * skills_m + 0.35 * exp_m + 0.25 * edu_m)
        # If AI's overall deviates more than 10 points from formula, use recalculated
        if abs(overall - recalculated) > 10:
            logger.warning(
                f"AI overall_score ({overall}) deviates from formula ({recalculated}). Using recalculated."
            )
            overall = recalculated

        # Strictly classify recommendation and eligibility according to score thresholds
        rec, elg, _ = classify_match_score(overall)

        # Extract profile data - use AI result, fallback to regex extraction, then empty string (NEVER fake data)
        ai_name = (result.get("full_name") or "").strip()
        ai_email = (result.get("extracted_email") or "").strip()
        ai_phone = (result.get("extracted_phone") or "").strip()
        ai_location = (result.get("extracted_location") or "").strip()

        # Prefer AI-extracted data, fallback to regex-extracted, then form data, then empty
        final_name = ai_name or contact_info.get("extracted_name", "") or candidate_data.get("name", "")
        final_email = ai_email or contact_info.get("extracted_email", "") or candidate_data.get("email", "")
        final_phone = _clean_phone(ai_phone) or contact_info.get("extracted_phone", "")
        final_location = ai_location or contact_info.get("extracted_location", "") or candidate_data.get("location", "")

        # Education and experience - use ONLY what's in the resume, never invent
        education = (result.get("education") or "").strip()
        education_institute = (result.get("education_institute") or "").strip()
        experience_title = (result.get("experience_title") or "").strip()
        experience_desc = (result.get("experience_desc") or "").strip()
        career_level = (result.get("career_level") or "").strip() or "Entry Level"

        return {
            "full_name": final_name,
            "extracted_email": final_email,
            "extracted_phone": final_phone,
            "extracted_location": final_location,
            "education": education if education else "Not specified in resume",
            "education_institute": education_institute if education_institute else "Not specified in resume",
            "experience_title": experience_title if experience_title else "Not specified in resume",
            "experience_desc": experience_desc if experience_desc else "No work experience details found in resume.",
            "career_level": career_level,
            "extracted_skills": result.get("extracted_skills") or [],
            "match_score": overall,
            "overall_score": overall,
            "skills_match_score": skills_m,
            "experience_match_score": exp_m,
            "education_match_score": edu_m,
            "skills_matched": result.get("skills_matched") or [],
            "skills_missing": result.get("skills_missing") or [],
            "recommendation": rec,
            "eligibility": elg,
            "education_analysis": result.get("education_analysis", "Education evaluated against job requirements."),
            "skill_analysis_text": result.get("skill_analysis_text", "Skills evaluated against job requirements."),
        }
    except Exception as e:
        logger.error(f"Failed to parse Gemini output: {e}. Raw text was: {text[:300]}")
        return _fallback_match(candidate_data, job_data, resume_text, contact_info)


def _fallback_match(candidate_data: dict, job_data: dict, resume_text: str = "", contact_info: dict = None) -> dict:
    """
    Rule-based fallback when Gemini API is unavailable.
    Uses actual resume text for keyword matching - NO fake/invented data.
    """
    if contact_info is None:
        contact_info = _extract_contact_from_resume(resume_text)

    req_skills = job_data.get("technical_skills") or []
    resume_lower = (resume_text or "").lower()
    candidate_skills_lower = (candidate_data.get("skills", "") or "").lower()
    combined_text = resume_lower + " " + candidate_skills_lower

    # Strict keyword matching for skills
    matched = []
    missing = []
    for s in req_skills:
        s_lower = s.lower().strip()
        if s_lower and s_lower in combined_text:
            matched.append(s)
        else:
            missing.append(s)

    # Calculate skills score based on actual matches
    if req_skills:
        skills_score = int(round((len(matched) / len(req_skills)) * 100))
    else:
        skills_score = 0

    # Experience score based on keyword density
    exp_keywords = ['experience', 'worked', 'developed', 'built', 'managed', 'led', 'intern', 'project']
    exp_found = sum(1 for kw in exp_keywords if kw in resume_lower)
    exp_score = min(100, int(round((exp_found / len(exp_keywords)) * 80)))

    # Education matching - look for actual education keywords in resume
    edu_score = 0
    job_title_lower = (job_data.get("title", "") or "").lower()
    job_dept_lower = (job_data.get("department", "") or "").lower()
    required_quals_text = " ".join(job_data.get("required_qualifications", [])).lower()

    # Check if resume mentions relevant education
    edu_fields = {
        "computer science": ["computer science", "cs ", "bscs", "mscs", "bcs"],
        "software engineering": ["software engineering", "bsse", "se "],
        "information technology": ["information technology", "it ", "bsit", "bsit"],
        "data science": ["data science", "data analytics"],
        "cyber security": ["cyber security", "cybersecurity", "information security"],
        "electrical engineering": ["electrical engineering", "ee ", "bsee"],
        "mechanical engineering": ["mechanical engineering"],
    }

    # Determine what field the job requires
    job_field = ""
    for field, keywords in edu_fields.items():
        if any(kw in job_title_lower or kw in job_dept_lower or kw in required_quals_text for kw in keywords):
            job_field = field
            break

    # Determine candidate's field from resume
    candidate_field = ""
    for field, keywords in edu_fields.items():
        if any(kw in resume_lower for kw in keywords):
            candidate_field = field
            break

    if job_field and candidate_field:
        if job_field == candidate_field:
            edu_score = 95  # Exact match
        elif job_field in ["computer science", "software engineering", "information technology"] and \
             candidate_field in ["computer science", "software engineering", "information technology"]:
            edu_score = 70  # Related CS fields
        else:
            edu_score = 30  # Different fields
    elif candidate_field:
        edu_score = 50  # Has a degree but can't determine job field
    else:
        edu_score = 20  # No education info found

    # Overall weighted score
    overall = int(round(skills_score * 0.40 + exp_score * 0.35 + edu_score * 0.25))
    overall = max(0, min(100, overall))

    rec, elg, _ = classify_match_score(overall)

    # Extract name from resume or use form data
    final_name = contact_info.get("extracted_name", "") or candidate_data.get("name", "")
    final_phone = contact_info.get("extracted_phone", "")

    return {
        "full_name": final_name,
        "extracted_email": contact_info.get("extracted_email", ""),
        "extracted_phone": final_phone,
        "extracted_location": contact_info.get("extracted_location", ""),
        "education": f"{candidate_field.title()}" if candidate_field else "Not determined from resume",
        "education_institute": "Not determined from resume",
        "experience_title": "Not determined from resume",
        "experience_desc": "Experience could not be parsed. Gemini AI was unavailable for detailed analysis.",
        "career_level": candidate_data.get("experience", "") or "Entry Level",
        "extracted_skills": matched,
        "match_score": overall,
        "overall_score": overall,
        "skills_match_score": skills_score,
        "experience_match_score": exp_score,
        "education_match_score": edu_score,
        "skills_matched": matched,
        "skills_missing": missing,
        "recommendation": rec,
        "eligibility": elg,
        "education_analysis": f"{'Degree field: ' + candidate_field.title() + '.' if candidate_field else 'Education field could not be determined from resume.'} {'Exact match with job requirements.' if job_field == candidate_field and job_field else 'Field alignment could not be verified.' if not job_field else 'Does not directly match required field: ' + job_field.title() + '.'}",
        "skill_analysis_text": f"Found {len(matched)} of {len(req_skills)} required skills in resume: {', '.join(matched) if matched else 'None'}. Missing: {', '.join(missing) if missing else 'None'}.",
    }


def evaluate_interview_answers(job_data: dict, candidate_data: dict, transcript: list) -> dict:
    """
    Evaluates candidate's actual interview performance using Gemini AI.
    - If the candidate gave no answers (silence / empty / skipped), returns realistic failing score (10-15%).
    - If the candidate refused questions or stated 'I don't know' / 'mujhe nahi pata' / 'ask another question',
      strictly scores them 0 on those questions and fails the technical evaluation (10-15%).
    - Clarifying questions and candidate meta-questions (e.g. 'what type of introduction?') are NOT penalized.
    - If the candidate provided competent technical answers, evaluates technical depth and accuracy objectively.
    """
    # 1. Parse and pair questions with candidate answers
    qa_pairs = []
    current_q = None

    if isinstance(transcript, list):
        for item in transcript:
            if not isinstance(item, dict):
                continue
            sender = item.get("sender") or item.get("role")
            text = (item.get("text") or item.get("content") or "").strip()
            turn_type = (item.get("turnType") or item.get("turn_type") or "").strip().lower()
            if not text:
                continue
            if sender == "ai":
                if turn_type not in ("closing",):
                    current_q = text
            elif sender == "candidate":
                # Skip pure clarifying / meta questions so they are never penalized as technical non-answers
                if turn_type in ("clarification", "candidate_question"):
                    continue
                qa_pairs.append({
                    "question": current_q or "Interview Question",
                    "answer": text,
                })
                current_q = None

    # Also handle saved answer format if passed as direct list of objects
    if not qa_pairs and isinstance(transcript, list):
        for item in transcript:
            if isinstance(item, dict) and "question_text" in item and "answer_text" in item:
                qa_pairs.append({
                    "question": item.get("question_text", ""),
                    "answer": item.get("answer_text", ""),
                })

    # 2. Refusal and Non-Answer Detection (English and Roman Urdu)
    REFUSAL_PATTERNS = [
        r"\b(i\s+)?don'?t\s+know\b",
        r"\bdo\s+not\s+know\b",
        r"\bno\s+idea\b",
        r"\bnot\s+sure\b",
        r"\bask\s+(me\s+)?another\s+question\b",
        r"\banother\s+question\b",
        r"\bkoi\s+aur\s+question\b",
        r"\bkoi\s+aur\s+sawal\b",
        r"\bkoi\s+aur\s+puch\b",
        r"\bmujhe\s+na?hi\s+pa?ta\b",
        r"\bna?hi\s+pa?ta\b",
        r"\bpa?ta\s+na?hi\b",
        r"\bpta\s+na?hi\b",
        r"\bcan'?t\s+answer\b",
        r"\bcannot\s+answer\b",
        r"\bskip(\s+this)?\b",
        r"\bpass(\s+this)?\b",
        r"\bnot\s+much\s+experience\b",
        r"\blittle\s+bit\s+experience.*not\s+much\b",
        r"\bno\s+experience\b",
        r"\bnever\s+worked\b",
        r"\bhaven'?t\s+worked\b",
    ]

    boilerplate_phrases = {
        "(candidate answered verbally via live microphone)",
        "(no answer provided / silence)",
        "(silence)",
        "candidate answered verbally via live microphone",
        "no answer provided",
        "silence",
        "none",
        "n/a",
    }

    substantive_answers = []
    refusal_count = 0
    total_words = 0

    for qa in qa_pairs:
        ans = qa.get("answer", "").strip()
        ans_lower = ans.lower().strip()
        if not ans or ans_lower in boilerplate_phrases:
            continue

        is_refusal = any(re.search(pat, ans_lower) for pat in REFUSAL_PATTERNS)
        if is_refusal:
            refusal_count += 1

        words = [w for w in re.split(r"\s+", ans) if len(w) > 1]
        total_words += len(words)
        if len(words) >= 3 and not is_refusal:
            substantive_answers.append(qa)

    target_title = job_data.get("title", "Software Engineer")
    target_company = job_data.get("company", "BRDigitech")
    target_skills = ", ".join(job_data.get("technical_skills", []))

    # Case A: Candidate provided NO substantive answers, or answered NOTHING across all questions
    if len(substantive_answers) == 0 and refusal_count == 0:
        logger.info("Candidate provided no answers. Calculating non-response evaluation.")
        edu_score = min(40, candidate_data.get("education_match_score", 40))
        return {
            "overall_score": 12,
            "skills_match_score": 8,
            "experience_match_score": 8,
            "education_match_score": edu_score,
            "recommendation": "Not Recommended",
            "eligibility": "Not Eligible",
            "ai_feedback": (
                "Candidate did not provide verbal or written answers to the interview questions. "
                "Due to the absence of technical responses and verbal engagement, competencies "
                "could not be verified, resulting in an incomplete assessment."
            ),
            "response_count": 0,
            "evaluated_by": "Gemini AI Engine (Non-Response Detected)",
        }

    # Case B: Candidate gave negative/refusal answers to multiple questions (e.g. 'I don't know', 'koi aur question karo')
    is_severe_refusal = refusal_count >= 2 or (len(qa_pairs) > 0 and (refusal_count / len(qa_pairs)) >= 0.4)

    # 3. Candidate provided answers — evaluate with Gemini AI
    client = get_gemini_client()
    formatted_qa = ""
    for idx, qa in enumerate(qa_pairs, 1):
        formatted_qa += f"\nQuestion {idx}: {qa['question']}\nCandidate Answer: {qa['answer']}\n"

    if client:
        prompt = f"""You are Sophia, an AI interview evaluation assistant representing {target_company}.
You are conducting a fair, evidence-based technical evaluation of the candidate's interview for the position: {target_title}.

REQUIRED TECHNICAL SKILLS FOR THIS ROLE:
{target_skills}

JOB DESCRIPTION:
{job_data.get('description', '')}

CANDIDATE INTERVIEW TRANSCRIPT (ACTUAL RESPONSES):
{formatted_qa}

EVALUATION CRITERIA & STRICT RULES:
1. Check each candidate response carefully against the technical questions and required skills ({target_skills}).
2. Do NOT penalize the candidate for asking natural clarifying questions or asking about the role/team; evaluate the substance of their actual answers.
3. If the candidate says "I don't know", "sorry I don't know", "ask me another question", "mujhe nahi pata", "not much experience", or gives evasive/negative answers to technical questions, that question MUST receive a score of 0.
4. If the candidate refuses or fails to answer 2 or more technical questions, they CANNOT pass. Their technical skills match score and experience match score must be between 5% and 12%.
5. For severe refusal/lack of domain competency, the overall_score MUST be strictly between 10% and 15% (FAIL / Not Recommended / Not Eligible). Do NOT award sympathy or baseline points for polite refusals or unrelated statements.
6. In ai_feedback, provide authentic, detailed feedback quoting their exact admissions (e.g., noting that when asked about {target_skills}, they explicitly stated they did not know the answer and asked to skip, and admitted having little/no practical experience).

Return strictly valid JSON only:
{{
  "overall_score": 12,
  "skills_match_score": 8,
  "experience_match_score": 10,
  "education_match_score": 40,
  "recommendation": "Not Recommended",
  "eligibility": "Not Eligible",
  "ai_feedback": "Detailed authentic evaluation quoting their responses and explaining the rejection."
}}
"""
        models_to_try = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.6-flash"]
        text = ""
        for model_name in models_to_try:
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                )
                text = response.text.strip()
                if text:
                    break
            except Exception as e:
                logger.warning(f"Interview evaluation Gemini model {model_name} failed: {e}")

        if text:
            try:
                if text.startswith("```json"):
                    text = text[7:]
                elif text.startswith("```"):
                    text = text[3:]
                if text.endswith("```"):
                    text = text[:-3]
                text = text.strip()
                result = json.loads(text)

                overall = int(result.get("overall_score", 15 if is_severe_refusal else 70))
                skills = int(result.get("skills_match_score", overall))
                exp = int(result.get("experience_match_score", overall))
                edu = int(result.get("education_match_score", candidate_data.get("education_match_score", 50)))

                # Enforce hard clamps if refusals were detected
                if is_severe_refusal:
                    overall = min(15, max(8, overall))
                    skills = min(12, max(5, skills))
                    exp = min(12, max(5, exp))
                    edu = min(45, edu)
                    rec = "Not Recommended"
                    elg = "Not Eligible"
                else:
                    overall = max(0, min(100, overall))
                    skills = max(0, min(100, skills))
                    exp = max(0, min(100, exp))
                    edu = max(0, min(100, edu))
                    rec, elg, _ = classify_match_score(overall)

                return {
                    "overall_score": overall,
                    "skills_match_score": skills,
                    "experience_match_score": exp,
                    "education_match_score": edu,
                    "recommendation": rec,
                    "eligibility": elg,
                    "ai_feedback": result.get("ai_feedback") or f"Evaluation completed for {target_title}.",
                    "response_count": len(substantive_answers),
                    "evaluated_by": "Google Gemini AI",
                }
            except Exception as err:
                logger.error(f"Failed to parse Gemini interview eval: {err}")

    # Fallback rule-based evaluation if Gemini is unavailable
    if is_severe_refusal:
        calculated_overall = 12
        calculated_skills = 8
        calculated_exp = 10
        calculated_edu = min(40, candidate_data.get("education_match_score", 40))
        rec = "Not Recommended"
        elg = "Not Eligible"
        feedback = (
            f"Candidate was unable to answer the technical questions regarding {target_skills}, "
            f"stating they did not know the concepts and requesting alternative questions. "
            f"Due to the absence of demonstrated domain skills and admitted lack of practical experience, "
            f"the candidate is evaluated as Not Recommended."
        )
    else:
        req_skills = [s.lower() for s in job_data.get("technical_skills", ["python", "django", "api"])]
        all_answers_text = " ".join([qa["answer"] for qa in substantive_answers]).lower()
        matched_keywords = [s for s in req_skills if s in all_answers_text]
        keyword_ratio = len(matched_keywords) / max(1, len(req_skills))

        avg_words_per_answer = total_words / max(1, len(qa_pairs))
        depth_factor = min(1.0, avg_words_per_answer / 40.0)

        calculated_skills = int(round(keyword_ratio * 70 + depth_factor * 25))
        calculated_exp = int(round(depth_factor * 60 + keyword_ratio * 30))
        calculated_edu = min(80, candidate_data.get("education_match_score", 70))
        calculated_overall = int(round(calculated_skills * 0.45 + calculated_exp * 0.35 + calculated_edu * 0.20))
        calculated_overall = max(0, min(100, calculated_overall))

        rec, elg, _ = classify_match_score(calculated_overall)
        feedback = (
            f"Candidate answered {len(substantive_answers)} of {len(qa_pairs)} questions. "
            f"Demonstrated practical familiarity with {', '.join(matched_keywords) if matched_keywords else 'fundamental engineering practices'}. "
            f"Overall articulation scored at {calculated_overall}%."
        )

    return {
        "overall_score": calculated_overall,
        "skills_match_score": calculated_skills,
        "experience_match_score": calculated_exp,
        "education_match_score": calculated_edu,
        "recommendation": rec,
        "eligibility": elg,
        "ai_feedback": feedback,
        "response_count": len(substantive_answers),
        "evaluated_by": "Sophia (AI Interview Evaluation)",
    }


# ==============================================================================
# HUMAN-LIKE CONVERSATIONAL INTERVIEW ENGINE
# ==============================================================================

CONVERSATIONAL_MODELS = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.6-flash"]


class InterviewAssistantUnavailable(Exception):
    """Raised when a live AI interview turn cannot be generated."""


def _strip_json_fences(raw: str) -> str:
    text = (raw or "").strip()
    if text.startswith("```json"):
        text = text[7:]
    elif text.startswith("```"):
        text = text[3:]
    if text.endswith("```"):
        text = text[:-3]
    return text.strip()


def build_interview_topics(total_topics: int, job_data: dict) -> list[dict]:
    """Return dynamic interview focus areas (internal guide, NOT fixed questions)."""
    skills = job_data.get("technical_skills") or []
    skills_str = ", ".join(skills[:3]) if skills else "core technical skills"
    title = job_data.get("title", "this role")

    base_topics = [
        {"label": "Introduction & Motivation", "goal": f"Get to know the candidate's background and why they are interested in {title}."},
        {"label": "Hands-On Experience", "goal": f"Explore a real project or work experience involving {skills_str} and what they personally built."},
        {"label": "Problem Solving & Depth", "goal": "Discuss a tricky bug, architectural trade-off, or technical challenge they worked through."},
        {"label": "Teamwork & Adaptability", "goal": "Understand how they collaborate, take feedback, or adapt when plans or requirements shift."},
        {"label": "Role Fit & Closing", "goal": "Cover their key strengths, growth goals, and give them space to ask questions about the role."},
        {"label": "Code Quality & Testing", "goal": "Learn how they approach reliability, testing, and maintainability in practice."},
        {"label": "System & Security Thinking", "goal": "Explore performance, data integrity, or security habits in production work."},
        {"label": "Cross-Team Communication", "goal": "Discuss working with designers, product stakeholders, or teammates across disciplines."},
        {"label": "Continuous Learning", "goal": "Hear how they pick up new tools and keep up with changing engineering practices."},
        {"label": "Final Alignment", "goal": "Wrap up with why they're excited about the team and any final questions they have."},
    ]
    return base_topics[:max(1, total_topics)]


def generate_opening_question(job_data: dict, candidate_data: dict) -> str:
    """Generate a natural, human opening greeting and first prompt tailored to the candidate and job."""
    job_title = job_data.get("title", "Software Engineer")
    company = job_data.get("company", "our team")
    full_name = (candidate_data.get("name") or "").strip()
    first_name = full_name.split()[0] if full_name else "there"
    skills = ", ".join((job_data.get("technical_skills") or [])[:4]) or "software development"
    matched = ", ".join((candidate_data.get("skills_matched") or [])[:3])

    client = get_gemini_client()
    if not client:
        raise InterviewAssistantUnavailable("The AI interviewer is unavailable. Please try again.")

    prompt = f"""You are Sophia, a warm, conversational AI interviewer representing {company} in a live 1-on-1 video interview.
Candidate first name: {first_name}
Role: {job_title} at {company}
Key role skills: {skills}
Candidate resume highlights: {candidate_data.get('experience_title', '')} | Matched skills: {matched or 'N/A'} | Education: {candidate_data.get('education', '')}

Write a natural, human spoken opening (2 to 3 short sentences max, under 55 words):
- Greet {first_name} warmly and introduce yourself as Sophia, their AI interviewer.
- Briefly reference the {job_title} role at {company}.
- Ask an inviting, natural opening question inviting them to introduce themselves and share what interests them about the role.
- Sound warm and conversational, not like a form or quiz. Do not claim to be a human recruiter. Output ONLY the spoken text, no quotes or markdown."""

    for model_name in CONVERSATIONAL_MODELS:
        try:
            response = client.models.generate_content(model=model_name, contents=prompt)
            text = (response.text or "").strip().strip('"')
            if text and len(text.split()) >= 8:
                return text
        except Exception as e:
            logger.warning(f"Opening question generation ({model_name}) failed: {e}")

    raise InterviewAssistantUnavailable("The AI interviewer could not prepare the interview. Please try again.")


def conduct_interview_turn(
    job_data: dict,
    candidate_data: dict,
    conversation: list,
    current_topic_index: int,
    total_topics: int,
    candidate_message: str,
) -> dict:
    """
    Real-time human-like interviewer turn powered by Gemini.
    Understands clarifications ('what type of introduction?'), reverse questions from the candidate,
    follow-ups, and organically transitions across topics without fixed robotic templates.
    """
    msg = (candidate_message or "").strip()
    if not msg or msg.lower() in {"(no answer provided / silence)", "no answer provided"}:
        msg = "I don't have an answer for this one; let's move on."

    client = get_gemini_client()
    if not client:
        raise InterviewAssistantUnavailable("The AI interviewer is unavailable. Please try again.")

    topics = build_interview_topics(total_topics, job_data)
    safe_idx = max(0, min(current_topic_index, len(topics) - 1))
    current_topic = topics[safe_idx]
    next_topic = topics[safe_idx + 1] if safe_idx + 1 < len(topics) else None

    job_title = job_data.get("title", "Software Engineer")
    company = job_data.get("company", "our team")
    skills = ", ".join(job_data.get("technical_skills") or []) or "relevant engineering skills"
    responsibilities = "; ".join((job_data.get("responsibilities") or [])[:4]) or "core software development"
    benefits = "; ".join((job_data.get("benefits") or [])[:3]) or "Not specified in job posting"

    # Format recent conversation history cleanly
    history_lines = []
    if isinstance(conversation, list):
        for item in conversation[-12:]:
            if not isinstance(item, dict):
                continue
            sender = "Sophia (AI interviewer)" if (item.get("sender") == "ai") else "Candidate"
            txt = (item.get("text") or "").strip()
            if txt:
                turn_type = item.get("turnType") or item.get("turn_type") or ""
                order = item.get("questionOrder") or item.get("question_order")
                context = f" [stage {order}; {turn_type}]" if order or turn_type else ""
                history_lines.append(f"{sender}{context}: {txt}")
    history_text = "\n".join(history_lines) if history_lines else "(Conversation just started)"

    next_stage_instruction = (
        f"Next stage if advancing: '{next_topic['label']}' (goal: {next_topic['goal']})."
        if next_topic
        else "This is the FINAL stage. If the candidate just answered this final topic, give a warm, natural human closing (no new interview question) and set should_complete=true."
    )

    follow_up_already_asked = any(
        isinstance(item, dict)
        and item.get("sender") == "ai"
        and (item.get("turnType") or item.get("turn_type")) == "follow_up"
        and (
            str(item.get("questionOrder") or item.get("question_order") or "") == str(safe_idx + 1)
            or not (item.get("questionOrder") or item.get("question_order"))
        )
        for item in conversation
    ) if isinstance(conversation, list) else False

    prompt = f"""You are Sophia, a warm, conversational AI interviewer representing {company} for the {job_title} position.
Be empathetic, curious, and natural—like a thoughtful interviewer, not an automated quiz. Never claim to be human or a recruiter.

[ROLE & COMPANY CONTEXT — use accurately if candidate asks questions]
- Position: {job_title} at {company}
- Work Mode: {job_data.get('work_mode', 'Not specified')} | Location: {job_data.get('location', 'Not specified')} | Type: {job_data.get('employment_type', 'Full Time')}
- Experience Level: {job_data.get('experience', 'Not specified')} | Duration: {job_data.get('interview_duration', '5 minutes')}
- Technical Skills: {skills}
- Responsibilities: {responsibilities}
- Job Summary: {(job_data.get('description') or '')[:500]}
- Benefits: {benefits}
(If the candidate asks something not listed above—like exact salary or specific team size—be transparent that it is not specified here and that the hiring team can confirm it.)

[CANDIDATE PROFILE]
- Name: {candidate_data.get('name', 'Candidate')}
- Education: {candidate_data.get('education', '')} ({candidate_data.get('education_institute', '')})
- Experience Summary: {candidate_data.get('experience_title', '')} — {(candidate_data.get('experience_desc') or '')[:250]}
- Matched Skills: {', '.join(candidate_data.get('skills_matched') or [])}

[INTERVIEW PACING]
- Current stage ({safe_idx + 1} of {total_topics}): {current_topic['label']} — {current_topic['goal']}
- {next_stage_instruction}
- Follow-up already asked in this stage: {"yes; acknowledge the answer and move on, do not ask another follow-up" if follow_up_already_asked else "no; ask one concise follow-up only if the answer is unclear or invites a useful deeper example"}

[CONVERSATION SO FAR]
{history_text}

[CANDIDATE JUST SAID]
"{msg}"

[HOW TO RESPOND LIKE A HUMAN]
1. **Clarification request** (e.g. "what type of introduction?", "should I talk about projects?", "can you rephrase?", "what do you mean?"):
   - Set turn_type="clarification", advance_stage=false, should_complete=false.
   - Give a friendly, specific, helpful answer explaining what would be great to cover, and invite them to go ahead when ready. Do NOT move to the next interview stage.
2. **Candidate asks Sophia a question** (e.g. "what tech stack do you use?", "is this remote?", "how is the team?", "how many rounds?") WITHOUT having answered the current interview question yet:
   - Set turn_type="candidate_question", advance_stage=false, should_complete=false.
   - Answer their question directly and warmly using the role context above, then naturally guide back to the current topic so they can share their answer.
3. **Candidate answered the current topic, but a useful follow-up is still available**:
   - If they have not received a follow-up in this stage and their answer is vague, incomplete, or contains a specific experience worth exploring, respond to a detail they actually shared and ask ONE focused follow-up about that same experience.
   - Set turn_type="follow_up", advance_stage=false, should_complete=false. Do not repeat the original question or introduce a canned question.
   - Do not ask a follow-up if the answer is already clear and complete, or if one was already asked in this stage.
4. **Candidate answered the current topic and no follow-up is needed/available** (or said "I don't know" / "skip"):
   - Set advance_stage=true.
   - If they also asked a question, answer it briefly first.
   - React naturally to what they actually said (avoid generic filler like "Thank you for that response!" or repeating their whole sentence), and ask ONE organic, conversational next question tailored to their answer and the next stage (or if final stage, set turn_type="closing", should_complete=true, and thank them warmly without asking another question).
5. **Keep spoken length natural**: 2 to 4 crisp sentences max (under 75 words) so it sounds great spoken aloud on a video call. Never use bullet points, emojis, or markdown.

Return strictly valid JSON only:
{{
  "turn_type": "clarification | candidate_question | follow_up | answer_accepted | closing",
  "advance_stage": true,
  "should_complete": false,
  "reply": "Sophia's exact natural spoken response"
}}"""

    for model_name in CONVERSATIONAL_MODELS:
        try:
            response = client.models.generate_content(model=model_name, contents=prompt)
            raw = _strip_json_fences(response.text or "")
            if not raw:
                continue
            parsed = json.loads(raw)
            reply = (parsed.get("reply") or "").strip()
            if not reply:
                continue
            turn_type = (parsed.get("turn_type") or "answer_accepted").strip().lower()
            if turn_type not in {"clarification", "candidate_question", "follow_up", "answer_accepted", "closing"}:
                turn_type = "answer_accepted"
            if turn_type == "follow_up" and follow_up_already_asked:
                logger.warning("Ignoring a repeated follow-up in interview stage %s.", safe_idx + 1)
                continue
            advance_stage = bool(parsed.get("advance_stage", turn_type in {"answer_accepted", "closing"}))
            if turn_type in {"clarification", "candidate_question", "follow_up"}:
                advance_stage = False

            next_idx = current_topic_index + (1 if advance_stage else 0)
            should_complete = advance_stage and (
                bool(parsed.get("should_complete", False)) or next_idx >= total_topics
            )
            if should_complete:
                turn_type = "closing"
                advance_stage = True
                next_idx = total_topics

            topic_label = (
                "Completed"
                if should_complete
                else topics[min(next_idx, len(topics) - 1)]["label"]
            )
            return {
                "reply": reply,
                "turn_type": turn_type,
                "advance_stage": advance_stage,
                "next_topic_index": next_idx,
                "should_complete": should_complete,
                "topic_label": topic_label,
            }
        except Exception as e:
            logger.warning(f"Conversational turn ({model_name}) failed: {e}")

    raise InterviewAssistantUnavailable("The AI interviewer could not respond. Please try again.")
