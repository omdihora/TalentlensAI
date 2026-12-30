"""Semantic responsibility/project matching with documented similarity-to-credit mapping."""
from typing import Dict, List, Tuple

from .embedding_service import compute_pairwise_similarities
from .pii_redactor import redact_pii


def map_similarity_to_credit(similarity: float, engine: str) -> float:
    """Explicitly documented mapping from raw similarity to matching credit [0, 1].

    Thresholds account for distribution differences between dense Sentence-Transformer
    embeddings and sparse TF-IDF vectors. Raw cosine similarity is never presented as a
    hiring probability.
    """
    if "tfidf" in engine:
        if similarity >= 0.35:
            return 1.0
        if similarity >= 0.20:
            return 0.75
        if similarity >= 0.10:
            return 0.45
        if similarity >= 0.04:
            return 0.2
        return 0.0

    # Dense Sentence Transformer (all-MiniLM-L6-v2)
    if similarity >= 0.65:
        return 1.0
    if similarity >= 0.48:
        return 0.75
    if similarity >= 0.35:
        return 0.45
    if similarity >= 0.25:
        return 0.2
    return 0.0


def match_responsibilities(
    responsibilities: List[str],
    candidate_snippets: List[Dict],  # [{"text": ..., "page_number": 1}]
    candidate_name: str = "",
) -> Tuple[float, List[Dict], str]:
    """Compare job responsibilities against PII-redacted project & experience statements."""
    if not responsibilities:
        return 0.0, [], "none"
    if not candidate_snippets:
        details = [
            {
                "requirement": r,
                "status": "unverified",
                "score_credit": 0.0,
                "similarity": 0.0,
                "evidence_text": "",
                "page_number": None,
            }
            for r in responsibilities
        ]
        return 0.0, details, "no_evidence"

    clean_resps = [redact_pii(r, candidate_name) for r in responsibilities]
    clean_snips = [redact_pii(s.get("text", ""), candidate_name) for s in candidate_snippets]

    sim_matrix, model_name = compute_pairwise_similarities(clean_resps, clean_snips)
    results = []
    credits = []

    for i, resp in enumerate(responsibilities):
        row = sim_matrix[i]
        best_idx = int(row.argmax())
        best_sim = float(row[best_idx])
        credit = map_similarity_to_credit(best_sim, model_name)
        credits.append(credit)
        status = "matched" if credit >= 0.75 else ("partial" if credit >= 0.4 else "missing")
        results.append({
            "requirement": resp,
            "status": status,
            "score_credit": round(credit * 100.0, 2),
            "similarity": round(best_sim, 4),
            "evidence_text": candidate_snippets[best_idx].get("text", "")[:260] if credit > 0 else "",
            "page_number": candidate_snippets[best_idx].get("page_number", 1) if credit > 0 else None,
        })

    avg_score = round((sum(credits) / len(credits)) * 100.0, 2) if credits else 0.0
    return avg_score, results, model_name
