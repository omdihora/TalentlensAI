"""Embedding service: loads Sentence Transformers singleton once per worker, with TF-IDF cosine fallback."""
import logging
import os
from threading import Lock
from typing import List, Tuple

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

logger = logging.getLogger("talentlens")

_MODEL_LOCK = Lock()
_ST_MODEL = None
_ST_TRIED = False
_ST_MODEL_NAME = os.getenv("EMBEDDING_MODEL", "sentence-transformers/all-MiniLM-L6-v2")


def _get_sentence_transformer():
    global _ST_MODEL, _ST_TRIED
    if _ST_TRIED:
        return _ST_MODEL
    with _MODEL_LOCK:
        if _ST_TRIED:
            return _ST_MODEL
        _ST_TRIED = True
        try:
            from sentence_transformers import SentenceTransformer

            _ST_MODEL = SentenceTransformer(_ST_MODEL_NAME)
            logger.info("Loaded embedding model: %s", _ST_MODEL_NAME)
        except Exception:
            logger.info("sentence-transformers unavailable; using scikit-learn TF-IDF cosine similarity fallback.")
            _ST_MODEL = None
    return _ST_MODEL


def get_active_embedding_model_name() -> str:
    model = _get_sentence_transformer()
    return _ST_MODEL_NAME if model is not None else "sklearn-tfidf-cosine-v1"


def compute_pairwise_similarities(queries: List[str], corpus: List[str]) -> Tuple[np.ndarray, str]:
    """Compute similarity matrix of shape (len(queries), len(corpus)) in [0, 1]."""
    if not queries or not corpus:
        return np.zeros((len(queries), len(corpus)), dtype=float), get_active_embedding_model_name()

    model = _get_sentence_transformer()
    if model is not None:
        q_emb = model.encode(queries, normalize_embeddings=True, show_progress_bar=False)
        c_emb = model.encode(corpus, normalize_embeddings=True, show_progress_bar=False)
        sim = np.matmul(q_emb, c_emb.T)
        return np.clip(sim, 0.0, 1.0), _ST_MODEL_NAME

    # Fast local deterministic fallback
    vectorizer = TfidfVectorizer(ngram_range=(1, 2), stop_words="english", min_df=1)
    combined = queries + corpus
    matrix = vectorizer.fit_transform(combined)
    q_mat = matrix[: len(queries)]
    c_mat = matrix[len(queries) :]
    sim = cosine_similarity(q_mat, c_mat)
    return np.clip(sim, 0.0, 1.0), "sklearn-tfidf-cosine-v1"
