from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from django.contrib.auth import get_user_model
from .models import CandidateProfile, RecruiterProfile
from .recruiter_rules import is_company_email

User = get_user_model()


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True,
        min_length=8,
    )
    confirm_password = serializers.CharField(
        write_only=True,
        required=False,
        allow_blank=True,
    )

    class Meta:
        model = User
        fields = ["id", "full_name", "email", "password", "confirm_password", "role"]
        read_only_fields = ["id"]
        extra_kwargs = {"role": {"required": True}}

    def validate_email(self, value):
        value = value.strip().lower()
        if value == "admin@example.com":
            raise serializers.ValidationError(
                "This email is reserved for the system administrator."
            )
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError(
                "An account with this email already exists."
            )
        return value

    def validate_role(self, value):
        if value not in ["candidate", "recruiter"]:
            raise serializers.ValidationError(
                "Role must be candidate or recruiter."
            )
        return value

    def validate(self, attrs):
        confirm_pw = attrs.get("confirm_password")
        if confirm_pw and attrs.get("password") != confirm_pw:
            raise serializers.ValidationError({
                "confirm_password": "Passwords do not match."
            })
        if (
            attrs.get("role") == "recruiter"
            and not is_company_email(attrs.get("email", ""))
        ):
            raise serializers.ValidationError({
                "email": (
                    "Recruiter accounts require a company email address. "
                    "Please use your work email or continue as a candidate."
                )
            })
        return attrs

    def create(self, validated_data):
        validated_data.pop("confirm_password", None)
        password = validated_data.pop("password")
        return User.objects.create_user(
            password=password,
            **validated_data,
        )


class EmailTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        role = "admin" if (user.email.lower() == "admin@example.com" or user.is_superuser or user.role == "admin") else user.role
        token["role"] = role
        token["email"] = user.email
        token["full_name"] = user.full_name
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        role = "admin" if (self.user.email.lower() == "admin@example.com" or self.user.is_superuser or self.user.role == "admin") else self.user.role
        data["user"] = {
            "id": self.user.id,
            "full_name": self.user.full_name or "System Administrator",
            "email": self.user.email,
            "role": role,
            "recruiter_status": self.user.recruiter_status,
        }
        return data


# Backward compatibility alias
CustomTokenObtainPairSerializer = EmailTokenObtainPairSerializer


class CandidateProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = CandidateProfile
        fields = [
            "phone",
            "location",
            "education",
            "skills",
            "experience",
            "avatar_r2_key",
            "avatar_url",
        ]


class RecruiterProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = RecruiterProfile
        fields = [
            "company_name",
            "designation",
            "company_website",
            "contact_number",
            "avatar_r2_key",
            "avatar_url",
        ]
