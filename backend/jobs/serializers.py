import re

from rest_framework import serializers
from .models import (
    JobOpening,
    CandidateApplication,
    InterviewAnswer,
    JobPost,
    CandidateInfo,
    ApplicationQuestionnaire,
    VoluntaryDisclosure,
    Application,
    Interview,
    InterviewQuestion,
    InterviewTranscript,
    InterviewResult,
    Plan,
    PlanFeature,
    OrganizationSubscription,
    ApiKey,
    JobTitle,
    Location,
    Country,
    City,
)
from .r2 import generate_presigned_url


class CountrySerializer(serializers.ModelSerializer):
    class Meta:
        model = Country
        fields = ["id", "name", "iso2"]


class CitySerializer(serializers.ModelSerializer):
    countryId = serializers.IntegerField(source="country_id", read_only=True)

    class Meta:
        model = City
        fields = ["id", "name", "countryId", "state"]


class ApplicationQuestionnaireSerializer(serializers.ModelSerializer):
    rightToWorkUkIe = serializers.CharField(source="right_to_work_uk_ie", required=False, allow_null=True)
    communicationPreference = serializers.CharField(source="communication_preference", required=False, allow_null=True)

    class Meta:
        model = ApplicationQuestionnaire
        fields = [
            "id",
            "organization_id",
            "rightToWorkUkIe",
            "communicationPreference",
            "created_at",
            "updated_at",
        ]


class VoluntaryDisclosureSerializer(serializers.ModelSerializer):
    ageBand = serializers.CharField(source="age_band", required=False, allow_null=True)
    ethnicityGroup = serializers.CharField(source="ethnicity_group", required=False, allow_null=True)
    ethnicityDetail = serializers.CharField(source="ethnicity_detail", required=False, allow_null=True)
    ethnicitySelfDescription = serializers.CharField(source="ethnicity_self_description", required=False, allow_null=True)
    religionOrBelief = serializers.CharField(source="religion_or_belief", required=False, allow_null=True)
    religionSelfDescription = serializers.CharField(source="religion_self_description", required=False, allow_null=True)
    sexSelfDescription = serializers.CharField(source="sex_self_description", required=False, allow_null=True)
    genderSameAsSexAtBirth = serializers.CharField(source="gender_same_as_sex_at_birth", required=False, allow_null=True)
    sexualOrientation = serializers.CharField(source="sexual_orientation", required=False, allow_null=True)
    sexualOrientationSelfDescription = serializers.CharField(source="sexual_orientation_self_description", required=False, allow_null=True)

    class Meta:
        model = VoluntaryDisclosure
        fields = [
            "id",
            "organization_id",
            "ageBand",
            "disability",
            "ethnicityGroup",
            "ethnicityDetail",
            "ethnicitySelfDescription",
            "religionOrBelief",
            "religionSelfDescription",
            "sex",
            "sexSelfDescription",
            "genderSameAsSexAtBirth",
            "sexualOrientation",
            "sexualOrientationSelfDescription",
            "created_at",
            "updated_at",
        ]


class JobPostSerializer(serializers.ModelSerializer):
    companyName = serializers.CharField(source="company_name")
    jobTitle = serializers.CharField(source="job_title")
    interviewDuration = serializers.IntegerField(source="interview_duration", default=30)
    jdType = serializers.CharField(source="jd_type", default="basic")
    employmentType = serializers.CharField(source="employment_type")
    workMode = serializers.CharField(source="work_mode")
    experienceLevel = serializers.CharField(source="experience_level")
    basicRequirements = serializers.CharField(source="basic_requirements", required=False, allow_blank=True)
    recruiterQuestions = serializers.ListField(source="recruiter_questions", required=False)
    generatedDescription = serializers.CharField(source="generated_description", required=False, allow_null=True)
    descriptionSource = serializers.CharField(source="description_source", required=False)
    descriptionVersion = serializers.IntegerField(source="description_version", default=0)
    extractedRequirements = serializers.JSONField(source="extracted_requirements", required=False, allow_null=True)
    expiryDate = serializers.DateField(source="expiry_date", required=False, allow_null=True)
    isActive = serializers.BooleanField(source="is_active", default=True)

    class Meta:
        model = JobPost
        fields = [
            "id",
            "organization_id",
            "companyName",
            "jobTitle",
            "department",
            "location",
            "interviewDuration",
            "jdType",
            "employmentType",
            "workMode",
            "experienceLevel",
            "basicRequirements",
            "recruiterQuestions",
            "generatedDescription",
            "descriptionSource",
            "descriptionVersion",
            "extractedRequirements",
            "expiryDate",
            "isActive",
            "created_at",
            "updated_at",
        ]


class CandidateInfoSerializer(serializers.ModelSerializer):
    interviewConductedLanguage = serializers.CharField(source="interview_conducted_language", default="english")
    resumeText = serializers.CharField(source="resume_text", required=False, allow_null=True)
    parsedData = serializers.JSONField(source="parsed_data", required=False, allow_null=True)

    class Meta:
        model = CandidateInfo
        fields = [
            "id",
            "organization_id",
            "name",
            "email",
            "phone",
            "location",
            "interviewConductedLanguage",
            "resume",
            "resumeText",
            "parsedData",
            "created_at",
            "updated_at",
        ]


class ApplicationSerializer(serializers.ModelSerializer):
    candidate = CandidateInfoSerializer(read_only=True)
    jobPost = JobPostSerializer(source="job_post", read_only=True)
    questionnaire = ApplicationQuestionnaireSerializer(read_only=True)
    voluntaryDisclosure = VoluntaryDisclosureSerializer(source="voluntary_disclosure", read_only=True)
    similarityScore = serializers.FloatField(source="similarity_score", required=False, allow_null=True)
    compatibilityAnalysis = serializers.JSONField(source="compatibility_analysis", required=False, allow_null=True)
    isEligible = serializers.BooleanField(source="is_eligible", read_only=True)
    canScheduleInterview = serializers.BooleanField(source="can_schedule_interview", read_only=True)

    class Meta:
        model = Application
        fields = [
            "id",
            "organization_id",
            "candidate",
            "jobPost",
            "questionnaire",
            "voluntaryDisclosure",
            "compatibilityAnalysis",
            "similarityScore",
            "recommendation",
            "status",
            "isEligible",
            "canScheduleInterview",
            "applied_at",
            "updated_at",
        ]


class InterviewQuestionSerializer(serializers.ModelSerializer):
    questionText = serializers.CharField(source="question_text")
    answerText = serializers.CharField(source="answer_text", required=False, allow_null=True)
    answeredAt = serializers.DateTimeField(source="answered_at", required=False, allow_null=True)
    isAnswered = serializers.BooleanField(source="is_answered", read_only=True)

    class Meta:
        model = InterviewQuestion
        fields = [
            "id",
            "order",
            "questionText",
            "answerText",
            "answeredAt",
            "isAnswered",
            "created_at",
        ]


class InterviewTranscriptSerializer(serializers.ModelSerializer):
    textVersion = serializers.CharField(source="text_version", required=False)
    jsonVersion = serializers.JSONField(source="json_version", required=False)

    class Meta:
        model = InterviewTranscript
        fields = ["id", "textVersion", "jsonVersion", "created_at"]


class InterviewResultSerializer(serializers.ModelSerializer):
    overallScore = serializers.FloatField(source="overall_score")

    class Meta:
        model = InterviewResult
        fields = ["id", "overallScore", "recommendation", "created_at"]


class InterviewSerializer(serializers.ModelSerializer):
    questions = InterviewQuestionSerializer(many=True, read_only=True)
    transcript = InterviewTranscriptSerializer(read_only=True)
    result = InterviewResultSerializer(read_only=True)
    scheduledStart = serializers.DateTimeField(source="scheduled_start", required=False, allow_null=True)
    scheduledEnd = serializers.DateTimeField(source="scheduled_end", required=False, allow_null=True)
    startTime = serializers.DateTimeField(source="start_time", required=False, allow_null=True)
    endTime = serializers.DateTimeField(source="end_time", required=False, allow_null=True)
    timezoneName = serializers.CharField(source="timezone_name", required=False, allow_null=True)
    conductedLanguage = serializers.CharField(source="conducted_language", required=False, allow_null=True)
    retellCallId = serializers.CharField(source="retell_call_id", required=False, allow_null=True)
    durationUsedMinutes = serializers.IntegerField(source="duration_used_minutes", read_only=True)
    timeRemainingMinutes = serializers.IntegerField(source="time_remaining_minutes", read_only=True)

    class Meta:
        model = Interview
        fields = [
            "id",
            "organization_id",
            "status",
            "scheduledStart",
            "scheduledEnd",
            "timezoneName",
            "conductedLanguage",
            "startTime",
            "endTime",
            "retellCallId",
            "forced",
            "questions",
            "transcript",
            "result",
            "durationUsedMinutes",
            "timeRemainingMinutes",
            "created_at",
            "updated_at",
        ]


class PlanSerializer(serializers.ModelSerializer):
    priceCents = serializers.IntegerField(source="price_cents")
    billingCycle = serializers.CharField(source="billing_cycle")

    class Meta:
        model = Plan
        fields = ["id", "name", "priceCents", "billingCycle", "status", "created_at"]


class ApiKeySerializer(serializers.ModelSerializer):
    class Meta:
        model = ApiKey
        fields = ["id", "key", "is_active", "expires_at", "created_at"]
        read_only_fields = ["key", "created_at"]


class JobOpeningSerializer(serializers.ModelSerializer):
    companyLogoBg = serializers.CharField(source="company_logo_bg", required=False)
    employmentType = serializers.CharField(source="employment_type", required=False)
    workMode = serializers.CharField(source="work_mode", required=False)
    postedDate = serializers.CharField(source="posted_date", required=False)
    salaryRange = serializers.CharField(source="salary_range", required=False, allow_blank=True)
    expiryStatus = serializers.CharField(source="expiry_status", required=False)
    expiryDate = serializers.CharField(source="expiry_date", required=False, allow_blank=True)
    interviewDuration = serializers.CharField(source="interview_duration", required=False)
    idType = serializers.CharField(source="id_type", required=False)
    requiredQualifications = serializers.ListField(
        child=serializers.CharField(), source="required_qualifications", required=False
    )
    technicalSkills = serializers.ListField(
        child=serializers.CharField(), source="technical_skills", required=False
    )
    interviewQuestions = serializers.ListField(
        child=serializers.CharField(max_length=500),
        source="interview_questions",
        required=False,
        allow_empty=True,
        max_length=12,
    )
    preferredQualifications = serializers.ListField(
        child=serializers.CharField(), source="preferred_qualifications", required=False
    )

    def validate_interviewDuration(self, value):
        match = re.search(r"\d+", str(value or ""))
        minutes = int(match.group()) if match else 0
        if minutes < 1 or minutes > 180:
            raise serializers.ValidationError("Interview duration must be between 1 and 180 minutes.")
        return f"{minutes} Mins"

    class Meta:
        model = JobOpening
        fields = [
            "id",
            "company",
            "companyLogoBg",
            "title",
            "location",
            "department",
            "employmentType",
            "workMode",
            "experience",
            "postedDate",
            "salaryRange",
            "expiryStatus",
            "expiryDate",
            "interviewDuration",
            "idType",
            "description",
            "responsibilities",
            "requiredQualifications",
            "technicalSkills",
            "interviewQuestions",
            "preferredQualifications",
            "benefits",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class CandidateApplicationSerializer(serializers.ModelSerializer):
    countryId = serializers.IntegerField(source="country_id", read_only=True, allow_null=True)
    cityId = serializers.IntegerField(source="city_id", read_only=True, allow_null=True)
    countryName = serializers.SerializerMethodField()
    cityName = serializers.SerializerMethodField()
    appliedJobId = serializers.CharField(source="job_id", read_only=True)
    appliedJobTitle = serializers.CharField(source="job.title", read_only=True)
    company = serializers.CharField(source="job.company", read_only=True)
    jobLocation = serializers.CharField(source="job.location", read_only=True)
    employmentType = serializers.CharField(source="job.employment_type", read_only=True)
    jobDescription = serializers.CharField(source="job.description", read_only=True)
    jobTechnicalSkills = serializers.ListField(
        child=serializers.CharField(), source="job.technical_skills", read_only=True
    )
    jobWorkMode = serializers.CharField(source="job.work_mode", read_only=True)
    jobDepartment = serializers.CharField(source="job.department", read_only=True)
    jobExperience = serializers.CharField(source="job.experience", read_only=True)
    careerLevel = serializers.CharField(source="career_level", required=False)
    interviewLanguage = serializers.CharField(source="interview_language", required=False)
    appliedDate = serializers.CharField(source="applied_date", required=False)
    resumeFileName = serializers.CharField(source="resume_file_name", required=False)
    matchScore = serializers.IntegerField(source="match_score", required=False)
    overallScore = serializers.IntegerField(source="overall_score", required=False)
    skillsMatched = serializers.ListField(
        child=serializers.CharField(), source="skills_matched", required=False
    )
    skillsMissing = serializers.ListField(
        child=serializers.CharField(), source="skills_missing", required=False
    )
    parsedData = serializers.JSONField(source="parsed_data", read_only=True)
    interviewQuestions = serializers.ListField(
        child=serializers.CharField(), source="interview_questions", read_only=True
    )
    educationAnalysis = serializers.CharField(
        source="education_analysis", required=False, allow_blank=True
    )
    skillAnalysisText = serializers.CharField(
        source="skill_analysis_text", required=False, allow_blank=True
    )
    resumeFile = serializers.FileField(source="resume_file", required=False, read_only=True)
    resumeR2Key = serializers.CharField(source="resume_r2_key", read_only=True)
    resumeR2Url = serializers.CharField(source="resume_r2_url", read_only=True)
    resumeDownloadUrl = serializers.SerializerMethodField()
    skillsMatchScore = serializers.IntegerField(source="skills_match_score", required=False)
    experienceMatchScore = serializers.IntegerField(source="experience_match_score", required=False)
    educationMatchScore = serializers.IntegerField(source="education_match_score", required=False)
    educationInstitute = serializers.CharField(source="education_institute", required=False, allow_blank=True)
    experienceTitle = serializers.CharField(source="experience_title", required=False, allow_blank=True)
    experienceDesc = serializers.CharField(source="experience_desc", required=False, allow_blank=True)
    scheduledInterviewAt = serializers.DateTimeField(source="scheduled_interview_at", required=False, allow_null=True)
    interviewStartedAt = serializers.DateTimeField(source="interview_started_at", required=False, allow_null=True)
    interviewEndedAt = serializers.DateTimeField(source="interview_ended_at", required=False, allow_null=True)
    retellCallId = serializers.CharField(source="retell_call_id", required=False, allow_blank=True)
    didSessionId = serializers.CharField(source="did_session_id", required=False, allow_blank=True)
    retellRecordingUrl = serializers.CharField(source="retell_recording_url", required=False, allow_blank=True)
    aiFeedback = serializers.CharField(source="ai_feedback", required=False, allow_blank=True)
    recruiterApprovedInterview = serializers.BooleanField(source="recruiter_approved_interview", required=False)
    canScheduleInterview = serializers.BooleanField(source="can_schedule_interview", read_only=True)
    accountEmail = serializers.CharField(source="candidate.email", read_only=True)
    questionnaire = ApplicationQuestionnaireSerializer(read_only=True)
    voluntaryDisclosure = VoluntaryDisclosureSerializer(source="voluntary_disclosure", read_only=True)

    def get_countryName(self, obj):
        return obj.country.name if obj.country_id and obj.country else ""

    def get_cityName(self, obj):
        return obj.city.name if obj.city_id and obj.city else ""

    def get_resumeDownloadUrl(self, obj):
        key = obj.resume_r2_key
        if not key and obj.resume_file:
            key = obj.resume_file.name
        if key:
            return generate_presigned_url(key, download_filename=obj.resume_file_name or "Resume.pdf")
        return ""

    class Meta:
        model = CandidateApplication
        fields = [
            "id",
            "name",
            "email",
            "accountEmail",
            "phone",
            "location",
            "countryId",
            "cityId",
            "countryName",
            "cityName",
            "appliedJobId",
            "appliedJobTitle",
            "company",
            "jobLocation",
            "employmentType",
            "jobDescription",
            "jobTechnicalSkills",
            "jobWorkMode",
            "jobDepartment",
            "jobExperience",
            "experience",
            "careerLevel",
            "education",
            "educationInstitute",
            "experienceTitle",
            "experienceDesc",
            "interviewLanguage",
            "appliedDate",
            "resumeFileName",
            "resumeFile",
            "resumeR2Key",
            "resumeR2Url",
            "resumeDownloadUrl",
            "matchScore",
            "skillsMatchScore",
            "experienceMatchScore",
            "educationMatchScore",
            "recommendation",
            "eligibility",
            "status",
            "overallScore",
            "skillsMatched",
            "skillsMissing",
            "parsedData",
            "interviewQuestions",
            "educationAnalysis",
            "skillAnalysisText",
            "timeline",
            "screenshots",
            "transcript",
            "scheduledInterviewAt",
            "interviewStartedAt",
            "interviewEndedAt",
            "retellCallId",
            "didSessionId",
            "retellRecordingUrl",
            "recruiterApprovedInterview",
            "canScheduleInterview",
            "aiFeedback",
            "questionnaire",
            "voluntaryDisclosure",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at"]


class InterviewAnswerSerializer(serializers.ModelSerializer):
    recordingUrl = serializers.SerializerMethodField()

    class Meta:
        model = InterviewAnswer
        fields = [
            "id",
            "question_id",
            "transcript",
            "recording_object_key",
            "recording_content_type",
            "recording_size",
            "recordingUrl",
            "upload_status",
            "created_at",
        ]
        read_only_fields = fields

    def get_recordingUrl(self, obj):
        if obj.recording_object_key:
            return generate_presigned_url(obj.recording_object_key)
        return ""
