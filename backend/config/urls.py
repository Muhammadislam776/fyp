from django.contrib import admin
from django.urls import path, include

handler404 = "config.errors.json_404_handler"
handler500 = "config.errors.json_500_handler"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),           # JWT login/register
    path("api/admin/", include("accounts.admin_urls")),     # Full Platform Admin Portal API
    path("api/", include("jobs.urls")),                    # Job openings, applications, interviews
    path("accounts/", include("allauth.urls")),            # Google callback
    path("_allauth/", include("allauth.headless.urls")),   # Next.js API
]
