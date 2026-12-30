"""Formatted multi-worksheet Recruitment Excel (.xlsx) generator with formula-injection protection."""
import io
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill

from inbox.models import RecruitmentEmail
from matching.models import MatchingResult

HEADERS = [
    "Application ID", "Received Date", "Received Time", "Candidate Name",
    "Email Address", "Phone Number", "Email Sender", "Email Subject",
    "Message Preview", "Applied Position", "Application Type", "Location", "Summary",
    "College / University", "Degree", "Specialization", "CGPA / Percentage",
    "Graduation Year", "Technical Skills", "Total Experience (Yrs)",
    "Internship Experience (Yrs)", "Work Experience Details", "Relevant Projects",
    "Certifications", "Languages", "Achievements", "Matching Score",
    "Matched Skills", "Missing Documented Skills", "LinkedIn", "GitHub",
    "Portfolio", "Resume Filename", "Resume Status", "Application Status",
    "Application Source", "Last Updated",
]


def _safe(value) -> str:
    s = "" if value is None else str(value)
    if s and s[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + s
    return s


def build_recruitment_workbook(organization, app_type: str = "") -> bytes:
    """Generate a professionally styled XLSX workbook from live Supabase records."""
    qs = (
        RecruitmentEmail.objects.filter(organization=organization)
        .exclude(application_type="unrelated")
        .select_related("candidate", "resume", "job")
        .prefetch_related(
            "candidate__skills",
            "candidate__education",
            "candidate__experiences",
            "candidate__projects",
            "candidate__certifications",
        )
        .order_by("-received_at")
    )
    if app_type:
        qs = qs.filter(application_type=app_type)

    rows_all = list(qs)
    cand_ids = {r.candidate_id for r in rows_all if r.candidate_id}
    job_ids = {r.job_id for r in rows_all if r.job_id}
    match_map = {}
    if cand_ids and job_ids:
        for mr_obj in MatchingResult.objects.filter(candidate_id__in=cand_ids, job_id__in=job_ids).order_by("-created_at"):
            match_map.setdefault((mr_obj.candidate_id, mr_obj.job_id), mr_obj)
    sheets = [
        ("All Applications", rows_all),
        ("Internship Applications", [r for r in rows_all if r.application_type == "internship"]),
        ("Full-Time Applications", [r for r in rows_all if r.application_type == "full_time"]),
        ("Shortlisted Candidates", [r for r in rows_all if r.candidate and r.candidate.review_status == "shortlisted"]),
        ("Interviews", [r for r in rows_all if r.candidate and r.candidate.review_status == "interview_scheduled"]),
        ("Selected Candidates", [r for r in rows_all if r.candidate and r.candidate.review_status == "selected"]),
        ("Rejected Candidates", [r for r in rows_all if r.candidate and r.candidate.review_status == "rejected"]),
    ]

    wb = Workbook()
    default_ws = wb.active
    wb.remove(default_ws)

    header_fill = PatternFill(start_color="6366F1", end_color="6366F1", fill_type="solid")
    header_font = Font(bold=True, color="FFFFFF")

    for sheet_name, items in sheets:
        ws = wb.create_sheet(title=sheet_name[:31])
        ws.append(HEADERS)
        for col_idx in range(1, len(HEADERS) + 1):
            cell = ws.cell(row=1, column=col_idx)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)

        for r in items:
            c = r.candidate
            edu = c.education.first() if c else None
            mr = match_map.get((r.candidate_id, r.job_id)) if (c and r.job_id) else None
            skills_txt = ", ".join(s.name for s in c.skills.all() if not s.is_negated) if c else ""
            exps_txt = " | ".join(
                f"{e.title}{(' @ ' + e.company) if e.company else ''} ({e.start_date} - {e.end_date})".strip()
                for e in c.experiences.all()[:5]
            ) if c else ""
            projects_txt = " | ".join(
                f"{p.name}: {(p.description or '')[:120]}".strip(": ")
                for p in c.projects.all()[:5]
            ) if c else ""
            certs_txt = ", ".join(cert.name for cert in c.certifications.all()[:6]) if c else ""
            langs_txt = ", ".join(c.languages or []) if c else ""
            ach_txt = " | ".join(c.achievements or []) if c else ""
            matched_txt = ", ".join(s["name"] for s in (mr.matched_required_skills or [])) if mr else ""
            missing_txt = ", ".join(s["name"] for s in (mr.missing_required_skills or [])) if mr else ""

            row_values = [
                _safe(r.id),
                r.received_at.strftime("%Y-%m-%d"),
                r.received_at.strftime("%H:%M:%S"),
                _safe(c.full_name if c else "Not Provided"),
                _safe((c.email if (c and c.email) else "") or ""),
                _safe(c.phone if c else ""),
                _safe(r.sender_email),
                _safe(r.subject),
                _safe((r.body_snippet or "")[:500]),
                _safe(r.job.title if r.job else (r.applied_role or "General Application")),
                _safe(r.get_application_type_display()),
                _safe(c.location if c else ""),
                _safe((c.summary or "")[:400] if c else ""),
                _safe(edu.institution if edu else ""),
                _safe(edu.degree if edu else ""),
                _safe(edu.specialization if edu else ""),
                _safe(edu.grade if edu else ""),
                _safe(edu.end_year if edu else ""),
                _safe(skills_txt),
                c.total_experience_years if c else 0,
                c.internship_experience_years if c else 0,
                _safe(exps_txt),
                _safe(projects_txt),
                _safe(certs_txt),
                _safe(langs_txt),
                _safe(ach_txt),
                f"{mr.overall_score:.2f}%" if (mr and mr.overall_score is not None) else "",
                _safe(matched_txt),
                _safe(missing_txt),
                _safe(c.linkedin_url if c else ""),
                _safe(c.github_url if c else ""),
                _safe(c.portfolio_url if c else ""),
                _safe(r.resume.original_filename if r.resume else ""),
                _safe(r.resume.processing_status if r.resume else "resume_missing"),
                _safe(c.get_review_status_display() if c else r.processing_status),
                _safe(f"Email ({r.provider})"),
                r.updated_at.strftime("%Y-%m-%d %H:%M"),
            ]
            ws.append(row_values)
            row_idx = ws.max_row
            for col_idx in range(1, len(row_values) + 1):
                cell = ws.cell(row=row_idx, column=col_idx)
                cell.alignment = Alignment(vertical="top", wrap_text=True)

        ws.freeze_panes = "A2"
        ws.auto_filter.ref = ws.dimensions
        for col in ws.columns:
            max_len = max((len(str(cell.value or "")) for cell in col), default=10)
            ws.column_dimensions[col[0].column_letter].width = min(max(max_len + 3, 12), 40)

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()
