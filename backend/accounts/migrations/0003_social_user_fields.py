from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0002_alter_user_role"),
    ]

    operations = [
        migrations.AlterField(
            model_name="user",
            name="full_name",
            field=models.CharField(blank=True, default="", max_length=150),
        ),
        migrations.AlterField(
            model_name="user",
            name="role",
            field=models.CharField(
                blank=True,
                choices=[
                    ("recruiter", "Recruiter"),
                    ("candidate", "Candidate"),
                    ("admin", "Admin"),
                ],
                max_length=20,
                null=True,
            ),
        ),
    ]
