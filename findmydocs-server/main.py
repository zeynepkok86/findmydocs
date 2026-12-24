import base64

import pymupdf
from fastapi import FastAPI, File, HTTPException, UploadFile
from pydantic import BaseModel
from sentence_transformers import SentenceTransformer

from ocr import image_to_text

MODEL_NAME = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
MAX_TEXTS = 256

model = SentenceTransformer(MODEL_NAME)

app = FastAPI()


class PdfPayload(BaseModel):
    filename: str
    data: str


class ImagePayload(BaseModel):
    data: str


class EmbedRequest(BaseModel):
    texts: list[str]


def pdf_to_text(raw: bytes, filename: str) -> dict:
    try:
        doc = pymupdf.open(stream=raw, filetype="pdf")
    except Exception:
        raise HTTPException(status_code=400, detail="PDF okunamadı")

    pages = [page.get_text() for page in doc]
    doc.close()

    text = "\n".join(pages).strip()
    return {"filename": filename, "pages": len(pages), "text": text}


@app.get("/health")
def health():
    return {"status": "ok", "model": MODEL_NAME}


@app.post("/extract")
async def extract(file: UploadFile = File(...)):
    data = await file.read()
    return pdf_to_text(data, file.filename)


@app.post("/extract-base64")
def extract_base64(payload: PdfPayload):
    try:
        raw = base64.b64decode(payload.data)
    except Exception:
        raise HTTPException(status_code=400, detail="Geçersiz dosya verisi")
    return pdf_to_text(raw, payload.filename)


@app.post("/ocr")
def ocr(payload: ImagePayload):
    try:
        return {"text": image_to_text(base64.b64decode(payload.data))}
    except (ValueError, OSError):
        raise HTTPException(status_code=400, detail="Görüntü okunamadı")


@app.post("/embed")
def embed(req: EmbedRequest):
    if len(req.texts) == 0:
        return {"dim": model.get_sentence_embedding_dimension(), "vectors": []}
    if len(req.texts) > MAX_TEXTS:
        raise HTTPException(
            status_code=400,
            detail=f"Tek istekte en fazla {MAX_TEXTS} metin gönderilebilir",
        )

    vectors = model.encode(req.texts, normalize_embeddings=True, batch_size=32)
    vectors = vectors.astype("float64").round(5)
    return {"dim": vectors.shape[1], "vectors": vectors.tolist()}
