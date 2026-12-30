"""Intelligent recruitment email classifier (local deterministic rules first)."""
import re
from typing import Dict

UNRELATED_PATTERNS = re.compile(
    r"\b(unsubscribe|newsletter|otp|one[\s-]time\s+password|verification\s+code|"
    r"invoice|receipt|bank\s+alert|transaction\s+alert|credit\s+card|debit\s+card|"
    r"promotional|special\s+offer|discount\s+code|webinar|password\s+reset|"
    r"order\s+confirmed|shipment\s+tracking|delivery\s+update)\b",
    re.IGNORECASE,
)

INTERNSHIP_PATTERNS = re.compile(
    r"\b(intern|internship|internships|summer\s+intern(?:ship)?|winter\s+intern(?:ship)?|"
    r"industrial\s+training|on[\s-]job\s+training|ojt|seeking\s+internship|"
    r"looking\s+for\s+(?:an?\s+)?internship|applying\s+for\s+(?:an?\s+)?intern(?:ship)?|"
    r"apply\s+for\s+(?:an?\s+)?intern(?:ship)?|internship\s+opportunity|"
    r"internship\s+position|internship\s+role|intern\s+role|intern\s+position|"
    r"college\s+internship|final\s+year\s+internship|want\s+(?:an?\s+)?internship|"
    r"need\s+(?:an?\s+)?internship|ai/?ml\s+intern(?:ship)?|training\s+opportunity)\b",
    re.IGNORECASE,
)

FREELANCE_PATTERNS = re.compile(
    r"\b(freelance|freelancer|contractor|contract\s+role|consulting\s+opportunity)\b",
    re.IGNORECASE,
)

PART_TIME_PATTERNS = re.compile(r"\b(part[\s-]time|weekend\s+role)\b", re.IGNORECASE)

UPDATED_RESUME_PATTERNS = re.compile(
    r"\b(updated\s+resume|revised\s+resume|updated\s+cv|latest\s+resume)\b",
    re.IGNORECASE,
)

JOB_APP_PATTERNS = re.compile(
    r"\b(job\s+application|applying\s+for|application\s+for|resume\s+attached|"
    r"cv\s+attached|fresher\s+application|off[\s-]campus|software\s+engineer\s+application|"
    r"looking\s+for\s+opportunities|developer\s+application|data\s+scientist\s+application|"
    r"attached\s+(?:my\s+)?(?:resume|cv)|please\s+find\s+(?:my\s+)?(?:resume|cv))\b",
    re.IGNORECASE,
)

ROLE_FROM_SUBJECT_RE = re.compile(
    r"(?:application\s+for|applying\s+for|position\s*[:\-]|role\s*[:\-])\s*(?:the\s+)?(?:position\s+of\s+)?([A-Za-z0-9+.#/\s-]{3,60}?)(?:\s*[-|•(]|\s+position|\s+role|\s+at\s+|$)",
    re.IGNORECASE,
)


JOB_BOARD_ALERT_SENDERS = re.compile(
    r"(@jobalert\.|@match\.indeed\.com|jobs-noreply@linkedin\.com|jobalerts-noreply@linkedin\.com|"
    r"newsletters-noreply@linkedin\.com|invitations@linkedin\.com|"
    r"@unstop\.email|@unstop\.news|@naukri\.com|recommendationnc@|@internshala\.com|"
    r"@glassdoor\.com|@substack\.com|@resend\.dev|onlinecourses@nptel|"
    r"donotreply@|no-reply@|noreply@|alerts@)",
    re.IGNORECASE,
)

JOB_BOARD_ALERT_SUBJECTS = re.compile(
    r"\b(new\s+jobs|jobs\s+similar\s+to|job\s+alert|recommended\s+jobs|more\s+new\s+jobs|"
    r"new\s+internships\s+for|is\s+hiring\b.*\bapply\s+now|new\s+openings\s+based\s+on|"
    r"congratulations!\s*interview\s+invitation|application\s+update\s*[—-]|"
    r"assessment\s*[–—-]\s*important\s+notice|support\s+request\s+form|trainee\s*\(internship\)\s*@|"
    r"urgently\s+hiring\s+for|seize\s+all\s+job\s+opportunities|i\s+want\s+to\s+connect)\b",
    re.IGNORECASE,
)


def classify_recruitment_email(subject: str, body: str, attachment_names=None, sender: str = "") -> Dict:
    """Classify an incoming email and extract the likely applied job role."""
    subj = (subject or "").strip()
    snd = (sender or "").strip()
    txt = f"{subj}\n{(body or '')[:2000]}"
    atts = " ".join(attachment_names or []).lower()
    has_resume_att = any(ext in atts for ext in (".pdf", ".docx", ".doc"))

    # Block automated job-board newsletters / alerts unless a resume file is attached
    if not has_resume_att and (JOB_BOARD_ALERT_SENDERS.search(snd) or JOB_BOARD_ALERT_SUBJECTS.search(subj)):
        return {"application_type": "unrelated", "applied_role": "", "is_recruitment": False, "confidence": 0.96}

    # Filter clear noise first (unless explicit resume attached + job language)
    if UNRELATED_PATTERNS.search(subj) and not JOB_APP_PATTERNS.search(subj):
        return {"application_type": "unrelated", "applied_role": "", "is_recruitment": False, "confidence": 0.92}

    # Extract likely applied position from subject first, then body
    role = ""
    m = ROLE_FROM_SUBJECT_RE.search(subj) or ROLE_FROM_SUBJECT_RE.search(body or "")
    if m:
        role = m.group(1).strip(" .,-|")[:120]

    if UPDATED_RESUME_PATTERNS.search(txt):
        return {"application_type": "updated_resume", "applied_role": role, "is_recruitment": True, "confidence": 0.90}

    if INTERNSHIP_PATTERNS.search(txt):
        return {"application_type": "internship", "applied_role": role, "is_recruitment": True, "confidence": 0.93}

    if FREELANCE_PATTERNS.search(txt):
        return {"application_type": "freelance", "applied_role": role, "is_recruitment": True, "confidence": 0.88}

    if PART_TIME_PATTERNS.search(txt):
        return {"application_type": "part_time", "applied_role": role, "is_recruitment": True, "confidence": 0.88}

    if JOB_APP_PATTERNS.search(txt) or (has_resume_att and ("resume" in atts or "cv" in atts)):
        return {"application_type": "full_time", "applied_role": role, "is_recruitment": True, "confidence": 0.90}

    if has_resume_att:
        return {"application_type": "needs_review", "applied_role": role, "is_recruitment": True, "confidence": 0.65}

    if UNRELATED_PATTERNS.search(txt):
        return {"application_type": "unrelated", "applied_role": "", "is_recruitment": False, "confidence": 0.88}

    return {"application_type": "unrelated", "applied_role": "", "is_recruitment": False, "confidence": 0.70}
