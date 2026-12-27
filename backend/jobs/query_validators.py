from rest_framework import serializers


def _reject_null_bytes(value: str) -> str:
    if "\x00" in value:
        raise serializers.ValidationError("Null bytes are not permitted.")
    return value.strip()


class JobFilterQuerySerializer(serializers.Serializer):
    ALLOWED_SORT_FIELDS = {
        "created_at",
        "-created_at",
        "title",
        "-title",
        "company",
        "-company",
    }

    q = serializers.CharField(required=False, allow_blank=True, max_length=120, validators=[_reject_null_bytes])
    job_type = serializers.CharField(required=False, allow_blank=True, max_length=120, validators=[_reject_null_bytes])
    experience = serializers.CharField(required=False, allow_blank=True, max_length=120, validators=[_reject_null_bytes])
    location = serializers.CharField(required=False, allow_blank=True, max_length=120, validators=[_reject_null_bytes])
    company = serializers.CharField(required=False, allow_blank=True, max_length=120, validators=[_reject_null_bytes])
    skill = serializers.CharField(required=False, allow_blank=True, max_length=120, validators=[_reject_null_bytes])
    sort = serializers.ChoiceField(
        required=False,
        choices=sorted(ALLOWED_SORT_FIELDS),
        default="-created_at",
    )


class AdminApplicationFilterQuerySerializer(serializers.Serializer):
    ALLOWED_SORT_FIELDS = {
        "created_at",
        "-created_at",
        "match_score",
        "-match_score",
        "overall_score",
        "-overall_score",
        "name",
        "-name",
    }

    q = serializers.CharField(required=False, allow_blank=True, max_length=120, validators=[_reject_null_bytes])
    status = serializers.CharField(required=False, allow_blank=True, max_length=64, validators=[_reject_null_bytes])
    recommendation = serializers.CharField(required=False, allow_blank=True, max_length=64, validators=[_reject_null_bytes])
    score_range = serializers.CharField(required=False, allow_blank=True, max_length=64, validators=[_reject_null_bytes])
    sort = serializers.ChoiceField(
        required=False,
        choices=sorted(ALLOWED_SORT_FIELDS),
        default="-created_at",
    )
