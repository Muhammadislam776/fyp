from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("jobs", "0015_rebrand_aidigitech_to_smarthire"),
    ]

    operations = [
        migrations.AddField(
            model_name="candidateapplication",
            name="interview_questions",
            field=models.JSONField(blank=True, default=list),
        ),
        migrations.AlterField(
            model_name="candidateapplication",
            name="education",
            field=models.CharField(blank=True, default="", max_length=255),
        ),
        migrations.AlterField(
            model_name="candidateapplication",
            name="match_score",
            field=models.IntegerField(default=0),
        ),
        migrations.AlterField(
            model_name="candidateapplication",
            name="skills_match_score",
            field=models.IntegerField(default=0),
        ),
        migrations.AlterField(
            model_name="candidateapplication",
            name="experience_match_score",
            field=models.IntegerField(default=0),
        ),
        migrations.AlterField(
            model_name="candidateapplication",
            name="education_match_score",
            field=models.IntegerField(default=0),
        ),
        migrations.AlterField(
            model_name="candidateapplication",
            name="recommendation",
            field=models.CharField(default="Not Recommended", max_length=50),
        ),
        migrations.AlterField(
            model_name="candidateapplication",
            name="eligibility",
            field=models.CharField(default="Not Eligible", max_length=50),
        ),
    ]
