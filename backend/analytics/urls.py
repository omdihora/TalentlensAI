from accounts.permissions import IsRecruiterOrAdmin
from collections import Counter
from datetime import timedelta
from django.db.models import Avg
from django.db.models.functions import TruncDate
from django.urls import path
from django.utils import timezone
from rest_framework import permissions
from rest_framework.response import Response
from rest_framework.views import APIView

from candidates.models import Candidate, CandidateSkill
from jobs.models import JobDescription
from matching.models import MatchingResult
from notifications.models import ActivityLog
from resumes.models import ProcessingJob, Resume


def _apply_date_range(qs, request):
    rng = request.query_params.get("range", "all")
    now = timezone.now()
    if rng == "today":
        return qs.filter(created_at__date=now.date())
    if rng == "7d":
        return qs.filter(created_at__gte=now - timedelta(days=7))
    if rng == "30d":
        return qs.filter(created_at__gte=now - timedelta(days=30))
    start = request.query_params.get("start_date")
    end = request.query_params.get("end_date")
    if start:
        qs = qs.filter(created_at__date__gte=start)
    if end:
        qs = qs.filter(created_at__date__lte=end)
    return qs


class DashboardStatisticsView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]

    def get(self, request):
        org = request.user.organization
        resumes_qs = _apply_date_range(Resume.objects.filter(organization=org), request)
        cands_qs = _apply_date_range(Candidate.objects.filter(organization=org), request)
        jobs_qs = JobDescription.objects.filter(organization=org)
        matches_qs = _apply_date_range(MatchingResult.objects.filter(organization=org), request)
        pending_jobs = ProcessingJob.objects.filter(
            organization=org, status__in=[ProcessingJob.STATUS_QUEUED, ProcessingJob.STATUS_RUNNING]
        ).count()

        avg_by_job = list(
            matches_qs.exclude(overall_score__isnull=True)
            .values("job__id", "job__title")
            .annotate(avg_score=Avg("overall_score"))
            .order_by("-avg_score")[:8]
        )

        overall_avg = matches_qs.exclude(overall_score__isnull=True).aggregate(avg=Avg("overall_score"))["avg"]

        return Response({
            "total_resumes": resumes_qs.count(),
            "total_candidates": cands_qs.count(),
            "active_jobs": jobs_qs.filter(status=JobDescription.STATUS_ACTIVE).count(),
            "completed_analyses": resumes_qs.filter(processing_status=Resume.STATUS_COMPLETED).count(),
            "completed_matches": matches_qs.count(),
            "pending_processing_jobs": pending_jobs,
            "shortlisted_candidates": cands_qs.filter(review_status=Candidate.STATUS_SHORTLISTED).count(),
            "failed_resumes": resumes_qs.filter(processing_status=Resume.STATUS_FAILED).count(),
            "average_matching_score": round(overall_avg, 2) if overall_avg is not None else None,
            "average_score_by_job": [
                {"job_id": str(row["job__id"]), "job_title": row["job__title"], "avg_score": round(row["avg_score"], 2)}
                for row in avg_by_job
            ],
        })


class DashboardChartsView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]

    def get(self, request):
        org = request.user.organization
        resumes_qs = _apply_date_range(Resume.objects.filter(organization=org), request)
        matches_qs = _apply_date_range(MatchingResult.objects.filter(organization=org), request)

        # Uploads over time
        uploads_by_day = list(
            resumes_qs.annotate(day=TruncDate("created_at"))
            .values("day")
            .order_by("day")
        )
        day_counter = Counter(str(r["day"]) for r in uploads_by_day if r["day"])
        uploads_over_time = [{"date": d, "count": c} for d, c in sorted(day_counter.items())]

        # Score distribution
        buckets = {"0-39": 0, "40-59": 0, "60-74": 0, "75-89": 0, "90-100": 0}
        for score in matches_qs.exclude(overall_score__isnull=True).values_list("overall_score", flat=True):
            if score >= 90:
                buckets["90-100"] += 1
            elif score >= 75:
                buckets["75-89"] += 1
            elif score >= 60:
                buckets["60-74"] += 1
            elif score >= 40:
                buckets["40-59"] += 1
            else:
                buckets["0-39"] += 1
        score_distribution = [{"range": k, "count": v} for k, v in buckets.items()]

        # Top extracted technical skills
        skill_counter = Counter(
            CandidateSkill.objects.filter(candidate__organization=org, is_negated=False).values_list("name", flat=True)
        )
        top_skills = [{"skill": k, "count": v} for k, v in skill_counter.most_common(12)]

        # Frequently missing required skills
        missing_counter = Counter()
        for mlist in matches_qs.values_list("missing_required_skills", flat=True):
            for item in mlist or []:
                name = item.get("name") if isinstance(item, dict) else str(item)
                if name:
                    missing_counter[name] += 1
        missing_skills = [{"skill": k, "count": v} for k, v in missing_counter.most_common(10)]

        # Processing success / failure rates
        proc_counter = Counter(resumes_qs.values_list("processing_status", flat=True))
        processing_breakdown = [{"status": k, "count": v} for k, v in proc_counter.items()]

        # Job-wise candidate counts
        job_counts = Counter(matches_qs.values_list("job__title", flat=True))
        job_analysis = [{"job": k, "candidates": v} for k, v in job_counts.most_common(8)]

        return Response({
            "uploads_over_time": uploads_over_time,
            "score_distribution": score_distribution,
            "top_skills": top_skills,
            "missing_required_skills": missing_skills,
            "processing_breakdown": processing_breakdown,
            "job_analysis": job_analysis,
        })


class DashboardRecentActivityView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]

    def get(self, request):
        org = request.user.organization
        logs = ActivityLog.objects.filter(organization=org).select_related("user")[:25]
        return Response([
            {
                "id": str(l.id),
                "action": l.action,
                "entity_type": l.entity_type,
                "entity_id": l.entity_id,
                "summary": l.summary,
                "user_name": l.user.full_name if l.user else "System",
                "created_at": l.created_at,
            }
            for l in logs
        ])


urlpatterns = [
    path("statistics/", DashboardStatisticsView.as_view(), name="dashboard-statistics"),
    path("charts/", DashboardChartsView.as_view(), name="dashboard-charts"),
    path("recent-activity/", DashboardRecentActivityView.as_view(), name="dashboard-recent-activity"),
]
