"""Private file storage abstraction supporting local private media and Supabase Storage."""
import hashlib
import os
import re
import uuid
from pathlib import Path
from typing import Tuple

from django.conf import settings


def compute_sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def safe_filename(filename: str) -> str:
    base = os.path.basename(filename or "resume.pdf")
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    if not cleaned.lower().endswith(".pdf"):
        cleaned += ".pdf"
    return cleaned[:150]


def save_private_pdf(org_id: str, filename: str, content: bytes) -> Tuple[str, str]:
    """Save PDF bytes privately and return (storage_key, storage_backend)."""
    backend = getattr(settings, "STORAGE_BACKEND", "local").lower()
    safe_name = safe_filename(filename)
    key = f"{org_id}/{uuid.uuid4().hex}_{safe_name}"

    if backend == "supabase" and settings.SUPABASE_URL and settings.SUPABASE_SERVICE_ROLE_KEY:
        import logging
        import requests
        url = f"{settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/{settings.SUPABASE_STORAGE_BUCKET}/{key}"
        headers = {
            "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}",
            "Content-Type": "application/pdf",
            "x-upsert": "true",
        }
        try:
            resp = requests.post(url, headers=headers, data=content, timeout=30)
            if resp.status_code in (200, 201):
                return key, "supabase"
            logging.getLogger("talentlens").warning(
                "Supabase storage upload failed (%s): %s", resp.status_code, resp.text[:200]
            )
        except Exception as exc:
            logging.getLogger("talentlens").warning(
                "Supabase storage upload exception: %s", type(exc).__name__
            )

    # Private local media storage
    target_path = Path(settings.PRIVATE_MEDIA_ROOT) / key
    target_path.parent.mkdir(parents=True, exist_ok=True)
    target_path.write_bytes(content)
    return key, "local"


def read_private_pdf(storage_key: str, storage_backend: str = "local") -> bytes:
    if storage_backend == "supabase" and settings.SUPABASE_URL and settings.SUPABASE_SERVICE_ROLE_KEY:
        import requests
        url = f"{settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/authenticated/{settings.SUPABASE_STORAGE_BUCKET}/{storage_key}"
        headers = {"Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}"}
        resp = requests.get(url, headers=headers, timeout=30)
        resp.raise_for_status()
        return resp.content

    root = Path(settings.PRIVATE_MEDIA_ROOT).resolve()
    target = (root / storage_key).resolve()
    if not str(target).startswith(str(root)):
        raise PermissionError("Invalid storage path.")
    if not target.exists():
        raise FileNotFoundError("Resume file not found in storage.")
    return target.read_bytes()


def delete_private_pdf(storage_key: str, storage_backend: str = "local"):
    try:
        if storage_backend == "supabase" and settings.SUPABASE_URL and settings.SUPABASE_SERVICE_ROLE_KEY:
            import requests
            url = f"{settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/{settings.SUPABASE_STORAGE_BUCKET}/{storage_key}"
            headers = {"Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}"}
            requests.delete(url, headers=headers, timeout=15)
            return
        root = Path(settings.PRIVATE_MEDIA_ROOT).resolve()
        target = (root / storage_key).resolve()
        if str(target).startswith(str(root)) and target.exists():
            target.unlink()
    except Exception:
        pass
