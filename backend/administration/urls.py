import os
from django.conf import settings
from django.db.models import Avg, Sum
from django.shortcuts import get_object_or_404
from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import CustomUser
from accounts.permissions import IsAdminRole
from ai_engine.embedding_service import get_active_embedding_model_name
from ai_engine.gemini_service import is_gemini_enabled
from ai_engine.ocr_engine import is_tesseract_available
from candidates.models import Candidate, Skill, SkillAlias
from jobs.models import JobDescription
from matching.models import MatchingResult
from organizations.models import Organization
from resumes.models import ProcessingJob, Resume
from .models import AIUsageLog, AuditLog, SystemConfiguration


class AdminStatisticsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        storage_bytes = Resume.objects.aggregate(total=Sum("file_size_bytes"))["total"] or 0
        avg_proc_ms = ProcessingJob.objects.filter(status=ProcessingJob.STATUS_COMPLETED).aggregate(avg=Avg("duration_ms"))["avg"]
        return Response({
            "total_users": CustomUser.objects.count(),
            "active_recruiters": CustomUser.objects.filter(role=CustomUser.ROLE_RECRUITER, is_active=True).count(),
            "total_organizations": Organization.objects.count(),
            "total_resumes": Resume.objects.count(),
            "total_candidates": Candidate.objects.count(),
            "total_jobs": JobDescription.objects.count(),
            "completed_analyses": MatchingResult.objects.count(),
            "failed_analyses": Resume.objects.filter(processing_status=Resume.STATUS_FAILED).count(),
            "storage_usage_mb": round(storage_bytes / (1024 * 1024), 2),
            "ai_api_calls": AIUsageLog.objects.count(),
            "queue_size": ProcessingJob.objects.filter(status__in=[ProcessingJob.STATUS_QUEUED, ProcessingJob.STATUS_RUNNING]).count(),
            "avg_processing_ms": round(avg_proc_ms, 0) if avg_proc_ms else 0,
        })


class AdminUsersView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        users = CustomUser.objects.select_related("organization").order_by("-created_at")[:200]
        return Response([
            {
                "id": str(u.id),
                "email": u.email,
                "full_name": u.full_name,
                "role": u.role,
                "organization_name": u.organization.name if u.organization else "",
                "is_active": u.is_active,
                "is_email_verified": u.is_email_verified,
                "last_login": u.last_login,
                "created_at": u.created_at,
            }
            for u in users
        ])


class AdminUserUpdateView(APIView):
    permission_classes = [IsAdminRole]

    def patch(self, request, pk):
        user = get_object_or_404(CustomUser, id=pk)
        if "is_active" in request.data:
            user.is_active = bool(request.data["is_active"])
        if "role" in request.data and request.data["role"] in (CustomUser.ROLE_ADMIN, CustomUser.ROLE_RECRUITER):
            user.role = request.data["role"]
        user.save()
        AuditLog.objects.create(
            actor=request.user,
            action="admin_user_updated",
            resource_type="user",
            resource_id=str(user.id),
            metadata={"is_active": user.is_active, "role": user.role},
        )
        return Response({"id": str(user.id), "is_active": user.is_active, "role": user.role})


class AdminOrganizationsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        orgs = Organization.objects.all()[:100]
        return Response([
            {
                "id": str(o.id),
                "name": o.name,
                "slug": o.slug,
                "is_active": o.is_active,
                "users_count": o.users.count(),
                "resumes_count": o.resumes.count(),
                "candidates_count": o.candidates.count(),
                "max_upload_size_mb": o.max_upload_size_mb,
                "max_batch_size": o.max_batch_size,
                "allow_external_ai": o.allow_external_ai,
                "created_at": o.created_at,
            }
            for o in orgs
        ])


class AdminAuditLogsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        logs = AuditLog.objects.select_related("actor")[:100]
        return Response([
            {
                "id": str(l.id),
                "actor": l.actor.email if l.actor else "System",
                "action": l.action,
                "resource_type": l.resource_type,
                "resource_id": l.resource_id,
                "metadata": l.metadata,
                "created_at": l.created_at,
            }
            for l in logs
        ])


class AdminProcessingView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        jobs = ProcessingJob.objects.select_related("resume", "organization").order_by("-created_at")[:100]
        return Response([
            {
                "id": str(j.id),
                "organization": j.organization.name if j.organization else "",
                "filename": j.resume.original_filename if j.resume else "",
                "status": j.status,
                "current_stage": j.current_stage,
                "stage_number": j.stage_number,
                "duration_ms": j.duration_ms,
                "error_message": j.error_message,
                "created_at": j.created_at,
            }
            for j in jobs
        ])


class AdminAIUsageView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        logs = AIUsageLog.objects.all()[:100]
        return Response([
            {
                "id": str(l.id),
                "provider": l.provider,
                "model_name": l.model_name,
                "operation": l.operation,
                "latency_ms": l.latency_ms,
                "success": l.success,
                "error_message": l.error_message,
                "created_at": l.created_at,
            }
            for l in logs
        ])


class AdminSystemHealthView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        tess_ok, tess_ver = is_tesseract_available()
        return Response({
            "database": "connected",
            "db_engine": settings.DATABASES["default"]["ENGINE"].split(".")[-1],
            "embedding_model": get_active_embedding_model_name(),
            "gemini_configured": bool(settings.GEMINI_API_KEY),
            "gemini_enabled": is_gemini_enabled(),
            "gemini_model": settings.GEMINI_MODEL if settings.GEMINI_API_KEY else "not_configured",
            "tesseract_available": tess_ok,
            "tesseract_version": tess_ver or "not_installed",
            "celery_eager_mode": settings.CELERY_TASK_ALWAYS_EAGER,
            "storage_backend": settings.STORAGE_BACKEND,
            "max_upload_size_mb": settings.MAX_UPLOAD_SIZE_MB,
            "max_batch_size": settings.MAX_BATCH_SIZE,
        })


class AdminSettingsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        configs = {c.key: c.value for c in SystemConfiguration.objects.all()}
        return Response({
            "configurations": configs,
            "defaults": {
                "max_upload_size_mb": settings.MAX_UPLOAD_SIZE_MB,
                "max_batch_size": settings.MAX_BATCH_SIZE,
                "enable_external_ai": settings.ENABLE_EXTERNAL_AI,
                "gemini_key_masked": "****" + settings.GEMINI_API_KEY[-4:] if len(settings.GEMINI_API_KEY) >= 4 else "Not configured",
            },
        })

    def patch(self, request):
        for key, value in request.data.items():
            SystemConfiguration.objects.update_or_create(
                key=str(key)[:128],
                defaults={"value": value, "updated_by": request.user},
            )
        AuditLog.objects.create(actor=request.user, action="admin_settings_updated", resource_type="settings")
        return Response({"detail": "Settings updated."})


class AdminSkillsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        skills = Skill.objects.prefetch_related("aliases").all()[:300]
        return Response([
            {
                "id": str(s.id),
                "name": s.name,
                "category": s.category,
                "aliases": [a.alias for a in s.aliases.all()],
                "version": s.version,
                "is_active": s.is_active,
            }
            for s in skills
        ])


class AdminEmailsDirectoryView(APIView):
    """Unified directory of every email stored in Supabase (registered users, resumes, inbox senders)."""
    permission_classes = [IsAdminRole]

    def get(self, request):
        import csv
        import io
        import re as _re
        from django.http import HttpResponse
        from inbox.models import RecruitmentEmail

        source_filter = (request.query_params.get("source") or "all").strip().lower()
        entries = {}

        def _add(email, name, source, org_name, role_or_status, created_at):
            addr = (email or "").strip().lower()
            if not addr or "@" not in addr:
                return
            if addr not in entries:
                entries[addr] = {
                    "email": addr,
                    "name": (name or "").strip() or "—",
                    "sources": [source],
                    "org": org_name or "—",
                    "status": role_or_status or "—",
                    "created_at": created_at.isoformat() if created_at else "",
                }
            else:
                if source not in entries[addr]["sources"]:
                    entries[addr]["sources"].append(source)
                if entries[addr]["name"] == "—" and name:
                    entries[addr]["name"] = name.strip()

        for u in CustomUser.objects.select_related("organization").all():
            _add(u.email, u.full_name, "registered_account", u.organization.name if u.organization else "", u.role, u.created_at)

        for c in Candidate.objects.select_related("organization").exclude(email="").all():
            _add(c.email, c.full_name, "resume_extracted", c.organization.name if c.organization else "", c.review_status, c.created_at)

        for r in RecruitmentEmail.objects.select_related("organization").exclude(application_type="unrelated").all():
            m = _re.search(r"<([^>]+@[^>]+)>", r.sender_email or "")
            addr = (m.group(1) if m else (r.sender_email or "")).strip()
            disp = (r.sender_email.split("<")[0].strip() if "<" in (r.sender_email or "") else "")
            _add(addr, disp, "inbox_sender", r.organization.name if r.organization else "", r.application_type, r.received_at)

        rows = sorted(entries.values(), key=lambda x: x["created_at"], reverse=True)
        if source_filter != "all":
            rows = [x for x in rows if source_filter in x["sources"]]

        if request.query_params.get("format") == "csv":
            buf = io.StringIO()
            writer = csv.writer(buf)
            writer.writerow(["Email", "Name", "Sources", "Role/Status", "Organization", "Date Added"])
            for x in rows:
                writer.writerow([x["email"], x["name"], ", ".join(x["sources"]), x["status"], x["org"], x["created_at"]])
            resp = HttpResponse(buf.getvalue(), content_type="text/csv")
            resp["Content-Disposition"] = 'attachment; filename="TalentLens_All_Emails.csv"'
            return resp

        return Response({"total": len(rows), "emails": rows})


urlpatterns = [
    path("statistics/", AdminStatisticsView.as_view(), name="admin-statistics"),
    path("users/", AdminUsersView.as_view(), name="admin-users"),
    path("users/<uuid:pk>/", AdminUserUpdateView.as_view(), name="admin-user-update"),
    path("organizations/", AdminOrganizationsView.as_view(), name="admin-organizations"),
    path("audit-logs/", AdminAuditLogsView.as_view(), name="admin-audit-logs"),
    path("processing/", AdminProcessingView.as_view(), name="admin-processing"),
    path("ai-usage/", AdminAIUsageView.as_view(), name="admin-ai-usage"),
    path("system-health/", AdminSystemHealthView.as_view(), name="admin-system-health"),
    path("settings/", AdminSettingsView.as_view(), name="admin-settings"),
    path("skills/", AdminSkillsView.as_view(), name="admin-skills"),
    path("emails/", AdminEmailsDirectoryView.as_view(), name="admin-emails"),
]
