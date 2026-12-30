"""Text cleaning utilities that preserve technical tokens (C++, C#, .NET, Node.js, CI/CD)."""
import re
from collections import Counter
from typing import List


CONTROL_CHAR_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]")
MULTI_SPACE_RE = re.compile(r"[ \t]+")
MULTI_NEWLINE_RE = re.compile(r"\n{3,}")
BROKEN_HYPHEN_RE = re.compile(r"([A-Za-z]{2,})-\s*\n\s*([a-z]{2,})")

# Normalize common PDF ligatures and typographic quotes/bullets
CHAR_MAP = {
    "\ufb01": "fi",
    "\ufb02": "fl",
    "\ufb00": "ff",
    "\ufb03": "ffi",
    "\ufb04": "ffl",
    "\u2018": "'",
    "\u2019": "'",
    "\u201c": '"',
    "\u201d": '"',
    "\u2013": "-",
    "\u2014": "-",
    "\u2212": "-",
    "\u2022": "• ",
    "\u25aa": "• ",
    "\u25cf": "• ",
    "\u00a0": " ",
}


def clean_text(raw_text: str) -> str:
    """Clean extracted resume text while preserving important technical symbols."""
    if not raw_text:
        return ""
    text = raw_text
    for bad, good in CHAR_MAP.items():
        text = text.replace(bad, good)
    text = CONTROL_CHAR_RE.sub("", text)
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    # Rejoin words broken across line endings (e.g., "develop-\nment" -> "development")
    text = BROKEN_HYPHEN_RE.sub(r"\1\2", text)
    lines = [MULTI_SPACE_RE.sub(" ", line).strip() for line in text.split("\n")]
    text = "\n".join(lines)
    text = MULTI_NEWLINE_RE.sub("\n\n", text)
    return text.strip()


def remove_repeated_headers_footers(pages: List[str], min_pages: int = 3) -> List[str]:
    """Remove identical short lines repeated on the top or bottom of >= min_pages pages."""
    if len(pages) < min_pages:
        return pages
    edge_lines = Counter()
    split_pages = [p.split("\n") for p in pages]
    for lines in split_pages:
        non_empty = [l.strip() for l in lines if l.strip()]
        if not non_empty:
            continue
        candidates = set(non_empty[:2] + non_empty[-2:])
        for c in candidates:
            if len(c) < 80:
                edge_lines[c] += 1
    repeated = {line for line, count in edge_lines.items() if count >= min_pages}
    if not repeated:
        return pages
    cleaned_pages = []
    for lines in split_pages:
        filtered = [l for l in lines if l.strip() not in repeated]
        cleaned_pages.append("\n".join(filtered).strip())
    return cleaned_pages


def sanitize_for_prompt(text: str, max_chars: int = 16000) -> str:
    """Neutralize prompt-injection attempts and truncate to safe length."""
    if not text:
        return ""
    # Strip obvious prompt-override patterns while retaining legitimate resume text
    injection_patterns = [
        re.compile(r"ignore\s+(all\s+)?previous\s+instructions?", re.IGNORECASE),
        re.compile(r"disregard\s+(all\s+)?(prior|previous|system)\s+instructions?", re.IGNORECASE),
        re.compile(r"system\s*:\s*you\s+are", re.IGNORECASE),
        re.compile(r"override\s+(the\s+)?scoring", re.IGNORECASE),
        re.compile(r"give\s+(this\s+)?candidate\s+(a\s+)?(100|perfect)\s*%?\s*score", re.IGNORECASE),
    ]
    sanitized = text
    for pat in injection_patterns:
        sanitized = pat.sub("[REDACTED_INSTRUCTION]", sanitized)
    return sanitized[:max_chars]
