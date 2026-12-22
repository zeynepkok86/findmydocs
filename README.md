# FindMyDocs

FindMyDocs is a mobile app that searches your documents by their **content**, not just their file names. Pick a folder on your phone, and the app indexes every TXT, DOCX and PDF file inside it. You can then search by exact words or by meaning.

Built with React Native (Expo) and a small Python server.

## Features

- **Hybrid search**: combines keyword search (BM25) with semantic search, so a query like "yapay zeka" also finds documents about "derin öğrenme"
- **Highlighted results**: matching words are highlighted in the results and inside the document
- **Original view**: open the original PDF or DOCX, or share it with other apps
- **Tags**: create colored tags, attach them to documents and filter by them
- **Incremental sync**: only new or changed files are re-indexed
- **Login**: local account with a hashed password, plus device lock (Face ID / passcode) sign-in
- **Turkish support**: search ignores case and Turkish characters (ı/i, ş/s, ğ/g …)

## How it works

1. The app reads the files in the selected folder. TXT and DOCX are read on the phone; PDF text is extracted by the server.
2. The text is stored in a local SQLite database with a full-text (FTS5) index for keyword search.
3. The text is split into small chunks, and the server turns each chunk into a vector with a multilingual embedding model.
4. On search, keyword results and semantic results are merged with Reciprocal Rank Fusion (RRF).

Documents stay on the phone. The server only extracts text and creates vectors; it stores nothing.

## Tech stack

| Part | Technologies |
|------|--------------|
| Mobile app | React Native, Expo, React Navigation, expo-sqlite, expo-file-system, expo-secure-store, expo-local-authentication |
| Server | Python, FastAPI, PyMuPDF, sentence-transformers |
| Model | `paraphrase-multilingual-MiniLM-L12-v2` |

## Project structure

```
findmydocs/          # Expo mobile app
  App.js             # navigation and providers
  src/screens/       # app screens
  src/components/    # reusable UI components
  src/               # search, indexing, database, auth logic
findmydocs-server/   # FastAPI server (PDF text extraction, embeddings)
```

## Getting started

**Server**

```bash
cd findmydocs-server
uv sync
uv run uvicorn main:app --host 0.0.0.0 --port 8000
```

**App**

```bash
cd findmydocs
npm install
npx expo start
```

Scan the QR code with Expo Go, then enter the server address (for example `http://<your-computer-ip>:8000`) on the Settings screen.
