from rest_framework import permissions


class IsAdminRole(permissions.BasePermission):
    """Allows access only to authenticated users with the Administrator role."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.role == "admin" or request.user.is_superuser)
        )


class IsRecruiterOrAdmin(permissions.BasePermission):
    """Allows access strictly to active Recruiter or Administrator accounts (never candidates)."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_active
            and (request.user.role in ("recruiter", "admin") or request.user.is_superuser)
        )


class IsSameOrganization(permissions.BasePermission):
    """Object-level permission enforcing strict organization-level data isolation."""

    def has_object_permission(self, request, view, obj):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.is_superuser or request.user.role == "admin":
            return True
        org = getattr(obj, "organization", None)
        if org is None and hasattr(obj, "candidate"):
            org = getattr(obj.candidate, "organization", None)
        if org is None and hasattr(obj, "job"):
            org = getattr(obj.job, "organization", None)
        if org is None and hasattr(obj, "resume"):
            org = getattr(obj.resume, "organization", None)
        return org is not None and org == request.user.organization
