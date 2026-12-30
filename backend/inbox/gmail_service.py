"""Google OAuth 2.0 & incremental Gmail API sync service (read-only scope by default)."""
import base64
import logging
import os
from datetime import datetime, timezone as dt_tz
from urllib.parse import urlencode

import requests
from django.conf import settings
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone

from inbox.crypto import decrypt_token, encrypt_token
from inbox.email_classifier import classify_recruitment_email
from inbox.models import (
    ConnectedEmailAccount,
    EmailAttachment,
    EmailSyncHistory,
    RecruitmentEmail,
)
from jobs.models import JobDescription
from notifications.models import Notification
from resumes.urls import _handle_single_upload

logger = logging.getLogger("talentlens")

GMAIL_SCOPES = [
    "https://www.googleapis.com/auth/gmail.readonly",
    "https://www.googleapis.com/auth/userinfo.email",
]


def build_google_oauth_url(state: str, include_sheets: bool = False) -> str:
    client_id = getattr(settings, "GOOGLE_CLIENT_ID", "")
    redirect_uri = os.getenv("GOOGLE_REDIRECT_URI", f"{settings.FRONTEND_URL}/recruiter/automation")
    scopes = list(GMAIL_SCOPES)
    if include_sheets:
        scopes.append("https://www.googleapis.com/auth/spreadsheets")
    params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": " ".join(scopes),
        "access_type": "offline",
        "prompt": "consent",
        "state": state,
    }
    return f"https://accounts.google.com/o/oauth2/v2/auth?{urlencode(params)}"


def refresh_gmail_access_token(account: ConnectedEmailAccount) -> str:
    refresh_tok = decrypt_token(account.encrypted_refresh_token)
    if not refresh_tok:
        return decrypt_token(account.encrypted_access_token)
    resp = requests.post(
        "https://oauth2.googleapis.com/token",
        data={
            "client_id": getattr(settings, "GOOGLE_CLIENT_ID", ""),
            "client_secret": getattr(settings, "GOOGLE_CLIENT_SECRET", ""),
            "refresh_token": refresh_tok,
            "grant_type": "refresh_token",
        },
        timeout=15,
    )
    if resp.status_code == 200:
        data = resp.json()
        access_tok = data.get("access_token", "")
        if access_tok:
            account.encrypted_access_token = encrypt_token(access_tok)
            account.status = "connected"
            account.save(update_fields=["encrypted_access_token", "status", "updated_at"])
            return access_tok
    account.status = "expired"
    account.save(update_fields=["status", "updated_at"])
    return ""


def _match_job_for_role(organization, applied_role: str):
    if not applied_role:
        return None
    qs = JobDescription.objects.filter(organization=organization, status=JobDescription.STATUS_ACTIVE)
    exact = qs.filter(title__iexact=applied_role).first()
    if exact:
        return exact
    return qs.filter(title__icontains=applied_role[:20]).first()


def _flatten_parts(parts):
    """Recursively flatten nested MIME parts so attachments inside multipart/* are never missed."""
    out = []
    for p in parts or []:
        out.append(p)
        if p.get("parts"):
            out.extend(_flatten_parts(p["parts"]))
    return out


def _extract_email_body(payload: dict, fallback_snippet: str = "") -> str:
    """Decode full text/plain email body (falling back to Gmail snippet) so no internship text is missed."""
    texts = []
    candidates = [payload] + _flatten_parts(payload.get("parts", []) or [])
    for part in candidates:
        mime = (part.get("mimeType") or "").lower()
        data = (part.get("body") or {}).get("data")
        if mime == "text/plain" and data and not part.get("filename"):
            try:
                decoded = base64.urlsafe_b64decode(data.encode("utf-8")).decode("utf-8", errors="replace").strip()
                if decoded:
                    texts.append(decoded)
            except Exception:
                pass
    joined = "\n".join(texts).strip()
    return (joined or fallback_snippet or "").strip()


def sync_gmail_account(account: ConnectedEmailAccount, max_messages: int = 25, internship_only: bool = False) -> EmailSyncHistory:
    """Incrementally fetch Gmail messages, classify, extract PDF resumes, and store in Supabase."""
    run = EmailSyncHistory.objects.create(account=account, status="running")
    token = refresh_gmail_access_token(account)
    if not token:
        run.status = "failed"
        run.error_message = "OAuth token expired or not configured."
        run.completed_at = timezone.now()
        run.save()
        return run

    try:
        headers = {"Authorization": f"Bearer {token}"}
        query_str = (
            "intern OR internship OR \"industrial training\" OR \"on-job training\" OR ojt"
            if internship_only
            else "has:attachment OR application OR resume OR cv OR intern OR internship OR training"
        )
        list_resp = requests.get(
            "https://gmail.googleapis.com/gmail/v1/users/me/messages",
            headers=headers,
            params={"maxResults": max_messages, "q": query_str},
            timeout=20,
        )
        if list_resp.status_code != 200:
            raise RuntimeError(f"Gmail API HTTP {list_resp.status_code}")

        msgs = list_resp.json().get("messages", [])
        run.messages_scanned = len(msgs)

        for meta in msgs:
            mid = meta.get("id", "")
            if not mid:
                continue
            if RecruitmentEmail.objects.filter(organization=account.organization, provider_message_id=mid).exists():
                run.duplicates_skipped += 1
                continue

            detail = requests.get(
                f"https://gmail.googleapis.com/gmail/v1/users/me/messages/{mid}",
                headers=headers,
                params={"format": "full"},
                timeout=20,
            ).json()

            hdrs = {h["name"].lower(): h["value"] for h in detail.get("payload", {}).get("headers", [])}
            subject = hdrs.get("subject", "")
            sender = hdrs.get("from", "")
            snippet = detail.get("snippet", "")
            internal_ms = int(detail.get("internalDate", "0") or 0)
            received_dt = datetime.fromtimestamp(internal_ms / 1000.0, tz=dt_tz.utc) if internal_ms else timezone.now()

            payload = detail.get("payload", {}) or {}
            parts = _flatten_parts(payload.get("parts", []) or [])
            att_names = [p.get("filename", "") for p in parts if p.get("filename")]
            full_body = _extract_email_body(payload, snippet)
            cls = classify_recruitment_email(subject, full_body, att_names, sender=sender)

            if not cls["is_recruitment"]:
                run.unrelated_skipped += 1
                continue

            if internship_only and cls["application_type"] != "internship":
                run.unrelated_skipped += 1
                continue

            matched_job = _match_job_for_role(account.organization, cls["applied_role"])
            rec_email = RecruitmentEmail.objects.create(
                organization=account.organization,
                account=account,
                provider="gmail",
                provider_message_id=mid,
                thread_id=detail.get("threadId", ""),
                sender_email=sender[:255],
                subject=subject[:512],
                body_snippet=full_body[:1000],
                received_at=received_dt,
                application_type=cls["application_type"],
                applied_role=cls["applied_role"],
                job=matched_job,
                resume_missing=True,
                processing_status="pending",
            )

            # Process PDF attachments through existing TalentLens AI pipeline
            for p in parts:
                fname = p.get("filename", "")
                att_id = (p.get("body") or {}).get("attachmentId")
                if not fname or not att_id or not fname.lower().endswith(".pdf"):
                    continue
                att_data = requests.get(
                    f"https://gmail.googleapis.com/gmail/v1/users/me/messages/{mid}/attachments/{att_id}",
                    headers=headers,
                    timeout=25,
                ).json().get("data", "")
                if not att_data:
                    continue
                raw_bytes = base64.urlsafe_b64decode(att_data.encode("utf-8"))
                upload_file = SimpleUploadedFile(fname, raw_bytes, content_type="application/pdf")
                resume, _pjob, is_dup = _handle_single_upload(
                    upload_file,
                    account.connected_by,
                    account.organization,
                    target_job_id=str(matched_job.id) if matched_job else None,
                )
                EmailAttachment.objects.create(
                    email=rec_email,
                    filename=fname,
                    mime_type="application/pdf",
                    file_size_bytes=len(raw_bytes),
                    sha256_hash=resume.sha256_hash,
                    resume=resume,
                )
                rec_email.resume = resume
                rec_email.resume_missing = False
                rec_email.is_duplicate = is_dup
                cand = getattr(resume, "candidate", None)
                if cand:
                    rec_email.candidate = cand
                rec_email.processing_status = "processed"
                rec_email.save()

                if account.connected_by:
                    Notification.objects.create(
                        organization=account.organization,
                        user=account.connected_by,
                        title=f"New {rec_email.get_application_type_display()}",
                        message=f"From {sender} — '{subject}' analysed automatically.",
                        notification_type="success",
                        link="/recruiter/inbox",
                    )

            run.applications_imported += 1

        account.last_synced_at = timezone.now()
        account.status = "connected"
        account.last_error = ""
        account.save(update_fields=["last_synced_at", "status", "last_error", "updated_at"])
        run.status = "completed"
    except Exception as exc:
        run.status = "failed"
        run.error_message = f"Gmail sync error: {type(exc).__name__}"
        account.last_error = run.error_message
        account.save(update_fields=["last_error", "updated_at"])
    finally:
        run.completed_at = timezone.now()
        run.save()
    return run
