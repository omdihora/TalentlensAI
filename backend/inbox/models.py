import uuid
from django.conf import settings
from django.db import models
from organizations.models import Organization
from candidates.models import Candidate
from jobs.models import JobDescription
from resumes.models import Resume


class ConnectedEmailAccount(models.Model):
    PROVIDER_GMAIL = "gmail"
    PROVIDER_OUTLOOK = "outlook"
    PROVIDER_CHOICES = [
        (PROVIDER_GMAIL, "Gmail / Google Workspace"),
        (PROVIDER_OUTLOOK, "Microsoft Outlook / 365"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="email_accounts")
    connected_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    provider = models.CharField(max_length=24, choices=PROVIDER_CHOICES, default=PROVIDER_GMAIL)
    email_address = models.EmailField()
    encrypted_access_token = models.TextField(blank=True, default="")
    encrypted_refresh_token = models.TextField(blank=True, default="")
    token_expires_at = models.DateTimeField(null=True, blank=True)
    scopes = models.JSONField(default=list, blank=True)
    last_history_id = models.CharField(max_length=128, blank=True, default="")
    gmail_labels = models.JSONField(default=list, blank=True)
    sync_interval_minutes = models.PositiveIntegerField(default=5)
    is_active = models.BooleanField(default=True)
    status = models.CharField(max_length=32, default="connected")  # connected | expired | error | disconnected
    last_synced_at = models.DateTimeField(null=True, blank=True)
    next_sync_at = models.DateTimeField(null=True, blank=True)
    last_error = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("organization", "email_address")
        ordering = ["-created_at"]


class EmailSyncHistory(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    account = models.ForeignKey(ConnectedEmailAccount, on_delete=models.CASCADE, related_name="sync_runs")
    started_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=24, default="running")  # running | completed | failed
    messages_scanned = models.PositiveIntegerField(default=0)
    applications_imported = models.PositiveIntegerField(default=0)
    duplicates_skipped = models.PositiveIntegerField(default=0)
    unrelated_skipped = models.PositiveIntegerField(default=0)
    error_message = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["-started_at"]


class RecruitmentEmail(models.Model):
    TYPE_INTERNSHIP = "internship"
    TYPE_FULL_TIME = "full_time"
    TYPE_PART_TIME = "part_time"
    TYPE_FREELANCE = "freelance"
    TYPE_INQUIRY = "general_inquiry"
    TYPE_UPDATED = "updated_resume"
    TYPE_REVIEW = "needs_review"
    TYPE_UNRELATED = "unrelated"
    TYPE_CHOICES = [
        (TYPE_INTERNSHIP, "Internship Application"),
        (TYPE_FULL_TIME, "Full-Time Job Application"),
        (TYPE_PART_TIME, "Part-Time Job Application"),
        (TYPE_FREELANCE, "Freelance Application"),
        (TYPE_INQUIRY, "General Career Inquiry"),
        (TYPE_UPDATED, "Updated Resume"),
        (TYPE_REVIEW, "Needs Manual Review"),
        (TYPE_UNRELATED, "Unrelated Email"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="recruitment_emails")
    account = models.ForeignKey(ConnectedEmailAccount, on_delete=models.CASCADE, related_name="emails", null=True, blank=True)
    provider = models.CharField(max_length=24, default="gmail")
    provider_message_id = models.CharField(max_length=255, db_index=True)
    thread_id = models.CharField(max_length=255, blank=True, default="")
    sender_email = models.CharField(max_length=255, blank=True, default="")
    subject = models.CharField(max_length=512, blank=True, default="")
    body_snippet = models.TextField(blank=True, default="")
    received_at = models.DateTimeField()
    application_type = models.CharField(max_length=32, choices=TYPE_CHOICES, default=TYPE_REVIEW)
    applied_role = models.CharField(max_length=255, blank=True, default="")
    is_read = models.BooleanField(default=False)
    is_duplicate = models.BooleanField(default=False)
    resume_missing = models.BooleanField(default=False)
    processing_status = models.CharField(max_length=32, default="pending")  # pending | processed | failed | skipped
    sheet_sync_status = models.CharField(max_length=32, default="pending")  # pending | synced | failed | disabled
    error_message = models.TextField(blank=True, default="")

    candidate = models.ForeignKey(Candidate, on_delete=models.SET_NULL, null=True, blank=True, related_name="source_emails")
    resume = models.ForeignKey(Resume, on_delete=models.SET_NULL, null=True, blank=True, related_name="source_emails")
    job = models.ForeignKey(JobDescription, on_delete=models.SET_NULL, null=True, blank=True, related_name="email_applications")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("organization", "provider_message_id")
        ordering = ["-received_at"]
        indexes = [
            models.Index(fields=["organization", "processing_status"]),
            models.Index(fields=["organization", "application_type"]),
            models.Index(fields=["organization", "sheet_sync_status"]),
        ]


class EmailAttachment(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.ForeignKey(RecruitmentEmail, on_delete=models.CASCADE, related_name="attachments")
    filename = models.CharField(max_length=512)
    mime_type = models.CharField(max_length=128, blank=True, default="")
    file_size_bytes = models.PositiveBigIntegerField(default=0)
    sha256_hash = models.CharField(max_length=64, blank=True, default="")
    resume = models.ForeignKey(Resume, on_delete=models.SET_NULL, null=True, blank=True)
    status = models.CharField(max_length=32, default="processed")
    created_at = models.DateTimeField(auto_now_add=True)


class SpreadsheetConnection(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="spreadsheet_connections")
    connected_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    provider = models.CharField(max_length=32, default="google_sheets")  # google_sheets | onedrive_excel
    spreadsheet_id = models.CharField(max_length=255, blank=True, default="")
    spreadsheet_name = models.CharField(max_length=255, default="TalentLens AI - Recruitment Database")
    spreadsheet_url = models.CharField(max_length=512, blank=True, default="")
    encrypted_access_token = models.TextField(blank=True, default="")
    encrypted_refresh_token = models.TextField(blank=True, default="")
    auto_sync = models.BooleanField(default=True)
    sync_status = models.CharField(max_length=32, default="disconnected")  # connected | synced | error | disconnected
    last_synced_at = models.DateTimeField(null=True, blank=True)
    last_error = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class SpreadsheetSyncHistory(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    connection = models.ForeignKey(SpreadsheetConnection, on_delete=models.CASCADE, related_name="sync_logs")
    status = models.CharField(max_length=24, default="completed")
    rows_synced = models.PositiveIntegerField(default=0)
    error_message = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


def default_accepted_file_types():
    return ["pdf", "docx"]


class AutomationSettings(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.OneToOneField(Organization, on_delete=models.CASCADE, related_name="automation_settings")
    enable_email_automation = models.BooleanField(default=True)
    enable_resume_extraction = models.BooleanField(default=True)
    enable_auto_matching = models.BooleanField(default=True)
    enable_sheet_sync = models.BooleanField(default=True)
    enable_excel_sync = models.BooleanField(default=False)
    enable_notifications = models.BooleanField(default=True)
    enable_auto_reply = models.BooleanField(default=False)  # disabled by default per spec
    sync_interval_minutes = models.PositiveIntegerField(default=5)
    recruitment_labels = models.JSONField(default=list, blank=True)
    accepted_file_types = models.JSONField(default=default_accepted_file_types, blank=True)
    auto_reply_subject = models.CharField(max_length=255, default="Application Received – TalentLens AI")
    auto_reply_body = models.TextField(
        default=(
            "Dear {candidate_name},\n\n"
            "Thank you for applying for the {position} opportunity.\n"
            "We have received your application and resume. Our recruitment team will review your profile shortly.\n\n"
            "Best regards,\nRecruitment Team"
        )
    )
    updated_at = models.DateTimeField(auto_now=True)


class AutomationError(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="automation_errors")
    component = models.CharField(max_length=64)  # gmail_sync | attachment | sheets_sync | auto_match
    error_message = models.TextField()
    reference_id = models.CharField(max_length=128, blank=True, default="")
    retry_count = models.PositiveIntegerField(default=0)
    resolved = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
