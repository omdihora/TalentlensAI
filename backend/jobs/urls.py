from django.shortcuts import get_object_or_404
from django.urls import path
from rest_framework import permissions, serializers, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsRecruiterOrAdmin, IsSameOrganization
from ai_engine.gemini_service import extract_jd_with_gemini
from ai_engine.jd_parser import parse_job_description
from ai_engine.pdf_extractor import PDFValidationError, extract_pdf_content
from ai_engine.pipeline import persist_matching_result
from candidates.models import Candidate, CandidateStatusHistory
from notifications.models import ActivityLog
from .models import JobApplication, JobDescription, JobDescriptionVersion


class JobSerializer(serializers.ModelSerializer):
    applications_count = serializers.SerializerMethodField()
    matches_count = serializers.SerializerMethodField()
    avg_score = serializers.SerializerMethodField()

    class Meta:
        model = JobDescription
        fields = [
            "id", "title", "department", "category", "employment_type",
            "location", "work_mode", "description", "required_skills",
            "preferred_skills", "min_experience_years", "responsibilities",
            "required_education", "required_certifications", "scoring_weights",
            "application_deadline", "status", "is_template", "current_version",
            "applications_count", "matches_count", "avg_score",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "current_version", "created_at", "updated_at"]

    def get_applications_count(self, obj):
        return obj.applications.count()

    def get_matches_count(self, obj):
        return obj.matching_results.count()

    def get_avg_score(self, obj):
        scores = [m.overall_score for m in obj.matching_results.all() if m.overall_score is not None]
        return round(sum(scores) / len(scores), 2) if scores else None


class JobListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]

    def get(self, request):
        qs = JobDescription.objects.filter(organization=request.user.organization).prefetch_related("applications", "matching_results")
        status_f = request.query_params.get("status")
        if status_f:
            qs = qs.filter(status=status_f)
        search = request.query_params.get("search")
        if search:
            qs = qs.filter(title__icontains=search)
        return Response(JobSerializer(qs, many=True).data)

    def post(self, request):
        data = dict(request.data)
        # Auto-extract requirements if not explicitly supplied
        if data.get("description") and not data.get("required_skills"):
            extracted = parse_job_description(data["description"])
            for k, v in extracted.items():
                if not data.get(k):
                    data[k] = v

        serializer = JobSerializer(data=data)
        serializer.is_valid(raise_exception=True)
        job = serializer.save(organization=request.user.organization, created_by=request.user)
        JobDescriptionVersion.objects.create(
            job=job,
            version_number=1,
            snapshot=JobSerializer(job).data,
            changed_by=request.user,
        )
        ActivityLog.objects.create(
            organization=job.organization,
            user=request.user,
            action="job_created",
            entity_type="job",
            entity_id=str(job.id),
            summary=f"Created job description '{job.title}'.",
        )
        return Response(JobSerializer(job).data, status=status.HTTP_201_CREATED)


class JobDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin, IsSameOrganization]

    def get(self, request, pk):
        job = get_object_or_404(JobDescription, id=pk)
        self.check_object_permissions(request, job)
        return Response(JobSerializer(job).data)

    def patch(self, request, pk):
        job = get_object_or_404(JobDescription, id=pk)
        self.check_object_permissions(request, job)
        serializer = JobSerializer(job, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()
        # Bump version if substantive fields changed
        if any(k in request.data for k in ("description", "required_skills", "preferred_skills", "min_experience_years", "responsibilities", "scoring_weights")):
            updated.current_version += 1
            updated.save(update_fields=["current_version"])
            JobDescriptionVersion.objects.create(
                job=updated,
                version_number=updated.current_version,
                snapshot=JobSerializer(updated).data,
                changed_by=request.user,
            )
        return Response(JobSerializer(updated).data)

    def delete(self, request, pk):
        job = get_object_or_404(JobDescription, id=pk)
        self.check_object_permissions(request, job)
        job.delete()
        return Response({"detail": "Job description deleted."})


class JobExtractRequirementsView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def post(self, request):
        text = request.data.get("description", "")
        pdf_file = request.FILES.get("file")
        if pdf_file:
            try:
                ext = extract_pdf_content(pdf_file.read())
                text = ext["cleaned_text"]
            except PDFValidationError as exc:
                return Response({"detail": str(exc)}, status=400)
        if not text.strip():
            return Response({"detail": "Provide job description text or upload a PDF."}, status=400)
        extracted = extract_jd_with_gemini(text, organization=request.user.organization, user=request.user)
        if not extracted:
            extracted = parse_job_description(text)
            extracted["extraction_mode"] = "local"
        extracted["description"] = text
        return Response(extracted)


class JobAnalyseView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin, IsSameOrganization]

    def post(self, request, pk):
        job = get_object_or_404(JobDescription, id=pk)
        self.check_object_permissions(request, job)
        cand_ids = request.data.get("candidate_ids")
        qs = Candidate.objects.filter(organization=request.user.organization)
        if cand_ids:
            qs = qs.filter(id__in=cand_ids)
        results = []
        for cand in qs:
            mr = persist_matching_result(cand, job, user=request.user)
            results.append({
                "id": str(mr.id),
                "candidate_id": str(cand.id),
                "candidate_name": cand.full_name,
                "overall_score": mr.overall_score,
                "score_label": mr.score_label,
                "requires_review": mr.requires_review,
            })
        return Response({"job_id": str(job.id), "job_version": job.current_version, "analysed_count": len(results), "results": results})


class JobDuplicateView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin, IsSameOrganization]

    def post(self, request, pk):
        job = get_object_or_404(JobDescription, id=pk)
        self.check_object_permissions(request, job)
        clone = JobDescription.objects.create(
            organization=job.organization,
            created_by=request.user,
            title=f"{job.title} (Copy)",
            department=job.department,
            category=job.category,
            employment_type=job.employment_type,
            location=job.location,
            work_mode=job.work_mode,
            description=job.description,
            required_skills=job.required_skills,
            preferred_skills=job.preferred_skills,
            min_experience_years=job.min_experience_years,
            responsibilities=job.responsibilities,
            required_education=job.required_education,
            required_certifications=job.required_certifications,
            scoring_weights=job.scoring_weights,
            status=JobDescription.STATUS_DRAFT,
        )
        return Response(JobSerializer(clone).data, status=201)


class ApplicationStatusUpdateView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin, IsSameOrganization]

    def patch(self, request, pk):
        app_obj = get_object_or_404(JobApplication, id=pk)
        self.check_object_permissions(request, app_obj)
        new_status = request.data.get("status")
        if new_status not in dict(Candidate.STATUS_CHOICES):
            return Response({"detail": "Invalid status."}, status=400)
        old_status = app_obj.status
        app_obj.status = new_status
        app_obj.notes = request.data.get("notes", app_obj.notes)
        app_obj.updated_by = request.user
        app_obj.save()
        app_obj.candidate.review_status = new_status
        app_obj.candidate.save(update_fields=["review_status", "updated_at"])
        CandidateStatusHistory.objects.create(
            candidate=app_obj.candidate,
            old_status=old_status,
            new_status=new_status,
            changed_by=request.user,
            note=request.data.get("notes", ""),
        )
        return Response({"id": str(app_obj.id), "status": app_obj.status})


urlpatterns = [
    path("", JobListCreateView.as_view(), name="job-list-create"),
    path("extract-requirements/", JobExtractRequirementsView.as_view(), name="job-extract-requirements"),
    path("<uuid:pk>/", JobDetailView.as_view(), name="job-detail"),
    path("<uuid:pk>/analyse/", JobAnalyseView.as_view(), name="job-analyse"),
    path("<uuid:pk>/duplicate/", JobDuplicateView.as_view(), name="job-duplicate"),
    path("applications/<uuid:pk>/status/", ApplicationStatusUpdateView.as_view(), name="application-status"),
]
