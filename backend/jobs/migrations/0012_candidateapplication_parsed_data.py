from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("jobs", "0011_jobopening_interview_questions"),
    ]

    operations = [
        migrations.AddField(
            model_name="candidateapplication",
            name="parsed_data",
            field=models.JSONField(blank=True, default=dict),
        ),
    ]
