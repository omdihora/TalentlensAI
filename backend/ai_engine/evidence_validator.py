"""Evidence validator ensuring extracted skill claims exist in source text."""
from typing import Dict, List


def verify_skill_evidence(skills: List[Dict], full_text: str) -> List[Dict]:
    """Attach a boolean flag verifying that each skill's source snippet appears in extracted text."""
    norm_text = " ".join((full_text or "").lower().split())
    verified = []
    for skill in skills:
        ev_list = skill.get("evidence", [])
        if ev_list:
            snippet = " ".join((ev_list[0].get("source_text", "")).lower().split())
            is_supported = bool(snippet and snippet[:60] in norm_text)
        else:
            is_supported = skill.get("name", "").lower() in norm_text
        skill_copy = dict(skill)
        skill_copy["evidence_verified"] = is_supported
        verified.append(skill_copy)
    return verified
