import uuid
from django.db import models
from organizations.models import Organization
from candidates.models import Candidate
from jobs.models import JobDescription


class MatchingResult(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="matching_results")
    job = models.ForeignKey(JobDescription, on_delete=models.CASCADE, related_name="matching_results")
    job_version = models.PositiveIntegerField(default=1)
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name="matching_results")

    overall_score = models.FloatField(null=True, blank=True, db_index=True)
    score_label = models.CharField(max_length=128, blank=True, default="")
    requires_review = models.BooleanField(default=False)
    evidence_coverage = models.FloatField(default=100.0)

    required_skill_score = models.FloatField(null=True, blank=True)
    preferred_skill_score = models.FloatField(null=True, blank=True)
    experience_score = models.FloatField(null=True, blank=True)
    project_responsibility_score = models.FloatField(null=True, blank=True)
    education_cert_score = models.FloatField(null=True, blank=True)

    matched_required_skills = models.JSONField(default=list, blank=True)
    missing_required_skills = models.JSONField(default=list, blank=True)
    matched_preferred_skills = models.JSONField(default=list, blank=True)
    missing_preferred_skills = models.JSONField(default=list, blank=True)
    related_skills_to_verify = models.JSONField(default=list, blank=True)
    unverified_requirements = models.JSONField(default=list, blank=True)

    weights_used = models.JSONField(default=dict, blank=True)
    explanation = models.JSONField(default=dict, blank=True)
    ai_insights = models.JSONField(default=dict, blank=True)

    engine_version = models.CharField(max_length=32, default="1.0.0")
    embedding_model_version = models.CharField(max_length=128, default="tfidf-fallback")
    processing_mode = models.CharField(max_length=32, default="local")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("job", "job_version", "candidate")
        ordering = ["-overall_score", "-updated_at"]
        indexes = [
            models.Index(fields=["organization", "job"]),
            models.Index(fields=["overall_score"]),
        ]


class MatchingBreakdown(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    matching_result = models.ForeignKey(MatchingResult, on_delete=models.CASCADE, related_name="breakdowns")
    category = models.CharField(max_length=64)
    raw_score = models.FloatField(null=True, blank=True)
    original_weight = models.FloatField(default=0.0)
    normalized_weight = models.FloatField(default=0.0)
    weighted_contribution = models.FloatField(default=0.0)
    included = models.BooleanField(default=True)
    details = models.JSONField(default=dict, blank=True)


class RequirementEvidence(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    matching_result = models.ForeignKey(MatchingResult, on_delete=models.CASCADE, related_name="evidence_items")
    category = models.CharField(max_length=64)
    requirement = models.CharField(max_length=512)
    status = models.CharField(max_length=32)  # matched | partial | missing | related | unverified
    score_credit = models.FloatField(default=0.0)
    evidence_text = models.TextField(blank=True, default="")
    page_number = models.PositiveIntegerField(null=True, blank=True)
    similarity = models.FloatField(null=True, blank=True)
