import uuid
from django.conf import settings
from django.db import models
from organizations.models import Organization


class Resume(models.Model):
    STATUS_PENDING = "pending"
    STATUS_PROCESSING = "processing"
    STATUS_COMPLETED = "completed"
    STATUS_REVIEW_REQUIRED = "review_required"
    STATUS_FAILED = "failed"
    STATUS_CANCELLED = "cancelled"
    STATUS_CHOICES = [
        (STATUS_PENDING, "Pending"),
        (STATUS_PROCESSING, "Processing"),
        (STATUS_COMPLETED, "Completed"),
        (STATUS_REVIEW_REQUIRED, "Review Required"),
        (STATUS_FAILED, "Failed"),
        (STATUS_CANCELLED, "Cancelled"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="resumes")
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="uploaded_resumes"
    )
    original_filename = models.CharField(max_length=512)
    storage_key = models.CharField(max_length=1024)
    storage_backend = models.CharField(max_length=32, default="local")
    file_size_bytes = models.PositiveBigIntegerField(default=0)
    mime_type = models.CharField(max_length=128, default="application/pdf")
    sha256_hash = models.CharField(max_length=64, db_index=True)
    page_count = models.PositiveIntegerField(default=0)
    current_version = models.PositiveIntegerField(default=1)
    processing_status = models.CharField(
        max_length=32, choices=STATUS_CHOICES, default=STATUS_PENDING, db_index=True
    )
    extraction_quality_score = models.FloatField(null=True, blank=True)
    used_ocr = models.BooleanField(default=False)
    processing_mode = models.CharField(max_length=32, default="local")  # local | gemini
    error_message = models.TextField(blank=True, default="")
    is_duplicate = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["organization", "sha256_hash"]),
            models.Index(fields=["organization", "processing_status"]),
            models.Index(fields=["created_at"]),
        ]

    def __str__(self):
        return f"{self.original_filename} ({self.processing_status})"


class ResumeVersion(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    resume = models.ForeignKey(Resume, on_delete=models.CASCADE, related_name="versions")
    version_number = models.PositiveIntegerField()
    original_filename = models.CharField(max_length=512)
    storage_key = models.CharField(max_length=1024)
    sha256_hash = models.CharField(max_length=64)
    file_size_bytes = models.PositiveBigIntegerField(default=0)
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    change_note = models.CharField(max_length=255, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("resume", "version_number")
        ordering = ["-version_number"]


class ResumePage(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    resume = models.ForeignKey(Resume, on_delete=models.CASCADE, related_name="pages")
    page_number = models.PositiveIntegerField()
    raw_text = models.TextField(blank=True, default="")
    cleaned_text = models.TextField(blank=True, default="")
    extraction_engine = models.CharField(max_length=32, default="pymupdf")
    is_scanned = models.BooleanField(default=False)
    ocr_confidence = models.FloatField(null=True, blank=True)
    blocks_json = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("resume", "page_number")
        ordering = ["page_number"]


class ResumeExtraction(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    resume = models.OneToOneField(Resume, on_delete=models.CASCADE, related_name="extraction")
    raw_text = models.TextField(blank=True, default="")
    cleaned_text = models.TextField(blank=True, default="")
    sections_json = models.JSONField(default=dict, blank=True)
    structured_data = models.JSONField(default=dict, blank=True)
    original_structured_data = models.JSONField(default=dict, blank=True)
    correction_history = models.JSONField(default=list, blank=True)
    quality_metrics = models.JSONField(default=dict, blank=True)
    extraction_engine = models.CharField(max_length=64, default="pymupdf")
    parser_version = models.CharField(max_length=32, default="1.0.0")
    processing_mode = models.CharField(max_length=32, default="local")
    low_quality_flag = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class ProcessingJob(models.Model):
    STATUS_QUEUED = "queued"
    STATUS_RUNNING = "running"
    STATUS_COMPLETED = "completed"
    STATUS_FAILED = "failed"
    STATUS_CANCELLED = "cancelled"
    STATUS_CHOICES = [
        (STATUS_QUEUED, "Queued"),
        (STATUS_RUNNING, "Running"),
        (STATUS_COMPLETED, "Completed"),
        (STATUS_FAILED, "Failed"),
        (STATUS_CANCELLED, "Cancelled"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="processing_jobs")
    resume = models.ForeignKey(Resume, on_delete=models.CASCADE, related_name="processing_jobs", null=True, blank=True)
    target_job_id = models.UUIDField(null=True, blank=True)
    task_type = models.CharField(max_length=64, default="resume_pipeline")
    celery_task_id = models.CharField(max_length=255, blank=True, default="")
    status = models.CharField(max_length=32, choices=STATUS_CHOICES, default=STATUS_QUEUED, db_index=True)
    current_stage = models.CharField(max_length=128, default="Queued")
    stage_number = models.PositiveIntegerField(default=0)
    total_stages = models.PositiveIntegerField(default=10)
    events_log = models.JSONField(default=list, blank=True)
    error_message = models.TextField(blank=True, default="")
    duration_ms = models.PositiveIntegerField(null=True, blank=True)
    retries = models.PositiveIntegerField(default=0)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    started_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["organization", "status"])]

    def record_stage(self, stage_num: int, label: str, status_val: str = "running"):
        from django.utils import timezone
        self.stage_number = stage_num
        self.current_stage = label
        self.status = status_val
        events = list(self.events_log or [])
        events.append({
            "stage": stage_num,
            "total": self.total_stages,
            "label": label,
            "status": status_val,
            "timestamp": timezone.now().isoformat(),
        })
        self.events_log = events
        self.save(update_fields=["stage_number", "current_stage", "status", "events_log", "updated_at"])
