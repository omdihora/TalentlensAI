"""Comprehensive PDF (ReportLab), Excel (openpyxl), and formula-injection-safe CSV reports."""
import csv
import io
from collections import defaultdict
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.urls import path
from django.utils import timezone
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from rest_framework import permissions
from rest_framework.views import APIView

from accounts.permissions import IsRecruiterOrAdmin, IsSameOrganization
from candidates.models import Candidate
from jobs.models import JobDescription
from matching.models import MatchingResult


BRAND_VIOLET = colors.HexColor("#7657FF")
BRAND_DARK = colors.HexColor("#0B0D14")
BRAND_CYAN = colors.HexColor("#0891B2")
BRAND_EMERALD = colors.HexColor("#059669")
BRAND_AMBER = colors.HexColor("#D97706")
BRAND_SLATE = colors.HexColor("#475569")
LIGHT_BG = colors.HexColor("#F4F5FB")
BORDER_GRAY = colors.HexColor("#CBD5E1")


def _csv_safe(value) -> str:
    """Neutralize CSV/Excel formula injection (OWASP recommendation)."""
    s = "" if value is None else str(value)
    if s and s[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + s
    return s


def _safe_p(text) -> str:
    if text is None:
        return ""
    return (
        str(text)
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
    )


def _draw_footer(canvas, doc):
    canvas.saveState()
    canvas.setStrokeColor(BORDER_GRAY)
    canvas.setLineWidth(0.5)
    canvas.line(42, 40, letter[0] - 42, 40)
    canvas.setFont("Helvetica", 7.5)
    canvas.setFillColor(BRAND_SLATE)
    canvas.drawString(42, 27, "TalentLens AI — Evidence-Grounded Candidate Intelligence Report (Human Review Required)")
    canvas.drawRightString(letter[0] - 42, 27, f"Page {doc.page}")
    canvas.restoreState()


class CandidatePDFReportView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin, IsSameOrganization]

    def get(self, request, pk):
        cand = get_object_or_404(
            Candidate.objects.select_related("resume").prefetch_related(
                "skills__evidence",
                "education",
                "experiences",
                "projects",
                "certifications",
                "notes__author",
                "status_history__changed_by",
            ),
            id=pk,
        )
        self.check_object_permissions(request, cand)
        job_id = request.query_params.get("job_id")
        mr_qs = MatchingResult.objects.filter(candidate=cand).select_related("job").prefetch_related("breakdowns", "evidence_items")
        if job_id:
            mr_qs = mr_qs.filter(job_id=job_id)
        mr = mr_qs.order_by("-updated_at").first()

        buf = io.BytesIO()
        doc = SimpleDocTemplate(
            buf,
            pagesize=letter,
            leftMargin=42,
            rightMargin=42,
            topMargin=38,
            bottomMargin=52,
        )

        styles = getSampleStyleSheet()
        h_banner = ParagraphStyle("BannerTitle", parent=styles["Heading1"], textColor=colors.white, fontSize=18, leading=22, spaceAfter=2)
        h_sub = ParagraphStyle("BannerSub", parent=styles["Normal"], textColor=colors.HexColor("#CBD5E1"), fontSize=8.5, leading=11)
        h_sec = ParagraphStyle("Sec", parent=styles["Heading2"], textColor=BRAND_DARK, fontSize=11.5, leading=14, spaceBefore=13, spaceAfter=5)
        h_small = ParagraphStyle("SmallBold", parent=styles["Normal"], textColor=BRAND_VIOLET, fontSize=8.5, fontName="Helvetica-Bold", spaceBefore=6, spaceAfter=2)
        body = ParagraphStyle("Body", parent=styles["Normal"], textColor=colors.HexColor("#1E293B"), fontSize=8.8, leading=12.5)
        muted = ParagraphStyle("Muted", parent=styles["Normal"], textColor=BRAND_SLATE, fontSize=7.8, leading=10.5)
        white_score = ParagraphStyle("WhiteScore", parent=styles["Normal"], textColor=colors.white, fontSize=20, fontName="Helvetica-Bold", alignment=1)
        white_lbl = ParagraphStyle("WhiteLbl", parent=styles["Normal"], textColor=colors.HexColor("#E2E8F0"), fontSize=7.5, alignment=1)

        story = []

        # 1. Branded Header Banner
        score_text = f"{mr.overall_score:.1f}%" if (mr and mr.overall_score is not None) else "Review"
        banner_data = [[
            [
                Paragraph("TalentLens AI — Detailed Resume Report", h_banner),
                Paragraph(
                    f"Candidate: {_safe_p(cand.full_name)}  |  Generated: {timezone.now().strftime('%Y-%m-%d %H:%M UTC')}",
                    h_sub,
                ),
            ],
            [
                Paragraph(score_text, white_score),
                Paragraph("Match Score" if mr else "Parsed Profile", white_lbl),
            ],
        ]]
        banner = Table(banner_data, colWidths=[5.4 * inch, 1.9 * inch])
        banner.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (0, 0), BRAND_DARK),
            ("BACKGROUND", (1, 0), (1, 0), BRAND_VIOLET),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("LEFTPADDING", (0, 0), (-1, -1), 14),
            ("RIGHTPADDING", (0, 0), (-1, -1), 14),
            ("TOPPADDING", (0, 0), (-1, -1), 12),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 12),
        ]))
        story.append(banner)
        story.append(Spacer(1, 10))

        # 2. Candidate Profile & Extraction Metadata
        story.append(Paragraph("1. Candidate Profile & Document Quality", h_sec))
        story.append(HRFlowable(width="100%", thickness=1, color=BRAND_VIOLET, spaceAfter=6))

        resume = cand.resume
        quality_str = f"{resume.extraction_quality_score:.1f}/100" if (resume and resume.extraction_quality_score is not None) else "N/A"
        mode_str = (resume.processing_mode if resume else "local").upper()
        ocr_str = "Yes (Tesseract OCR)" if (resume and resume.used_ocr) else "No (Native PDF text)"
        filename_str = resume.original_filename if resume else "Not attached"

        profile_rows = [
            ["Full Name", _safe_p(cand.full_name), "Review Status", _safe_p(cand.get_review_status_display())],
            ["Email", _safe_p(cand.email or "Not provided"), "Phone", _safe_p(cand.phone or "Not provided")],
            ["Location", _safe_p(cand.location or "Not provided"), "Experience (FT)", f"{cand.total_experience_years:g} yrs"],
            ["Internships", f"{cand.internship_experience_years:g} yrs", "Extraction Quality", quality_str],
            ["LinkedIn", _safe_p(cand.linkedin_url or "Not provided"), "GitHub", _safe_p(cand.github_url or "Not provided")],
            ["Source PDF", _safe_p(filename_str), "Processing Mode", f"{mode_str} | OCR: {ocr_str}"],
        ]
        pt = Table(profile_rows, colWidths=[1.15 * inch, 2.5 * inch, 1.25 * inch, 2.4 * inch])
        pt.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (0, -1), LIGHT_BG),
            ("BACKGROUND", (2, 0), (2, -1), LIGHT_BG),
            ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
            ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("TEXTCOLOR", (0, 0), (-1, -1), colors.HexColor("#1E293B")),
            ("GRID", (0, 0), (-1, -1), 0.4, BORDER_GRAY),
            ("PADDING", (0, 0), (-1, -1), 5),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ]))
        story.append(pt)

        # 3. Professional Summary
        if cand.summary:
            story.append(Paragraph("2. Extracted Professional Summary", h_sec))
            story.append(HRFlowable(width="100%", thickness=0.6, color=BORDER_GRAY, spaceAfter=5))
            story.append(Paragraph(_safe_p(cand.summary), body))

        # 4. Job Matching Analysis & Exact Mathematical Formula
        if mr:
            story.append(Paragraph(f"3. Job Matching Analysis — {_safe_p(mr.job.title)} (v{mr.job_version})", h_sec))
            story.append(HRFlowable(width="100%", thickness=1, color=BRAND_VIOLET, spaceAfter=6))

            overall_str = f"{mr.overall_score:.2f} / 100 — {_safe_p(mr.score_label)}" if mr.overall_score is not None else "Manual Review Required (low extraction quality)"
            story.append(Paragraph(f"<b>Overall Documented Alignment:</b> {overall_str}", body))
            story.append(Paragraph(f"<b>Evidence Coverage:</b> {mr.evidence_coverage:.1f}%  |  <b>Engine:</b> v{_safe_p(mr.engine_version)}  |  <b>Embeddings:</b> {_safe_p(mr.embedding_model_version)}", muted))
            story.append(Spacer(1, 5))

            bd_rows = [["Scoring Category", "Raw Score", "Original Wt.", "Normalized Wt.", "Contribution"]]
            for b in mr.breakdowns.all():
                bd_rows.append([
                    b.category.replace("_", " ").title(),
                    f"{b.raw_score:.2f}%" if b.raw_score is not None else "Excluded",
                    f"{b.original_weight:.1f}%",
                    f"{b.normalized_weight:.1f}%",
                    f"+{b.weighted_contribution:.2f}" if b.included else "—",
                ])
            bt = Table(bd_rows, colWidths=[2.3 * inch, 1.2 * inch, 1.2 * inch, 1.3 * inch, 1.3 * inch])
            bt.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), BRAND_DARK),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT_BG]),
                ("GRID", (0, 0), (-1, -1), 0.4, BORDER_GRAY),
                ("PADDING", (0, 0), (-1, -1), 5),
                ("ALIGN", (1, 0), (-1, -1), "CENTER"),
            ]))
            story.append(bt)

            formula = (mr.explanation or {}).get("math_formula", "")
            if formula:
                story.append(Spacer(1, 4))
                story.append(Paragraph(f"<b>Exact Formula:</b> {_safe_p(formula)}", muted))

            # Skill Gap Summary Table
            story.append(Spacer(1, 7))
            matched_req = ", ".join(s.get("name", "") for s in (mr.matched_required_skills or [])) or "None"
            missing_req = ", ".join(s.get("name", "") for s in (mr.missing_required_skills or [])) or "None"
            matched_pref = ", ".join(s.get("name", "") for s in (mr.matched_preferred_skills or [])) or "None"
            missing_pref = ", ".join(s.get("name", "") for s in (mr.missing_preferred_skills or [])) or "None"
            related_txt = ", ".join(f"{r.get('required')} (found: {r.get('related_found')})" for r in (mr.related_skills_to_verify or [])) or "None"

            gap_rows = [
                ["Matched Required Skills", Paragraph(_safe_p(matched_req), body)],
                ["Missing Required Skills", Paragraph(_safe_p(missing_req), body)],
                ["Matched Preferred Skills", Paragraph(_safe_p(matched_pref), body)],
                ["Missing Preferred Skills", Paragraph(_safe_p(missing_pref), body)],
                ["Related Skills (Verify)", Paragraph(_safe_p(related_txt), body)],
            ]
            gt = Table(gap_rows, colWidths=[1.8 * inch, 5.5 * inch])
            gt.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (0, 0), colors.HexColor("#ECFDF5")),
                ("BACKGROUND", (0, 1), (0, 1), colors.HexColor("#FFFBEB")),
                ("BACKGROUND", (0, 2), (0, 2), colors.HexColor("#EEF2FF")),
                ("BACKGROUND", (0, 3), (0, 4), LIGHT_BG),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("GRID", (0, 0), (-1, -1), 0.4, BORDER_GRAY),
                ("PADDING", (0, 0), (-1, -1), 5),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ]))
            story.append(gt)

        # 5. Detailed Categorized Skills & Evidence
        story.append(Paragraph("4. Extracted Skills & Source Evidence", h_sec))
        story.append(HRFlowable(width="100%", thickness=0.6, color=BORDER_GRAY, spaceAfter=5))
        grouped = defaultdict(list)
        negated = []
        for sk in cand.skills.all():
            if sk.is_negated:
                negated.append(sk.name)
            else:
                ev = sk.evidence.first()
                ev_str = f" (p.{ev.page_number})" if (ev and ev.page_number) else ""
                grouped[sk.category.replace("_", " ").title()].append(f"{sk.name}{ev_str}")
        if grouped:
            sk_rows = [["Category", "Identified Skills"]]
            for cat, names in sorted(grouped.items()):
                sk_rows.append([cat, Paragraph(_safe_p(", ".join(names)), body)])
            if negated:
                sk_rows.append(["Negated / Excluded", Paragraph(_safe_p(", ".join(negated)), body)])
            skt = Table(sk_rows, colWidths=[1.8 * inch, 5.5 * inch])
            skt.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), BRAND_DARK),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT_BG]),
                ("GRID", (0, 0), (-1, -1), 0.4, BORDER_GRAY),
                ("PADDING", (0, 0), (-1, -1), 5),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ]))
            story.append(skt)
        else:
            story.append(Paragraph("No skills extracted from this document.", muted))

        # 6. Work Experience & Internships
        story.append(Paragraph("5. Professional Experience & Internships", h_sec))
        story.append(HRFlowable(width="100%", thickness=0.6, color=BORDER_GRAY, spaceAfter=5))
        if cand.experiences.exists():
            for exp in cand.experiences.all():
                role_line = f"<b>{_safe_p(exp.title or 'Role')}</b> — {_safe_p(exp.company or 'Organization not listed')}  |  <i>{_safe_p(exp.get_employment_type_display())}</i>  |  {_safe_p(exp.start_date)} to {_safe_p(exp.end_date)} ({exp.duration_months:g} mos)"
                story.append(Paragraph(role_line, body))
                for r in (exp.responsibilities or [])[:6]:
                    story.append(Paragraph(f"&nbsp;&nbsp;• {_safe_p(r)}", muted))
                if exp.technologies:
                    story.append(Paragraph(f"&nbsp;&nbsp;<i>Technologies:</i> {_safe_p(', '.join(exp.technologies))}", muted))
                story.append(Spacer(1, 5))
        else:
            story.append(Paragraph("No employment or internship history documented.", muted))

        # 7. Projects
        story.append(Paragraph("6. Documented Projects", h_sec))
        story.append(HRFlowable(width="100%", thickness=0.6, color=BORDER_GRAY, spaceAfter=5))
        if cand.projects.exists():
            for proj in cand.projects.all():
                story.append(Paragraph(f"<b>{_safe_p(proj.name)}</b>", body))
                if proj.description:
                    story.append(Paragraph(_safe_p(proj.description[:600]), muted))
                if proj.technologies:
                    story.append(Paragraph(f"<i>Stack:</i> {_safe_p(', '.join(proj.technologies))}", muted))
                story.append(Spacer(1, 4))
        else:
            story.append(Paragraph("No projects documented.", muted))

        # 8. Education & Certifications
        story.append(Paragraph("7. Education & Certifications", h_sec))
        story.append(HRFlowable(width="100%", thickness=0.6, color=BORDER_GRAY, spaceAfter=5))
        if cand.education.exists():
            for edu in cand.education.all():
                edu_str = f"• <b>{_safe_p(edu.degree)} {_safe_p(edu.specialization)}</b> — {_safe_p(edu.institution or 'Institution not listed')} ({_safe_p(edu.start_year)}–{_safe_p(edu.end_year)})"
                if edu.grade:
                    edu_str += f" | Grade: {_safe_p(edu.grade)}"
                story.append(Paragraph(edu_str, body))
        else:
            story.append(Paragraph("No education entries documented.", muted))
        if cand.certifications.exists():
            story.append(Paragraph("Certifications", h_small))
            for cert in cand.certifications.all():
                story.append(Paragraph(f"• {_safe_p(cert.name)} {('— ' + _safe_p(cert.issuer)) if cert.issuer else ''} {('(' + _safe_p(cert.issue_year) + ')') if cert.issue_year else ''}", body))

        # 9. AI Insights & Interview Questions
        if mr and mr.ai_insights:
            ins = mr.ai_insights
            story.append(Paragraph(f"8. AI Insights & Interview Guide ({_safe_p(ins.get('processing_mode', 'local'))})", h_sec))
            story.append(HRFlowable(width="100%", thickness=1, color=BRAND_CYAN, spaceAfter=5))
            if ins.get("professional_summary"):
                story.append(Paragraph(_safe_p(ins["professional_summary"]), body))
            for key, label in (
                ("documented_strengths", "Documented Technical Strengths"),
                ("missing_competencies", "Missing Documented Competencies"),
                ("clarification_needed", "Requirements Needing Clarification"),
                ("suggested_interview_questions", "Suggested Technical Interview Questions"),
            ):
                items = ins.get(key) or []
                if items:
                    story.append(Paragraph(label, h_small))
                    for idx, item in enumerate(items, 1):
                        prefix = f"{idx}." if key == "suggested_interview_questions" else "•"
                        story.append(Paragraph(f"{prefix} {_safe_p(item)}", body))

        # 10. Recruiter Notes & Status History
        if cand.notes.exists() or cand.status_history.exists():
            story.append(Paragraph("9. Recruiter Notes & Review Audit History", h_sec))
            story.append(HRFlowable(width="100%", thickness=0.6, color=BORDER_GRAY, spaceAfter=5))
            for n in cand.notes.all()[:10]:
                author = n.author.full_name if n.author else "Recruiter"
                story.append(Paragraph(f"<b>{_safe_p(author)}</b> ({n.created_at.strftime('%Y-%m-%d %H:%M')}): {_safe_p(n.content)}", body))
            for h in cand.status_history.all()[:10]:
                by = h.changed_by.full_name if h.changed_by else "System"
                story.append(Paragraph(f"• {_safe_p(by)} changed status: {_safe_p(h.old_status or 'new')} → <b>{_safe_p(h.new_status)}</b> ({h.created_at.strftime('%Y-%m-%d %H:%M')})", muted))

        # Fairness Disclaimer
        story.append(Spacer(1, 14))
        story.append(HRFlowable(width="100%", thickness=0.5, color=BORDER_GRAY, spaceAfter=5))
        story.append(Paragraph(
            "<b>Fairness & Human Oversight Notice:</b> Matching scores evaluate documented requirement alignment only. "
            "Protected personal characteristics (name, gender, age, religion, address, nationality) and university prestige are excluded. "
            "All consequential hiring, shortlisting, or rejection decisions must be made by an authorized human reviewer.",
            muted,
        ))

        doc.build(story, onFirstPage=_draw_footer, onLaterPages=_draw_footer)
        response = HttpResponse(buf.getvalue(), content_type="application/pdf")
        safe_fn = "".join(c if c.isalnum() or c in ("_", "-") else "_" for c in (cand.full_name or str(cand.id)))[:60]
        response["Content-Disposition"] = f'attachment; filename="TalentLens_Detailed_Report_{safe_fn}.pdf"'
        return response


class JobExcelReportView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin, IsSameOrganization]

    def get(self, request, pk):
        job = get_object_or_404(JobDescription, id=pk)
        self.check_object_permissions(request, job)
        matches = MatchingResult.objects.filter(job=job).select_related("candidate").order_by("-overall_score")

        wb = Workbook()
        ws = wb.active
        ws.title = "Candidate Matches"

        headers = [
            "Candidate Name", "Email", "Phone", "Experience (yrs)", "Review Status",
            "Overall Score", "Score Label", "Required Skills Score",
            "Preferred Skills Score", "Experience Score", "Projects Score",
            "Education Score", "Matched Required", "Missing Required",
            "Exact Formula",
        ]
        ws.append(headers)
        header_fill = PatternFill(start_color="7657FF", end_color="7657FF", fill_type="solid")
        for col_idx in range(1, len(headers) + 1):
            cell = ws.cell(row=1, column=col_idx)
            cell.font = Font(bold=True, color="FFFFFF")
            cell.fill = header_fill

        for mr in matches:
            ws.append([
                _csv_safe(mr.candidate.full_name),
                _csv_safe(mr.candidate.email),
                _csv_safe(mr.candidate.phone),
                mr.candidate.total_experience_years,
                _csv_safe(mr.candidate.get_review_status_display()),
                mr.overall_score if mr.overall_score is not None else "Review Required",
                _csv_safe(mr.score_label),
                mr.required_skill_score,
                mr.preferred_skill_score,
                mr.experience_score,
                mr.project_responsibility_score,
                mr.education_cert_score,
                _csv_safe(", ".join(s["name"] for s in mr.matched_required_skills)),
                _csv_safe(", ".join(s["name"] for s in mr.missing_required_skills)),
                _csv_safe((mr.explanation or {}).get("math_formula", "")),
            ])

        for col in ws.columns:
            max_len = max(len(str(c.value or "")) for c in col)
            ws.column_dimensions[col[0].column_letter].width = min(max_len + 4, 46)
        ws.auto_filter.ref = ws.dimensions

        buf = io.BytesIO()
        wb.save(buf)
        response = HttpResponse(
            buf.getvalue(),
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        response["Content-Disposition"] = f'attachment; filename="TalentLens_Job_Report_{job.id}.xlsx"'
        return response


class CandidatesCSVReportView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]

    def get(self, request):
        cands = Candidate.objects.filter(organization=request.user.organization).prefetch_related("skills")
        response = HttpResponse(content_type="text/csv")
        response["Content-Disposition"] = 'attachment; filename="TalentLens_Candidates.csv"'
        writer = csv.writer(response)
        writer.writerow(["Name", "Email", "Phone", "Location", "Experience (yrs)", "Internships (yrs)", "Status", "Skills", "Added At"])
        for c in cands:
            writer.writerow([
                _csv_safe(c.full_name),
                _csv_safe(c.email),
                _csv_safe(c.phone),
                _csv_safe(c.location),
                c.total_experience_years,
                c.internship_experience_years,
                _csv_safe(c.get_review_status_display()),
                _csv_safe(", ".join(s.name for s in c.skills.all() if not s.is_negated)),
                c.created_at.strftime("%Y-%m-%d"),
            ])
        return response


urlpatterns = [
    path("candidate/<uuid:pk>/pdf/", CandidatePDFReportView.as_view(), name="report-candidate-pdf"),
    path("job/<uuid:pk>/excel/", JobExcelReportView.as_view(), name="report-job-excel"),
    path("candidates/csv/", CandidatesCSVReportView.as_view(), name="report-candidates-csv"),
]
