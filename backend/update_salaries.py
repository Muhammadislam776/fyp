import os
import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from jobs.models import JobOpening

salaries = {
    "job-frontend-techcorp": "$60k - $80k / year",
    "job-backend-greentech": "$50k - $70k / year",
    "job-data-skillmatrix": "$40k - $60k / year",
    "job-uiux-designhub": "$45k - $65k / year",
    "job-fullstack-innovate": "$70k - $100k / year",
    "job-ml-devsink": "$65k - $85k / year",
    "job-devops-lbh": "$75k - $95k / year",
    "job-mobile-codecrafters": "$55k - $75k / year",
    "job-cloud-nextgen": "$90k - $125k / year",
    "job-security-securenet": "$60k - $85k / year",
    "job-intern-softsol": "$20k - $30k / year",
    "job-qa-qualityfirst": "$50k - $70k / year",
    "job-1": "$50k - $65k / year",
    "job-2": "$60k - $85k / year",
    "job-3": "$65k - $85k / year",
    "job-4": "$75k - $95k / year",
}

for j_id, sal in salaries.items():
    JobOpening.objects.filter(id=j_id).update(salary_range=sal)

print("Updated salaries in database:")
for j in JobOpening.objects.all():
    print(f"- {j.title} @ {j.company}: {j.salary_range}")
