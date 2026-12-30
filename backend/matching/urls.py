from django.shortcuts import get_object_or_404
from django.urls import path
from rest_framework import permissions, serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsRecruiterOrAdmin, IsSameOrganization
from ai_engine.pipeline import persist_matching_result
from candidates.models import Candidate
from jobs.models import JobDescription
from .models import MatchingResult


class MatchingResultSerializer(serializers.ModelSerializer):
    candidate_name = serializers.CharField(source="candidate.full_name", read_only=True)
    candidate_email = serializers.CharField(source="candidate.email", read_only=True)
    candidate_status = serializers.CharField(source="candidate.review_status", read_only=True)
    candidate_experience = serializers.FloatField(source="candidate.total_experience_years", read_only=True)
    job_title = serializers.CharField(source="job.title", read_only=True)
    breakdowns = serializers.SerializerMethodField()
    evidence_items = serializers.SerializerMethodField()

    class Meta:
        model = MatchingResult
        fields = [
            "id", "job", "job_title", "job_version", "candidate",
            "candidate_name", "candidate_email", "candidate_status", "candidate_experience",
            "overall_score", "score_label", "requires_review", "evidence_coverage",
            "required_skill_score", "preferred_skill_score", "experience_score",
            "project_responsibility_score", "education_cert_score",
            "matched_required_skills", "missing_required_skills",
            "matched_preferred_skills", "missing_preferred_skills",
            "related_skills_to_verify", "unverified_requirements",
            "weights_used", "explanation", "ai_insights",
            "engine_version", "embedding_model_version", "processing_mode",
            "breakdowns", "evidence_items", "created_at", "updated_at",
        ]

    def get_breakdowns(self, obj):
        return [
            {
                "category": b.category,
                "raw_score": b.raw_score,
                "original_weight": b.original_weight,
                "normalized_weight": b.normalized_weight,
                "weighted_contribution": b.weighted_contribution,
                "included": b.included,
            }
            for b in obj.breakdowns.all()
        ]

    def get_evidence_items(self, obj):
        return [
            {
                "category": e.category,
                "requirement": e.requirement,
                "status": e.status,
                "score_credit": e.score_credit,
                "evidence_text": e.evidence_text,
                "page_number": e.page_number,
                "similarity": e.similarity,
            }
            for e in obj.evidence_items.all()
        ]


class MatchingAnalyseView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]

    def post(self, request):
        job_id = request.data.get("job_id")
        candidate_id = request.data.get("candidate_id")
        if not job_id or not candidate_id:
            return Response({"detail": "job_id and candidate_id are required."}, status=400)
        job = get_object_or_404(JobDescription, id=job_id, organization=request.user.organization)
        cand = get_object_or_404(Candidate, id=candidate_id, organization=request.user.organization)
        mr = persist_matching_result(cand, job, user=request.user)
        return Response(MatchingResultSerializer(mr).data, status=201)


class MatchingBulkView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]

    def post(self, request):
        job_id = request.data.get("job_id")
        candidate_ids = request.data.get("candidate_ids", [])
        if not job_id:
            return Response({"detail": "job_id is required."}, status=400)
        job = get_object_or_404(JobDescription, id=job_id, organization=request.user.organization)
        qs = Candidate.objects.filter(organization=request.user.organization)
        if candidate_ids:
            qs = qs.filter(id__in=candidate_ids)
        results = [persist_matching_result(c, job, user=request.user) for c in qs]
        return Response(MatchingResultSerializer(results, many=True).data, status=201)


class MatchingResultsListView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]

    def get(self, request):
        qs = (
            MatchingResult.objects.filter(organization=request.user.organization)
            .select_related("job", "candidate")
            .prefetch_related("breakdowns", "evidence_items")
        )
        job_id = request.query_params.get("job_id")
        if job_id:
            qs = qs.filter(job_id=job_id)
        candidate_id = request.query_params.get("candidate_id")
        if candidate_id:
            qs = qs.filter(candidate_id=candidate_id)
        return Response(MatchingResultSerializer(qs[:200], many=True).data)


class MatchingResultDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin, IsSameOrganization]

    def get(self, request, pk):
        mr = get_object_or_404(MatchingResult.objects.select_related("job", "candidate").prefetch_related("breakdowns", "evidence_items"), id=pk)
        self.check_object_permissions(request, mr)
        return Response(MatchingResultSerializer(mr).data)


class MatchingRecalculateView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin, IsSameOrganization]

    def post(self, request, pk):
        mr = get_object_or_404(MatchingResult.objects.select_related("job", "candidate"), id=pk)
        self.check_object_permissions(request, mr)
        updated = persist_matching_result(mr.candidate, mr.job, user=request.user)
        return Response(MatchingResultSerializer(updated).data)


urlpatterns = [
    path("analyse/", MatchingAnalyseView.as_view(), name="matching-analyse"),
    path("bulk/", MatchingBulkView.as_view(), name="matching-bulk"),
    path("results/", MatchingResultsListView.as_view(), name="matching-results"),
    path("results/<uuid:pk>/", MatchingResultDetailView.as_view(), name="matching-result-detail"),
    path("results/<uuid:pk>/recalculate/", MatchingRecalculateView.as_view(), name="matching-recalculate"),
]
