# FindMyDocs server

FastAPI server used by the FindMyDocs app. It stores nothing; it only processes what it receives.

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/health` | GET | Server status |
| `/extract` | POST | Text of an uploaded PDF |
| `/extract-base64` | POST | Text of a base64 encoded PDF |
| `/ocr` | POST | Text of a photo |
| `/embed` | POST | Embedding vectors of the given texts |

```bash
uv sync
uv run uvicorn main:app --host 0.0.0.0 --port 8000
```
