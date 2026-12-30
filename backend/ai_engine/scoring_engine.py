"""Deterministic, explainable hybrid candidate matching engine.

Never uses protected attributes (name, gender, age, photo, address, religion, caste,
marital status, disability, nationality) or university prestige in scoring.
"""
from typing import Dict, List, Optional

from .semantic_matcher import match_responsibilities
from .skill_normalizer import find_related_skill, normalize_skill_name

ENGINE_VERSION = "1.0.0"

DEFAULT_WEIGHTS = {
    "required_skills": 45.0,
    "preferred_skills": 15.0,
    "experience": 15.0,
    "projects_responsibilities": 15.0,
    "education_certifications": 10.0,
}

DEGREE_RANK = {
    "diploma": 1,
    "bca": 2,
    "b.sc": 2,
    "bsc": 2,
    "b.tech": 2,
    "btech": 2,
    "b.e": 2,
    "bachelor": 2,
    "bachelor's": 2,
    "mca": 3,
    "m.sc": 3,
    "msc": 3,
    "m.tech": 3,
    "mtech": 3,
    "m.e": 3,
    "mba": 3,
    "master": 3,
    "master's": 3,
    "ph.d": 4,
    "phd": 4,
    "doctorate": 4,
}


def get_score_label(score: Optional[float]) -> str:
    if score is None:
        return "Requires manual review"
    if score >= 90:
        return "Very high documented alignment"
    if score >= 75:
        return "High documented alignment"
    if score >= 60:
        return "Moderate documented alignment"
    if score >= 40:
        return "Limited documented alignment"
    return "Low documented alignment"


def _normalize_skill_items(raw_items: List) -> List[Dict]:
    items = []
    seen = set()
    for item in raw_items or []:
        if isinstance(item, str):
            name = normalize_skill_name(item)
            weight = 1.0
            alternatives: List[str] = []
        elif isinstance(item, dict):
            name = normalize_skill_name(item.get("name", ""))
            weight = max(0.1, float(item.get("weight", 1.0) or 1.0))
            alternatives = [normalize_skill_name(a) for a in (item.get("alternatives") or []) if a]
        else:
            continue
        if name and name.lower() not in seen:
            seen.add(name.lower())
            items.append({"name": name, "weight": weight, "alternatives": alternatives})
    return items


def _degree_level(text: str) -> int:
    low = (text or "").lower().strip()
    for token, rank in DEGREE_RANK.items():
        if token in low:
            return rank
    return 0


def compute_match(
    candidate_data: Dict,
    job_data: Dict,
    weights: Optional[Dict[str, float]] = None,
    low_quality_extraction: bool = False,
) -> Dict:
    """Calculate deterministic transparent match result between structured candidate and job version."""
    base_weights = dict(DEFAULT_WEIGHTS)
    if weights:
        for k, v in weights.items():
            if k in base_weights:
                base_weights[k] = max(0.0, float(v))

    # Candidate positive skills (exclude negated)
    cand_skills_list = candidate_data.get("skills", [])
    cand_skill_map: Dict[str, Dict] = {}
    for s in cand_skills_list:
        if isinstance(s, dict):
            if s.get("is_negated"):
                continue
            cname = normalize_skill_name(s.get("name", ""))
            if cname:
                cand_skill_map[cname.lower()] = s
        elif isinstance(s, str):
            cname = normalize_skill_name(s)
            if cname:
                cand_skill_map[cname.lower()] = {"name": cname, "evidence": []}

    cand_skill_names = [v.get("name", k) for k, v in cand_skill_map.items()]

    # Category 1: Required Technical Skills
    req_skills = _normalize_skill_items(job_data.get("required_skills", []))
    matched_req, missing_req, related_to_verify, evidence_items = [], [], [], []
    req_score: Optional[float] = None
    if req_skills:
        total_w = sum(i["weight"] for i in req_skills)
        matched_w = 0.0
        for item in req_skills:
            sname = item["name"]
            alts = item.get("alternatives", [])
            matched_name = None
            if sname.lower() in cand_skill_map:
                matched_name = sname
            else:
                for alt in alts:
                    if alt.lower() in cand_skill_map:
                        matched_name = alt
                        break
            req_label = f"{sname} or {' or '.join(alts)}" if alts else sname
            if matched_name:
                matched_w += item["weight"]
                ev_list = cand_skill_map[matched_name.lower()].get("evidence", [])
                ev_text = ev_list[0].get("source_text", "") if ev_list else ""
                ev_page = ev_list[0].get("page_number", 1) if ev_list else None
                matched_req.append({"name": matched_name, "requirement": req_label, "weight": item["weight"], "evidence": ev_text, "page_number": ev_page})
                evidence_items.append({
                    "category": "required_skills",
                    "requirement": req_label,
                    "status": "matched",
                    "score_credit": 100.0,
                    "evidence_text": ev_text,
                    "page_number": ev_page,
                })
            else:
                rel = find_related_skill(sname, cand_skill_names)
                if rel:
                    related_to_verify.append({"required": req_label, "related_found": rel})
                    evidence_items.append({
                        "category": "required_skills",
                        "requirement": req_label,
                        "status": "related",
                        "score_credit": 0.0,
                        "evidence_text": f"Related skill documented: {rel} (requires recruiter verification)",
                        "page_number": None,
                    })
                else:
                    evidence_items.append({
                        "category": "required_skills",
                        "requirement": req_label,
                        "status": "missing",
                        "score_credit": 0.0,
                        "evidence_text": "",
                        "page_number": None,
                    })
                missing_req.append({"name": req_label, "weight": item["weight"]})
        req_score = round((100.0 * matched_w / total_w), 2) if total_w > 0 else 0.0

    # Category 2: Preferred Skills
    pref_skills = _normalize_skill_items(job_data.get("preferred_skills", []))
    matched_pref, missing_pref = [], []
    pref_score: Optional[float] = None
    if pref_skills:
        total_w = sum(i["weight"] for i in pref_skills)
        matched_w = 0.0
        for item in pref_skills:
            sname = item["name"]
            if sname.lower() in cand_skill_map:
                matched_w += item["weight"]
                ev_list = cand_skill_map[sname.lower()].get("evidence", [])
                ev_text = ev_list[0].get("source_text", "") if ev_list else ""
                ev_page = ev_list[0].get("page_number", 1) if ev_list else None
                matched_pref.append({"name": sname, "weight": item["weight"], "evidence": ev_text, "page_number": ev_page})
                evidence_items.append({
                    "category": "preferred_skills",
                    "requirement": sname,
                    "status": "matched",
                    "score_credit": 100.0,
                    "evidence_text": ev_text,
                    "page_number": ev_page,
                })
            else:
                missing_pref.append({"name": sname, "weight": item["weight"]})
                evidence_items.append({
                    "category": "preferred_skills",
                    "requirement": sname,
                    "status": "missing",
                    "score_credit": 0.0,
                    "evidence_text": "",
                    "page_number": None,
                })
        pref_score = round((100.0 * matched_w / total_w), 2) if total_w > 0 else 0.0

    # Category 3: Relevant Experience (omit if min_experience == 0)
    min_exp = float(job_data.get("min_experience_years", 0.0) or 0.0)
    cand_exp = float(candidate_data.get("total_experience_years", 0.0) or 0.0)
    exp_score: Optional[float] = None
    if min_exp > 0:
        exp_score = round(100.0 * min(cand_exp / min_exp, 1.0), 2)
        evidence_items.append({
            "category": "experience",
            "requirement": f"Minimum {min_exp:g} years relevant experience",
            "status": "matched" if cand_exp >= min_exp else ("partial" if cand_exp > 0 else "missing"),
            "score_credit": exp_score,
            "evidence_text": f"Documented non-overlapping full-time experience: {cand_exp:g} years",
            "page_number": None,
        })

    # Category 4: Projects & Responsibilities (semantic similarity with PII redaction)
    responsibilities = [r for r in (job_data.get("responsibilities") or []) if str(r).strip()]
    proj_score: Optional[float] = None
    embedding_model_used = "none"
    if responsibilities:
        snippets = []
        for proj in candidate_data.get("projects", []):
            txt = f"{proj.get('name', '')}: {proj.get('description', '')}".strip()
            if txt:
                snippets.append({"text": txt, "page_number": proj.get("page_number", 1)})
        for exp in candidate_data.get("experiences", []):
            for r in exp.get("responsibilities", []):
                if r:
                    snippets.append({"text": str(r), "page_number": exp.get("page_number", 1)})
        proj_score, resp_details, embedding_model_used = match_responsibilities(
            responsibilities, snippets, candidate_name=candidate_data.get("full_name", "")
        )
        for d in resp_details:
            evidence_items.append({"category": "projects_responsibilities", **d})

    # Category 5: Education & Certifications (never uses university prestige)
    req_edu = [e for e in (job_data.get("required_education") or []) if str(e).strip()]
    req_certs = [c for c in (job_data.get("required_certifications") or []) if str(c).strip()]
    edu_cert_score: Optional[float] = None
    unverified_requirements: List[str] = []

    if req_edu or req_certs:
        checks = []
        cand_edu_list = candidate_data.get("education", [])
        cand_max_rank = max([_degree_level(e.get("degree", "")) for e in cand_edu_list] or [0])

        for edu_req in req_edu:
            req_rank = _degree_level(edu_req)
            if not cand_edu_list:
                checks.append(0.0)
                unverified_requirements.append(f"Education requirement not documented: {edu_req}")
                evidence_items.append({
                    "category": "education_certifications",
                    "requirement": edu_req,
                    "status": "unverified",
                    "score_credit": 0.0,
                    "evidence_text": "No education section documented in resume",
                    "page_number": None,
                })
            elif req_rank > 0 and cand_max_rank >= req_rank:
                checks.append(100.0)
                best_edu = next((e for e in cand_edu_list if _degree_level(e.get("degree", "")) >= req_rank), cand_edu_list[0])
                evidence_items.append({
                    "category": "education_certifications",
                    "requirement": edu_req,
                    "status": "matched",
                    "score_credit": 100.0,
                    "evidence_text": f"{best_edu.get('degree', '')} {best_edu.get('specialization', '')}".strip(),
                    "page_number": best_edu.get("page_number", 1),
                })
            elif any(w in " ".join(e.get("degree", "") + " " + e.get("specialization", "") for e in cand_edu_list).lower() for w in edu_req.lower().split() if len(w) > 3):
                checks.append(60.0)
                evidence_items.append({
                    "category": "education_certifications",
                    "requirement": edu_req,
                    "status": "partial",
                    "score_credit": 60.0,
                    "evidence_text": cand_edu_list[0].get("source_text", ""),
                    "page_number": cand_edu_list[0].get("page_number", 1),
                })
            else:
                checks.append(0.0)
                evidence_items.append({
                    "category": "education_certifications",
                    "requirement": edu_req,
                    "status": "missing",
                    "score_credit": 0.0,
                    "evidence_text": "",
                    "page_number": None,
                })

        cand_certs_text = " ".join(c.get("name", "") for c in candidate_data.get("certifications", [])).lower()
        for cert_req in req_certs:
            if cert_req.lower() in cand_certs_text:
                checks.append(100.0)
                evidence_items.append({
                    "category": "education_certifications",
                    "requirement": cert_req,
                    "status": "matched",
                    "score_credit": 100.0,
                    "evidence_text": f"Certification documented: {cert_req}",
                    "page_number": None,
                })
            else:
                checks.append(0.0)
                evidence_items.append({
                    "category": "education_certifications",
                    "requirement": cert_req,
                    "status": "missing",
                    "score_credit": 0.0,
                    "evidence_text": "",
                    "page_number": None,
                })
        edu_cert_score = round(sum(checks) / len(checks), 2) if checks else 0.0

    # Weight redistribution across applicable categories
    category_scores = {
        "required_skills": req_score,
        "preferred_skills": pref_score,
        "experience": exp_score,
        "projects_responsibilities": proj_score,
        "education_certifications": edu_cert_score,
    }

    applicable_weight_sum = sum(
        base_weights[k] for k, s in category_scores.items() if s is not None and base_weights[k] > 0
    )

    breakdowns = []
    overall = 0.0
    for cat, raw_s in category_scores.items():
        orig_w = base_weights[cat]
        included = raw_s is not None and orig_w > 0 and applicable_weight_sum > 0
        norm_w = round((orig_w / applicable_weight_sum) * 100.0, 2) if included else 0.0
        contrib = round((raw_s * (orig_w / applicable_weight_sum)), 2) if included else 0.0
        if included:
            overall += raw_s * (orig_w / applicable_weight_sum)
        breakdowns.append({
            "category": cat,
            "raw_score": raw_s,
            "original_weight": orig_w,
            "normalized_weight": norm_w,
            "weighted_contribution": contrib,
            "included": included,
            "details": {},
        })

    # Evidence coverage indicator
    total_reqs = len(req_skills) + len(pref_skills) + (1 if min_exp > 0 else 0) + len(responsibilities) + len(req_edu) + len(req_certs)
    unverified_count = len(unverified_requirements)
    evidence_coverage = round(max(0.0, 100.0 * (1.0 - unverified_count / max(total_reqs, 1))), 2)

    final_score: Optional[float] = None
    requires_review = low_quality_extraction
    if low_quality_extraction:
        final_score = None
    elif applicable_weight_sum > 0:
        final_score = round(min(max(overall, 0.0), 100.0), 2)

    return {
        "overall_score": final_score,
        "score_label": get_score_label(final_score),
        "requires_review": requires_review,
        "evidence_coverage": evidence_coverage,
        "required_skill_score": req_score,
        "preferred_skill_score": pref_score,
        "experience_score": exp_score,
        "project_responsibility_score": proj_score,
        "education_cert_score": edu_cert_score,
        "matched_required_skills": matched_req,
        "missing_required_skills": missing_req,
        "matched_preferred_skills": matched_pref,
        "missing_preferred_skills": missing_pref,
        "related_skills_to_verify": related_to_verify,
        "unverified_requirements": unverified_requirements,
        "breakdowns": breakdowns,
        "evidence_items": evidence_items,
        "weights_used": base_weights,
        "engine_version": ENGINE_VERSION,
        "embedding_model_version": embedding_model_used,
        "explanation": {
            "summary": (
                "Insufficient reliable text extracted; manual review required before scoring."
                if low_quality_extraction
                else (
                    "Job description has no measurable requirements; add skills, experience, or responsibilities before scoring."
                    if applicable_weight_sum == 0
                    else f"Deterministic weighted match across {sum(1 for b in breakdowns if b['included'])} applicable categories. Protected personal attributes and university prestige are excluded."
                )
            ),
            "math_formula": " + ".join(
                f"({b['raw_score']:.2f} × {b['normalized_weight']:.1f}%)"
                for b in breakdowns if b["included"] and b["raw_score"] is not None
            ) + (f" = {final_score:.2f}%" if final_score is not None else ""),
            "disclaimer": "This score measures documented requirement alignment only and is not a hiring probability or automated decision.",
        },
    }
