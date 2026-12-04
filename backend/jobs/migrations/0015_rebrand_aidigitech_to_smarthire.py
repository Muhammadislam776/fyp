from django.db import migrations


def rebrand_forward(apps, schema_editor):
    """Idempotently rename stored AiDigitech organization/company references to SmartHire."""
    JobOpening = apps.get_model("jobs", "JobOpening")
    JobOpening.objects.filter(company__iexact="AiDigitech").update(company="SmartHire")


def rebrand_reverse(apps, schema_editor):
    """Rollback note: restores SmartHire company names back to AiDigitech if needed."""
    JobOpening = apps.get_model("jobs", "JobOpening")
    JobOpening.objects.filter(company="SmartHire").update(company="AiDigitech")


class Migration(migrations.Migration):

    dependencies = [
        ("jobs", "0014_city_country_candidateapplication_city_city_country_and_more"),
    ]

    operations = [
        migrations.RunPython(rebrand_forward, reverse_code=rebrand_reverse),
    ]
