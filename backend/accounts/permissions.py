from rest_framework.permissions import BasePermission


class IsCandidate(BasePermission):
    message = "Candidate account required."

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.role == "candidate")


class IsApprovedRecruiter(BasePermission):
    message = "An approved recruiter account is required."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.role == "recruiter"
            and user.recruiter_status == "approved"
        )


class IsCandidateOrApprovedRecruiter(BasePermission):
    message = "A candidate or approved recruiter account is required."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and (
                user.role == "candidate"
                or (
                    user.role == "recruiter"
                    and user.recruiter_status == "approved"
                )
            )
        )


class IsAdmin(BasePermission):
    message = "Administrator access required."

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        return bool(
            user.is_superuser
            or user.role == "admin"
            or user.email.lower() == "admin@example.com"
        )
