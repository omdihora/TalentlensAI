import uuid
from django.conf import settings
from django.db import models
from organizations.models import Organization
from candidates.models import Candidate


class JobDescription(models.Model):
    STATUS_DRAFT = "draft"
    STATUS_ACTIVE = "active"
    STATUS_PAUSED = "paused"
    STATUS_ARCHIVED = "archived"
    STATUS_CLOSED = "closed"
    STATUS_CHOICES = [
        (STATUS_DRAFT, "Draft"),
        (STATUS_ACTIVE, "Active"),
        (STATUS_PAUSED, "Paused"),
        (STATUS_ARCHIVED, "Archived"),
        (STATUS_CLOSED, "Closed"),
    ]

    EMPLOYMENT_CHOICES = [
        ("full_time", "Full-time"),
        ("part_time", "Part-time"),
        ("contract", "Contract"),
        ("internship", "Internship"),
    ]

    WORK_MODE_CHOICES = [
        ("onsite", "On-site"),
        ("hybrid", "Hybrid"),
        ("remote", "Remote"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="jobs")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    title = models.CharField(max_length=255, db_index=True)
    department = models.CharField(max_length=150, blank=True, default="")
    category = models.CharField(max_length=150, blank=True, default="")
    employment_type = models.CharField(max_length=32, choices=EMPLOYMENT_CHOICES, default="full_time")
    location = models.CharField(max_length=255, blank=True, default="")
    work_mode = models.CharField(max_length=32, choices=WORK_MODE_CHOICES, default="hybrid")
    description = models.TextField()
    required_skills = models.JSONField(default=list, blank=True)  # [{"name": "Python", "weight": 1.0}]
    preferred_skills = models.JSONField(default=list, blank=True)
    min_experience_years = models.FloatField(default=0.0)
    responsibilities = models.JSONField(default=list, blank=True)
    required_education = models.JSONField(default=list, blank=True)
    required_certifications = models.JSONField(default=list, blank=True)
    scoring_weights = models.JSONField(default=dict, blank=True)
    application_deadline = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=32, choices=STATUS_CHOICES, default=STATUS_ACTIVE, db_index=True)
    is_template = models.BooleanField(default=False)
    current_version = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["organization", "status"])]

    def get_effective_weights(self) -> dict:
        defaults = {
            "required_skills": 45.0,
            "preferred_skills": 15.0,
            "experience": 15.0,
            "projects_responsibilities": 15.0,
            "education_certifications": 10.0,
        }
        if not self.scoring_weights:
            return defaults
        merged = {k: float(self.scoring_weights.get(k, v)) for k, v in defaults.items()}
        return merged

    def __str__(self):
        return f"{self.title} (v{self.current_version})"


class JobDescriptionVersion(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    job = models.ForeignKey(JobDescription, on_delete=models.CASCADE, related_name="versions")
    version_number = models.PositiveIntegerField()
    snapshot = models.JSONField(default=dict)
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("job", "version_number")
        ordering = ["-version_number"]


class JobRequirement(models.Model):
    TYPE_CHOICES = [
        ("required_skill", "Required Skill"),
        ("preferred_skill", "Preferred Skill"),
        ("responsibility", "Responsibility"),
        ("education", "Education"),
        ("certification", "Certification"),
        ("experience", "Experience"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    job = models.ForeignKey(JobDescription, on_delete=models.CASCADE, related_name="requirements")
    requirement_type = models.CharField(max_length=32, choices=TYPE_CHOICES)
    text = models.CharField(max_length=512)
    weight = models.FloatField(default=1.0)
    is_mandatory = models.BooleanField(default=True)
    equivalents = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class JobApplication(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="applications")
    job = models.ForeignKey(JobDescription, on_delete=models.CASCADE, related_name="applications")
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name="applications")
    status = models.CharField(max_length=32, choices=Candidate.STATUS_CHOICES, default=Candidate.STATUS_NEW)
    notes = models.TextField(blank=True, default="")
    updated_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("job", "candidate")
        ordering = ["-updated_at"]
