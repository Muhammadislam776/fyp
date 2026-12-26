from django.db import models
from django.contrib.auth.models import AbstractUser, BaseUserManager


class UserManager(BaseUserManager):
    use_in_migrations = True

    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("An email address is required.")
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_active", True)
        if extra_fields.get("is_staff") is not True:
            raise ValueError("A superuser must have is_staff=True.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("A superuser must have is_superuser=True.")
        return self.create_user(email, password, **extra_fields)


class User(AbstractUser):
    class Role(models.TextChoices):
        RECRUITER = "recruiter", "Recruiter"
        CANDIDATE = "candidate", "Candidate"
        ADMIN = "admin", "Admin"

    username = None
    email = models.EmailField(unique=True)
    full_name = models.CharField(max_length=150, blank=True, default="")
    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        blank=True,
        null=True,
    )
    recruiter_status = models.CharField(
        max_length=20,
        choices=[
            ("none", "None"),
            ("pending", "Pending"),
            ("approved", "Approved"),
            ("rejected", "Rejected"),
        ],
        default="none",
    )
    recruiter_reviewed_at = models.DateTimeField(null=True, blank=True)
    recruiter_reviewed_by = models.ForeignKey(
        "self",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="recruiter_reviews",
    )

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["full_name"]

    objects = UserManager()

    def save(self, *args, **kwargs):
        if self.role == "admin" and self.email.lower() != "admin@example.com":
            raise ValueError("Only the single designated system administrator (admin@example.com) can have the admin role.")
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.email} ({self.role})"


class CandidateProfile(models.Model):
    user = models.OneToOneField(
        "accounts.User",
        on_delete=models.CASCADE,
        related_name="candidate_profile",
    )
    phone = models.CharField(max_length=20, blank=True)
    location = models.CharField(max_length=150, blank=True)
    education = models.CharField(max_length=200, blank=True)
    skills = models.TextField(blank=True)
    experience = models.TextField(blank=True)
    avatar_r2_key = models.CharField(max_length=500, blank=True, default="")
    avatar_url = models.CharField(max_length=1000, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Candidate Profile: {self.user.email}"


class RecruiterProfile(models.Model):
    user = models.OneToOneField(
        "accounts.User",
        on_delete=models.CASCADE,
        related_name="recruiter_profile",
    )
    company_name = models.CharField(max_length=200, blank=True)
    designation = models.CharField(max_length=150, blank=True)
    company_website = models.URLField(blank=True)
    contact_number = models.CharField(max_length=20, blank=True)
    avatar_r2_key = models.CharField(max_length=500, blank=True, default="")
    avatar_url = models.CharField(max_length=1000, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Recruiter Profile: {self.user.email}"


class PlatformScoringConfig(models.Model):
    """Singleton platform-wide scoring weightage controlled by System Admin."""
    resume_weight = models.PositiveSmallIntegerField(default=40)
    interview_weight = models.PositiveSmallIntegerField(default=60)
    updated_at = models.DateTimeField(auto_now=True)

    @classmethod
    def get_active(cls) -> "PlatformScoringConfig":
        obj, _ = cls.objects.get_or_create(
            pk=1,
            defaults={"resume_weight": 40, "interview_weight": 60},
        )
        return obj

    def __str__(self):
        return f"Scoring Weights (Resume {self.resume_weight}% / Interview {self.interview_weight}%)"
