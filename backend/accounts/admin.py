
from django.contrib import admin
from django.utils import timezone
from django.contrib.auth.admin import UserAdmin
from .models import User


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    model = User

    list_display = (
        "id",
        "email",
        "full_name",
        "role",
        "recruiter_status",
        "recruiter_reviewed_at",
        "recruiter_reviewed_by",
        "is_staff",
        "is_active",
    )

    list_filter = ("role", "recruiter_status", "is_staff", "is_active")
    search_fields = ("email",)
    ordering = ("id",)

    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Personal Info", {"fields": ("full_name", "role", "recruiter_status", "recruiter_reviewed_at", "recruiter_reviewed_by")}),
        ("Permissions", {
            "fields": (
                "is_active",
                "is_staff",
                "is_superuser",
                "groups",
                "user_permissions",
            )
        }),
        ("Important Dates", {
            "fields": ("last_login", "date_joined")
        }),
    )

    add_fieldsets = (
        (None, {
            "classes": ("wide",),
            "fields": (
                "email",
                "full_name",
                "role",
                "password1",
                "password2",
                "is_staff",
                "is_superuser",
            ),
        }),
    )

    actions = ("approve_selected_recruiters", "reject_selected_recruiters")

    @admin.action(description="Approve selected recruiters")
    def approve_selected_recruiters(self, request, queryset):
        updated = queryset.filter(role="recruiter").update(
            recruiter_status="approved",
            recruiter_reviewed_at=timezone.now(),
            recruiter_reviewed_by=request.user,
        )
        self.message_user(request, f"{updated} recruiter account(s) approved.")

    @admin.action(description="Reject selected recruiters")
    def reject_selected_recruiters(self, request, queryset):
        updated = queryset.filter(role="recruiter").update(
            recruiter_status="rejected",
            recruiter_reviewed_at=timezone.now(),
            recruiter_reviewed_by=request.user,
        )
        self.message_user(request, f"{updated} recruiter account(s) rejected.")

    def get_readonly_fields(self, request, obj=None):
        if request.user.is_superuser:
            return ()
        return (
            "role",
            "recruiter_status",
            "recruiter_reviewed_at",
            "recruiter_reviewed_by",
        )
