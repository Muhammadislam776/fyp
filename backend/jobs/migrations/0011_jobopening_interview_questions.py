from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("jobs", "0010_candidateapplication_recruiter_approved_interview"),
    ]

    operations = [
        migrations.AddField(
            model_name="jobopening",
            name="interview_questions",
            field=models.JSONField(blank=True, default=list),
        ),
    ]
