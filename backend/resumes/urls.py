import json
import time
from django.conf import settings
from django.http import FileResponse, HttpResponse, StreamingHttpResponse
from django.shortcuts import get_object_or_404
from django.urls import path
from rest_framework import permissions, serializers, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsRecruiterOrAdmin, IsSameOrganization
from ai_engine.ats_optimizer import (
    audit_resume_ats,
    generate_improved_ats_resume,
    render_ats_resume_pdf,
)
from ai_engine.pdf_extractor import PDFValidationError, extract_pdf_content, validate_pdf_bytes
from jobs.models import JobDescription
from notifications.models import ActivityLog
from .models import ProcessingJob, Resume, ResumeExtraction, ResumeVersion
from .storage import compute_sha256, delete_private_pdf, read_private_pdf, save_private_pdf
from .tasks import process_resume_task


class ProcessingJobSerializer(serializers.ModelSerializer):
    resume_filename = serializers.CharField(source="resume.original_filename", read_only=True, default="")

    class Meta:
        model = ProcessingJob
        fields = [
            "id", "resume", "resume_filename", "target_job_id", "task_type",
            "status", "current_stage", "stage_number", "total_stages",
            "events_log", "error_message", "duration_ms", "retries",
            "started_at", "completed_at", "created_at", "updated_at",
        ]


class ResumeSerializer(serializers.ModelSerializer):
    candidate_id = serializers.UUIDField(source="candidate.id", read_only=True, default=None)
    candidate_name = serializers.CharField(source="candidate.full_name", read_only=True, default="")
    uploaded_by_name = serializers.CharField(source="uploaded_by.full_name", read_only=True, default="")
    latest_processing_job = serializers.SerializerMethodField()

    class Meta:
        model = Resume
        fields = [
            "id", "original_filename", "file_size_bytes", "mime_type",
            "sha256_hash", "page_count", "current_version", "processing_status",
            "extraction_quality_score", "used_ocr", "processing_mode",
            "error_message", "is_duplicate", "candidate_id", "candidate_name",
            "uploaded_by_name", "latest_processing_job", "created_at", "updated_at",
        ]

    def get_latest_processing_job(self, obj):
        pj = obj.processing_jobs.order_by("-created_at").first()
        if not pj:
            return None
        return {
            "id": str(pj.id),
            "status": pj.status,
            "current_stage": pj.current_stage,
            "stage_number": pj.stage_number,
            "total_stages": pj.total_stages,
            "duration_ms": pj.duration_ms,
        }


def _handle_single_upload(uploaded_file, user, org, target_job_id=None, replace_resume_id=None):
    content = uploaded_file.read()
    max_mb = org.max_upload_size_mb if org else settings.MAX_UPLOAD_SIZE_MB
    val = validate_pdf_bytes(content, max_size_mb=max_mb)
    sha = compute_sha256(content)
    is_dup = Resume.objects.filter(organization=org, sha256_hash=sha).exists()
    storage_key, backend = save_private_pdf(str(org.id), uploaded_file.name, content)

    if replace_resume_id:
        resume = Resume.objects.get(id=replace_resume_id, organization=org)
        resume.current_version += 1
        resume.original_filename = uploaded_file.name
        resume.storage_key = storage_key
        resume.storage_backend = backend
        resume.file_size_bytes = len(content)
        resume.sha256_hash = sha
        resume.page_count = val["page_count"]
        resume.processing_status = Resume.STATUS_PENDING
        resume.save()
    else:
        resume = Resume.objects.create(
            organization=org,
            uploaded_by=user,
            original_filename=uploaded_file.name,
            storage_key=storage_key,
            storage_backend=backend,
            file_size_bytes=len(content),
            mime_type="application/pdf",
            sha256_hash=sha,
            page_count=val["page_count"],
            is_duplicate=is_dup,
            processing_status=Resume.STATUS_PENDING,
        )

    ResumeVersion.objects.create(
        resume=resume,
        version_number=resume.current_version,
        original_filename=uploaded_file.name,
        storage_key=storage_key,
        sha256_hash=sha,
        file_size_bytes=len(content),
        uploaded_by=user,
        change_note="Replaced file" if replace_resume_id else "Initial upload",
    )

    pjob = ProcessingJob.objects.create(
        organization=org,
        resume=resume,
        target_job_id=target_job_id or None,
        status=ProcessingJob.STATUS_QUEUED,
        current_stage="Queued for processing",
        stage_number=0,
        total_stages=10,
        created_by=user,
    )

    # Execute via Celery (eager in dev when CELERY_TASK_ALWAYS_EAGER=True)
    res = process_resume_task.delay(str(pjob.id), target_job_id=str(target_job_id) if target_job_id else None)
    pjob.celery_task_id = getattr(res, "id", "") or ""
    pjob.save(update_fields=["celery_task_id"])
    resume.refresh_from_db()
    pjob.refresh_from_db()
    return resume, pjob, is_dup


class ResumeUploadView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        uploaded_file = request.FILES.get("file")
        if not uploaded_file:
            return Response({"detail": "Please attach a PDF file under field 'file'."}, status=400)
        if not uploaded_file.name.lower().endswith(".pdf"):
            return Response({"detail": "Only PDF files are supported."}, status=400)
        target_job_id = request.data.get("job_id") or None
        replace_id = request.data.get("replace_resume_id") or None
        org = request.user.organization
        if not org:
            return Response({"detail": "User has no organization assigned."}, status=400)
        try:
            resume, pjob, is_dup = _handle_single_upload(uploaded_file, request.user, org, target_job_id, replace_id)
        except PDFValidationError as exc:
            return Response({"detail": str(exc)}, status=400)
        ActivityLog.objects.create(
            organization=org,
            user=request.user,
            action="resume_uploaded",
            entity_type="resume",
            entity_id=str(resume.id),
            summary=f"Uploaded resume '{resume.original_filename}'.",
        )
        return Response(
            {
                "resume": ResumeSerializer(resume).data,
                "processing_job": ProcessingJobSerializer(pjob).data,
                "duplicate_detected": is_dup,
            },
            status=status.HTTP_201_CREATED,
        )


class ResumeBulkUploadView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        files = request.FILES.getlist("files") or request.FILES.getlist("file")
        if not files:
            return Response({"detail": "No files provided."}, status=400)
        org = request.user.organization
        max_batch = org.max_batch_size if org else settings.MAX_BATCH_SIZE
        if len(files) > max_batch:
            return Response({"detail": f"Batch exceeds maximum allowed size of {max_batch} files."}, status=400)
        target_job_id = request.data.get("job_id") or None
        results = []
        errors = []
        for f in files:
            if not f.name.lower().endswith(".pdf"):
                errors.append({"filename": f.name, "error": "Only PDF files are supported."})
                continue
            try:
                resume, pjob, is_dup = _handle_single_upload(f, request.user, org, target_job_id)
                results.append({
                    "resume": ResumeSerializer(resume).data,
                    "processing_job": ProcessingJobSerializer(pjob).data,
                    "duplicate_detected": is_dup,
                })
            except PDFValidationError as exc:
                errors.append({"filename": f.name, "error": str(exc)})
            except Exception as exc:
                errors.append({"filename": f.name, "error": f"Upload failed: {type(exc).__name__}"})

        return Response({"uploaded": results, "errors": errors, "total_uploaded": len(results), "total_errors": len(errors)}, status=201)


class ResumeListView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]

    def get(self, request):
        qs = Resume.objects.filter(organization=request.user.organization).select_related("uploaded_by")
        status_filter = request.query_params.get("status")
        if status_filter:
            qs = qs.filter(processing_status=status_filter)
        search = request.query_params.get("search")
        if search:
            qs = qs.filter(original_filename__icontains=search)
        return Response(ResumeSerializer(qs[:200], many=True).data)


class ResumeDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin, IsSameOrganization]

    def get(self, request, pk):
        resume = get_object_or_404(Resume, id=pk)
        self.check_object_permissions(request, resume)
        return Response(ResumeSerializer(resume).data)

    def delete(self, request, pk):
        resume = get_object_or_404(Resume, id=pk)
        self.check_object_permissions(request, resume)
        delete_private_pdf(resume.storage_key, resume.storage_backend)
        resume.delete()
        return Response({"detail": "Resume deleted successfully."}, status=200)


class ResumePreviewView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin, IsSameOrganization]

    def get(self, request, pk):
        resume = get_object_or_404(Resume, id=pk)
        self.check_object_permissions(request, resume)
        try:
            content = read_private_pdf(resume.storage_key, resume.storage_backend)
        except FileNotFoundError:
            return Response({"detail": "File not found in storage."}, status=404)
        response = HttpResponse(content, content_type="application/pdf")
        response["Content-Disposition"] = f'inline; filename="{resume.original_filename}"'
        response["X-Content-Type-Options"] = "nosniff"
        return response


class ResumeDownloadView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin, IsSameOrganization]

    def get(self, request, pk):
        resume = get_object_or_404(Resume, id=pk)
        self.check_object_permissions(request, resume)
        try:
            content = read_private_pdf(resume.storage_key, resume.storage_backend)
        except FileNotFoundError:
            return Response({"detail": "File not found in storage."}, status=404)
        response = HttpResponse(content, content_type="application/pdf")
        response["Content-Disposition"] = f'attachment; filename="{resume.original_filename}"'
        response["X-Content-Type-Options"] = "nosniff"
        return response


class ResumeExtractionView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin, IsSameOrganization]

    def get(self, request, pk):
        resume = get_object_or_404(Resume, id=pk)
        self.check_object_permissions(request, resume)
        ext = ResumeExtraction.objects.filter(resume=resume).first()
        if not ext:
            return Response({"detail": "Extraction not available yet."}, status=404)
        return Response({
            "raw_text": ext.raw_text,
            "cleaned_text": ext.cleaned_text,
            "sections": ext.sections_json,
            "structured_data": ext.structured_data,
            "quality_metrics": ext.quality_metrics,
            "extraction_engine": ext.extraction_engine,
            "parser_version": ext.parser_version,
            "processing_mode": ext.processing_mode,
            "low_quality_flag": ext.low_quality_flag,
        })


class ResumeReprocessView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin, IsSameOrganization]

    def post(self, request, pk):
        resume = get_object_or_404(Resume, id=pk)
        self.check_object_permissions(request, resume)
        pjob = ProcessingJob.objects.create(
            organization=resume.organization,
            resume=resume,
            target_job_id=request.data.get("job_id") or None,
            status=ProcessingJob.STATUS_QUEUED,
            current_stage="Reprocessing queued",
            created_by=request.user,
        )
        process_resume_task.delay(str(pjob.id), target_job_id=request.data.get("job_id"))
        pjob.refresh_from_db()
        return Response(ProcessingJobSerializer(pjob).data)


class ProcessingJobDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin, IsSameOrganization]

    def get(self, request, pk):
        pjob = get_object_or_404(ProcessingJob, id=pk)
        self.check_object_permissions(request, pjob)
        return Response(ProcessingJobSerializer(pjob).data)


class ProcessingEventsSSEView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin, IsSameOrganization]

    def get(self, request, pk):
        pjob = get_object_or_404(ProcessingJob, id=pk)
        self.check_object_permissions(request, pjob)

        def event_stream():
            last_len = 0
            for _ in range(30):
                pjob.refresh_from_db()
                events = pjob.events_log or []
                if len(events) > last_len:
                    for ev in events[last_len:]:
                        yield f"data: {json.dumps(ev)}\n\n"
                    last_len = len(events)
                if pjob.status in (ProcessingJob.STATUS_COMPLETED, ProcessingJob.STATUS_FAILED, ProcessingJob.STATUS_CANCELLED):
                    yield f"event: done\ndata: {json.dumps({'status': pjob.status, 'duration_ms': pjob.duration_ms})}\n\n"
                    break
                time.sleep(0.5)

        return StreamingHttpResponse(event_stream(), content_type="text/event-stream")


class ProcessingRetryView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin, IsSameOrganization]

    def post(self, request, pk):
        pjob = get_object_or_404(ProcessingJob, id=pk)
        self.check_object_permissions(request, pjob)
        pjob.retries += 1
        pjob.status = ProcessingJob.STATUS_QUEUED
        pjob.error_message = ""
        pjob.save(update_fields=["retries", "status", "error_message"])
        process_resume_task.delay(str(pjob.id), target_job_id=str(pjob.target_job_id) if pjob.target_job_id else None)
        pjob.refresh_from_db()
        return Response(ProcessingJobSerializer(pjob).data)


class ProcessingCancelView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin, IsSameOrganization]

    def post(self, request, pk):
        pjob = get_object_or_404(ProcessingJob, id=pk)
        self.check_object_permissions(request, pjob)
        if pjob.status in (ProcessingJob.STATUS_QUEUED, ProcessingJob.STATUS_RUNNING):
            pjob.status = ProcessingJob.STATUS_CANCELLED
            pjob.current_stage = "Cancelled by user"
            pjob.save(update_fields=["status", "current_stage"])
        return Response(ProcessingJobSerializer(pjob).data)


def _resolve_resume_source(request, user_org, pk=None):
    """Extract (raw_text, structured_data, filename) from a stored resume, uploaded PDF, or raw_text."""
    if pk is not None:
        resume = get_object_or_404(Resume, id=pk, organization=user_org)
        ext = ResumeExtraction.objects.filter(resume=resume).first()
        if ext and (ext.cleaned_text or ext.raw_text):
            return (ext.cleaned_text or ext.raw_text), (ext.structured_data or {}), resume.original_filename
        try:
            pdf_bytes = read_private_pdf(resume.storage_key, resume.storage_backend)
            extracted = extract_pdf_content(pdf_bytes)
            return (extracted.get("cleaned_text") or extracted.get("raw_text") or ""), {}, resume.original_filename
        except Exception:
            return "", {}, resume.original_filename

    uploaded = request.FILES.get("file")
    if uploaded:
        if not uploaded.name.lower().endswith(".pdf"):
            raise ValueError("Please upload a PDF file.")
        pdf_bytes = uploaded.read()
        validate_pdf_bytes(pdf_bytes, max_size_mb=settings.MAX_UPLOAD_SIZE_MB)
        extracted = extract_pdf_content(pdf_bytes)
        text = (extracted.get("cleaned_text") or extracted.get("raw_text") or "").strip()
        if not text:
            raise ValueError("Could not extract text from this PDF. It may be blank or unreadable.")
        return text, {}, uploaded.name

    resume_id = (request.data.get("resume_id") or "").strip()
    if resume_id:
        resume = get_object_or_404(Resume, id=resume_id, organization=user_org)
        ext = ResumeExtraction.objects.filter(resume=resume).first()
        if ext and (ext.cleaned_text or ext.raw_text):
            return (ext.cleaned_text or ext.raw_text), (ext.structured_data or {}), resume.original_filename
        try:
            pdf_bytes = read_private_pdf(resume.storage_key, resume.storage_backend)
            extracted = extract_pdf_content(pdf_bytes)
            return (extracted.get("cleaned_text") or extracted.get("raw_text") or ""), {}, resume.original_filename
        except Exception:
            raise ValueError("Stored resume text is not available.")

    raw_text = (request.data.get("raw_text") or "").strip()
    if raw_text:
        return raw_text, {}, "pasted_resume.txt"

    raise ValueError("Provide a PDF file under 'file', a 'resume_id', or 'raw_text'.")


def _resolve_target_jd(request, user_org):
    job_id = (request.data.get("job_id") or "").strip()
    jd_text = (request.data.get("job_description") or "").strip()
    job_title = (request.data.get("job_title") or "").strip()
    if job_id:
        job = JobDescription.objects.filter(id=job_id, organization=user_org).first()
        if job:
            jd_text = jd_text or (
                f"{job.title}\n{job.description}\n"
                f"Required: {', '.join(s.get('name') if isinstance(s, dict) else str(s) for s in (job.required_skills or []))}\n"
                f"Preferred: {', '.join(s.get('name') if isinstance(s, dict) else str(s) for s in (job.preferred_skills or []))}"
            )
            job_title = job_title or job.title
    return jd_text, job_title


class ResumeATSAnalyzeView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request, pk=None):
        try:
            raw_text, sd, filename = _resolve_resume_source(request, request.user.organization, pk=pk)
        except (PDFValidationError, ValueError) as exc:
            return Response({"detail": str(exc)}, status=400)
        if not raw_text.strip():
            return Response({"detail": "No readable text found in the resume."}, status=400)

        jd_text, job_title = _resolve_target_jd(request, request.user.organization)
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


class ResumeATSDownloadPDFView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]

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
    path("", ResumeListView.as_view(), name="resume-list"),
    path("upload/", ResumeUploadView.as_view(), name="resume-upload"),
    path("bulk-upload/", ResumeBulkUploadView.as_view(), name="resume-bulk-upload"),
    path("ats-analyze/", ResumeATSAnalyzeView.as_view(), name="resume-ats-analyze"),
    path("ats-download-pdf/", ResumeATSDownloadPDFView.as_view(), name="resume-ats-download-pdf"),
    path("<uuid:pk>/", ResumeDetailView.as_view(), name="resume-detail"),
    path("<uuid:pk>/preview/", ResumePreviewView.as_view(), name="resume-preview"),
    path("<uuid:pk>/download/", ResumeDownloadView.as_view(), name="resume-download"),
    path("<uuid:pk>/extraction/", ResumeExtractionView.as_view(), name="resume-extraction"),
    path("<uuid:pk>/reprocess/", ResumeReprocessView.as_view(), name="resume-reprocess"),
    path("<uuid:pk>/ats-optimize/", ResumeATSAnalyzeView.as_view(), name="resume-ats-optimize"),
    path("processing/<uuid:pk>/", ProcessingJobDetailView.as_view(), name="processing-detail"),
    path("processing/<uuid:pk>/events/", ProcessingEventsSSEView.as_view(), name="processing-events"),
    path("processing/<uuid:pk>/retry/", ProcessingRetryView.as_view(), name="processing-retry"),
    path("processing/<uuid:pk>/cancel/", ProcessingCancelView.as_view(), name="processing-cancel"),
]
