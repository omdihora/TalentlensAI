"""Hybrid skill extraction engine with alias normalization, negation detection, and anti-false-positive guards."""
import re
from typing import Dict, List, Optional, Tuple

from .skill_normalizer import SKILL_TAXONOMY

NEGATION_RE = re.compile(
    r"\b(no\s+experience(\s+with|\s+in)?|without|not\s+familiar\s+with|never\s+used|"
    r"lack(s|ing)?(\s+experience\s+in|\s+knowledge\s+of)?|no\s+knowledge\s+of|"
    r"zero\s+experience|don'?t\s+know|do\s+not\s+know|no\s+hands-on)\b",
    re.IGNORECASE,
)

LEARNING_RE = re.compile(
    r"\b(want\s+to\s+learn|planning\s+to\s+learn|eager\s+to\s+learn|future\s+goal|"
    r"currently\s+learning|interested\s+in\s+learning|hope\s+to\s+learn)\b",
    re.IGNORECASE,
)

# Ordinary English verb contexts where "react" is NOT the React framework
REACT_VERB_RE = re.compile(
    r"\b(react(s|ed|ing)?\s+(to|with|against|positively|negatively|quickly|calmly)|"
    r"how\s+to\s+react|to\s+react)\b",
    re.IGNORECASE,
)


def _compile_token_pattern(token: str, case_sensitive: bool = False, strict_single: bool = False) -> re.Pattern:
    escaped = re.escape(token)
    # Use symbol-safe boundaries so C++, C#, .NET, Node.js, CI/CD match properly
    if strict_single and len(token) == 1:
        # Single-letter skills (C, R) must be standalone uppercase surrounded by delimiters/whitespace
        return re.compile(
            r"(?<![A-Za-z0-9_+#/])" + escaped + r"(?![A-Za-z0-9_+#/])"
        )
    if token.lower() == "go":
        # Match "Go" only in capitalized form or "Golang" to avoid English verb "go"
        return re.compile(r"(?<![A-Za-z0-9_])Go(?![A-Za-z0-9_])(?=\s*[,/|;:\)\]]|\s+(?:developer|programming|language|backend|services|apis?|micro)|$)", re.MULTILINE)
    if token.lower() == "java":
        # Prevent "JavaScript" from matching "Java"
        return re.compile(r"(?<![A-Za-z0-9_])java(?![A-Za-z0-9_])", re.IGNORECASE)
    if token.lower() == "c":
        return re.compile(r"(?<![A-Za-z0-9_+#/])C(?![A-Za-z0-9_+#/])")
    if token.lower() == "js":
        # Prevent "Node.js", "Next.js", "Express.js", "Vue.js" from matching standalone "JS"
        return re.compile(r"(?<![A-Za-z0-9_.])js(?![A-Za-z0-9_])", re.IGNORECASE)
    if token.lower() == "css":
        # Prevent "Tailwind CSS" from double-matching standalone "CSS"
        return re.compile(r"(?<!tailwind\s)(?<![A-Za-z0-9_])css(?![A-Za-z0-9_])", re.IGNORECASE)
    if token.lower() == "sql":
        # Prevent "Microsoft SQL Server" / "SQL Server" from double-matching standalone "SQL"
        return re.compile(r"(?<!microsoft\s)(?<![A-Za-z0-9_])sql(?!\s+server)(?![A-Za-z0-9_])", re.IGNORECASE)
    if token.lower() == "django":
        # Prevent "Django REST Framework" from double-matching standalone "Django"
        return re.compile(r"(?<![A-Za-z0-9_])django(?!\s+rest)(?![A-Za-z0-9_])", re.IGNORECASE)
    if token.lower() == "spring":
        return re.compile(r"(?<![A-Za-z0-9_])spring(?!\s+(?:boot|20\d\d|19\d\d|semester|term|break))(?![A-Za-z0-9_])", re.IGNORECASE)
    flags = 0 if case_sensitive else re.IGNORECASE
    return re.compile(r"(?<![A-Za-z0-9_])" + escaped + r"(?![A-Za-z0-9_])", flags)


def _build_compiled_patterns() -> List[Tuple[str, str, str, re.Pattern, bool]]:
    """Returns list of (canonical, category, alias_text, regex, verb_guard)."""
    entries: List[Tuple[str, str, str, re.Pattern, bool]] = []
    for canonical, meta in SKILL_TAXONOMY.items():
        cat = meta["category"]
        strict = bool(meta.get("strict_token", False))
        verb_guard = bool(meta.get("verb_guard", False))
        cs_aliases = {a.lower() for a in meta.get("case_sensitive_aliases", [])}

        # Canonical name
        entries.append((canonical, cat, canonical, _compile_token_pattern(canonical, case_sensitive=strict and len(canonical) == 1, strict_single=strict), verb_guard))

        # Aliases
        for alias in meta.get("aliases", []):
            if alias.lower() in cs_aliases or (len(alias) <= 2 and alias.isupper()):
                is_cs = True
            else:
                is_cs = False
            if alias.lower() == "py":
                pat = re.compile(r"(?<![A-Za-z0-9_./])py(?![A-Za-z0-9_./])")
            else:
                pat = _compile_token_pattern(alias, case_sensitive=is_cs, strict_single=(len(alias) == 1))
            entries.append((canonical, cat, alias, pat, verb_guard))
    # Sort longest alias first so "Django REST Framework" matches before "Django"
    entries.sort(key=lambda x: len(x[2]), reverse=True)
    return entries


_COMPILED_PATTERNS = _build_compiled_patterns()


def _detect_section_for_line(line: str, current_section: str) -> str:
    stripped = line.strip().lower().rstrip(":")
    if len(stripped) > 45:
        return current_section
    header_map = {
        "skills": "skills_section",
        "technical skills": "skills_section",
        "core competencies": "skills_section",
        "technologies": "skills_section",
        "tools & technologies": "skills_section",
        "experience": "experience",
        "work experience": "experience",
        "professional experience": "experience",
        "employment": "experience",
        "employment history": "experience",
        "internships": "experience",
        "internship": "experience",
        "projects": "project",
        "personal projects": "project",
        "academic projects": "project",
        "key projects": "project",
        "education": "education",
        "certifications": "education",
        "training": "education",
    }
    return header_map.get(stripped, current_section)


def _is_negated_in_context(line: str, match_start: int, match_end: int) -> bool:
    """Check if a skill occurrence is governed by a negation clause in the same sentence."""
    # Look up to 65 chars before the match, split by sentence boundaries
    prefix = line[max(0, match_start - 70):match_start]
    # Only consider text after the last sentence/contrast delimiter
    for sep in (".", ";", " but ", " however ", " although "):
        if sep in prefix.lower():
            idx = prefix.lower().rfind(sep)
            prefix = prefix[idx + len(sep):]
    return bool(NEGATION_RE.search(prefix))


def _is_learning_goal(line: str, match_start: int) -> bool:
    prefix = line[max(0, match_start - 60):match_start]
    return bool(LEARNING_RE.search(prefix))


def extract_skills(
    text: str,
    pages: Optional[List[Dict]] = None,
    include_negated: bool = False,
) -> Dict:
    """Extract normalized skills with supporting evidence, section context, and negation flags."""
    if not text:
        return {"skills": [], "negated_skills": [], "learning_skills": []}

    found: Dict[str, Dict] = {}
    negated: Dict[str, Dict] = {}
    learning: Dict[str, Dict] = {}

    if pages:
        iter_pages = [(p.get("page_number", 1), p.get("cleaned_text") or p.get("raw_text") or "") for p in pages]
    else:
        iter_pages = [(1, text)]

    current_section = "general"

    for page_num, page_text in iter_pages:
        for line in page_text.split("\n"):
            stripped = line.strip()
            if not stripped:
                continue
            new_sec = _detect_section_for_line(stripped, current_section)
            if new_sec != current_section:
                current_section = new_sec
                continue

            for canonical, category, alias, pattern, verb_guard in _COMPILED_PATTERNS:
                match = pattern.search(stripped)
                if not match:
                    continue

                # Avoid "Java" matching "JavaScript"
                if canonical == "Java":
                    after = stripped[match.end():match.end() + 6].lower()
                    if after.startswith("script"):
                        continue

                # Avoid "React" matching ordinary English verb "react"
                if verb_guard and canonical == "React" and alias.lower() == "react":
                    if REACT_VERB_RE.search(stripped):
                        continue
                    # Only accept lowercase "react" when inside skills/tech context or capitalized "React"
                    if match.group(0) == "react" and current_section not in ("skills_section", "project"):
                        continue

                # Special guard for single-letter "C" and "R" to prevent stray initials
                if canonical in ("C", "R") and alias in ("C", "R"):
                    # Avoid matching middle initials like "John C. Smith" or grades like "Grade: C"
                    after_char = stripped[match.end():match.end() + 1]
                    before_slice = stripped[max(0, match.start() - 12):match.start()].lower()
                    if after_char == "." or "grade" in before_slice or "section" in before_slice:
                        continue
                    if current_section == "general":
                        continue

                snippet = stripped[:280]
                is_neg = _is_negated_in_context(stripped, match.start(), match.end())
                is_learn = _is_learning_goal(stripped, match.start())

                if is_neg:
                    if canonical not in negated:
                        negated[canonical] = {
                            "name": canonical,
                            "category": category,
                            "matched_alias": match.group(0),
                            "evidence": snippet,
                            "page_number": page_num,
                            "section": current_section,
                            "is_negated": True,
                        }
                    continue

                if is_learn:
                    if canonical not in learning:
                        learning[canonical] = {
                            "name": canonical,
                            "category": category,
                            "matched_alias": match.group(0),
                            "evidence": snippet,
                            "page_number": page_num,
                            "section": current_section,
                        }
                    continue

                if canonical not in found:
                    found[canonical] = {
                        "name": canonical,
                        "category": category,
                        "context": current_section,
                        "is_negated": False,
                        "extraction_method": "taxonomy",
                        "confidence": 0.96 if alias.lower() == canonical.lower() else 0.91,
                        "evidence": [
                            {
                                "source_text": snippet,
                                "matched_alias": match.group(0),
                                "section": current_section,
                                "page_number": page_num,
                            }
                        ],
                    }
                else:
                    # Upgrade context priority if demonstrated in experience/project
                    priority = {"experience": 4, "project": 3, "skills_section": 2, "education": 1, "general": 0}
                    if priority.get(current_section, 0) > priority.get(found[canonical]["context"], 0):
                        found[canonical]["context"] = current_section
                    if len(found[canonical]["evidence"]) < 3:
                        if not any(e["source_text"] == snippet for e in found[canonical]["evidence"]):
                            found[canonical]["evidence"].append({
                                "source_text": snippet,
                                "matched_alias": match.group(0),
                                "section": current_section,
                                "page_number": page_num,
                            })

    # If a skill was negated AND never genuinely used in experience/projects, exclude from positive matches
    for neg_name in list(negated.keys()):
        if neg_name in found and found[neg_name]["context"] not in ("experience", "project", "skills_section"):
            del found[neg_name]

    result_skills = sorted(found.values(), key=lambda s: (s["category"], s["name"]))
    return {
        "skills": result_skills + (list(negated.values()) if include_negated else []),
        "negated_skills": sorted(negated.values(), key=lambda s: s["name"]),
        "learning_skills": sorted(learning.values(), key=lambda s: s["name"]),
    }
