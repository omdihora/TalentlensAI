"""Dedicated Candidate Portal API with strict ownership & privacy isolation.

Candidates can ONLY view their own resumes, profile, applications, and published active jobs.
They can NEVER see other candidates, private recruiter notes, internal match scores, or admin data.
"""
from django.db.models import Q
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.urls import path
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from ai_engine.ats_optimizer import (
    audit_resume_ats,
    generate_improved_ats_resume,
    render_ats_resume_pdf,
)
from ai_engine.pdf_extractor import PDFValidationError
from candidates.models import Candidate
from jobs.models import JobApplication, JobDescription
from notifications.models import Notification
from resumes.models import Resume
from resumes.urls import ResumeSerializer, _handle_single_upload, _resolve_resume_source


class IsCandidateRole(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role == "candidate")


def _get_or_create_candidate_profile(user):
    cand = Candidate.objects.filter(organization=user.organization, created_by=user).first()
    if not cand:
        cand = Candidate.objects.create(
            organization=user.organization,
            created_by=user,
            full_name=user.full_name,
            email=user.email,
        )
    return cand


class CandidatePortalDashboardView(APIView):
    permission_classes = [IsCandidateRole]

    def get(self, request):
        user = request.user
        cand = _get_or_create_candidate_profile(user)
        my_resumes = Resume.objects.filter(organization=user.organization, uploaded_by=user).count()
        apps_qs = JobApplication.objects.filter(candidate__email__iexact=user.email)
        jobs_applied = apps_qs.count()
        shortlisted = apps_qs.filter(status=Candidate.STATUS_SHORTLISTED).count()
        interviews = apps_qs.filter(status=Candidate.STATUS_INTERVIEW).count()

        # Profile completion indicator
        fields_checked = [
            bool(cand.full_name and cand.full_name != "Not provided"),
            bool(cand.email),
            bool(cand.phone),
            bool(cand.location),
            bool(cand.summary),
            my_resumes > 0,
            cand.skills.exists(),
        ]
        completion = int((sum(fields_checked) / len(fields_checked)) * 100)

        return Response({
            "my_resumes": my_resumes,
            "jobs_applied": jobs_applied,
            "shortlisted": shortlisted,
            "interviews": interviews,
            "profile_completion": completion,
            "candidate_name": cand.full_name,
            "skills": [s.name for s in cand.skills.filter(is_negated=False)[:15]],
        })


class CandidatePortalJobsView(APIView):
    permission_classes = [IsCandidateRole]

    def get(self, request):
        today = timezone.now().date()
        qs = JobDescription.objects.filter(status=JobDescription.STATUS_ACTIVE).filter(
            Q(application_deadline__isnull=True) | Q(application_deadline__gte=today)
        ).select_related("organization")
        search = request.query_params.get("search", "").strip()
        if search:
            qs = qs.filter(Q(title__icontains=search) | Q(description__icontains=search) | Q(location__icontains=search))
        applied_job_ids = set(
            JobApplication.objects.filter(candidate__email__iexact=request.user.email).values_list("job_id", flat=True)
        )
        return Response([
            {
                "id": str(j.id),
                "title": j.title,
                "organization_name": j.organization.name if j.organization else "",
                "department": j.department,
                "location": j.location,
                "work_mode": j.work_mode,
                "employment_type": j.employment_type,
                "description": j.description,
                "required_skills": [s.get("name") if isinstance(s, dict) else str(s) for s in (j.required_skills or [])],
                "preferred_skills": [s.get("name") if isinstance(s, dict) else str(s) for s in (j.preferred_skills or [])],
                "min_experience_years": j.min_experience_years,
                "application_deadline": j.application_deadline,
                "already_applied": j.id in applied_job_ids,
                "created_at": j.created_at,
            }
            for j in qs[:100]
        ])


class CandidatePortalApplyView(APIView):
    permission_classes = [IsCandidateRole]

    def post(self, request):
        job_id = request.data.get("job_id")
        if not job_id:
            return Response({"detail": "job_id is required."}, status=400)
        today = timezone.now().date()
        job = get_object_or_404(JobDescription, id=job_id, status=JobDescription.STATUS_ACTIVE)
        if job.application_deadline and job.application_deadline < today:
            return Response({"detail": "The application deadline for this job has passed."}, status=400)

        # Prevent duplicate applications to the same job
        if JobApplication.objects.filter(job=job, candidate__email__iexact=request.user.email).exists():
            return Response({"detail": "You have already applied to this job."}, status=400)

        own_cand = _get_or_create_candidate_profile(request.user)
        # Create an isolated candidate record inside the hiring organization linked via email
        org_cand, _ = Candidate.objects.get_or_create(
            organization=job.organization,
            email=request.user.email,
            defaults={
                "full_name": own_cand.full_name,
                "phone": own_cand.phone,
                "location": own_cand.location,
                "summary": own_cand.summary,
                "total_experience_years": own_cand.total_experience_years,
            },
        )
        app_obj = JobApplication.objects.create(
            organization=job.organization,
            job=job,
            candidate=org_cand,
            status=Candidate.STATUS_NEW,
        )
        if job.created_by:
            Notification.objects.create(
                organization=job.organization,
                user=job.created_by,
                title="New candidate application",
                message=f"{request.user.full_name} applied to '{job.title}'.",
                notification_type="info",
                link=f"/recruiter/candidates",
            )
        return Response({"id": str(app_obj.id), "status": app_obj.status, "job_title": job.title}, status=status.HTTP_201_CREATED)


class CandidatePortalApplicationsView(APIView):
    permission_classes = [IsCandidateRole]

    def get(self, request):
        apps = (
            JobApplication.objects.filter(candidate__email__iexact=request.user.email)
            .select_related("job", "job__organization")
            .order_by("-created_at")
        )
        # Never expose private recruiter notes or internal matching scores
        return Response([
            {
                "id": str(a.id),
                "job_id": str(a.job_id),
                "job_title": a.job.title,
                "organization_name": a.job.organization.name if a.job.organization else "",
                "location": a.job.location,
                "work_mode": a.job.work_mode,
                "status": a.status,
                "applied_at": a.created_at,
                "updated_at": a.updated_at,
            }
            for a in apps
        ])


class CandidatePortalWithdrawView(APIView):
    permission_classes = [IsCandidateRole]

    def delete(self, request, pk):
        app_obj = get_object_or_404(JobApplication, id=pk, candidate__email__iexact=request.user.email)
        if app_obj.status in (Candidate.STATUS_SELECTED,):
            return Response({"detail": "Selected applications cannot be withdrawn."}, status=400)
        app_obj.delete()
        return Response({"detail": "Application withdrawn."})


class CandidatePortalResumesView(APIView):
    permission_classes = [IsCandidateRole]
    parser_classes = [MultiPartParser, FormParser]

    def get(self, request):
        qs = Resume.objects.filter(
            organization=request.user.organization, uploaded_by=request.user
        ).order_by("-created_at")
        return Response(ResumeSerializer(qs, many=True).data)

    def post(self, request):
        uploaded_file = request.FILES.get("file")
        if not uploaded_file or not uploaded_file.name.lower().endswith(".pdf"):
            return Response({"detail": "Please upload a valid PDF resume."}, status=400)
        resume, pjob, is_dup = _handle_single_upload(uploaded_file, request.user, request.user.organization)
        return Response({
            "resume": ResumeSerializer(resume).data,
            "duplicate_detected": is_dup,
            "status": pjob.status,
        }, status=201)


class CandidatePortalATSAnalyzeView(APIView):
    permission_classes = [IsCandidateRole]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request):
        try:
            raw_text, sd, filename = _resolve_resume_source(request, request.user.organization)
        except (PDFValidationError, ValueError) as exc:
            return Response({"detail": str(exc)}, status=400)
        if not raw_text.strip():
            return Response({"detail": "No readable text found in the resume."}, status=400)

        jd_text = (request.data.get("job_description") or "").strip()
        job_title = (request.data.get("job_title") or "").strip()
        audit_only = str(request.data.get("audit_only", "")).lower() in ("true", "1", "yes")
        before_audit = audit_resume_ats(raw_text, sd, jd_text, job_title)
        if audit_only:
            return Response({"filename": filename, "before_audit": before_audit})

        result = generate_improved_ats_resume(
            raw_text=raw_text,
            structured_data=sd,
            audit=before_audit,
            job_description=jd_text,
            job_title=job_title,
            organization=request.user.organization,
            user=request.user,
        )
        result["filename"] = filename
        result["target_job_title"] = job_title
        return Response(result, status=200)


class CandidatePortalATSDownloadPDFView(APIView):
    permission_classes = [IsCandidateRole]

    def post(self, request):
        data = request.data.get("improved_resume")
        if not isinstance(data, dict):
            return Response({"detail": "Missing 'improved_resume' object."}, status=400)
        pdf_bytes = render_ats_resume_pdf(data)
        raw_name = (data.get("full_name") or "Candidate").strip().replace(" ", "_")
        safe_name = "".join(c for c in raw_name if c.isalnum() or c in ("_", "-")) or "Candidate"
        response = HttpResponse(pdf_bytes, content_type="application/pdf")
        response["Content-Disposition"] = f'attachment; filename="{safe_name}_ATS_Optimized_Resume.pdf"'
        response["X-Content-Type-Options"] = "nosniff"
        return response


urlpatterns = [
    path("dashboard/", CandidatePortalDashboardView.as_view(), name="candidate-portal-dashboard"),
    path("jobs/", CandidatePortalJobsView.as_view(), name="candidate-portal-jobs"),
    path("apply/", CandidatePortalApplyView.as_view(), name="candidate-portal-apply"),
    path("applications/", CandidatePortalApplicationsView.as_view(), name="candidate-portal-applications"),
    path("applications/<uuid:pk>/withdraw/", CandidatePortalWithdrawView.as_view(), name="candidate-portal-withdraw"),
    path("resumes/", CandidatePortalResumesView.as_view(), name="candidate-portal-resumes"),
    path("ats-analyze/", CandidatePortalATSAnalyzeView.as_view(), name="candidate-portal-ats-analyze"),
    path("ats-download-pdf/", CandidatePortalATSDownloadPDFView.as_view(), name="candidate-portal-ats-download-pdf"),
]
