"""Job description requirement extraction engine supporting mandatory/preferred phrasing, OR-alternatives, and fresher detection."""
import re
from typing import Dict, List

from .skill_extractor import extract_skills

FRESHER_RE = re.compile(
    r"\b(freshers?\s+(?:can|may|are\s+welcome\s+to)\s+apply|entry[\s-]level|no\s+prior\s+experience\s+required|"
    r"0\s*[-–—to]+\s*\d+\s*years?)\b",
    re.IGNORECASE,
)

MIN_EXP_RE = re.compile(
    r"(?:minimum|at\s+least|min\.?)\s*(\d+(?:\.\d+)?)\s*\+?\s*years?(?:\s+of\s+(?:relevant\s+)?experience)?|"
    r"(\d+(?:\.\d+)?)\s*\+\s*years?(?:\s+of\s+(?:relevant\s+)?experience)?|"
    r"(\d+(?:\.\d+)?)\s*[-–—]\s*\d+(?:\.\d+)?\s*years?(?:\s+of\s+(?:relevant\s+)?experience)?",
    re.IGNORECASE,
)

INLINE_PREFERRED_RE = re.compile(
    r"\b(is\s+a\s+plus|are\s+a\s+plus|nice\s+to\s+have|preferred|good\s+to\s+have|bonus|optional|advantage)\b",
    re.IGNORECASE,
)

OR_SKILL_RE = re.compile(r"\b([A-Za-z0-9+#./-]+)\s+or\s+([A-Za-z0-9+#./-]+)\b", re.IGNORECASE)

DEGREE_RE = re.compile(
    r"\b(B\.?Tech|B\.?E\.?|B\.?Sc|Bachelor(?:'s)?(?:\s+degree)?|M\.?Tech|M\.?Sc|Master(?:'s)?(?:\s+degree)?|MBA|MCA|Ph\.?D\.?|Doctorate)\b(?:\s+in\s+[A-Za-z\s,&/]{2,45})?",
    re.IGNORECASE,
)

CERT_KEYWORDS = (
    "aws certified", "azure certified", "google cloud certified", "gcp certified",
    "pmp", "cka", "ckad", "scrum master", "csm", "cissp", "comptia",
    "tensorflow developer", "oracle certified", "salesforce certified",
)


def _extract_or_groups(text: str) -> List[List[str]]:
    groups: List[List[str]] = []
    seen = set()
    for m in OR_SKILL_RE.finditer(text):
        left_skills = [s["name"] for s in extract_skills(m.group(1))["skills"]]
        right_skills = [s["name"] for s in extract_skills(m.group(2))["skills"]]
        if left_skills and right_skills and left_skills[0] != right_skills[0]:
            pair = sorted([left_skills[0], right_skills[0]])
            key = tuple(pair)
            if key not in seen:
                seen.add(key)
                groups.append(pair)
    return groups


def parse_job_description(text: str) -> Dict:
    """Deterministically extract required/preferred skills, OR-groups, responsibilities, experience, education & certs."""
    if not text or not text.strip():
        return {
            "required_skills": [],
            "preferred_skills": [],
            "responsibilities": [],
            "min_experience_years": 0.0,
            "accepts_freshers": False,
            "required_education": [],
            "required_certifications": [],
            "skill_alternatives": [],
        }

    lines = [l.strip() for l in text.split("\n") if l.strip()]
    req_lines: List[str] = []
    pref_lines: List[str] = []
    resp_lines: List[str] = []
    current_bucket = "required"

    for line in lines:
        low = line.lower().rstrip(":")
        if len(low) < 55 and not any(ch in low for ch in (".", ",")):
            if any(k in low for k in ("preferred", "nice to have", "bonus", "good to have", "plus", "optional")):
                current_bucket = "preferred"
                continue
            if any(k in low for k in ("responsibilit", "what you'll do", "what you will do", "key duties", "role overview")):
                current_bucket = "responsibilities"
                continue
            if any(k in low for k in ("requirement", "required", "must have", "qualifications", "skills")):
                current_bucket = "required"
                continue

        cleaned = line.lstrip("•-*– ").strip()
        if not cleaned:
            continue

        # Handle inline preferred sentences (e.g., "Knowledge of Docker is a plus.")
        if current_bucket == "required" and INLINE_PREFERRED_RE.search(cleaned):
            pref_lines.append(cleaned)
        elif current_bucket == "preferred":
            pref_lines.append(cleaned)
        elif current_bucket == "responsibilities":
            resp_lines.append(cleaned)
        else:
            req_lines.append(cleaned)

    # Split inline sentences that mix mandatory and preferred phrases
    expanded_req: List[str] = []
    for line in req_lines:
        for sent in re.split(r"(?<=[.!?])\s+", line):
            if INLINE_PREFERRED_RE.search(sent):
                pref_lines.append(sent)
            else:
                expanded_req.append(sent)

    req_text = "\n".join(expanded_req) if expanded_req else ""
    pref_text = "\n".join(pref_lines)

    req_skill_names = [s["name"] for s in extract_skills(req_text)["skills"]]
    pref_skill_names = [
        s["name"] for s in extract_skills(pref_text)["skills"] if s["name"] not in req_skill_names
    ]

    # Detect fresher / 0-N years phrasing
    accepts_freshers = bool(FRESHER_RE.search(text))
    min_exp = 0.0
    if not accepts_freshers:
        exp_matches = MIN_EXP_RE.findall(req_text) or MIN_EXP_RE.findall(text)
        if exp_matches:
            vals = [float(a or b or c) for a, b, c in exp_matches if (a or b or c)]
            if vals:
                min_exp = min(vals)

    # Education
    edu_set: List[str] = []
    for m in DEGREE_RE.finditer(text):
        val = m.group(0).strip()
        if val.lower() not in [e.lower() for e in edu_set]:
            edu_set.append(val)

    # Certifications
    cert_list: List[str] = []
    low_full = text.lower()
    for kw in CERT_KEYWORDS:
        if kw in low_full:
            cert_list.append(kw.title())

    # OR-alternatives (e.g., "TensorFlow or PyTorch")
    or_groups = _extract_or_groups(req_text)
    or_flat = {s for grp in or_groups for s in grp}

    required_items = []
    added_or = set()
    for s in req_skill_names:
        if s in or_flat:
            matching_grp = next((g for g in or_groups if s in g), None)
            if matching_grp:
                gkey = tuple(matching_grp)
                if gkey not in added_or:
                    added_or.add(gkey)
                    required_items.append({"name": matching_grp[0], "weight": 1.0, "alternatives": matching_grp[1:]})
                continue
        required_items.append({"name": s, "weight": 1.0})

    return {
        "required_skills": required_items,
        "preferred_skills": [{"name": s, "weight": 1.0} for s in pref_skill_names],
        "responsibilities": [r[:300] for r in resp_lines[:15]],
        "min_experience_years": min_exp,
        "accepts_freshers": accepts_freshers,
        "required_education": edu_set[:5],
        "required_certifications": cert_list[:10],
        "skill_alternatives": or_groups,
    }
