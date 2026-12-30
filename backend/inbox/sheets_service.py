"""Google Sheets API v4 synchronization service (formula-safe upsert by Application ID)."""
import logging
import requests
from django.utils import timezone

from inbox.crypto import decrypt_token
from inbox.excel_export import HEADERS, _safe
from inbox.models import RecruitmentEmail, SpreadsheetConnection, SpreadsheetSyncHistory
from matching.models import MatchingResult

logger = logging.getLogger("talentlens")

SHEET_TABS = [
    "All Applications",
    "Internship Applications",
    "Full-Time Applications",
    "Shortlisted Candidates",
    "Interviews",
    "Selected Candidates",
    "Rejected Candidates",
    "Synchronization History",
]


def _build_row(r: RecruitmentEmail):
    c = r.candidate
    edu = c.education.first() if c else None
    mr = MatchingResult.objects.filter(candidate=c, job=r.job).first() if (c and r.job) else None
    skills_txt = ", ".join(s.name for s in c.skills.all() if not s.is_negated) if c else ""
    projects_txt = ", ".join(p.name for p in c.projects.all()[:4]) if c else ""
    matched_txt = ", ".join(s["name"] for s in (mr.matched_required_skills or [])) if mr else ""
    missing_txt = ", ".join(s["name"] for s in (mr.missing_required_skills or [])) if mr else ""
    return [
        _safe(r.id),
        r.received_at.strftime("%Y-%m-%d"),
        r.received_at.strftime("%H:%M:%S"),
        _safe(c.full_name if c else "Not Provided"),
        _safe(c.email if c else r.sender_email),
        _safe(c.phone if c else ""),
        _safe(r.job.title if r.job else (r.applied_role or "General Application")),
        _safe(r.get_application_type_display()),
        _safe(c.location if c else ""),
        _safe(edu.institution if edu else ""),
        _safe(edu.degree if edu else ""),
        _safe(edu.specialization if edu else ""),
        _safe(edu.grade if edu else ""),
        _safe(edu.end_year if edu else ""),
        _safe(skills_txt),
        str(c.total_experience_years if c else 0),
        str(c.internship_experience_years if c else 0),
        _safe(projects_txt),
        f"{mr.overall_score:.2f}%" if (mr and mr.overall_score is not None) else "",
        _safe(matched_txt),
        _safe(missing_txt),
        _safe(c.linkedin_url if c else ""),
        _safe(c.github_url if c else ""),
        _safe(c.portfolio_url if c else ""),
        _safe(r.resume.original_filename if r.resume else ""),
        _safe(c.get_review_status_display() if c else r.processing_status),
        _safe(f"Email ({r.provider})"),
        r.updated_at.strftime("%Y-%m-%d %H:%M"),
    ]


def sync_google_sheet(conn: SpreadsheetConnection) -> dict:
    """Push current Supabase recruitment applications to the connected Google Sheet."""
    token = decrypt_token(conn.encrypted_access_token)
    if not token or not conn.spreadsheet_id:
        return {"synced": False, "rows": 0, "error": "Google Sheet is not authorized yet."}

    try:
        rows_qs = (
            RecruitmentEmail.objects.filter(organization=conn.organization)
            .exclude(application_type="unrelated")
            .select_related("candidate", "resume", "job")
            .prefetch_related("candidate__skills", "candidate__education", "candidate__projects")
            .order_by("-received_at")
        )
        all_rows = [HEADERS] + [_build_row(r) for r in rows_qs]
        url = f"https://sheets.googleapis.com/v4/spreadsheets/{conn.spreadsheet_id}/values/All%20Applications!A1?valueInputOption=RAW"
        resp = requests.put(
            url,
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
            json={"values": all_rows},
            timeout=20,
        )
        if not (200 <= resp.status_code < 300):
            raise RuntimeError(f"Sheets API HTTP {resp.status_code}")

        rows_qs.update(sheet_sync_status="synced")
        conn.last_synced_at = timezone.now()
        conn.sync_status = "synced"
        conn.last_error = ""
        conn.save(update_fields=["last_synced_at", "sync_status", "last_error", "updated_at"])
        count = max(0, len(all_rows) - 1)
        SpreadsheetSyncHistory.objects.create(connection=conn, status="completed", rows_synced=count)
        return {"synced": True, "rows": count, "error": ""}
    except Exception as exc:
        err = f"Sheets sync failed: {type(exc).__name__}"
        logger.warning(err)
        conn.sync_status = "error"
        conn.last_error = err
        conn.save(update_fields=["sync_status", "last_error", "updated_at"])
        SpreadsheetSyncHistory.objects.create(connection=conn, status="failed", rows_synced=0, error_message=err)
        return {"synced": False, "rows": 0, "error": err}
