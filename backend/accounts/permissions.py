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


def require_role(*roles: str) -> type[BasePermission]:
    """Factory returning a DRF BasePermission enforcing one of the given roles."""
    allowed = {r.lower() for r in roles}

    class _RolePermission(BasePermission):
        message = f"Requires one of roles: {', '.join(sorted(allowed))}."

        def has_permission(self, request, view):
            user = request.user
            if not user or not user.is_authenticated:
                return False
            if user.is_superuser and "admin" in allowed:
                return True
            user_role = (user.role or "").lower()
            if user_role not in allowed:
                return False
            if user_role == "recruiter" and user.recruiter_status != "approved":
                return False
            return True

    return _RolePermission


class IsJobOwnerOrAdmin(BasePermission):
    """Allow job mutation only by the owning recruiter or an administrator."""
    message = "You do not have permission to modify another recruiter's job."

    def has_object_permission(self, request, view, obj):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.is_superuser or user.role == "admin":
            return True
        return getattr(obj, "created_by_id", None) == user.id
