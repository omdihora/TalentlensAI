"""Experience duration calculator merging overlapping intervals with separate type totals & ambiguity flags."""
import re
from datetime import date
from typing import Dict, List, Optional, Tuple

MONTH_MAP = {
    "jan": 1, "january": 1,
    "feb": 2, "february": 2,
    "mar": 3, "march": 3,
    "apr": 4, "april": 4,
    "may": 5,
    "jun": 6, "june": 6,
    "jul": 7, "july": 7,
    "aug": 8, "august": 8,
    "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10,
    "nov": 11, "november": 11,
    "dec": 12, "december": 12,
}

PRESENT_WORDS = {"present", "current", "now", "till date", "ongoing", "to date"}

DATE_RANGE_RE = re.compile(
    r"(?P<start>(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+)?(?:19|20)\d{2}|\d{1,2}/(?:19|20)\d{2})"
    r"\s*(?:-|–|—|to)\s*"
    r"(?P<end>(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+)?(?:19|20)\d{2}|\d{1,2}/(?:19|20)\d{2}|present|current|now|till\s+date|ongoing|to\s+date)",
    re.IGNORECASE,
)


def is_year_only(text: str) -> bool:
    return bool(re.match(r"^\s*(?:19|20)\d{2}\s*$", text or ""))


def parse_partial_date(text: str, is_end: bool = False) -> Optional[date]:
    if not text:
        return None
    cleaned = text.strip().lower().replace(".", "")
    if cleaned in PRESENT_WORDS:
        today = date.today()
        return date(today.year, today.month, 1)

    # MM/YYYY
    slash = re.match(r"^(\d{1,2})/((?:19|20)\d{2})$", cleaned)
    if slash:
        month, year = int(slash.group(1)), int(slash.group(2))
        if 1 <= month <= 12:
            return date(year, month, 1)

    # Month YYYY
    parts = cleaned.split()
    if len(parts) == 2 and parts[0] in MONTH_MAP and re.match(r"^(?:19|20)\d{2}$", parts[1]):
        return date(int(parts[1]), MONTH_MAP[parts[0]], 1)

    # YYYY only
    if re.match(r"^(?:19|20)\d{2}$", cleaned):
        return date(int(cleaned), 12 if is_end else 1, 1)

    return None


def months_between(start: date, end: date) -> int:
    if end < start:
        return 0
    return (end.year - start.year) * 12 + (end.month - start.month) + 1


def merge_intervals(intervals: List[Tuple[date, date]]) -> List[Tuple[date, date]]:
    if not intervals:
        return []
    sorted_iv = sorted(intervals, key=lambda x: (x[0], x[1]))
    merged = [sorted_iv[0]]
    for start, end in sorted_iv[1:]:
        prev_start, prev_end = merged[-1]
        if start <= prev_end:
            merged[-1] = (prev_start, max(prev_end, end))
        else:
            merged.append((start, end))
    return merged


def calculate_experience_totals(experiences: List[Dict]) -> Dict:
    """Compute merged durations separately by employment type without double-counting overlaps."""
    ft_intervals: List[Tuple[date, date]] = []
    pt_intervals: List[Tuple[date, date]] = []
    intern_intervals: List[Tuple[date, date]] = []
    freelance_intervals: List[Tuple[date, date]] = []
    ambiguous_dates: List[str] = []

    for exp in experiences:
        s_raw = exp.get("start_date", "")
        e_raw = exp.get("end_date", "")
        start = parse_partial_date(s_raw, is_end=False)
        end = parse_partial_date(e_raw, is_end=True)

        if (is_year_only(s_raw) or is_year_only(e_raw)) and start and end:
            ambiguous_dates.append(f"{exp.get('company') or exp.get('title') or 'Role'}: year-only range ({s_raw} - {e_raw})")

        if not start or not end or end < start:
            if s_raw or e_raw:
                ambiguous_dates.append(f"{exp.get('company') or exp.get('title') or 'Role'}: invalid/ambiguous dates ({s_raw} - {e_raw})")
            continue

        dur = months_between(start, end)
        exp["duration_months"] = float(dur)
        etype = (exp.get("employment_type") or "full_time").lower()
        if etype == "internship":
            intern_intervals.append((start, end))
        elif etype == "part_time":
            pt_intervals.append((start, end))
        elif etype in ("freelance", "contract"):
            freelance_intervals.append((start, end))
        else:
            ft_intervals.append((start, end))

    ft_months = sum(months_between(s, e) for s, e in merge_intervals(ft_intervals))
    pt_months = sum(months_between(s, e) for s, e in merge_intervals(pt_intervals))
    intern_months = sum(months_between(s, e) for s, e in merge_intervals(intern_intervals))
    freelance_months = sum(months_between(s, e) for s, e in merge_intervals(freelance_intervals))
    relevant_prof_months = sum(months_between(s, e) for s, e in merge_intervals(ft_intervals + pt_intervals + freelance_intervals))
    combined_months = sum(months_between(s, e) for s, e in merge_intervals(ft_intervals + pt_intervals + freelance_intervals + intern_intervals))

    return {
        "full_time_years": round(ft_months / 12.0, 2),
        "part_time_years": round(pt_months / 12.0, 2),
        "freelance_years": round(freelance_months / 12.0, 2),
        "internship_years": round(intern_months / 12.0, 2),
        "relevant_professional_years": round(relevant_prof_months / 12.0, 2),
        "total_experience_years": round(relevant_prof_months / 12.0, 2),
        "total_including_internships_years": round(combined_months / 12.0, 2),
        "full_time_months": ft_months,
        "part_time_months": pt_months,
        "freelance_months": freelance_months,
        "internship_months": intern_months,
        "ambiguous_dates": ambiguous_dates,
    }
