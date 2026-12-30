"""PII redaction utility applied before generating embeddings or calling external AI providers."""
import re
from typing import Optional

EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
PHONE_RE = re.compile(r"(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{2,4}\)?[-.\s]?)?\d{3,4}[-.\s]?\d{4}\b")
URL_RE = re.compile(r"https?://(?:www\.)?(?:linkedin|github|gitlab|twitter|x)\.com/[^\s,;)\]]+", re.IGNORECASE)


def redact_pii(text: str, candidate_name: Optional[str] = None) -> str:
    """Remove direct personal identifiers so matching & external AI remain privacy-safe and fair."""
    if not text:
        return ""
    redacted = EMAIL_RE.sub("[EMAIL]", text)
    redacted = PHONE_RE.sub("[PHONE]", redacted)
    redacted = URL_RE.sub("[PROFILE_URL]", redacted)
    if candidate_name and candidate_name.lower() not in ("not provided", "unknown"):
        parts = [p.strip() for p in candidate_name.split() if len(p.strip()) >= 3]
        for name_token in [candidate_name.strip()] + parts:
            pattern = re.compile(r"\b" + re.escape(name_token) + r"\b", re.IGNORECASE)
            redacted = pattern.sub("[CANDIDATE]", redacted)
    return redacted
