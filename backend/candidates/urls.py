from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.urls import path
from rest_framework import permissions, serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsRecruiterOrAdmin, IsSameOrganization
from jobs.models import JobApplication, JobDescription
from matching.models import MatchingResult
from notifications.models import ActivityLog
from .models import (
    Candidate,
    CandidateCertification,
    CandidateEducation,
    CandidateExperience,
    CandidateNote,
    CandidateProject,
    CandidateSkill,
    CandidateStatusHistory,
    SkillEvidence,
)


class SkillEvidenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = SkillEvidence
        fields = ["source_text", "matched_alias", "section", "page_number"]


class CandidateSkillSerializer(serializers.ModelSerializer):
    evidence = SkillEvidenceSerializer(many=True, read_only=True)

    class Meta:
        model = CandidateSkill
        fields = ["id", "name", "category", "context", "is_negated", "extraction_method", "confidence", "is_verified", "evidence"]


class CandidateEducationSerializer(serializers.ModelSerializer):
    class Meta:
        model = CandidateEducation
        fields = ["id", "degree", "specialization", "institution", "start_year", "end_year", "grade", "source_text", "page_number", "confidence", "is_verified"]


class CandidateExperienceSerializer(serializers.ModelSerializer):
    class Meta:
        model = CandidateExperience
        fields = ["id", "company", "title", "employment_type", "start_date", "end_date", "is_current", "duration_months", "responsibilities", "technologies", "accomplishments", "source_text", "page_number", "confidence", "is_verified"]


class CandidateProjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = CandidateProject
        fields = ["id", "name", "description", "technologies", "project_url", "github_url", "source_text", "page_number"]


class CandidateCertificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = CandidateCertification
        fields = ["id", "name", "issuer", "issue_year", "source_text", "page_number"]


class CandidateNoteSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source="author.full_name", read_only=True, default="Unknown")

    class Meta:
        model = CandidateNote
        fields = ["id", "content", "author_name", "created_at", "updated_at"]


class CandidateStatusHistorySerializer(serializers.ModelSerializer):
    changed_by_name = serializers.CharField(source="changed_by.full_name", read_only=True, default="System")

    class Meta:
        model = CandidateStatusHistory
        fields = ["id", "old_status", "new_status", "changed_by_name", "note", "created_at"]


class CandidateListSerializer(serializers.ModelSerializer):
    skills = serializers.SerializerMethodField()
    resume_id = serializers.UUIDField(source="resume.id", read_only=True, default=None)
    resume_filename = serializers.CharField(source="resume.original_filename", read_only=True, default="")
    processing_status = serializers.CharField(source="resume.processing_status", read_only=True, default="unknown")
    extraction_quality = serializers.FloatField(source="resume.extraction_quality_score", read_only=True, default=None)
    best_match = serializers.SerializerMethodField()
    top_education = serializers.SerializerMethodField()

    class Meta:
        model = Candidate
        fields = [
            "id", "full_name", "email", "phone", "location",
            "total_experience_years", "internship_experience_years",
            "review_status", "is_verified", "skills", "top_education",
            "resume_id", "resume_filename", "processing_status",
            "extraction_quality", "best_match", "created_at", "updated_at",
        ]

    def get_skills(self, obj):
        return [s.name for s in obj.skills.all()[:12]]

    def get_top_education(self, obj):
        edu = obj.education.first()
        if not edu:
            return "Not provided"
        return f"{edu.degree} {edu.specialization}".strip() or edu.institution or "Not provided"

    def get_best_match(self, obj):
        mr = obj.matching_results.select_related("job").order_by("-overall_score").first()
        if not mr:
            return None
        return {
            "id": str(mr.id),
            "job_id": str(mr.job_id),
            "job_title": mr.job.title,
            "overall_score": mr.overall_score,
            "score_label": mr.score_label,
        }


class CandidateDetailSerializer(serializers.ModelSerializer):
    skills = CandidateSkillSerializer(many=True, read_only=True)
    education = CandidateEducationSerializer(many=True, read_only=True)
    experiences = CandidateExperienceSerializer(many=True, read_only=True)
    projects = CandidateProjectSerializer(many=True, read_only=True)
    certifications = CandidateCertificationSerializer(many=True, read_only=True)
    notes = CandidateNoteSerializer(many=True, read_only=True)
    status_history = CandidateStatusHistorySerializer(many=True, read_only=True)
    resume_id = serializers.UUIDField(source="resume.id", read_only=True, default=None)
    resume_filename = serializers.CharField(source="resume.original_filename", read_only=True, default="")
    processing_status = serializers.CharField(source="resume.processing_status", read_only=True, default="")
    extraction_quality = serializers.FloatField(source="resume.extraction_quality_score", read_only=True, default=None)
    used_ocr = serializers.BooleanField(source="resume.used_ocr", read_only=True, default=False)
    processing_mode = serializers.CharField(source="resume.processing_mode", read_only=True, default="local")
    matches = serializers.SerializerMethodField()

    class Meta:
        model = Candidate
        fields = [
            "id", "full_name", "email", "phone", "location",
            "linkedin_url", "github_url", "portfolio_url", "summary",
            "total_experience_years", "internship_experience_years",
            "languages", "achievements", "publications",
            "review_status", "is_verified", "manual_corrections",
            "resume_id", "resume_filename", "processing_status",
            "extraction_quality", "used_ocr", "processing_mode",
            "skills", "education", "experiences", "projects",
            "certifications", "notes", "status_history", "matches",
            "created_at", "updated_at",
        ]

    def get_matches(self, obj):
        results = obj.matching_results.select_related("job").prefetch_related("breakdowns", "evidence_items").order_by("-updated_at")
        return [
            {
                "id": str(mr.id),
                "job_id": str(mr.job_id),
                "job_title": mr.job.title,
                "job_version": mr.job_version,
                "overall_score": mr.overall_score,
                "score_label": mr.score_label,
                "requires_review": mr.requires_review,
                "evidence_coverage": mr.evidence_coverage,
                "required_skill_score": mr.required_skill_score,
                "preferred_skill_score": mr.preferred_skill_score,
                "experience_score": mr.experience_score,
                "project_responsibility_score": mr.project_responsibility_score,
                "education_cert_score": mr.education_cert_score,
                "matched_required_skills": mr.matched_required_skills,
                "missing_required_skills": mr.missing_required_skills,
                "matched_preferred_skills": mr.matched_preferred_skills,
                "missing_preferred_skills": mr.missing_preferred_skills,
                "related_skills_to_verify": mr.related_skills_to_verify,
                "unverified_requirements": mr.unverified_requirements,
                "explanation": mr.explanation,
                "ai_insights": mr.ai_insights,
                "processing_mode": mr.processing_mode,
                "engine_version": mr.engine_version,
                "embedding_model_version": mr.embedding_model_version,
                "breakdowns": [
                    {
                        "category": b.category,
                        "raw_score": b.raw_score,
                        "original_weight": b.original_weight,
                        "normalized_weight": b.normalized_weight,
                        "weighted_contribution": b.weighted_contribution,
                        "included": b.included,
                    }
                    for b in mr.breakdowns.all()
                ],
                "evidence_items": [
                    {
                        "category": ev.category,
                        "requirement": ev.requirement,
                        "status": ev.status,
                        "score_credit": ev.score_credit,
                        "evidence_text": ev.evidence_text,
                        "page_number": ev.page_number,
                        "similarity": ev.similarity,
                    }
                    for ev in mr.evidence_items.all()
                ],
            }
            for mr in results
        ]


class CandidateListView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]

    def get(self, request):
        qs = (
            Candidate.objects.filter(organization=request.user.organization)
            .select_related("resume")
            .prefetch_related("skills", "education", "matching_results__job")
        )
        search = request.query_params.get("search", "").strip()
        if search:
            qs = qs.filter(
                Q(full_name__icontains=search)
                | Q(email__icontains=search)
                | Q(skills__name__icontains=search)
            ).distinct()
        review_status = request.query_params.get("status")
        if review_status:
            qs = qs.filter(review_status=review_status)
        job_id = request.query_params.get("job_id")
        if job_id:
            qs = qs.filter(matching_results__job_id=job_id).distinct()
        min_exp = request.query_params.get("min_experience")
        if min_exp:
            try:
                qs = qs.filter(total_experience_years__gte=float(min_exp))
            except ValueError:
                pass
        skill = request.query_params.get("skill")
        if skill:
            qs = qs.filter(skills__name__iexact=skill).distinct()
        min_score = request.query_params.get("min_score")
        if min_score:
            try:
                qs = qs.filter(matching_results__overall_score__gte=float(min_score)).distinct()
            except ValueError:
                pass
        ordering = request.query_params.get("ordering", "-created_at")
        if ordering in ("created_at", "-created_at", "full_name", "-full_name", "total_experience_years", "-total_experience_years"):
            qs = qs.order_by(ordering)
        return Response(CandidateListSerializer(qs[:200], many=True).data)


def _get_candidate_fallback_email(cand) -> str:
    """Return the original email sender address if this candidate came from Recruitment Inbox."""
    import re as _re
    from inbox.models import RecruitmentEmail
    rec = RecruitmentEmail.objects.filter(candidate=cand).order_by("-received_at").first()
    if not rec or not rec.sender_email:
        return ""
    m = _re.search(r"<([^>]+@[^>]+)>", rec.sender_email)
    addr = (m.group(1) if m else rec.sender_email).strip()
    return addr if "@" in addr else ""


class CandidateDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin, IsSameOrganization]

    def get(self, request, pk):
        cand = get_object_or_404(
            Candidate.objects.select_related("resume").prefetch_related(
                "skills__evidence", "education", "experiences", "projects",
                "certifications", "notes__author", "status_history__changed_by",
            ),
            id=pk,
        )
        self.check_object_permissions(request, cand)
        return Response(CandidateDetailSerializer(cand).data)

    def patch(self, request, pk):
        cand = get_object_or_404(Candidate, id=pk)
        self.check_object_permissions(request, cand)
        editable_fields = ("full_name", "email", "phone", "location", "linkedin_url", "github_url", "portfolio_url", "summary", "total_experience_years", "is_verified")
        corrections = list(cand.manual_corrections or [])
        changed = []
        for field in editable_fields:
            if field in request.data:
                old_val = getattr(cand, field)
                new_val = request.data[field]
                if old_val != new_val:
                    corrections.append({"field": field, "old": old_val, "new": new_val, "by": request.user.email})
                    setattr(cand, field, new_val)
                    changed.append(field)
        if "review_status" in request.data:
            new_status = request.data["review_status"]
            if new_status in dict(Candidate.STATUS_CHOICES) and new_status != cand.review_status:
                old_status = cand.review_status
                cand.review_status = new_status
                changed.append("review_status")
                CandidateStatusHistory.objects.create(
                    candidate=cand,
                    old_status=old_status,
                    new_status=new_status,
                    changed_by=request.user,
                    note=request.data.get("status_note", ""),
                )
                # Automatically email candidate on shortlist/select (interview invite) or reject (polite update)
                if new_status in ("shortlisted", "selected") and old_status not in ("shortlisted", "selected") and cand.email:
                    from accounts.email_service import render_interview_invite_email, send_talentlens_email
                    from notifications.models import Notification
                    org_name = cand.organization.name if cand.organization else "TalentLens AI"
                    subj, html_body, text_body = render_interview_invite_email(cand.full_name, "the shortlisted role", org_name)
                    res = send_talentlens_email(cand.email, subj, html_body, text_body, fallback_email=_get_candidate_fallback_email(cand))
                    sent_to = res.get("sent_to", cand.email)
                    Notification.objects.create(
                        organization=cand.organization,
                        user=request.user,
                        title="Interview Invite Sent",
                        message=f"Auto-sent interview invitation email to {cand.full_name} ({sent_to}).",
                        notification_type="success",
                        link=f"/recruiter/candidates/{cand.id}",
                    )
                elif new_status == "rejected" and old_status != "rejected" and cand.email:
                    from accounts.email_service import render_rejection_email, send_talentlens_email
                    from notifications.models import Notification
                    org_name = cand.organization.name if cand.organization else "TalentLens AI"
                    subj, html_body, text_body = render_rejection_email(cand.full_name, "the applied role", org_name)
                    res = send_talentlens_email(cand.email, subj, html_body, text_body, fallback_email=_get_candidate_fallback_email(cand))
                    sent_to = res.get("sent_to", cand.email)
                    Notification.objects.create(
                        organization=cand.organization,
                        user=request.user,
                        title="Rejection Email Sent",
                        message=f"Auto-sent rejection email to {cand.full_name} ({sent_to}).",
                        notification_type="info",
                        link=f"/recruiter/candidates/{cand.id}",
                    )
        if corrections != cand.manual_corrections:
            cand.manual_corrections = corrections
            changed.append("manual_corrections")
        if changed:
            cand.save()
            ActivityLog.objects.create(
                organization=cand.organization,
                user=request.user,
                action="candidate_updated",
                entity_type="candidate",
                entity_id=str(cand.id),
                summary=f"Updated candidate profile fields: {', '.join(changed)}.",
            )
        return Response(CandidateDetailSerializer(cand).data)

    def delete(self, request, pk):
        cand = get_object_or_404(Candidate, id=pk)
        self.check_object_permissions(request, cand)
        cand.delete()
        return Response({"detail": "Candidate deleted successfully."})


class CandidateNoteCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin, IsSameOrganization]

    def post(self, request, pk):
        cand = get_object_or_404(Candidate, id=pk)
        self.check_object_permissions(request, cand)
        content = (request.data.get("content") or "").strip()
        if not content:
            return Response({"detail": "Note content cannot be empty."}, status=400)
        note = CandidateNote.objects.create(candidate=cand, author=request.user, content=content)
        return Response(CandidateNoteSerializer(note).data, status=201)


class CandidateCompareView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]

    def post(self, request):
        job_id = request.data.get("job_id")
        candidate_ids = request.data.get("candidate_ids", [])
        blind_mode = bool(request.data.get("blind_mode", False))
        if not job_id or len(candidate_ids) < 2 or len(candidate_ids) > 4:
            return Response({"detail": "Select 1 job and between 2 and 4 candidates to compare."}, status=400)

        job = get_object_or_404(JobDescription, id=job_id, organization=request.user.organization)
        candidates = list(
            Candidate.objects.filter(id__in=candidate_ids, organization=request.user.organization)
            .prefetch_related("skills", "education", "projects", "certifications")
        )
        if len(candidates) < 2:
            return Response({"detail": "At least 2 valid candidates from your organization are required."}, status=400)

        from ai_engine.pipeline import persist_matching_result
        comparison = []
        for idx, cand in enumerate(candidates):
            mr = MatchingResult.objects.filter(job=job, job_version=job.current_version, candidate=cand).first()
            if not mr:
                mr = persist_matching_result(cand, job, user=request.user)
            comparison.append({
                "candidate_id": str(cand.id),
                "display_name": f"Candidate {chr(65 + idx)}" if blind_mode else cand.full_name,
                "review_status": cand.review_status,
                "total_experience_years": cand.total_experience_years,
                "education": [f"{e.degree} {e.specialization}".strip() for e in cand.education.all()],
                "certifications": [c.name for c in cand.certifications.all()],
                "project_count": cand.projects.count(),
                "overall_score": mr.overall_score,
                "score_label": mr.score_label,
                "required_skill_score": mr.required_skill_score,
                "preferred_skill_score": mr.preferred_skill_score,
                "experience_score": mr.experience_score,
                "project_responsibility_score": mr.project_responsibility_score,
                "education_cert_score": mr.education_cert_score,
                "matched_required_skills": [s["name"] for s in mr.matched_required_skills],
                "missing_required_skills": [s["name"] for s in mr.missing_required_skills],
                "matched_preferred_skills": [s["name"] for s in mr.matched_preferred_skills],
                "missing_preferred_skills": [s["name"] for s in mr.missing_preferred_skills],
                "unverified_requirements": mr.unverified_requirements,
            })

        return Response({
            "job": {"id": str(job.id), "title": job.title, "version": job.current_version},
            "blind_mode": blind_mode,
            "candidates": comparison,
            "disclaimer": "Comparison highlights documented requirement differences only. Final decisions require human review.",
        })


class CandidateSendInterviewMailView(APIView):
    """Send an interview invitation email directly to a shortlisted/selected candidate."""
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin, IsSameOrganization]

    def post(self, request, pk):
        from accounts.email_service import render_interview_invite_email, send_talentlens_email
        from notifications.models import Notification

        cand = get_object_or_404(Candidate, id=pk)
        self.check_object_permissions(request, cand)
        if not cand.email or "@" not in cand.email:
            return Response({"detail": "This candidate does not have a valid email address."}, status=400)

        org_name = cand.organization.name if cand.organization else "TalentLens AI"
        role_title = request.data.get("role_title") or "the shortlisted role"
        subj, html_body, text_body = render_interview_invite_email(cand.full_name, role_title, org_name)
        res = send_talentlens_email(
            cand.email.strip(),
            subj,
            html_body,
            text_body,
            fallback_email=_get_candidate_fallback_email(cand),
        )
        sent_to = res.get("sent_to", cand.email)
        provider = res.get("provider", "console_dev")
        Notification.objects.create(
            organization=cand.organization,
            user=request.user,
            title="Interview Invite Sent",
            message=f"Sent interview invitation to {cand.full_name} ({sent_to}) via {provider}.",
            notification_type="success",
            link=f"/recruiter/candidates/{cand.id}",
        )
        return Response({"sent": True, "email": sent_to, "provider": provider, "used_fallback": res.get("used_fallback", False)})


class CandidateBulkInterviewMailView(APIView):
    """Send interview invitation emails to all shortlisted candidates in the organization."""
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]

    def post(self, request):
        from accounts.email_service import render_interview_invite_email, send_talentlens_email
        from notifications.models import Notification

        org = request.user.organization
        org_name = org.name if org and org.name and org.name.lower() not in ("talentlens ai", "om dihora") else "Infinite Softtech"
        qs = Candidate.objects.filter(organization=org, review_status="shortlisted")
        sent = []
        skipped = []
        providers = set()
        for cand in qs:
            if not cand.email or "@" not in cand.email:
                skipped.append(cand.full_name)
                continue
            subj, html_body, text_body = render_interview_invite_email(cand.full_name, "the shortlisted role", org_name)
            res = send_talentlens_email(cand.email.strip(), subj, html_body, text_body)
            providers.add(res.get("provider", "console_dev"))
            sent.append(cand.email)

        if sent:
            Notification.objects.create(
                organization=org,
                user=request.user,
                title="Bulk Interview Invites Sent",
                message=f"Sent {len(sent)} interview invitation email(s) via {', '.join(sorted(providers))}.",
                notification_type="success",
                link="/recruiter/shortlisted",
            )
        return Response({"sent_count": len(sent), "sent": sent, "skipped": skipped, "providers": sorted(providers)})


class CandidateSendCustomMailView(APIView):
    """Send editable/custom emails to one or multiple candidates and/or extra email addresses."""
    permission_classes = [permissions.IsAuthenticated, IsRecruiterOrAdmin]

    def post(self, request):
        import html as html_lib
        import re as _re
        from accounts.email_service import send_talentlens_email
        from notifications.models import Notification

        subject_tpl = str(request.data.get("subject") or "").strip()
        body_tpl = str(request.data.get("body") or "").strip()
        if not subject_tpl or not body_tpl:
            return Response({"detail": "Both subject and message body are required."}, status=400)

        org = request.user.organization
        org_name = org.name if org and org.name and org.name.lower() not in ("talentlens ai", "om dihora") else "Infinite Softtech"
        default_role = str(request.data.get("role_title") or "the open role").strip()
        candidate_ids = request.data.get("candidate_ids") or []
        extra_emails_raw = request.data.get("extra_emails") or []
        if isinstance(extra_emails_raw, str):
            extra_emails_raw = [x.strip() for x in _re.split(r"[,;\s\n]+", extra_emails_raw) if x.strip()]

        recipients = []
        seen_emails = set()

        if candidate_ids:
            cands = Candidate.objects.filter(organization=org, id__in=candidate_ids)
            for cand in cands:
                addr = (cand.email or "").strip()
                if not addr or "@" not in addr:
                    continue
                low = addr.lower()
                if low in seen_emails:
                    continue
                seen_emails.add(low)
                best_match = cand.matching_results.select_related("job").order_by("-overall_score").first()
                role = (best_match.job.title if best_match and best_match.job else "") or default_role
                recipients.append({
                    "email": addr,
                    "name": cand.full_name or "Candidate",
                    "role": role,
                    "fallback_email": _get_candidate_fallback_email(cand),
                })

        for raw_addr in extra_emails_raw:
            addr = str(raw_addr or "").strip()
            if not addr or "@" not in addr or "." not in addr.split("@")[-1]:
                continue
            low = addr.lower()
            if low in seen_emails:
                continue
            seen_emails.add(low)
            recipients.append({
                "email": addr,
                "name": addr.split("@")[0].replace(".", " ").replace("_", " ").title(),
                "role": default_role,
                "fallback_email": "",
            })

        if not recipients:
            return Response({"detail": "Please select at least one valid recipient email."}, status=400)

        sent = []
        failed = []
        providers = set()

        def _render_tpl(tpl: str, rec: dict) -> str:
            return (
                tpl.replace("{{name}}", rec["name"])
                .replace("{{email}}", rec["email"])
                .replace("{{role}}", rec["role"])
                .replace("{{company}}", org_name)
            )

        for rec in recipients:
            subj = _render_tpl(subject_tpl, rec)
            text_body = _render_tpl(body_tpl, rec)
            safe_paragraphs = "".join(
                f"<p style='margin:0 0 12px 0;line-height:1.6;color:#1F2937;'>{html_lib.escape(p).replace(chr(10), '<br/>')}</p>"
                for p in text_body.split("\n\n")
                if p.strip()
            )
            html_body = (
                "<div style='font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:12px;'>"
                f"<div style='font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#6366F1;margin-bottom:14px;'>{html_lib.escape(org_name)}</div>"
                f"{safe_paragraphs}"
                f"<hr style='border:none;border-top:1px solid #E5E7EB;margin:20px 0;'/>"
                f"<p style='font-size:11px;color:#6B7280;margin:0;'>Sent via {html_lib.escape(org_name)} · TalentLens AI</p>"
                "</div>"
            )
            try:
                res = send_talentlens_email(
                    rec["email"],
                    subj,
                    html_body,
                    text_body,
                    fallback_email=rec["fallback_email"],
                )
                providers.add(res.get("provider", "console_dev"))
                sent.append({
                    "email": res.get("sent_to", rec["email"]),
                    "name": rec["name"],
                    "provider": res.get("provider", "console_dev"),
                    "used_fallback": res.get("used_fallback", False),
                })
            except Exception as exc:
                failed.append({"email": rec["email"], "error": str(exc)[:180]})

        if sent:
            Notification.objects.create(
                organization=org,
                user=request.user,
                title="Custom Emails Sent",
                message=f"Sent {len(sent)} email(s) via {', '.join(sorted(providers)) or 'email service'}.",
                notification_type="success",
                link="/recruiter/candidates",
            )
        return Response({
            "sent_count": len(sent),
            "failed_count": len(failed),
            "sent": sent,
            "failed": failed,
            "providers": sorted(providers),
        })


urlpatterns = [
    path("", CandidateListView.as_view(), name="candidate-list"),
    path("compare/", CandidateCompareView.as_view(), name="candidate-compare"),
    path("send-custom-mail/", CandidateSendCustomMailView.as_view(), name="candidate-send-custom-mail"),
    path("send-interview-mail-bulk/", CandidateBulkInterviewMailView.as_view(), name="candidate-bulk-interview-mail"),
    path("<uuid:pk>/", CandidateDetailView.as_view(), name="candidate-detail"),
    path("<uuid:pk>/notes/", CandidateNoteCreateView.as_view(), name="candidate-notes"),
    path("<uuid:pk>/send-interview-mail/", CandidateSendInterviewMailView.as_view(), name="candidate-send-interview-mail"),
]
