import io
import re
import threading

import cv2
import numpy as np
from PIL import Image, ImageOps

MAX_SIDE = 3000
DETECTION_SIDE = 1800
MAX_TILT = 12
LANGUAGES = ["tr", "en"]
MIN_CONFIDENCE = 0.2
MIN_SYMBOL_CONFIDENCE = 0.9

_reader = None
_lock = threading.Lock()


def get_reader():
    """Load the OCR models on first use so the server still starts quickly."""
    global _reader
    if _reader is None:
        import easyocr

        _reader = easyocr.Reader(LANGUAGES, gpu=False, verbose=False)
    return _reader


def load_image(raw: bytes) -> np.ndarray:
    image = Image.open(io.BytesIO(raw))
    # Phones store photos sideways and describe the rotation in EXIF.
    image = ImageOps.exif_transpose(image).convert("L")
    image.thumbnail((MAX_SIDE, MAX_SIDE))
    return np.array(image)


def deskew(pixels: np.ndarray) -> np.ndarray:
    """Straighten a tilted page: text rows are sharpest at the right angle."""
    scale = 600 / max(pixels.shape)
    small = cv2.resize(pixels, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    ink = cv2.adaptiveThreshold(
        small, 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY_INV, 25, 15
    )

    def rotate(image, angle, border):
        h, w = image.shape
        matrix = cv2.getRotationMatrix2D((w / 2, h / 2), angle, 1)
        return cv2.warpAffine(image, matrix, (w, h), borderValue=border)

    def sharpness(angle):
        rows = rotate(ink, angle, 0).sum(axis=1, dtype=np.float64)
        return np.square(np.diff(rows)).sum()

    best = max(np.arange(-MAX_TILT, MAX_TILT + 0.5, 0.5), key=sharpness)
    if abs(best) < 0.5:
        return pixels
    return rotate(pixels, float(best), int(np.median(pixels)))


def tidy(line: str) -> str:
    """Collapse repeated spaces and remove the ones before punctuation."""
    return re.sub(r"\s+([.,;:!?)])", r"\1", " ".join(line.split()))


def group_lines(boxes: list) -> list[str]:
    """Join word boxes that sit at the same height into lines of text."""
    items = []
    for corners, text, confidence in boxes:
        # A lone uncertain character is usually an icon or a stain, not text.
        is_symbol = len(text.strip()) < 2 and confidence < MIN_SYMBOL_CONFIDENCE
        if confidence < MIN_CONFIDENCE or is_symbol:
            continue
        xs = [p[0] for p in corners]
        ys = [p[1] for p in corners]
        items.append((sum(ys) / 4, max(ys) - min(ys), min(xs), text))
    items.sort()

    lines = []
    for center, height, left, text in items:
        if lines and abs(center - lines[-1]["center"]) < 0.5 * height:
            lines[-1]["words"].append((left, text))
        else:
            lines.append({"center": center, "words": [(left, text)]})
    return [tidy(" ".join(t for _, t in sorted(line["words"]))) for line in lines]


def image_to_text(raw: bytes) -> str:
    pixels = deskew(load_image(raw))
    if np.median(pixels) < 110:
        # The model reads dark text on a light page better than the reverse.
        pixels = 255 - pixels
    with _lock:
        boxes = get_reader().readtext(pixels, canvas_size=DETECTION_SIDE)
    return "\n".join(group_lines(boxes))
