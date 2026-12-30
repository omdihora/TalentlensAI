import uuid
from django.conf import settings
from django.db import models
from organizations.models import Organization
from resumes.models import Resume


class Skill(models.Model):
    CATEGORY_CHOICES = [
        ("programming", "Programming Languages"),
        ("ai_ml", "AI & Machine Learning"),
        ("data_science", "Data Science"),
        ("frontend", "Frontend"),
        ("backend", "Backend"),
        ("database", "Databases"),
        ("cloud_devops", "Cloud & DevOps"),
        ("tools", "Development Tools"),
        ("professional", "Professional Skills"),
        ("other", "Other"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=128, unique=True, db_index=True)
    slug = models.SlugField(max_length=128, unique=True)
    category = models.CharField(max_length=32, choices=CATEGORY_CHOICES, default="other", db_index=True)
    description = models.TextField(blank=True, default="")
    version = models.CharField(max_length=16, default="1.0")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["category", "name"]

    def __str__(self):
        return f"{self.name} ({self.category})"


class SkillAlias(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    skill = models.ForeignKey(Skill, on_delete=models.CASCADE, related_name="aliases")
    alias = models.CharField(max_length=128, unique=True, db_index=True)
    case_sensitive = models.BooleanField(default=False)
    requires_context = models.BooleanField(default=False)

    def __str__(self):
        return f"{self.alias} -> {self.skill.name}"


class Candidate(models.Model):
    STATUS_NEW = "new"
    STATUS_UNDER_REVIEW = "under_review"
    STATUS_SHORTLISTED = "shortlisted"
    STATUS_INTERVIEW = "interview_scheduled"
    STATUS_SELECTED = "selected"
    STATUS_REJECTED = "rejected"
    STATUS_ON_HOLD = "on_hold"
    STATUS_CHOICES = [
        (STATUS_NEW, "New"),
        (STATUS_UNDER_REVIEW, "Under Review"),
        (STATUS_SHORTLISTED, "Shortlisted"),
        (STATUS_INTERVIEW, "Interview Scheduled"),
        (STATUS_SELECTED, "Selected"),
        (STATUS_REJECTED, "Rejected"),
        (STATUS_ON_HOLD, "On Hold"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="candidates")
    resume = models.OneToOneField(Resume, on_delete=models.SET_NULL, null=True, blank=True, related_name="candidate")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)

    full_name = models.CharField(max_length=255, default="Not provided", db_index=True)
    email = models.CharField(max_length=255, blank=True, default="", db_index=True)
    phone = models.CharField(max_length=64, blank=True, default="")
    location = models.CharField(max_length=255, blank=True, default="")
    linkedin_url = models.CharField(max_length=512, blank=True, default="")
    github_url = models.CharField(max_length=512, blank=True, default="")
    portfolio_url = models.CharField(max_length=512, blank=True, default="")
    summary = models.TextField(blank=True, default="")

    total_experience_years = models.FloatField(default=0.0)
    internship_experience_years = models.FloatField(default=0.0)
    languages = models.JSONField(default=list, blank=True)
    achievements = models.JSONField(default=list, blank=True)
    publications = models.JSONField(default=list, blank=True)

    review_status = models.CharField(max_length=32, choices=STATUS_CHOICES, default=STATUS_NEW, db_index=True)
    is_verified = models.BooleanField(default=False)
    manual_corrections = models.JSONField(default=list, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["organization", "review_status"]),
            models.Index(fields=["organization", "created_at"]),
        ]

    def __str__(self):
        return self.full_name


class CandidateEducation(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name="education")
    degree = models.CharField(max_length=255, blank=True, default="")
    specialization = models.CharField(max_length=255, blank=True, default="")
    institution = models.CharField(max_length=255, blank=True, default="")
    start_year = models.CharField(max_length=16, blank=True, default="")
    end_year = models.CharField(max_length=16, blank=True, default="")
    grade = models.CharField(max_length=64, blank=True, default="")
    source_text = models.TextField(blank=True, default="")
    page_number = models.PositiveIntegerField(null=True, blank=True)
    extraction_method = models.CharField(max_length=32, default="rule")
    confidence = models.FloatField(default=0.8)
    is_verified = models.BooleanField(default=False)


class CandidateExperience(models.Model):
    TYPE_FULL_TIME = "full_time"
    TYPE_INTERNSHIP = "internship"
    TYPE_CONTRACT = "contract"
    TYPE_PART_TIME = "part_time"
    TYPE_CHOICES = [
        (TYPE_FULL_TIME, "Full-time"),
        (TYPE_INTERNSHIP, "Internship"),
        (TYPE_CONTRACT, "Contract"),
        (TYPE_PART_TIME, "Part-time"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name="experiences")
    company = models.CharField(max_length=255, blank=True, default="")
    title = models.CharField(max_length=255, blank=True, default="")
    employment_type = models.CharField(max_length=32, choices=TYPE_CHOICES, default=TYPE_FULL_TIME)
    start_date = models.CharField(max_length=64, blank=True, default="")
    end_date = models.CharField(max_length=64, blank=True, default="")
    is_current = models.BooleanField(default=False)
    duration_months = models.FloatField(default=0.0)
    responsibilities = models.JSONField(default=list, blank=True)
    technologies = models.JSONField(default=list, blank=True)
    accomplishments = models.JSONField(default=list, blank=True)
    source_text = models.TextField(blank=True, default="")
    page_number = models.PositiveIntegerField(null=True, blank=True)
    extraction_method = models.CharField(max_length=32, default="rule")
    confidence = models.FloatField(default=0.8)
    is_verified = models.BooleanField(default=False)


class CandidateProject(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name="projects")
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True, default="")
    technologies = models.JSONField(default=list, blank=True)
    project_url = models.CharField(max_length=512, blank=True, default="")
    github_url = models.CharField(max_length=512, blank=True, default="")
    source_text = models.TextField(blank=True, default="")
    page_number = models.PositiveIntegerField(null=True, blank=True)


class CandidateCertification(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name="certifications")
    name = models.CharField(max_length=255)
    issuer = models.CharField(max_length=255, blank=True, default="")
    issue_year = models.CharField(max_length=16, blank=True, default="")
    source_text = models.TextField(blank=True, default="")
    page_number = models.PositiveIntegerField(null=True, blank=True)


class CandidateSkill(models.Model):
    CONTEXT_CHOICES = [
        ("skills_section", "Listed in Skills Section"),
        ("experience", "Demonstrated in Employment"),
        ("project", "Demonstrated in Project"),
        ("education", "Mentioned in Education/Training"),
        ("general", "Mentioned in Resume"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name="skills")
    skill = models.ForeignKey(Skill, on_delete=models.SET_NULL, null=True, blank=True, related_name="candidate_links")
    name = models.CharField(max_length=128, db_index=True)
    category = models.CharField(max_length=32, default="other")
    context = models.CharField(max_length=32, choices=CONTEXT_CHOICES, default="skills_section")
    is_negated = models.BooleanField(default=False)
    extraction_method = models.CharField(max_length=32, default="taxonomy")
    confidence = models.FloatField(default=0.9)
    is_verified = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("candidate", "name")


class SkillEvidence(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    candidate_skill = models.ForeignKey(CandidateSkill, on_delete=models.CASCADE, related_name="evidence")
    source_text = models.TextField()
    matched_alias = models.CharField(max_length=128, blank=True, default="")
    section = models.CharField(max_length=64, blank=True, default="")
    page_number = models.PositiveIntegerField(null=True, blank=True)


class CandidateNote(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name="notes")
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]


class CandidateStatusHistory(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name="status_history")
    old_status = models.CharField(max_length=32, blank=True, default="")
    new_status = models.CharField(max_length=32)
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    note = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
