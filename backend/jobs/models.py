import uuid
import secrets
import re
from datetime import timedelta

from django.db import models
from django.conf import settings
from django.utils import timezone
from django.core.validators import FileExtensionValidator
from django.db.models import Q
from django.core.exceptions import ValidationError


# ------------------ ID Helpers ------------------

def generate_job_id():
    return f"job-{uuid.uuid4().hex[:8]}"


def generate_application_id():
    return f"cand-{uuid.uuid4().hex[:8]}"


_norm_rx = re.compile(r"[^a-z0-9]+")


def _normalize(s: str) -> str:
    return _norm_rx.sub(" ", (s or "").lower()).strip()


class Country(models.Model):
    """Master list of countries for structured candidate location selection."""

    name = models.CharField(max_length=150, db_index=True)
    iso2 = models.CharField(max_length=2, unique=True, db_index=True)
    iso3 = models.CharField(max_length=3, blank=True, default="")
    phone_code = models.CharField(max_length=32, blank=True, default="")
    aliases = models.CharField(max_length=255, blank=True, default="")

    class Meta:
        db_table = "countries"
        ordering = ["name"]

    def __str__(self):
        return f"{self.name} ({self.iso2})"


class City(models.Model):
    """Master list of cities linked to a Country."""

    name = models.CharField(max_length=150, db_index=True)
    country = models.ForeignKey(
        Country,
        on_delete=models.CASCADE,
        related_name="cities",
        db_index=True,
    )
    state = models.CharField(max_length=150, blank=True, default="")
    latitude = models.DecimalField(max_digits=10, decimal_places=7, null=True, blank=True)
    longitude = models.DecimalField(max_digits=10, decimal_places=7, null=True, blank=True)

    class Meta:
        db_table = "cities"
        ordering = ["name"]
        indexes = [
            models.Index(fields=["country", "name"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["country", "name", "state"],
                name="uniq_city_country_name_state",
            )
        ]

    def __str__(self):
        return f"{self.name}, {self.country.name}"


def result_image_path(instance, filename):
    return f"interview_results/{instance.result.interview_id}/{filename}"


# ------------------ Org scoping without an Organization table ------------------

class OrgScoped(models.Model):
    """
    Abstract base for multi-tenant rows.
    We don't persist organizations; we only keep the Clerk org id string.
    """
    organization_id = models.CharField(max_length=64, db_index=True, default="default_org")

    class Meta:
        abstract = True


# ------------------ Global catalogs (not org-scoped) ------------------

class JobTitle(models.Model):
    SENIORITY_CHOICES = [
        ("junior", "Junior"),
        ("mid", "Mid"),
        ("senior", "Senior"),
        ("", "Unspecified"),
    ]

    title = models.CharField(max_length=120, unique=True)
    department = models.CharField(max_length=50, db_index=True)
    seniority = models.CharField(max_length=10, choices=SENIORITY_CHOICES, default="", blank=True, db_index=True)
    normalized = models.CharField(max_length=120, editable=False, db_index=True)

    def save(self, *args, **kwargs):
        self.normalized = re.sub(r"[^a-z0-9]+", " ", self.title.lower()).strip()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.title} ({self.department})"


class Location(models.Model):
    """
    Global list (not org-scoped)
    """
    country = models.CharField(max_length=80, db_index=True)
    area = models.CharField(max_length=140)
    normalized = models.CharField(max_length=160, editable=False, db_index=True)

    class Meta:
        unique_together = (("country", "area"),)
        ordering = ["country", "area"]

    def save(self, *args, **kwargs):
        self.normalized = _normalize(self.area)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.area}, {self.country}"


# ------------------ Org-scoped entities ------------------

class JobPost(OrgScoped):
    EMPLOYMENT_CHOICES = [
        ('full_time', 'Full Time'),
        ('part_time', 'Part Time'),
        ('contract', 'Contract'),
        ('internship', 'Internship'),
        ('temporary', 'Temporary'),
    ]
    WORK_MODE_CHOICES = [
        ('remote', 'Remote'),
        ('on_site', 'On Site'),
        ('hybrid', 'Hybrid'),
    ]
    EXPERIENCE_CHOICES = [
        ('fresher', 'Fresher (0-3 Months)'),
        ('entry_level', 'Entry Level (3–6 Months)'),
        ('mid_level', 'Mid Level (1–2 Years)'),
        ('senior_level', 'Senior Level (6+ Years)'),
    ]
    JD_TYPE_CHOICES = [
        ('basic', 'Basic'),
        ('intermediate', 'Intermediate'),
        ('advanced', 'Advanced'),
    ]
    DESCRIPTION_SOURCE_CHOICES = [
        ("ai", "AI Generated"),
        ("manual", "Manually Edited"),
    ]

    # Basic Information
    company_name = models.CharField(max_length=255)
    job_title = models.CharField(max_length=255)
    department = models.CharField(max_length=255, blank=True, null=True)
    location = models.CharField(max_length=255)
    interview_duration = models.PositiveIntegerField(default=30, help_text="Duration of interview in minutes")
    jd_type = models.CharField(max_length=20, choices=JD_TYPE_CHOICES, default='basic')

    # Job Details
    employment_type = models.CharField(max_length=50, choices=EMPLOYMENT_CHOICES)
    work_mode = models.CharField(max_length=50, choices=WORK_MODE_CHOICES)
    experience_level = models.CharField(max_length=50, choices=EXPERIENCE_CHOICES)

    # Requirements and Description
    basic_requirements = models.TextField(blank=True, default="")
    recruiter_questions = models.JSONField(default=list, blank=True)
    generated_description = models.TextField(blank=True, null=True)
    description_source = models.CharField(max_length=10, choices=DESCRIPTION_SOURCE_CHOICES, default="ai")
    description_version = models.PositiveIntegerField(default=0)
    extracted_requirements = models.JSONField(blank=True, null=True)
    expiry_date = models.DateField(null=True, blank=True, help_text="When this job expires (UTC). Recruiter must set at creation.")

    # Metadata
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=["organization_id"]),
            models.Index(fields=["organization_id", "created_at"]),
            models.Index(fields=["organization_id", "is_active"]),
        ]

    def __str__(self):
        return f"{self.job_title} at {self.company_name}"


class CandidateInfo(OrgScoped):
    LANGUAGE_CHOICES = [('english', 'English')]

    name = models.CharField(max_length=255)
    # unique per organization (NOT global)
    email = models.EmailField()
    phone = models.CharField(max_length=20, blank=True, null=True)
    location = models.CharField(max_length=255, blank=True, null=True)
    interview_conducted_language = models.CharField(max_length=50, choices=LANGUAGE_CHOICES, default='english')

    resume = models.FileField(
        upload_to='resumes/',
        null=True,
        blank=True,
        validators=[FileExtensionValidator(
            allowed_extensions=['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png']
        )],
        help_text="Upload resume (PDF, DOC, DOCX, JPG, PNG). Max 5MB."
    )

    resume_text = models.TextField(blank=True, null=True)
    parsed_data = models.JSONField(blank=True, null=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        constraints = [
            models.UniqueConstraint(
                fields=["organization_id", "email"],
                name="uniq_candidate_email_per_org",
            )
        ]
        indexes = [
            models.Index(fields=["organization_id"]),
            models.Index(fields=["organization_id", "email"]),
            models.Index(fields=["organization_id", "created_at"]),
        ]

    def __str__(self):
        return f"{self.name} - {self.email}"

    def delete(self, *args, **kwargs):
        if self.resume and self.resume.name:
            self.resume.delete(save=False)
        super().delete(*args, **kwargs)


# ---- Application-level forms kept in separate tables ----

class ApplicationQuestionnaire(OrgScoped):
    """
    'Application Questions' (right-to-work + comms preference).
    One row per application; linked from Application via OneToOne.
    """
    RIGHT_TO_WORK_CHOICES = [
        ("yes_right_to_work in the uk/ireland", "Yes, I have the right to work in the UK/Ireland"),
        ("no_currently not right to work in the uk/ireland",   "No, I do not currently have the right to work in the UK/Ireland"),
        ("i would require sponsorship to work in the uk/ireland", "I would require sponsorship to work in the UK/Ireland"),
        ("i'm unsure about my right to work status", "I'm unsure about my right to work status"),
    ]
    COMM_PREF_CHOICES = [
        ("email_only",          "Email only"),
        ("email_sms_whatsapp",  "Email, SMS and WhatsApp"),
        ("email_sms",           "Email and SMS"),
        ("email_whatsapp",      "Email and WhatsApp"),
    ]

    right_to_work_uk_ie = models.CharField(max_length=100, choices=RIGHT_TO_WORK_CHOICES, null=True, blank=True)
    communication_preference = models.CharField(max_length=100, choices=COMM_PREF_CHOICES, null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["organization_id"]),
            models.Index(fields=["organization_id", "created_at"]),
        ]

    def __str__(self):
        return f"Questionnaire[{self.pk}]"


class VoluntaryDisclosure(OrgScoped):
    """
    Equality & Diversity monitoring responses kept separate from core records.
    Link from your Application (or Employee) via OneToOne for decoupling.
    """

    AGE_BAND_CHOICES = [
        ("u19",     "19 or under"),
        ("20_29",   "20 to 29"),
        ("30_39",   "30 to 39"),
        ("40_49",   "40 to 49"),
        ("50_59",   "50 to 59"),
        ("60_69",   "60 to 69"),
        ("70_plus", "70+"),
        ("pnts",    "Prefer not to say"),
    ]

    TRINARY_CHOICES = [
        ("yes",  "Yes"),
        ("no",   "No"),
        ("pnts", "Prefer not to say"),
    ]

    ETHNICITY_GROUP_CHOICES = [
        ("asian",        "Asian or Asian British"),
        ("black",        "Black, African, Caribbean or Black British"),
        ("mixed",        "Mixed or Multiple ethnic groups"),
        ("white",        "White"),
        ("another",      "Another ethnic group"),
        ("pnts",         "Prefer not to say"),
    ]

    RELIGION_CHOICES = [
        ("none",      "No religion or belief"),
        ("buddhist",  "Buddhist"),
        ("christian", "Christian"),
        ("hindu",     "Hindu"),
        ("jewish",    "Jewish"),
        ("muslim",    "Muslim"),
        ("sikh",      "Sikh"),
        ("other",     "Another religion or belief"),
        ("pnts",      "Prefer not to say"),
    ]

    SEX_CHOICES = [
        ("female",   "Female"),
        ("male",     "Male"),
        ("self_desc","Prefer to self describe"),
        ("pnts",     "Prefer not to say"),
    ]

    GENDER_SAME_AS_BIRTH_CHOICES = TRINARY_CHOICES

    SEXUAL_ORIENTATION_CHOICES = [
        ("asexual",     "Asexual"),
        ("bisexual",    "Bisexual"),
        ("gay",         "Gay"),
        ("heterosexual","Heterosexual"),
        ("lesbian",     "Lesbian"),
        ("pansexual",   "Pansexual"),
        ("questioning", "Questioning"),
        ("self_desc",   "Prefer to self-describe"),
        ("pnts",        "Prefer not to say"),
    ]

    age_band = models.CharField(
        max_length=32, choices=AGE_BAND_CHOICES, null=True, blank=True
    )

    disability = models.CharField(
        max_length=32, choices=TRINARY_CHOICES, null=True, blank=True,
        help_text="Do you have a disability, impairment or health condition which affects your day-to-day activities?"
    )

    ethnicity_group = models.CharField(
        max_length=32, choices=ETHNICITY_GROUP_CHOICES, null=True, blank=True
    )
    ethnicity_detail = models.CharField(
        max_length=40, null=True, blank=True,
        help_text="Detail within the selected ethnicity group (if applicable)."
    )
    ethnicity_self_description = models.CharField(
        max_length=200, null=True, blank=True,
        help_text="Free text when 'Another ... background' is selected in a group."
    )

    religion_or_belief = models.CharField(
        max_length=32, choices=RELIGION_CHOICES, null=True, blank=True
    )
    religion_self_description = models.CharField(
        max_length=150, null=True, blank=True
    )

    sex = models.CharField(
        max_length=30, choices=SEX_CHOICES, null=True, blank=True
    )
    sex_self_description = models.CharField(
        max_length=80, null=True, blank=True
    )

    gender_same_as_sex_at_birth = models.CharField(
        max_length=32, choices=GENDER_SAME_AS_BIRTH_CHOICES, null=True, blank=True
    )

    sexual_orientation = models.CharField(
        max_length=32, choices=SEXUAL_ORIENTATION_CHOICES, null=True, blank=True
    )
    sexual_orientation_self_description = models.CharField(
        max_length=120, null=True, blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["organization_id"]),
            models.Index(fields=["organization_id", "created_at"]),
            models.Index(fields=["organization_id", "ethnicity_group"]),
        ]

    def __str__(self):
        return f"VoluntaryDisclosure[{self.pk}]"

    def clean(self):
        if self.ethnicity_group == "pnts":
            if self.ethnicity_detail or self.ethnicity_self_description:
                raise ValidationError("When ethnicity is 'Prefer not to say', do not provide detail or self description.")

        another_detail_codes = {
            "another_asian", "another_black_af_carib", "another_mixed",
            "another_white", "another_ethnic"
        }
        if self.ethnicity_detail in another_detail_codes and not self.ethnicity_self_description:
            raise ValidationError("Please provide ethnicity self description for the selected 'Another ...' option.")

        if self.sex == "self_desc" and not self.sex_self_description:
            raise ValidationError("Please provide a self description for sex.")

        if self.religion_or_belief == "other" and not self.religion_self_description:
            raise ValidationError("Please provide a self description for religion/belief.")

        if self.sexual_orientation == "self_desc" and not self.sexual_orientation_self_description:
            raise ValidationError("Please provide a self description for sexual orientation.")


class Application(OrgScoped):
    STATUS_CHOICES = [
        ('pending', 'Pending Review'),
        ('under_review', 'Under Review'),
        ('interview_scheduled', 'Interview Scheduled'),
        ('selected', 'Selected'),
        ('rejected', 'Rejected'),
    ]
    RECOMMENDATION_CHOICES = [
        ('strongly_recommended', 'Strongly Recommended'),
        ('recommended', 'Recommended'),
        ('conditional', 'Conditional'),
        ('not_recommended', 'Not Recommended'),
    ]

    candidate = models.ForeignKey(CandidateInfo, related_name='applications', on_delete=models.CASCADE)
    job_post = models.ForeignKey(JobPost, related_name='applications', on_delete=models.CASCADE)
    questionnaire = models.OneToOneField(
        "jobs.ApplicationQuestionnaire",
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name="application",
        db_index=True,
    )
    voluntary_disclosure = models.OneToOneField(
        "jobs.VoluntaryDisclosure",
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name="application",
        db_index=True,
    )

    compatibility_analysis = models.JSONField(blank=True, null=True)
    similarity_score = models.FloatField(blank=True, null=True)
    recommendation = models.CharField(max_length=50, choices=RECOMMENDATION_CHOICES, blank=True, null=True)

    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='pending')

    applied_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-applied_at']
        unique_together = ['candidate', 'job_post']
        indexes = [
            models.Index(fields=["organization_id"]),
            models.Index(fields=["organization_id", "applied_at"]),
            models.Index(fields=["questionnaire"]),
            models.Index(fields=["voluntary_disclosure"]),
        ]

    def __str__(self):
        return f"{self.candidate.name} applied for {self.job_post.job_title}"

    def save(self, *args, **kwargs):
        if not self.organization_id:
            self.organization_id = (
                getattr(self.job_post, "organization_id", None)
                or getattr(self.candidate, "organization_id", None)
                or "default_org"
            )

        orgs = {
            self.organization_id,
            getattr(self.candidate, "organization_id", None),
            getattr(self.job_post, "organization_id", None),
        }
        orgs.discard(None)
        if len(orgs) > 1:
            raise ValueError("Cross-organization Application is not allowed.")
        super().save(*args, **kwargs)

    def clean(self):
        if self.questionnaire and self.questionnaire.organization_id != self.organization_id:
            raise ValidationError({"questionnaire": "Organization mismatch."})
        if self.voluntary_disclosure and self.voluntary_disclosure.organization_id != self.organization_id:
            raise ValidationError({"voluntary_disclosure": "Organization mismatch."})

    def attach_questionnaire(self, q: "ApplicationQuestionnaire"):
        if q.organization_id != self.organization_id:
            raise ValueError("Org mismatch for questionnaire.")
        self.questionnaire = q
        self.save(update_fields=["questionnaire", "updated_at"])

    def attach_voluntary(self, v: "VoluntaryDisclosure"):
        if v.organization_id != self.organization_id:
            raise ValueError("Org mismatch for voluntary disclosure.")
        self.voluntary_disclosure = v
        self.save(update_fields=["voluntary_disclosure", "updated_at"])

    @property
    def is_eligible(self) -> bool:
        try:
            return float(self.similarity_score or 0) >= 70.0
        except (TypeError, ValueError):
            return False

    @property
    def is_forced(self) -> bool:
        iv = getattr(self, "interview", None)
        return bool(getattr(iv, "forced", False))

    @property
    def can_schedule_interview(self) -> bool:
        iv = getattr(self, "interview", None)
        if iv and (iv.start_time or iv.end_time):
            return False
        if iv and iv.forced and not (iv.scheduled_start and iv.scheduled_end):
            return True
        if not self.is_eligible:
            return False
        if iv is None:
            return True
        if iv.scheduled_start or iv.scheduled_end:
            return False
        return True


class Interview(OrgScoped):
    STATUS_CHOICES = [
        ('scheduled', 'Scheduled'),
        ('in_progress', 'In Progress'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
        ('timeout', 'Timeout'),
    ]

    application = models.OneToOneField(
        'jobs.Application',
        on_delete=models.CASCADE,
        related_name='interview',
        null=True, blank=True,
    )

    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='scheduled', db_index=True)
    scheduled_start = models.DateTimeField(null=True, blank=True)
    scheduled_end   = models.DateTimeField(null=True, blank=True)
    timezone_name   = models.CharField(max_length=64, null=True, blank=True)
    conducted_language = models.CharField(max_length=64, null=True, blank=True)

    start_time = models.DateTimeField(null=True, blank=True)
    end_time   = models.DateTimeField(null=True, blank=True)
    current_question_index = models.PositiveIntegerField(default=0)
    retell_call_id = models.CharField(max_length=64, blank=True, null=True, unique=True)

    forced = models.BooleanField(default=False, help_text="Allow interview even if not eligible")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=["organization_id"]),
            models.Index(fields=["status"]),
            models.Index(fields=["organization_id", "created_at"]),
        ]

    def __str__(self):
        return f"Interview for {self.application}"

    def save(self, *args, **kwargs):
        if self.application and not self.organization_id:
            self.organization_id = self.application.organization_id
        if self.application and self.organization_id != self.application.organization_id:
            raise ValueError("Interview.organization_id must match Application.organization_id.")
        super().save(*args, **kwargs)

    @property
    def interview_duration_minutes(self):
        if self.application and self.application.job_post:
            return self.application.job_post.interview_duration
        return 30

    @property
    def expected_end_time(self):
        if self.start_time:
            return self.start_time + timedelta(minutes=self.interview_duration_minutes)
        return None

    @property
    def time_remaining_minutes(self):
        if self.start_time and self.status == 'in_progress':
            expected_end = self.expected_end_time
            now = timezone.now()
            if expected_end and now < expected_end:
                return int((expected_end - now).total_seconds() / 60)
            return 0
        return None

    @property
    def is_time_exceeded(self):
        if self.start_time and self.status == 'in_progress':
            return self.expected_end_time and timezone.now() > self.expected_end_time
        return False

    @property
    def duration_used_minutes(self):
        if self.start_time:
            end = self.end_time or timezone.now()
            return int((end - self.start_time).total_seconds() / 60)
        return 0

    def start_interview(self):
        if self.status == 'scheduled':
            self.status = 'in_progress'
            self.start_time = timezone.now()
            self.current_question_index = 0
            self.save(update_fields=['status', 'start_time', 'current_question_index', 'updated_at'])
            return True
        return False

    def end_interview(self, reason='completed'):
        if self.status == 'in_progress':
            self.status = reason
            self.end_time = timezone.now()
            self.save(update_fields=['status', 'end_time', 'updated_at'])
            return True
        return False

    def check_and_handle_timeout(self):
        if self.is_time_exceeded and self.status == 'in_progress':
            self.end_interview('timeout')
            return True
        return False

    @property
    def overall_score(self):
        return getattr(getattr(self, "result", None), "overall_score", None)

    @property
    def recommendation(self):
        return getattr(getattr(self, "result", None), "recommendation", None)


class DIDEchoSession(OrgScoped):
    """Private server-side credentials for a single D-ID Echo session."""

    interview = models.ForeignKey(
        Interview,
        on_delete=models.CASCADE,
        related_name="did_echo_sessions",
        null=True,
        blank=True,
    )
    candidate_application = models.ForeignKey(
        "jobs.CandidateApplication",
        on_delete=models.CASCADE,
        related_name="did_echo_sessions",
        null=True,
        blank=True,
    )
    retell_call_id = models.CharField(max_length=128, blank=True, default="")
    session_id = models.CharField(max_length=128, unique=True, db_index=True)
    session_url = models.URLField(max_length=1000)
    encrypted_echo_token = models.TextField()
    bridge_token_hash = models.CharField(max_length=64, unique=True, db_index=True)
    status = models.CharField(max_length=32, default="created")
    expires_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["organization_id", "interview", "expires_at"])]


class InterviewQuestion(models.Model):
    interview = models.ForeignKey(
        Interview,
        on_delete=models.CASCADE,
        related_name='questions'
    )
    question_text = models.TextField()
    order = models.PositiveIntegerField()
    answer_text = models.TextField(null=True, blank=True)
    answered_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['order']
        unique_together = ['interview', 'order']

    def __str__(self):
        return f"Q{self.order + 1}: {self.question_text[:50]}..."

    @property
    def is_answered(self):
        return bool(self.answer_text)


class InterviewInvitation(models.Model):
    """Short-lived, one-time token created when the candidate clicks the email link."""
    interview = models.ForeignKey('Interview', on_delete=models.CASCADE, related_name='invitations')
    token = models.CharField(max_length=150, unique=True, db_index=True)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(blank=True, null=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    @classmethod
    def create_for(cls, interview, ttl_hours: int = 48):
        return cls.objects.create(
            interview=interview,
            token=secrets.token_urlsafe(24),
            expires_at=timezone.now() + timedelta(hours=ttl_hours),
        )

    def mark_used(self):
        self.used_at = timezone.now()
        self.is_active = False
        self.save(update_fields=["used_at", "is_active"])


class InterviewTranscript(models.Model):
    interview = models.OneToOneField(
        Interview,
        on_delete=models.CASCADE,
        related_name='transcript'
    )
    text_version = models.TextField(blank=True, default="")
    json_version = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Transcript for {self.interview}"


class InterviewResult(models.Model):
    RECOMMENDATION_CHOICES = [
        ("strongly_recommended", "Strongly Recommended"),
        ("recommended", "Recommended"),
        ("conditional", "Conditional"),
        ("not_recommended", "Not Recommended"),
    ]

    interview = models.OneToOneField(
        Interview,
        on_delete=models.CASCADE,
        related_name="result",
    )
    overall_score = models.FloatField(default=0.0)
    recommendation = models.CharField(max_length=64, choices=RECOMMENDATION_CHOICES, default="conditional")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Result for Interview {self.interview_id} - {self.overall_score:.1f}"


class InterviewResultImage(models.Model):
    result = models.ForeignKey("jobs.InterviewResult", on_delete=models.CASCADE, related_name="images")
    image = models.FileField(
        upload_to=result_image_path,
        validators=[FileExtensionValidator(allowed_extensions=["jpg", "jpeg", "png", "webp"])],
    )
    uploaded_at = models.DateTimeField(auto_now_add=True)


# ------------------ Pricing & Subscriptions ------------------

class Plan(models.Model):
    BILLING_CHOICES = [("monthly", "Monthly"), ("yearly", "Yearly")]
    STATUS_CHOICES = [("active", "Active"), ("deprecated", "Deprecated")]

    name = models.CharField(max_length=100, unique=True)  # Free, Basic, Standard, Unlimited
    price_cents = models.PositiveIntegerField(default=0)  # store money as integer minor units
    billing_cycle = models.CharField(max_length=50, choices=BILLING_CHOICES, default="monthly")
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default="active")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["price_cents", "name"]

    def __str__(self):
        return f"{self.name} (${self.price_cents/100:.2f}/{self.billing_cycle})"


class PlanFeature(models.Model):
    plan = models.ForeignKey(Plan, on_delete=models.CASCADE, related_name="features")
    feature_key = models.CharField(max_length=100)
    feature_value = models.CharField(max_length=255)

    class Meta:
        unique_together = (("plan", "feature_key"),)
        indexes = [models.Index(fields=["plan", "feature_key"])]

    def __str__(self):
        return f"{self.plan.name}: {self.feature_key}={self.feature_value}"


class OrganizationSubscription(OrgScoped):
    plan = models.ForeignKey(Plan, on_delete=models.PROTECT, related_name="subscriptions")
    start_date = models.DateTimeField(default=timezone.now)
    end_date = models.DateTimeField(blank=True, null=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["organization_id", "is_active"]),
            models.Index(fields=["organization_id", "created_at"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["organization_id"],
                condition=Q(is_active=True),
                name="uniq_active_subscription_per_org",
            )
        ]

    def __str__(self):
        return f"{self.organization_id} -> {self.plan.name} ({'active' if self.is_active else 'inactive'})"


# ----------------- API Key Creation -----------------------------

class ApiKey(models.Model):
    PREFIX = "sk_live"

    organization = models.OneToOneField(
        'jobs.OrganizationSubscription',
        on_delete=models.CASCADE,
        related_name='api_key'
    )
    key = models.CharField(max_length=255, unique=True, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    is_active = models.BooleanField(default=True)
    expires_at = models.DateTimeField(null=True, blank=True)

    def save(self, *args, **kwargs):
        if not self.key:
            self.key = self.generate_key()
        super().save(*args, **kwargs)

    @classmethod
    def generate_key(cls):
        return f"{cls.PREFIX}_{secrets.token_urlsafe(32)}"

    def __str__(self):
        org_id = self.organization.organization_id if hasattr(self.organization, 'organization_id') else self.organization.id
        return f"API Key for Organization: {org_id}"


# ==============================================================================
# EXISTING WEBSITE CORE MODELS (100% Backward Compatible)
# ==============================================================================

class JobOpening(models.Model):
    id = models.CharField(max_length=64, primary_key=True, default=generate_job_id)
    company = models.CharField(max_length=150, default="BRDigitech")
    company_logo_bg = models.CharField(max_length=50, default="bg-indigo-600")
    title = models.CharField(max_length=200)
    location = models.CharField(max_length=150, default="Remote")
    department = models.CharField(max_length=150, default="Engineering")
    employment_type = models.CharField(max_length=50, default="Full Time")
    work_mode = models.CharField(max_length=50, default="Remote")
    experience = models.CharField(max_length=100, default="Entry Level")
    salary_range = models.CharField(max_length=100, blank=True, default="")
    posted_date = models.CharField(max_length=50, blank=True)
    expiry_status = models.CharField(max_length=50, default="Active")
    expiry_date = models.CharField(max_length=50, blank=True)
    interview_duration = models.CharField(max_length=50, default="20 Mins")
    id_type = models.CharField(max_length=100, default="Passport / National ID")
    description = models.TextField(blank=True)
    responsibilities = models.JSONField(default=list, blank=True)
    required_qualifications = models.JSONField(default=list, blank=True)
    technical_skills = models.JSONField(default=list, blank=True)
    interview_questions = models.JSONField(default=list, blank=True)
    preferred_qualifications = models.JSONField(default=list, blank=True)
    benefits = models.JSONField(default=list, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_jobs",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.posted_date:
            self.posted_date = timezone.now().strftime("%b %d, %Y")
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.title} @ {self.company} ({self.id})"


class CandidateApplication(models.Model):
    id = models.CharField(max_length=64, primary_key=True, default=generate_application_id)
    candidate = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="applications",
    )
    job = models.ForeignKey(
        JobOpening,
        on_delete=models.CASCADE,
        related_name="applications",
    )
    name = models.CharField(max_length=150)
    email = models.EmailField()
    phone = models.CharField(max_length=50, blank=True)
    location = models.CharField(max_length=150, blank=True)
    country = models.ForeignKey(
        Country,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="applications",
    )
    city = models.ForeignKey(
        City,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="applications",
    )
    experience = models.CharField(max_length=100, blank=True)
    experience_title = models.CharField(max_length=255, blank=True, default="")
    experience_desc = models.TextField(blank=True, default="")
    education = models.CharField(max_length=255, blank=True, default="")
    education_institute = models.CharField(max_length=255, blank=True, default="")
    career_level = models.CharField(max_length=100, default="Entry Level")
    interview_language = models.CharField(max_length=50, default="English")
    applied_date = models.CharField(max_length=50, blank=True)
    resume_file_name = models.CharField(max_length=255, default="Resume.pdf")
    resume_file = models.FileField(upload_to="resumes/", null=True, blank=True)
    resume_r2_key = models.CharField(max_length=500, blank=True, default="")
    resume_r2_url = models.CharField(max_length=1000, blank=True, default="")
    match_score = models.IntegerField(default=0)
    skills_match_score = models.IntegerField(default=0)
    experience_match_score = models.IntegerField(default=0)
    education_match_score = models.IntegerField(default=0)
    recommendation = models.CharField(max_length=50, default="Not Recommended")
    eligibility = models.CharField(max_length=50, default="Not Eligible")
    status = models.CharField(max_length=50, default="Application Submitted")
    overall_score = models.IntegerField(default=0)
    scheduled_interview_at = models.DateTimeField(null=True, blank=True)
    interview_started_at = models.DateTimeField(null=True, blank=True)
    interview_ended_at = models.DateTimeField(null=True, blank=True)
    retell_call_id = models.CharField(max_length=128, blank=True, default="", db_index=True)
    did_session_id = models.CharField(max_length=128, blank=True, default="")
    retell_recording_url = models.CharField(max_length=1000, blank=True, default="")
    recruiter_approved_interview = models.BooleanField(default=False)
    ai_feedback = models.TextField(blank=True, default="")
    skills_matched = models.JSONField(default=list, blank=True)
    skills_missing = models.JSONField(default=list, blank=True)
    parsed_data = models.JSONField(default=dict, blank=True)
    interview_questions = models.JSONField(default=list, blank=True)
    education_analysis = models.TextField(blank=True)
    skill_analysis_text = models.TextField(blank=True)
    timeline = models.JSONField(default=list, blank=True)
    screenshots = models.JSONField(default=list, blank=True)
    transcript = models.JSONField(default=list, blank=True)

    # Linked modular forms
    questionnaire = models.OneToOneField(
        ApplicationQuestionnaire,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="candidate_application",
        db_index=True,
    )
    voluntary_disclosure = models.OneToOneField(
        VoluntaryDisclosure,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="candidate_application",
        db_index=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        if not self.applied_date:
            self.applied_date = timezone.now().strftime("%b %d, %Y")
        if not self.timeline:
            self.timeline = [
                {
                    "step": "Application Submitted",
                    "date": timezone.now().strftime("%B %d, %Y %H:%M"),
                    "completed": True,
                },
                {
                    "step": "Resume Screened (AI)",
                    "date": timezone.now().strftime("%B %d, %Y %H:%M"),
                    "completed": True,
                },
            ]
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.name} -> {self.job.title} ({self.status})"

    @property
    def can_schedule_interview(self) -> bool:
        """
        Tiered interview eligibility:
        - <= 50 (Not Recommended): Never eligible for interview.
        - 51..65 (Conditional / Optional): Eligible only after recruiter approval.
        - 66..100 (Recommended / Highly Recommended): Directly eligible for interview.
        """
        if (self.match_score or 0) <= 50:
            return False
        if self.status in [
            "Not Eligible",
            "Interview Completed",
            "Interview In Progress",
            "Interview Declined",
            "Rejected",
        ]:
            return False
        if (self.match_score or 0) >= 66:
            return True
        return bool(self.recruiter_approved_interview)


class InterviewAnswer(models.Model):
    class UploadStatus(models.TextChoices):
        PENDING = "pending", "Pending"
        UPLOADED = "uploaded", "Uploaded"
        FAILED = "failed", "Failed"

    application = models.ForeignKey(
        CandidateApplication,
        on_delete=models.CASCADE,
        related_name="interview_answers",
    )
    question_id = models.CharField(max_length=150)
    transcript = models.TextField(blank=True)
    recording_object_key = models.CharField(max_length=500, blank=True)
    recording_content_type = models.CharField(max_length=100, blank=True)
    recording_size = models.PositiveBigIntegerField(null=True, blank=True)
    upload_status = models.CharField(
        max_length=20,
        choices=UploadStatus.choices,
        default=UploadStatus.PENDING,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["application", "question_id"],
                name="unique_interview_answer_question",
            )
        ]
