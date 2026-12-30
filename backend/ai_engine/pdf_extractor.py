"""PDF validation and layout-aware text extraction using PyMuPDF, pdfplumber, and OCR fallback."""
import io
import logging
from typing import Dict, List

import fitz  # PyMuPDF

from .ocr_engine import ocr_image_bytes
from .text_cleaner import clean_text, remove_repeated_headers_footers

logger = logging.getLogger("talentlens")

PDF_MAGIC = b"%PDF-"


class PDFValidationError(ValueError):
    """Raised when an uploaded PDF fails integrity, encryption, or safety checks."""


def validate_pdf_bytes(pdf_bytes: bytes, max_size_mb: int = 10, max_pages: int = 30) -> Dict:
    if not pdf_bytes:
        raise PDFValidationError("The uploaded file is empty.")
    if len(pdf_bytes) > max_size_mb * 1024 * 1024:
        raise PDFValidationError(f"File exceeds the maximum allowed size of {max_size_mb} MB.")
    if not pdf_bytes[:1024].lstrip().startswith(PDF_MAGIC):
        raise PDFValidationError("Invalid PDF signature. Please upload a genuine PDF document.")
    try:
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    except Exception as exc:
        raise PDFValidationError("The PDF file appears to be corrupted or unreadable.") from exc
    try:
        if doc.is_encrypted:
            raise PDFValidationError("Password-protected PDFs are not supported. Please unlock the PDF and re-upload.")
        page_count = len(doc)
        if page_count == 0:
            raise PDFValidationError("The PDF contains zero pages.")
        if page_count > max_pages:
            raise PDFValidationError(f"PDF exceeds maximum supported page count ({max_pages} pages).")
        return {"page_count": page_count, "is_valid": True}
    finally:
        doc.close()


def _sort_blocks_layout_aware(blocks: list, page_width: float) -> list:
    """Detect two-column layouts and order text blocks column-by-column, top-to-bottom."""
    text_blocks = [b for b in blocks if len(b) >= 7 and b[6] == 0 and str(b[4]).strip()]
    if len(text_blocks) < 4 or page_width <= 0:
        return sorted(text_blocks, key=lambda b: (round(b[1], 1), round(b[0], 1)))

    mid_x = page_width * 0.5
    left_blocks = [b for b in text_blocks if b[2] <= mid_x * 1.08]
    right_blocks = [b for b in text_blocks if b[0] >= mid_x * 0.92]
    spanning = [b for b in text_blocks if b not in left_blocks and b not in right_blocks]

    # Treat as multi-column if both sides have meaningful blocks
    if len(left_blocks) >= 2 and len(right_blocks) >= 2:
        spanning_sorted = sorted(spanning, key=lambda b: (b[1], b[0]))
        left_sorted = sorted(left_blocks, key=lambda b: (b[1], b[0]))
        right_sorted = sorted(right_blocks, key=lambda b: (b[1], b[0]))
        top_spans = [b for b in spanning_sorted if b[1] < page_width * 0.35]
        bottom_spans = [b for b in spanning_sorted if b not in top_spans]
        return top_spans + left_sorted + right_sorted + bottom_spans

    return sorted(text_blocks, key=lambda b: (round(b[1], 1), round(b[0], 1)))


def _text_quality_score(text: str) -> float:
    """Compute heuristic quality indicator in [0, 100] based on alpha ratio, word count, and noise."""
    if not text or not text.strip():
        return 0.0
    stripped = text.strip()
    total_chars = len(stripped)
    alpha_chars = sum(1 for ch in stripped if ch.isalnum())
    weird_chars = sum(1 for ch in stripped if ch in "\ufffd□■◆◇")
    words = stripped.split()
    alpha_ratio = alpha_chars / max(total_chars, 1)
    weird_ratio = weird_chars / max(total_chars, 1)
    length_score = min(len(words) / 120.0, 1.0)
    score = (alpha_ratio * 50.0) + (length_score * 45.0) + max(0.0, (1.0 - weird_ratio * 10)) * 5.0
    return round(min(max(score, 0.0), 100.0), 2)


def _extract_with_pdfplumber(pdf_bytes: bytes, page_index: int) -> str:
    try:
        import pdfplumber

        with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
            if page_index < len(pdf.pages):
                page = pdf.pages[page_index]
                text = page.extract_text(layout=False) or ""
                tables = page.extract_tables() or []
                table_lines = []
                for tbl in tables:
                    for row in tbl:
                        cleaned_row = [str(c).strip() for c in row if c and str(c).strip()]
                        if cleaned_row:
                            table_lines.append(" | ".join(cleaned_row))
                if table_lines:
                    text = f"{text}\n" + "\n".join(table_lines)
                return text
    except Exception as exc:
        logger.debug("pdfplumber fallback failed on page %d: %s", page_index + 1, type(exc).__name__)
    return ""


def extract_pdf_content(pdf_bytes: bytes) -> Dict:
    """Extract raw/cleaned text, page metadata, blocks, and quality indicators from PDF bytes."""
    validation = validate_pdf_bytes(pdf_bytes)
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    pages_data: List[Dict] = []
    used_ocr = False
    warnings: List[str] = []

    try:
        for idx in range(len(doc)):
            page = doc[idx]
            page_width = float(page.rect.width)
            blocks = page.get_text("blocks") or []
            sorted_blocks = _sort_blocks_layout_aware(blocks, page_width)
            pymupdf_text = "\n".join(str(b[4]).strip() for b in sorted_blocks if str(b[4]).strip())
            pymupdf_quality = _text_quality_score(pymupdf_text)

            chosen_text = pymupdf_text
            chosen_engine = "pymupdf"
            chosen_quality = pymupdf_quality
            is_scanned = False
            ocr_conf = None

            # Secondary extraction via pdfplumber if PyMuPDF output looks sparse/poor
            if pymupdf_quality < 55.0:
                plumber_text = _extract_with_pdfplumber(pdf_bytes, idx)
                plumber_quality = _text_quality_score(plumber_text)
                if plumber_quality > chosen_quality + 5.0:
                    chosen_text = plumber_text
                    chosen_engine = "pdfplumber"
                    chosen_quality = plumber_quality

            # Detect scanned / image-heavy page
            images = page.get_images(full=False)
            if len(chosen_text.strip()) < 40 and (images or len(chosen_text.strip()) == 0):
                is_scanned = True
                pix = page.get_pixmap(dpi=200)
                ocr_res = ocr_image_bytes(pix.tobytes("png"))
                if ocr_res.get("text", "").strip():
                    ocr_quality = _text_quality_score(ocr_res["text"])
                    if ocr_quality >= chosen_quality:
                        chosen_text = ocr_res["text"]
                        chosen_engine = ocr_res.get("engine") or "tesseract"
                        chosen_quality = ocr_quality
                        ocr_conf = ocr_res.get("confidence")
                        used_ocr = True
                elif ocr_res.get("warning"):
                    warnings.append(f"Page {idx + 1}: {ocr_res['warning']}")

            block_records = [
                {
                    "bbox": [round(float(b[0]), 1), round(float(b[1]), 1), round(float(b[2]), 1), round(float(b[3]), 1)],
                    "text": str(b[4]).strip()[:300],
                }
                for b in sorted_blocks[:80]
            ]

            pages_data.append({
                "page_number": idx + 1,
                "raw_text": chosen_text,
                "cleaned_text": clean_text(chosen_text),
                "extraction_engine": chosen_engine,
                "is_scanned": is_scanned,
                "ocr_confidence": ocr_conf,
                "quality_score": chosen_quality,
                "blocks": block_records,
            })
    finally:
        doc.close()

    cleaned_pages_list = remove_repeated_headers_footers([p["cleaned_text"] for p in pages_data])
    for p, cleaned_body in zip(pages_data, cleaned_pages_list):
        p["cleaned_text"] = cleaned_body

    raw_full = "\n\n".join(p["raw_text"] for p in pages_data if p["raw_text"])
    cleaned_full = "\n\n".join(p["cleaned_text"] for p in pages_data if p["cleaned_text"])
    avg_quality = (
        round(sum(p["quality_score"] for p in pages_data) / len(pages_data), 2) if pages_data else 0.0
    )
    overall_quality = max(avg_quality, _text_quality_score(cleaned_full))
    engines_used = sorted({p["extraction_engine"] for p in pages_data})
    low_quality_flag = overall_quality < 40.0 or len(cleaned_full.strip()) < 50

    return {
        "page_count": validation["page_count"],
        "raw_text": raw_full,
        "cleaned_text": cleaned_full,
        "pages": pages_data,
        "used_ocr": used_ocr,
        "extraction_engine": "+".join(engines_used) if engines_used else "pymupdf",
        "quality_score": overall_quality,
        "low_quality_flag": low_quality_flag,
        "warnings": warnings,
        "quality_metrics": {
            "total_chars": len(cleaned_full),
            "total_words": len(cleaned_full.split()),
            "page_count": validation["page_count"],
            "scanned_pages": sum(1 for p in pages_data if p["is_scanned"]),
            "engines_used": engines_used,
            "quality_score": overall_quality,
            "low_quality_flag": low_quality_flag,
            "warnings": warnings,
        },
    }
