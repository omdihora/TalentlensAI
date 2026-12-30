from django.conf import settings
from django.core import signing
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.urls import path
from django.utils import timezone
from rest_framework import permissions, serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsRecruiterOrAdmin, IsSameOrganization
from matching.models import MatchingResult
import os
import requests as http_requests
from .crypto import encrypt_token
from .excel_export import build_recruitment_workbook
from .gmail_service import build_google_oauth_url, sync_gmail_account
from .models import (
    AutomationSettings,
    ConnectedEmailAccount,
    EmailSyncHistory,
    RecruitmentEmail,
    SpreadsheetConnection,
)
from .sheets_service import sync_google_sheet


class RecruitmentEmailSerializer(serializers.ModelSerializer):
    candidate_name = serializers.CharField(source="candidate.full_name", read_only=True, default="")
    candidate_email = serializers.CharField(source="candidate.email", read_only=True, default="")
    candidate_phone = serializers.CharField(source="candidate.phone", read_only=True, default="")
    candidate_location = serializers.CharField(source="candidate.location", read_only=True, default="")
    candidate_summary = serializers.CharField(source="candidate.summary", read_only=True, default="")
    linkedin_url = serializers.CharField(source="candidate.linkedin_url", read_only=True, default="")
    github_url = serializers.CharField(source="candidate.github_url", read_only=True, default="")
    portfolio_url = serializers.CharField(source="candidate.portfolio_url", read_only=True, default="")
    total_experience_years = serializers.FloatField(source="candidate.total_experience_years", read_only=True, default=0.0)
    internship_experience_years = serializers.FloatField(source="candidate.internship_experience_years", read_only=True, default=0.0)
    review_status = serializers.CharField(source="candidate.review_status", read_only=True, default="")
    job_title = serializers.CharField(source="job.title", read_only=True, default="")
    resume_filename = serializers.CharField(source="resume.original_filename", read_only=True, default="")
    resume_status = serializers.CharField(source="resume.processing_status", read_only=True, default="resume_missing")
    match_score = serializers.SerializerMethodField()
    education = serializers.SerializerMethodField()
    skills = serializers.SerializerMethodField()
    experiences = serializers.SerializerMethodField()
    projects = serializers.SerializerMethodField()
    certifications = serializers.SerializerMethodField()
    languages = serializers.SerializerMethodField()
    achievements = serializers.SerializerMethodField()

    class Meta:
        model = RecruitmentEmail
        fields = [
            "id", "provider", "provider_message_id", "sender_email", "subject",
            "body_snippet", "received_at", "application_type", "applied_role",
            "is_read", "is_duplicate", "resume_missing", "processing_status",
            "sheet_sync_status", "error_message", "candidate", "candidate_name",
            "candidate_email", "candidate_phone", "candidate_location",
            "candidate_summary", "linkedin_url", "github_url", "portfolio_url",
            "total_experience_years", "internship_experience_years", "review_status",
            "education", "skills", "experiences", "projects", "certifications",
            "languages", "achievements", "resume", "resume_filename", "resume_status",
            "job", "job_title", "match_score",
        ]

    def get_match_score(self, obj):
        if not obj.candidate_id or not obj.job_id:
            return None
        mr = MatchingResult.objects.filter(candidate_id=obj.candidate_id, job_id=obj.job_id).first()
        return mr.overall_score if mr else None

    def get_education(self, obj):
        if not obj.candidate_id:
            return []
        return [
            {
                "institution": e.institution,
                "degree": e.degree,
                "specialization": e.specialization,
                "grade": e.grade,
                "end_year": e.end_year,
            }
            for e in obj.candidate.education.all()[:3]
        ]

    def get_skills(self, obj):
        if not obj.candidate_id:
            return []
        return [s.name for s in obj.candidate.skills.all() if not s.is_negated]

    def get_experiences(self, obj):
        if not obj.candidate_id:
            return []
        return [
            {
                "company": e.company,
                "title": e.title,
                "start_date": e.start_date,
                "end_date": e.end_date,
            }
            for e in obj.candidate.experiences.all()[:5]
        ]

    def get_projects(self, obj):
        if not obj.candidate_id:
            return []
        return [
            {"name": p.name, "description": (p.description or "")[:180]}
            for p in obj.candidate.projects.all()[:5]
        ]

    def get_certifications(self, obj):
        if not obj.candidate_id:
            return []
        return [c.name for c in obj.candidate.certifications.all()[:6]]

    def get_languages(self, obj):
        if not obj.candidate_id:
            return []
        cleaned = []
        for lang in (obj.candidate.languages or []):
            s = str(lang).strip()
            if not s or s in ("] [", "○", "●", "[]") or all(ch in "[]()○●•-_, " for ch in s):
                continue
            cleaned.append(s)
        return cleaned

    def get_achievements(self, obj):
        if not obj.candidate_id:
            return []
        return list(obj.candidate.achievements or [])[:5]


class InboxStatsView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]

    def get(self, request):
        org = request.user.organization
        qs = RecruitmentEmail.objects.filter(organization=org).exclude(application_type="unrelated")
        today = timezone.now().date()
        return Response({
            "total_received": qs.count(),
            "today_applications": qs.filter(received_at__date=today).count(),
            "internship_count": qs.filter(application_type="internship").count(),
            "full_time_count": qs.filter(application_type="full_time").count(),
            "processed_count": qs.filter(processing_status="processed").count(),
            "pending_review": qs.filter(processing_status="pending").count(),
            "resume_missing": qs.filter(resume_missing=True).count(),
            "sheet_errors": qs.filter(sheet_sync_status="failed").count(),
        })


class InboxListView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]

    def get(self, request):
        from datetime import timedelta
        qs = (
            RecruitmentEmail.objects.filter(organization=request.user.organization)
            .exclude(application_type="unrelated")
            .select_related("candidate", "job", "resume")
            .prefetch_related(
                "candidate__skills",
                "candidate__education",
                "candidate__experiences",
                "candidate__projects",
                "candidate__certifications",
            )
        )
        flt = request.query_params.get("filter", "all")
        if flt == "unread":
            qs = qs.filter(is_read=False)
        elif flt == "internship":
            qs = qs.filter(application_type="internship")
        elif flt == "full_time":
            qs = qs.filter(application_type="full_time")
        elif flt == "with_resume":
            qs = qs.filter(resume_missing=False)
        elif flt == "resume_missing":
            qs = qs.filter(resume_missing=True)
        elif flt == "processed":
            qs = qs.filter(processing_status="processed")
        elif flt == "pending":
            qs = qs.filter(processing_status="pending")
        elif flt == "failed":
            qs = qs.filter(processing_status="failed")
        elif flt == "duplicates":
            qs = qs.filter(is_duplicate=True)

        date_flt = request.query_params.get("date", "all")
        now = timezone.now()
        if date_flt == "today":
            qs = qs.filter(received_at__date=now.date())
        elif date_flt == "7d":
            qs = qs.filter(received_at__gte=now - timedelta(days=7))
        elif date_flt == "30d":
            qs = qs.filter(received_at__gte=now - timedelta(days=30))

        sort_by = request.query_params.get("sort", "newest")
        if sort_by == "oldest":
            qs = qs.order_by("received_at")
        else:
            qs = qs.order_by("-received_at")

        data = RecruitmentEmailSerializer(qs[:200], many=True).data
        if sort_by == "score":
            data.sort(key=lambda x: (x.get("match_score") is None, -(x.get("match_score") or 0)))
        return Response(data)


class InboxMarkReadView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin, IsSameOrganization]

    def post(self, request, pk):
        rec = get_object_or_404(RecruitmentEmail, id=pk)
        self.check_object_permissions(request, rec)
        rec.is_read = True
        rec.save(update_fields=["is_read"])
        return Response({"id": str(rec.id), "is_read": True})


class InboxDecisionView(APIView):
    """Accept or reject an email application (persists on both Candidate and RecruitmentEmail, and emails shortlisted candidates)."""
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin, IsSameOrganization]

    def post(self, request, pk):
        import re as _re
        from accounts.email_service import (
            render_interview_invite_email,
            render_rejection_email,
            send_talentlens_email,
        )
        from notifications.models import Notification

        rec = get_object_or_404(RecruitmentEmail, id=pk)
        self.check_object_permissions(request, rec)
        decision = (request.data.get("decision") or "").lower().strip()
        if decision not in ("accepted", "rejected"):
            return Response({"detail": "decision must be 'accepted' or 'rejected'."}, status=400)

        rec.processing_status = decision
        rec.is_read = True
        rec.save(update_fields=["processing_status", "is_read", "updated_at"])

        cand_status = None
        if rec.candidate_id:
            cand_status = "selected" if decision == "accepted" else "rejected"
            rec.candidate.review_status = cand_status
            rec.candidate.save(update_fields=["review_status", "updated_at"])

        email_sent = False
        email_to = ""
        email_delivery = ""
        # Extract primary email (from Candidate profile) and fallback email (the actual sender)
        m = _re.search(r"<([^>]+@[^>]+)>", rec.sender_email or "")
        sender_addr = (m.group(1) if m else (rec.sender_email or "")).strip()
        if rec.candidate_id and rec.candidate.email:
            email_to = rec.candidate.email.strip()
            fallback_to = sender_addr if "@" in sender_addr else ""
        else:
            email_to = sender_addr
            fallback_to = ""

        if email_to and "@" in email_to:
            name = (rec.candidate.full_name if rec.candidate_id else "") or rec.sender_email.split("<")[0].strip() or "Candidate"
            role_title = (rec.job.title if rec.job_id else rec.applied_role) or "Internship / Open Role"
            org_name = request.user.organization.name if request.user.organization else "TalentLens AI"
            if decision == "accepted":
                subj, html_body, text_body = render_interview_invite_email(name, role_title, org_name)
                notif_title = "Interview Invite Sent"
            else:
                subj, html_body, text_body = render_rejection_email(name, role_title, org_name)
                notif_title = "Rejection Email Sent"
            res = send_talentlens_email(email_to, subj, html_body, text_body, fallback_email=fallback_to)
            actual_to = res.get("sent_to", email_to)
            email_to = actual_to
            email_sent = True
            email_delivery = res.get("provider", "console_dev")
            notif_msg = (
                f"Shortlist interview call sent to {actual_to} ({role_title})."
                if decision == "accepted"
                else f"Rejection update sent to {actual_to} ({role_title})."
            )
            Notification.objects.create(
                organization=request.user.organization,
                user=request.user,
                title=notif_title,
                message=notif_msg,
                notification_type="success" if decision == "accepted" else "info",
                link="/recruiter/inbox",
            )

        return Response({
            "id": str(rec.id),
            "processing_status": rec.processing_status,
            "review_status": cand_status or decision,
            "email_sent": email_sent,
            "email_to": email_to,
            "email_delivery": email_delivery,
        })


class AutomationSettingsView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]

    def get(self, request):
        org = request.user.organization
        cfg, _ = AutomationSettings.objects.get_or_create(organization=org)
        accounts = list(ConnectedEmailAccount.objects.filter(organization=org).values(
            "id", "provider", "email_address", "status", "last_synced_at", "sync_interval_minutes", "last_error"
        ))
        sheets = list(SpreadsheetConnection.objects.filter(organization=org).values(
            "id", "provider", "spreadsheet_name", "spreadsheet_id", "spreadsheet_url", "sync_status", "last_synced_at", "last_error"
        ))
        sync_logs = list(EmailSyncHistory.objects.filter(account__organization=org)[:10].values(
            "id", "started_at", "completed_at", "status", "messages_scanned", "applications_imported", "duplicates_skipped", "unrelated_skipped", "error_message"
        ))
        return Response({
            "settings": {
                "enable_email_automation": cfg.enable_email_automation,
                "enable_resume_extraction": cfg.enable_resume_extraction,
                "enable_auto_matching": cfg.enable_auto_matching,
                "enable_sheet_sync": cfg.enable_sheet_sync,
                "enable_excel_sync": cfg.enable_excel_sync,
                "enable_notifications": cfg.enable_notifications,
                "enable_auto_reply": cfg.enable_auto_reply,
                "sync_interval_minutes": cfg.sync_interval_minutes,
                "recruitment_labels": cfg.recruitment_labels,
                "auto_reply_subject": cfg.auto_reply_subject,
                "auto_reply_body": cfg.auto_reply_body,
            },
            "connected_emails": accounts,
            "connected_sheets": sheets,
            "sync_history": sync_logs,
            "google_oauth_configured": bool(settings.GOOGLE_CLIENT_ID and settings.GOOGLE_CLIENT_SECRET),
        })

    def patch(self, request):
        cfg, _ = AutomationSettings.objects.get_or_create(organization=request.user.organization)
        allowed = (
            "enable_email_automation", "enable_resume_extraction", "enable_auto_matching",
            "enable_sheet_sync", "enable_excel_sync", "enable_notifications",
            "enable_auto_reply", "sync_interval_minutes", "recruitment_labels",
            "auto_reply_subject", "auto_reply_body",
        )
        for k in allowed:
            if k in request.data:
                setattr(cfg, k, request.data[k])
        cfg.save()
        return Response({"detail": "Automation settings saved."})


class ConnectGoogleEmailStartView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]

    def get(self, request):
        if not settings.GOOGLE_CLIENT_ID:
            return Response(
                {"detail": "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env to connect Gmail."},
                status=400,
            )
        include_sheets = request.query_params.get("sheets", "false").lower() == "true"
        state = signing.dumps(
            {
                "org_id": str(request.user.organization_id),
                "user_id": str(request.user.id),
                "sheets": include_sheets,
            },
            salt="gmail-oauth",
        )
        return Response({"auth_url": build_google_oauth_url(state, include_sheets=include_sheets)})


class ConnectGoogleEmailCallbackView(APIView):
    """Exchange Google OAuth authorization code for encrypted access/refresh tokens & save to Supabase."""
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]

    def post(self, request):
        code = (request.data.get("code") or "").strip()
        state = (request.data.get("state") or "").strip()
        if not code or not state:
            return Response({"detail": "Missing OAuth code or state."}, status=400)
        try:
            payload = signing.loads(state, salt="gmail-oauth", max_age=600)
        except signing.BadSignature:
            return Response({"detail": "Invalid or expired OAuth state."}, status=400)
        if str(request.user.organization_id) != payload.get("org_id"):
            return Response({"detail": "OAuth state organization mismatch."}, status=403)

        redirect_uri = os.getenv("GOOGLE_REDIRECT_URI", f"{settings.FRONTEND_URL}/recruiter/automation")
        tok_resp = http_requests.post(
            "https://oauth2.googleapis.com/token",
            data={
                "code": code,
                "client_id": settings.GOOGLE_CLIENT_ID,
                "client_secret": settings.GOOGLE_CLIENT_SECRET,
                "redirect_uri": redirect_uri,
                "grant_type": "authorization_code",
            },
            timeout=15,
        )
        if tok_resp.status_code != 200:
            return Response({"detail": "Failed to exchange Google OAuth code for tokens."}, status=400)
        tokens = tok_resp.json()
        access_tok = tokens.get("access_token", "")
        refresh_tok = tokens.get("refresh_token", "")
        scopes_list = (tokens.get("scope") or "").split()

        info_resp = http_requests.get(
            "https://www.googleapis.com/oauth2/v2/userinfo",
            headers={"Authorization": f"Bearer {access_tok}"},
            timeout=10,
        )
        email_addr = (info_resp.json().get("email") if info_resp.status_code == 200 else "") or request.user.email

        acc, _ = ConnectedEmailAccount.objects.update_or_create(
            organization=request.user.organization,
            email_address=email_addr,
            defaults={
                "connected_by": request.user,
                "provider": ConnectedEmailAccount.PROVIDER_GMAIL,
                "encrypted_access_token": encrypt_token(access_tok),
                "encrypted_refresh_token": encrypt_token(refresh_tok) if refresh_tok else "",
                "scopes": scopes_list,
                "is_active": True,
                "status": "connected",
                "last_error": "",
            },
        )

        # If Sheets scope granted, create or link SpreadsheetConnection
        sheet_connected = False
        if payload.get("sheets") or any("spreadsheets" in s for s in scopes_list):
            sheet_id = os.getenv("GOOGLE_SHEETS_SPREADSHEET_ID", "").strip()
            sheet_url = f"https://docs.google.com/spreadsheets/d/{sheet_id}/edit" if sheet_id else ""
            SpreadsheetConnection.objects.update_or_create(
                organization=request.user.organization,
                provider="google_sheets",
                defaults={
                    "connected_by": request.user,
                    "spreadsheet_id": sheet_id,
                    "spreadsheet_name": "TalentLens AI - Recruitment Database",
                    "spreadsheet_url": sheet_url,
                    "encrypted_access_token": encrypt_token(access_tok),
                    "encrypted_refresh_token": encrypt_token(refresh_tok) if refresh_tok else "",
                    "auto_sync": True,
                    "sync_status": "connected",
                    "last_error": "",
                },
            )
            sheet_connected = True

        return Response({
            "connected": True,
            "email_address": acc.email_address,
            "sheet_connected": sheet_connected,
        })


class SyncNowView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]

    def post(self, request):
        org = request.user.organization
        internship_only = bool(request.data.get("internship_only", False))
        runs = []
        for acc in ConnectedEmailAccount.objects.filter(organization=org, is_active=True, provider="gmail"):
            r = sync_gmail_account(acc, internship_only=internship_only)
            runs.append({
                "account": acc.email_address,
                "status": r.status,
                "scanned": r.messages_scanned,
                "imported": r.applications_imported,
                "error": r.error_message,
            })
        sheet_results = []
        for sc in SpreadsheetConnection.objects.filter(organization=org, auto_sync=True):
            sheet_results.append(sync_google_sheet(sc))
        return Response({"email_runs": runs, "sheet_runs": sheet_results})


class DisconnectEmailView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]

    def delete(self, request, pk):
        acc = get_object_or_404(ConnectedEmailAccount, id=pk, organization=request.user.organization)
        acc.encrypted_access_token = ""
        acc.encrypted_refresh_token = ""
        acc.is_active = False
        acc.status = "disconnected"
        acc.save()
        return Response({"detail": "Email account disconnected and tokens cleared."})


class DownloadRecruitmentExcelView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]

    def get(self, request):
        app_type = request.query_params.get("type", "")
        xlsx_bytes = build_recruitment_workbook(request.user.organization, app_type=app_type)
        filename = (
            "TalentLens_Internship_Applications.xlsx"
            if app_type == "internship"
            else "TalentLens_Recruitment_Database.xlsx"
        )
        response = HttpResponse(
            xlsx_bytes,
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        response["Content-Disposition"] = f'attachment; filename="{filename}"'
        return response


urlpatterns = [
    path("stats/", InboxStatsView.as_view(), name="inbox-stats"),
    path("applications/", InboxListView.as_view(), name="inbox-list"),
    path("applications/<uuid:pk>/read/", InboxMarkReadView.as_view(), name="inbox-mark-read"),
    path("applications/<uuid:pk>/decision/", InboxDecisionView.as_view(), name="inbox-decision"),
    path("automation/", AutomationSettingsView.as_view(), name="inbox-automation"),
    path("connect/google/", ConnectGoogleEmailStartView.as_view(), name="inbox-connect-google"),
    path("connect/google/callback/", ConnectGoogleEmailCallbackView.as_view(), name="inbox-connect-google-callback"),
    path("sync-now/", SyncNowView.as_view(), name="inbox-sync-now"),
    path("accounts/<uuid:pk>/", DisconnectEmailView.as_view(), name="inbox-disconnect-account"),
    path("export/excel/", DownloadRecruitmentExcelView.as_view(), name="inbox-export-excel"),
]
