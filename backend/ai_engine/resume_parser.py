"""Hybrid deterministic resume parser with Pydantic schemas and evidence tracking."""
import re
from typing import Dict, List, Optional
from pydantic import BaseModel, Field

from .experience_calculator import DATE_RANGE_RE, calculate_experience_totals
from .skill_extractor import extract_skills

PARSER_VERSION = "1.0.0"

EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
PHONE_RE = re.compile(r"(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{2,4}\)?[-.\s]?)?\d{3,4}[-.\s]?\d{4}\b")
LINKEDIN_RE = re.compile(r"(?:https?://)?(?:www\.)?linkedin\.com/in/[A-Za-z0-9_.-]+/?", re.IGNORECASE)
GITHUB_RE = re.compile(r"(?:https?://)?(?:www\.)?github\.com/[A-Za-z0-9_.-]+/?", re.IGNORECASE)
URL_RE = re.compile(r"https?://[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?:/[^\s,)]*)?", re.IGNORECASE)
DEGREE_RE = re.compile(
    r"\b(B\.?Tech|B\.?E\.?|B\.?Sc|Bachelor(?:'s)?|M\.?Tech|M\.?E\.?|M\.?Sc|Master(?:'s)?|MBA|MCA|BCA|Ph\.?D\.?|Doctorate|Diploma)\b",
    re.IGNORECASE,
)
GRADE_RE = re.compile(r"\b(?:CGPA|GPA|Percentage)\s*[:\-]?\s*(\d{1,2}(?:\.\d{1,2})?\s*(?:/\s*\d{1,2}|%)?)\b", re.IGNORECASE)
YEAR_RE = re.compile(r"\b((?:19|20)\d{2})\b")

SECTION_HEADERS = {
    "summary": "summary",
    "professional summary": "summary",
    "objective": "summary",
    "career objective": "summary",
    "profile": "summary",
    "about me": "summary",
    "skills": "skills",
    "technical skills": "skills",
    "core competencies": "skills",
    "technologies": "skills",
    "skills & tools": "skills",
    "tools & technologies": "skills",
    "experience": "experience",
    "work experience": "experience",
    "professional experience": "experience",
    "employment": "experience",
    "employment history": "experience",
    "internships": "internships",
    "internship": "internships",
    "projects": "projects",
    "personal projects": "projects",
    "academic projects": "projects",
    "key projects": "projects",
    "education": "education",
    "academic background": "education",
    "qualifications": "education",
    "certifications": "certifications",
    "licenses & certifications": "certifications",
    "certificates": "certifications",
    "achievements": "achievements",
    "awards": "achievements",
    "honors": "achievements",
    "publications": "publications",
    "languages": "languages",
    "training": "certifications",
}


class ParsedResumeSchema(BaseModel):
    full_name: str = "Not provided"
    email: str = ""
    phone: str = ""
    location: str = ""
    linkedin_url: str = ""
    github_url: str = ""
    portfolio_url: str = ""
    summary: str = ""
    education: List[Dict] = Field(default_factory=list)
    experiences: List[Dict] = Field(default_factory=list)
    projects: List[Dict] = Field(default_factory=list)
    certifications: List[Dict] = Field(default_factory=list)
    skills: List[Dict] = Field(default_factory=list)
    negated_skills: List[Dict] = Field(default_factory=list)
    learning_skills: List[Dict] = Field(default_factory=list)
    languages: List[str] = Field(default_factory=list)
    achievements: List[str] = Field(default_factory=list)
    publications: List[str] = Field(default_factory=list)
    total_experience_years: float = 0.0
    internship_experience_years: float = 0.0
    sections: Dict[str, str] = Field(default_factory=dict)
    parser_version: str = PARSER_VERSION


def split_sections(text: str) -> Dict[str, str]:
    sections: Dict[str, List[str]] = {"header": []}
    current = "header"
    for line in text.split("\n"):
        stripped = line.strip()
        if not stripped:
            continue
        key_candidate = re.sub(r"[:\-–—_]+$", "", stripped).strip().lower()
        if key_candidate in SECTION_HEADERS and len(stripped) <= 45:
            current = SECTION_HEADERS[key_candidate]
            sections.setdefault(current, [])
            continue
        sections.setdefault(current, []).append(stripped)
    return {k: "\n".join(v).strip() for k, v in sections.items() if v}


def _extract_name(header_text: str, email: str) -> str:
    lines = [l.strip() for l in header_text.split("\n") if l.strip()]
    for line in lines[:5]:
        if EMAIL_RE.search(line) or PHONE_RE.search(line) or "http" in line.lower() or "linkedin" in line.lower():
            continue
        if "|" in line and len(line) > 40:
            line = line.split("|")[0].strip()
        words = line.split()
        if 1 <= len(words) <= 4 and all(re.match(r"^[A-Za-z.'-]+$", w) for w in words):
            low = line.lower()
            if low not in ("resume", "curriculum vitae", "cv", "profile") and low not in SECTION_HEADERS:
                return line.title() if line.isupper() else line
    if email:
        local = email.split("@")[0].replace(".", " ").replace("_", " ").replace("-", " ")
        if len(local) > 2:
            return local.title()
    return "Not provided"


def _extract_location(header_text: str) -> str:
    loc_re = re.compile(
        r"\b([A-Z][a-zA-Z\s]{1,25},\s*(?:[A-Z]{2}|India|USA|United States|UK|United Kingdom|Canada|Germany|Singapore|Remote|Maharashtra|Karnataka|California|Texas|New York|Delhi|Gujarat|Tamil Nadu|Telangana))\b"
    )
    m = loc_re.search(header_text)
    return m.group(1).strip() if m else ""


def _parse_education(edu_text: str) -> List[Dict]:
    if not edu_text:
        return []
    entries: List[Dict] = []
    lines = [l.strip() for l in edu_text.split("\n") if l.strip()]
    current: Optional[Dict] = None

    for line in lines:
        deg_match = DEGREE_RE.search(line)
        years = YEAR_RE.findall(line)
        grade_match = GRADE_RE.search(line)

        if deg_match:
            if current:
                entries.append(current)
            spec = ""
            spec_m = re.search(r"\bin\s+([A-Za-z\s&,/]+?)(?:\s*[-|,|•]|\s+(?:19|20)\d{2}|$)", line, re.IGNORECASE)
            if spec_m:
                spec = spec_m.group(1).strip()
            current = {
                "degree": deg_match.group(0).strip(),
                "specialization": spec[:200],
                "institution": "",
                "start_year": years[0] if len(years) >= 2 else "",
                "end_year": years[-1] if years else "",
                "grade": grade_match.group(1).strip() if grade_match else "",
                "source_text": line[:350],
                "page_number": 1,
                "extraction_method": "rule",
                "confidence": 0.85,
            }
        elif current:
            if not current["institution"] and any(
                kw in line.lower() for kw in ("university", "institute", "college", "school", "academy", "iit", "nit", "mit")
            ):
                current["institution"] = re.sub(r"\b(19|20)\d{2}\b.*$", "", line).strip(" -|,")[:200]
            if not current["end_year"] and years:
                current["start_year"] = years[0] if len(years) >= 2 else current["start_year"]
                current["end_year"] = years[-1]
            if not current["grade"] and grade_match:
                current["grade"] = grade_match.group(1).strip()
        elif any(kw in line.lower() for kw in ("university", "institute", "college")):
            entries.append({
                "degree": "",
                "specialization": "",
                "institution": line[:200],
                "start_year": years[0] if len(years) >= 2 else "",
                "end_year": years[-1] if years else "",
                "grade": grade_match.group(1).strip() if grade_match else "",
                "source_text": line[:350],
                "page_number": 1,
                "extraction_method": "rule",
                "confidence": 0.65,
            })

    if current:
        entries.append(current)
    return entries


def _parse_experiences(exp_text: str, default_type: str = "full_time") -> List[Dict]:
    if not exp_text:
        return []
    entries: List[Dict] = []
    lines = [l.strip() for l in exp_text.split("\n") if l.strip()]
    current: Optional[Dict] = None

    for line in lines:
        date_m = DATE_RANGE_RE.search(line)
        is_bullet = line.startswith(("•", "-", "*", "–"))

        if date_m and not is_bullet:
            if current:
                entries.append(current)
            start_s = date_m.group("start").strip()
            end_s = date_m.group("end").strip()
            title_part = line[:date_m.start()].strip(" |-–—,•")
            emp_type = default_type
            if re.search(r"\bintern(ship)?\b", title_part, re.IGNORECASE):
                emp_type = "internship"
            elif re.search(r"\bcontract(or)?|freelance\b", title_part, re.IGNORECASE):
                emp_type = "contract"

            title = title_part
            company = ""
            if " | " in title_part:
                p0, p1 = title_part.split(" | ", 1)
                title, company = p0.strip(), p1.strip()
            elif " - " in title_part:
                p0, p1 = title_part.split(" - ", 1)
                title, company = p0.strip(), p1.strip()
            elif " at " in title_part.lower():
                idx = title_part.lower().find(" at ")
                title, company = title_part[:idx].strip(), title_part[idx + 4:].strip()

            current = {
                "company": company[:200],
                "title": title[:200],
                "employment_type": emp_type,
                "start_date": start_s,
                "end_date": end_s,
                "is_current": end_s.lower() in ("present", "current", "now", "ongoing", "till date"),
                "duration_months": 0.0,
                "responsibilities": [],
                "technologies": [],
                "accomplishments": [],
                "source_text": line[:350],
                "page_number": 1,
                "extraction_method": "rule",
                "confidence": 0.85,
            }
        elif current:
            clean_line = line.lstrip("•-*– ").strip()
            if not clean_line:
                continue
            if not current["company"] and len(clean_line) < 70 and not is_bullet and len(current["responsibilities"]) == 0:
                current["company"] = clean_line
            else:
                current["responsibilities"].append(clean_line[:350])
                if re.search(r"\b\d+\s*(%|x|\+|ms|hours?|days?|users?|requests?)\b", clean_line, re.IGNORECASE):
                    current["accomplishments"].append(clean_line[:350])
            skills_in_line = extract_skills(clean_line)["skills"]
            for s in skills_in_line:
                if s["name"] not in current["technologies"]:
                    current["technologies"].append(s["name"])

    if current:
        entries.append(current)
    return entries


def _parse_projects(proj_text: str) -> List[Dict]:
    if not proj_text:
        return []
    projects: List[Dict] = []
    lines = [l.strip() for l in proj_text.split("\n") if l.strip()]
    current: Optional[Dict] = None

    for line in lines:
        is_bullet = line.startswith(("•", "-", "*", "–"))
        gh_m = GITHUB_RE.search(line)
        url_m = URL_RE.search(line)

        if not is_bullet and len(line) < 110 and (
            current is None or ("|" in line or "—" in line or " - " in line or not line.endswith("."))
        ):
            if current and (current["description"] or current["technologies"]):
                projects.append(current)
                current = None
            if current is None:
                name_part = re.split(r"\s*[\|—]\s*", line)[0].strip()
                current = {
                    "name": name_part[:200],
                    "description": "",
                    "technologies": [s["name"] for s in extract_skills(line)["skills"]],
                    "project_url": url_m.group(0) if url_m and not gh_m else "",
                    "github_url": gh_m.group(0) if gh_m else "",
                    "source_text": line[:350],
                    "page_number": 1,
                }
                continue

        if current:
            clean_line = line.lstrip("•-*– ").strip()
            current["description"] = (current["description"] + " " + clean_line).strip()[:1200]
            if gh_m and not current["github_url"]:
                current["github_url"] = gh_m.group(0)
            if url_m and not gh_m and not current["project_url"]:
                current["project_url"] = url_m.group(0)
            for s in extract_skills(clean_line)["skills"]:
                if s["name"] not in current["technologies"]:
                    current["technologies"].append(s["name"])

    if current:
        projects.append(current)
    return projects


def _parse_certifications(cert_text: str) -> List[Dict]:
    if not cert_text:
        return []
    certs = []
    for line in cert_text.split("\n"):
        clean = line.lstrip("•-*– ").strip()
        if len(clean) < 4:
            continue
        yr = YEAR_RE.findall(clean)
        issuer = ""
        name = clean
        if " - " in clean:
            parts = clean.split(" - ", 1)
            name, issuer = parts[0].strip(), parts[1].strip()
        elif " | " in clean:
            parts = clean.split(" | ", 1)
            name, issuer = parts[0].strip(), parts[1].strip()
        certs.append({
            "name": name[:250],
            "issuer": issuer[:200],
            "issue_year": yr[-1] if yr else "",
            "source_text": clean[:300],
            "page_number": 1,
        })
    return certs


def parse_resume(cleaned_text: str, pages: Optional[List[Dict]] = None) -> Dict:
    """Parse cleaned resume text into validated structured JSON with evidence references."""
    if not cleaned_text or not cleaned_text.strip():
        return ParsedResumeSchema().model_dump()

    sections = split_sections(cleaned_text)
    header = sections.get("header", cleaned_text[:600])

    email_m = EMAIL_RE.search(cleaned_text)
    email = email_m.group(0).lower() if email_m else ""
    phone_m = PHONE_RE.search(header) or PHONE_RE.search(cleaned_text[:800])
    phone = phone_m.group(0).strip() if phone_m else ""
    linkedin_m = LINKEDIN_RE.search(cleaned_text)
    linkedin = linkedin_m.group(0) if linkedin_m else ""
    github_m = GITHUB_RE.search(cleaned_text)
    github = github_m.group(0) if github_m else ""

    portfolio = ""
    for url in URL_RE.findall(header):
        if "linkedin.com" not in url.lower() and "github.com" not in url.lower():
            portfolio = url
            break

    full_name = _extract_name(header, email)
    location = _extract_location(header)
    summary = sections.get("summary", "")[:1000]

    education = _parse_education(sections.get("education", ""))
    experiences = _parse_experiences(sections.get("experience", ""), default_type="full_time")
    internships = _parse_experiences(sections.get("internships", ""), default_type="internship")
    all_experiences = experiences + internships
    totals = calculate_experience_totals(all_experiences)

    projects = _parse_projects(sections.get("projects", ""))
    certifications = _parse_certifications(sections.get("certifications", ""))
    skill_data = extract_skills(cleaned_text, pages=pages)

    languages = [
        l.strip() for l in re.split(r"[,|;\n•]+", sections.get("languages", "")) if 2 <= len(l.strip()) <= 30
    ]
    achievements = [
        l.lstrip("•-*– ").strip() for l in sections.get("achievements", "").split("\n") if len(l.strip()) > 6
    ][:15]
    publications = [
        l.lstrip("•-*– ").strip() for l in sections.get("publications", "").split("\n") if len(l.strip()) > 10
    ][:15]

    parsed = ParsedResumeSchema(
        full_name=full_name,
        email=email,
        phone=phone,
        location=location,
        linkedin_url=linkedin,
        github_url=github,
        portfolio_url=portfolio,
        summary=summary,
        education=education,
        experiences=all_experiences,
        projects=projects,
        certifications=certifications,
        skills=skill_data["skills"],
        negated_skills=skill_data["negated_skills"],
        learning_skills=skill_data["learning_skills"],
        languages=languages,
        achievements=achievements,
        publications=publications,
        total_experience_years=totals["full_time_years"],
        internship_experience_years=totals["internship_years"],
        sections=sections,
    )
    return parsed.model_dump()
