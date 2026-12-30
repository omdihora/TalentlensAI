"""End-to-end 10-stage resume processing pipeline connected to real Django models."""
import logging
import time
from typing import Optional

from django.db import transaction
from django.utils import timezone

from ai_engine.evidence_validator import verify_skill_evidence
from ai_engine.gemini_service import (
    extract_resume_with_gemini,
    generate_candidate_insights,
    is_gemini_enabled,
    merge_resume_extractions,
)
from ai_engine.pdf_extractor import PDFValidationError, extract_pdf_content, validate_pdf_bytes
from ai_engine.resume_parser import PARSER_VERSION, parse_resume
from ai_engine.scoring_engine import compute_match
from ai_engine.skill_normalizer import normalize_skill_name
from candidates.models import (
    Candidate,
    CandidateCertification,
    CandidateEducation,
    CandidateExperience,
    CandidateProject,
    CandidateSkill,
    Skill,
    SkillEvidence,
)
from jobs.models import JobApplication, JobDescription
from matching.models import MatchingBreakdown, MatchingResult, RequirementEvidence
from notifications.models import ActivityLog, Notification
from resumes.models import ProcessingJob, Resume, ResumeExtraction, ResumePage
from resumes.storage import read_private_pdf

logger = logging.getLogger("talentlens")


def persist_matching_result(candidate: Candidate, job: JobDescription, user=None) -> MatchingResult:
    """Compute and persist a deterministic MatchingResult for (candidate, job)."""
    resume = candidate.resume
    low_quality = False
    if resume and hasattr(resume, "extraction"):
        low_quality = bool(resume.extraction.low_quality_flag)

    cand_data = {
        "full_name": candidate.full_name,
        "summary": candidate.summary,
        "total_experience_years": candidate.total_experience_years,
        "education": list(candidate.education.values("degree", "specialization", "institution", "grade", "source_text", "page_number")),
        "experiences": list(candidate.experiences.values("company", "title", "employment_type", "responsibilities", "technologies", "page_number")),
        "projects": list(candidate.projects.values("name", "description", "technologies", "page_number")),
        "certifications": list(candidate.certifications.values("name", "issuer", "issue_year")),
        "skills": [
            {
                "name": s.name,
                "is_negated": s.is_negated,
                "evidence": list(s.evidence.values("source_text", "page_number")),
            }
            for s in candidate.skills.prefetch_related("evidence").all()
        ],
    }

    job_data = {
        "title": job.title,
        "required_skills": job.required_skills,
        "preferred_skills": job.preferred_skills,
        "min_experience_years": job.min_experience_years,
        "responsibilities": job.responsibilities,
        "required_education": job.required_education,
        "required_certifications": job.required_certifications,
    }

    computed = compute_match(
        cand_data,
        job_data,
        weights=job.get_effective_weights(),
        low_quality_extraction=low_quality,
    )
    insights = generate_candidate_insights(cand_data, job_data, computed, organization=job.organization, user=user)

    with transaction.atomic():
        mr, _ = MatchingResult.objects.update_or_create(
            job=job,
            job_version=job.current_version,
            candidate=candidate,
            defaults={
                "organization": job.organization,
                "overall_score": computed["overall_score"],
                "score_label": computed["score_label"],
                "requires_review": computed["requires_review"],
                "evidence_coverage": computed["evidence_coverage"],
                "required_skill_score": computed["required_skill_score"],
                "preferred_skill_score": computed["preferred_skill_score"],
                "experience_score": computed["experience_score"],
                "project_responsibility_score": computed["project_responsibility_score"],
                "education_cert_score": computed["education_cert_score"],
                "matched_required_skills": computed["matched_required_skills"],
                "missing_required_skills": computed["missing_required_skills"],
                "matched_preferred_skills": computed["matched_preferred_skills"],
                "missing_preferred_skills": computed["missing_preferred_skills"],
                "related_skills_to_verify": computed["related_skills_to_verify"],
                "unverified_requirements": computed["unverified_requirements"],
                "weights_used": computed["weights_used"],
                "explanation": computed["explanation"],
                "ai_insights": insights,
                "engine_version": computed["engine_version"],
                "embedding_model_version": computed["embedding_model_version"],
                "processing_mode": insights.get("processing_mode", "local"),
            },
        )
        mr.breakdowns.all().delete()
        MatchingBreakdown.objects.bulk_create([
            MatchingBreakdown(matching_result=mr, **b) for b in computed["breakdowns"]
        ])
        mr.evidence_items.all().delete()
        RequirementEvidence.objects.bulk_create([
            RequirementEvidence(
                matching_result=mr,
                category=ev.get("category", ""),
                requirement=ev.get("requirement", "")[:500],
                status=ev.get("status", "unverified"),
                score_credit=float(ev.get("score_credit", 0.0)),
                evidence_text=ev.get("evidence_text", ""),
                page_number=ev.get("page_number"),
                similarity=ev.get("similarity"),
            )
            for ev in computed["evidence_items"]
        ])
        JobApplication.objects.get_or_create(
            organization=job.organization,
            job=job,
            candidate=candidate,
            defaults={"status": Candidate.STATUS_NEW, "updated_by": user},
        )
    return mr


def run_resume_pipeline(processing_job_id: str, target_job_id: Optional[str] = None):
    """Execute the full 10-stage processing pipeline for a Resume."""
    t0 = time.monotonic()
    pjob = ProcessingJob.objects.select_related("resume", "organization", "created_by").get(id=processing_job_id)
    if pjob.status == ProcessingJob.STATUS_CANCELLED:
        return

    resume = pjob.resume
    pjob.started_at = timezone.now()
    pjob.save(update_fields=["started_at"])
    resume.processing_status = Resume.STATUS_PROCESSING
    resume.error_message = ""
    resume.save(update_fields=["processing_status", "error_message", "updated_at"])

    try:
        # Stage 1: Uploading / reading document
        pjob.record_stage(1, "Document uploaded & queued")
        pdf_bytes = read_private_pdf(resume.storage_key, resume.storage_backend)

        # Stage 2: Validating PDF
        pjob.record_stage(2, "Validating PDF integrity & signature")
        val_info = validate_pdf_bytes(pdf_bytes, max_size_mb=resume.organization.max_upload_size_mb or 10)
        resume.page_count = val_info["page_count"]
        resume.save(update_fields=["page_count"])

        # Stage 3 & 4: Extracting text + OCR when required
        pjob.record_stage(3, "Extracting layout-aware text (PyMuPDF / pdfplumber)")
        extraction = extract_pdf_content(pdf_bytes)
        if extraction["used_ocr"]:
            pjob.record_stage(4, "Performing OCR on scanned pages (Tesseract)")
        else:
            pjob.record_stage(4, "Text layer verified (OCR not required)")

        # Stage 5: Identifying resume sections
        pjob.record_stage(5, "Identifying resume sections")
        parsed = parse_resume(extraction["cleaned_text"], pages=extraction["pages"])

        # Stage 6: Extracting structured information (Hybrid Deterministic + Gemini 2.5 Flash)
        pjob.record_stage(6, "Extracting structured candidate profile")
        active_mode = "local"
        if is_gemini_enabled():
            gemini_data = extract_resume_with_gemini(
                extraction["cleaned_text"],
                organization=resume.organization,
                user=pjob.created_by,
            )
            if gemini_data:
                parsed = merge_resume_extractions(parsed, gemini_data, extraction["cleaned_text"])
                active_mode = "gemini"

        # Stage 7: Identifying & verifying skills
        pjob.record_stage(7, "Identifying & normalizing skills with evidence")
        verified_skills = verify_skill_evidence(parsed.get("skills", []), extraction["cleaned_text"])
        parsed["skills"] = verified_skills

        # Stage 8: Saving candidate information atomically
        pjob.record_stage(8, "Saving candidate profile & extraction records")
        with transaction.atomic():
            resume.pages.all().delete()
            ResumePage.objects.bulk_create([
                ResumePage(
                    resume=resume,
                    page_number=p["page_number"],
                    raw_text=p["raw_text"],
                    cleaned_text=p["cleaned_text"],
                    extraction_engine=p["extraction_engine"],
                    is_scanned=p["is_scanned"],
                    ocr_confidence=p["ocr_confidence"],
                    blocks_json=p["blocks"],
                )
                for p in extraction["pages"]
            ])

            ResumeExtraction.objects.update_or_create(
                resume=resume,
                defaults={
                    "raw_text": extraction["raw_text"],
                    "cleaned_text": extraction["cleaned_text"],
                    "sections_json": parsed.get("sections", {}),
                    "structured_data": parsed,
                    "original_structured_data": parsed,
                    "quality_metrics": extraction["quality_metrics"],
                    "extraction_engine": extraction["extraction_engine"],
                    "parser_version": PARSER_VERSION,
                    "processing_mode": active_mode,
                    "low_quality_flag": extraction["low_quality_flag"],
                },
            )

            candidate, _ = Candidate.objects.update_or_create(
                resume=resume,
                defaults={
                    "organization": resume.organization,
                    "created_by": pjob.created_by,
                    "full_name": parsed.get("full_name") or "Not provided",
                    "email": parsed.get("email") or "",
                    "phone": parsed.get("phone") or "",
                    "location": parsed.get("location") or "",
                    "linkedin_url": parsed.get("linkedin_url") or "",
                    "github_url": parsed.get("github_url") or "",
                    "portfolio_url": parsed.get("portfolio_url") or "",
                    "summary": parsed.get("summary") or "",
                    "total_experience_years": float(parsed.get("total_experience_years") or 0.0),
                    "internship_experience_years": float(parsed.get("internship_experience_years") or 0.0),
                    "languages": parsed.get("languages") or [],
                    "achievements": parsed.get("achievements") or [],
                    "publications": parsed.get("publications") or [],
                },
            )

            # Refresh child records
            candidate.education.all().delete()
            CandidateEducation.objects.bulk_create([
                CandidateEducation(
                    candidate=candidate,
                    degree=e.get("degree", ""),
                    specialization=e.get("specialization", ""),
                    institution=e.get("institution", ""),
                    start_year=e.get("start_year", ""),
                    end_year=e.get("end_year", ""),
                    grade=e.get("grade", ""),
                    source_text=e.get("source_text", ""),
                    page_number=e.get("page_number"),
                    extraction_method=e.get("extraction_method", "rule"),
                    confidence=e.get("confidence", 0.8),
                )
                for e in parsed.get("education", [])
            ])

            candidate.experiences.all().delete()
            CandidateExperience.objects.bulk_create([
                CandidateExperience(
                    candidate=candidate,
                    company=e.get("company", ""),
                    title=e.get("title", ""),
                    employment_type=e.get("employment_type", "full_time"),
                    start_date=e.get("start_date", ""),
                    end_date=e.get("end_date", ""),
                    is_current=bool(e.get("is_current", False)),
                    duration_months=float(e.get("duration_months", 0.0)),
                    responsibilities=e.get("responsibilities", []),
                    technologies=e.get("technologies", []),
                    accomplishments=e.get("accomplishments", []),
                    source_text=e.get("source_text", ""),
                    page_number=e.get("page_number"),
                )
                for e in parsed.get("experiences", [])
            ])

            candidate.projects.all().delete()
            CandidateProject.objects.bulk_create([
                CandidateProject(
                    candidate=candidate,
                    name=pr.get("name", "Project"),
                    description=pr.get("description", ""),
                    technologies=pr.get("technologies", []),
                    project_url=pr.get("project_url", ""),
                    github_url=pr.get("github_url", ""),
                    source_text=pr.get("source_text", ""),
                    page_number=pr.get("page_number"),
                )
                for pr in parsed.get("projects", [])
            ])

            candidate.certifications.all().delete()
            CandidateCertification.objects.bulk_create([
                CandidateCertification(
                    candidate=candidate,
                    name=c.get("name", ""),
                    issuer=c.get("issuer", ""),
                    issue_year=c.get("issue_year", ""),
                    source_text=c.get("source_text", ""),
                    page_number=c.get("page_number"),
                )
                for c in parsed.get("certifications", [])
            ])

            candidate.skills.all().delete()
            for sk in verified_skills:
                canonical = normalize_skill_name(sk.get("name", ""))
                if not canonical:
                    continue
                tax_obj = Skill.objects.filter(name__iexact=canonical).first()
                cs = CandidateSkill.objects.create(
                    candidate=candidate,
                    skill=tax_obj,
                    name=canonical,
                    category=sk.get("category", "other"),
                    context=sk.get("context", "skills_section"),
                    is_negated=bool(sk.get("is_negated", False)),
                    extraction_method=sk.get("extraction_method", "taxonomy"),
                    confidence=float(sk.get("confidence", 0.9)),
                )
                ev_list = sk.get("evidence", [])
                if ev_list:
                    SkillEvidence.objects.bulk_create([
                        SkillEvidence(
                            candidate_skill=cs,
                            source_text=ev.get("source_text", ""),
                            matched_alias=ev.get("matched_alias", ""),
                            section=ev.get("section", ""),
                            page_number=ev.get("page_number"),
                        )
                        for ev in ev_list
                    ])

            resume.used_ocr = extraction["used_ocr"]
            resume.extraction_quality_score = extraction["quality_score"]
            resume.processing_mode = active_mode
            resume.processing_status = (
                Resume.STATUS_REVIEW_REQUIRED if extraction["low_quality_flag"] else Resume.STATUS_COMPLETED
            )
            resume.save(update_fields=[
                "used_ocr", "extraction_quality_score", "processing_mode", "processing_status", "updated_at"
            ])

        # Stage 9: Optional matching against selected job description
        job_id = target_job_id or (str(pjob.target_job_id) if pjob.target_job_id else None)
        if job_id:
            pjob.record_stage(9, "Matching candidate against selected job description")
            job = JobDescription.objects.filter(id=job_id, organization=resume.organization).first()
            if job:
                persist_matching_result(candidate, job, user=pjob.created_by)
        else:
            pjob.record_stage(9, "Ready for job description matching")

        # Stage 10: Complete
        duration_ms = int((time.monotonic() - t0) * 1000)
        pjob.duration_ms = duration_ms
        pjob.completed_at = timezone.now()
        pjob.save(update_fields=["duration_ms", "completed_at"])
        pjob.record_stage(10, "Analysis completed", status_val=ProcessingJob.STATUS_COMPLETED)

        if pjob.created_by:
            Notification.objects.create(
                organization=resume.organization,
                user=pjob.created_by,
                title="Resume processed",
                message=f"'{resume.original_filename}' was analyzed ({len(verified_skills)} skills extracted).",
                notification_type="warning" if extraction["low_quality_flag"] else "success",
                link=f"/candidates/{candidate.id}",
            )
        ActivityLog.objects.create(
            organization=resume.organization,
            user=pjob.created_by,
            action="resume_processed",
            entity_type="candidate",
            entity_id=str(candidate.id),
            summary=f"Processed resume ({resume.original_filename}) in {duration_ms} ms.",
        )

    except PDFValidationError as exc:
        _fail_job(pjob, resume, str(exc), t0)
    except Exception as exc:
        logger.exception("Resume pipeline error for resume %s", resume.id)
        _fail_job(pjob, resume, f"Processing failed: {type(exc).__name__}", t0)


def _fail_job(pjob: ProcessingJob, resume: Resume, error_msg: str, start_monotonic: float):
    duration_ms = int((time.monotonic() - start_monotonic) * 1000)
    resume.processing_status = Resume.STATUS_FAILED
    resume.error_message = error_msg[:1000]
    resume.save(update_fields=["processing_status", "error_message", "updated_at"])
    pjob.error_message = error_msg[:1000]
    pjob.duration_ms = duration_ms
    pjob.completed_at = timezone.now()
    pjob.save(update_fields=["error_message", "duration_ms", "completed_at"])
    pjob.record_stage(pjob.stage_number, error_msg[:120], status_val=ProcessingJob.STATUS_FAILED)
    if pjob.created_by:
        Notification.objects.create(
            organization=resume.organization,
            user=pjob.created_by,
            title="Resume processing failed",
            message=f"'{resume.original_filename}': {error_msg[:180]}",
            notification_type="error",
            link="/upload",
        )
