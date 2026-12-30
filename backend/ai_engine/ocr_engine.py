"""OpenCV preprocessing and Tesseract OCR engine with graceful fallback."""
import io
import logging
import os
from typing import Dict, Tuple

logger = logging.getLogger("talentlens")


def is_tesseract_available() -> Tuple[bool, str]:
    try:
        import pytesseract
        cmd = os.getenv("TESSERACT_CMD", "").strip()
        if cmd:
            pytesseract.pytesseract.tesseract_cmd = cmd
        version = str(pytesseract.get_tesseract_version())
        return True, version
    except Exception:
        return False, ""


def preprocess_image_for_ocr(image_bytes: bytes):
    """Grayscale, denoise, deskew, and adaptive threshold using OpenCV."""
    import cv2
    import numpy as np

    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        return None
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    gray = cv2.bilateralFilter(gray, 9, 75, 75)
    # Adaptive thresholding for uneven lighting
    thresh = cv2.adaptiveThreshold(
        gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 31, 11
    )
    # Deskew using minimum area rect on foreground pixels
    coords = np.column_stack(np.where(thresh < 128))
    if len(coords) > 100:
        angle = cv2.minAreaRect(coords)[-1]
        if angle < -45:
            angle = -(90 + angle)
        else:
            angle = -angle
        if 0.5 < abs(angle) < 15.0:
            (h, w) = thresh.shape[:2]
            center = (w // 2, h // 2)
            matrix = cv2.getRotationMatrix2D(center, angle, 1.0)
            thresh = cv2.warpAffine(
                thresh, matrix, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE
            )
    return thresh


def ocr_image_with_gemini(image_bytes: bytes) -> Dict:
    """Use Gemini Vision as a high-accuracy OCR fallback for scanned / graphic resume pages."""
    try:
        import time
        from django.conf import settings

        api_key = getattr(settings, "GEMINI_API_KEY", "").strip()
        enabled = getattr(settings, "ENABLE_EXTERNAL_AI", False)
        if not api_key or not enabled:
            return {"text": "", "confidence": 0.0, "engine": "gemini_ocr_disabled", "warning": ""}

        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)
        primary_model = getattr(settings, "GEMINI_MODEL", "") or "gemini-2.5-flash"
        models_to_try = [primary_model]
        for fallback in ("gemini-2.5-flash-lite", "gemini-2.0-flash"):
            if fallback not in models_to_try:
                models_to_try.append(fallback)

        prompt = (
            "Transcribe ALL text visible on this resume page accurately in logical reading order "
            "(read left column fully before right column if two-column). "
            "Preserve exact emails, phone numbers, URLs, skills (like C++, C#, Node.js, React Native), "
            "dates, degrees, companies, and numbers. Return plain text only. Do not invent anything."
        )

        last_exc = None
        for model_name in models_to_try:
            for attempt in range(2):
                try:
                    resp = client.models.generate_content(
                        model=model_name,
                        contents=[
                            types.Part.from_bytes(data=image_bytes, mime_type="image/png"),
                            prompt,
                        ],
                        config=types.GenerateContentConfig(temperature=0.0),
                    )
                    text = (resp.text or "").strip()
                    if text:
                        return {
                            "text": text,
                            "confidence": 94.0,
                            "engine": "gemini_ocr",
                            "warning": "",
                        }
                except Exception as exc:
                    last_exc = exc
                    time.sleep(0.8 * (attempt + 1))

        if last_exc:
            raise last_exc
        return {"text": "", "confidence": 0.0, "engine": "gemini_vision_ocr", "warning": "No text detected by Gemini Vision."}
    except Exception as exc:
        logger.warning("Gemini Vision OCR failed: %s (%s)", type(exc).__name__, str(exc)[:180])
        return {"text": "", "confidence": 0.0, "engine": "gemini_ocr_error", "warning": f"Gemini OCR error: {type(exc).__name__}"}


def ocr_image_bytes(image_bytes: bytes) -> Dict:
    """Run OCR on rendered page PNG bytes (Tesseract first, Gemini Vision fallback)."""
    available, _ = is_tesseract_available()
    if not available:
        gem_res = ocr_image_with_gemini(image_bytes)
        if gem_res.get("text"):
            return gem_res
        return {
            "text": "",
            "confidence": 0.0,
            "engine": "ocr_unavailable",
            "warning": gem_res.get("warning") or "Tesseract OCR is not installed on this host.",
        }
    try:
        import pytesseract
        from PIL import Image

        processed = preprocess_image_for_ocr(image_bytes)
        if processed is not None:
            pil_img = Image.fromarray(processed)
        else:
            pil_img = Image.open(io.BytesIO(image_bytes)).convert("L")

        data = pytesseract.image_to_data(pil_img, output_type=pytesseract.Output.DICT)
        words = []
        confs = []
        for word, conf in zip(data.get("text", []), data.get("conf", [])):
            w = (word or "").strip()
            try:
                c = float(conf)
            except (TypeError, ValueError):
                c = -1.0
            if w:
                words.append(w)
            if c >= 0:
                confs.append(c)

        text = pytesseract.image_to_string(pil_img)
        avg_conf = round(sum(confs) / len(confs), 2) if confs else 0.0
        return {
            "text": text,
            "confidence": avg_conf,
            "engine": "tesseract",
            "warning": "",
        }
    except Exception as exc:
        logger.warning("OCR failed: %s", type(exc).__name__)
        return {
            "text": "",
            "confidence": 0.0,
            "engine": "ocr_error",
            "warning": f"OCR processing error: {type(exc).__name__}",
        }
