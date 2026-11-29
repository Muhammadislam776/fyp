from django.db import migrations, models
import django.db.models.deletion


def approve_existing_recruiters(apps, schema_editor):
    User = apps.get_model("accounts", "User")
    count = User.objects.filter(role="recruiter").update(
        recruiter_status="approved"
    )
    print(f"Approved {count} existing recruiter account(s).")


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0004_profile_models"),
    ]

    operations = [
        migrations.AddField(
            model_name="user",
            name="recruiter_status",
            field=models.CharField(
                choices=[
                    ("none", "None"),
                    ("pending", "Pending"),
                    ("approved", "Approved"),
                    ("rejected", "Rejected"),
                ],
                default="none",
                max_length=20,
            ),
        ),
        migrations.AddField(
            model_name="user",
            name="recruiter_reviewed_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="user",
            name="recruiter_reviewed_by",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="recruiter_reviews",
                to="accounts.user",
            ),
        ),
        migrations.RunPython(approve_existing_recruiters, migrations.RunPython.noop),
    ]
