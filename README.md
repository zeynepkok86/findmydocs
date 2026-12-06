# FindMyDocs

**Content-based smart document search for your phone.**

You remember what a document says, but not what it was called or where you saved it. FindMyDocs lets you find your notes, PDFs and Word files by their **content**, even when you don't remember the exact words.

> Final project for the Mobile Programming course.

---

## The problem

During exam weeks, students keep dozens of lecture notes, slides and reports on their phones: PDFs downloaded from the course page, Word files shared on WhatsApp, quick notes in text files. When you need one of them, you usually remember **what it was about** ("the one with the OSI layers", "the report with the LightGBM results"), but not its file name or folder. The phone's built-in search only looks at file names, so finding the right document turns into scrolling through folders and opening files one by one.

FindMyDocs indexes the **text inside** your documents and searches it in two ways at once:

- **Keyword search** finds documents that contain the words you type, with Turkish-aware matching (`ogrenci` matches `öğrencilerin`).
- **Semantic search** finds documents that are about the same thing, even if they use different words (`nöron` finds the deep learning notes about *yapay sinir ağları*).

## Features

- **Folder sync with incremental indexing.** Pick a folder once; on each sync only new, changed or deleted files are processed.
- **TXT, DOCX and PDF support.** DOCX is parsed on the phone; PDF text is extracted by a small Python server.
- **Hybrid search.** BM25 keyword search and embedding-based semantic search are fused with Reciprocal Rank Fusion (RRF) into a single ranked list.
- **Turkish text normalization.** Case and diacritics are normalized (`İ/ı`, `ğ`, `ş`, `ö`, `ü`, `ç`), so queries work with or without Turkish characters.
- **Explainable results.** Each result shows *why* it matched: a "keyword match" badge, a "meaning" badge with its similarity score, or both.
- **Highlighting and jump-to-match.** Query words are highlighted in result cards and in the document. Opening a document scrolls straight to the best matching passage.
- **Open the original file.** PDFs and Word documents can be viewed in their original layout (tables, formatting) and shared to other apps.
- **Graceful degradation.** If the server is unreachable, keyword search keeps working, and PDFs are picked up on the next sync.

## Screenshots

<!--
Add screenshots to docs/screenshots/ and reference them here, e.g.
<img src="docs/screenshots/search.png" width="250"> <img src="docs/screenshots/document.png" width="250">
Use a demo folder with course notes only, so no personal documents appear.
-->

_Coming soon._

## Architecture

```mermaid
flowchart LR
    subgraph Phone["Phone (React Native / Expo)"]
        UI[Search, Documents and Settings screens]
        IDX[Indexer]
        DB[(SQLite<br/>documents, FTS5 index,<br/>chunk vectors)]
        SRCH[Hybrid search<br/>BM25 + semantic + RRF]
    end

    subgraph Server["Server (Python / FastAPI)"]
        PDF[PDF text extraction<br/>PyMuPDF]
        EMB[Embeddings<br/>multilingual MiniLM]
    end

    FOLDER[Folder on the phone] --> IDX
    IDX -->|TXT, DOCX| DB
    IDX -->|PDF| PDF --> IDX
    IDX -->|text chunks| EMB --> DB
    UI --> SRCH
    SRCH --> DB
    SRCH -->|query| EMB
```

The **index lives on the phone**. The server is stateless: it extracts text from PDFs and turns text into vectors, but it does not store any documents. Document vectors are stored in SQLite on the phone; at search time only the query is sent to the server.

## How search works

1. **Indexing.** Each document's text is normalized and stored in an SQLite **FTS5** table for keyword search. The text is also split into chunks of at most 350 characters (the embedding model reads up to 128 tokens), and each chunk is embedded with `paraphrase-multilingual-MiniLM-L12-v2` (384 dimensions, supports Turkish).
2. **Keyword search.** The query is normalized and tokenized; each token becomes a prefix query (`ogren*`) combined with `OR`, ranked by FTS5's built-in **BM25**.
3. **Semantic search.** The query is embedded on the server. On the phone, its cosine similarity with every chunk vector is computed; each document is scored by its **best matching chunk** (max pooling). Documents below a similarity threshold of **0.35** are dropped.
4. **Fusion.** The two ranked lists are merged with **Reciprocal Rank Fusion** (`score = Σ 1 / (60 + rank)`). Documents ranked high by both methods rise to the top. RRF uses ranks instead of raw scores, so BM25 scores and cosine similarities never need to be put on the same scale.

### Why hybrid?

The two methods fail in opposite places:

| Query | Keyword (BM25) | Semantic |
|---|---|---|
| `nöron` (word not in any document) | finds nothing | finds the deep learning notes |
| `katman` (single, ambiguous word) | finds both documents that contain it | uncertain, all scores near zero |
| `CRISP-DM` (exact technical term) | finds the right document | finds it too, plus related reports |

Combining them covers both "I remember the exact term" and "I only remember the topic".

The 0.35 threshold was chosen from the observed score distribution on our documents: relevant results scored ≥ 0.43, unrelated ones ≤ 0.27.

## Tech stack

**Mobile app** (`findmydocs/`)
- React Native with Expo (runs in Expo Go, no native build needed)
- React Navigation (bottom tabs + native stack)
- `expo-sqlite` (FTS5 full-text search, key-value storage)
- `expo-file-system` (folder access, local copies of originals)
- `jszip` (DOCX parsing)
- `react-native-webview`, `expo-sharing` (viewing and sharing originals)

**Server** (`findmydocs-server/`)
- Python 3.11, FastAPI, Uvicorn
- PyMuPDF (PDF text extraction)
- sentence-transformers (`paraphrase-multilingual-MiniLM-L12-v2`)
- uv (dependency management)

## Project structure

```
.
├── findmydocs/                  # Mobile app (Expo)
│   ├── App.js                   # Navigation setup
│   └── src/
│       ├── config.js            # Tunable parameters (threshold, chunk size, RRF k...)
│       ├── db.js                # SQLite schema and queries
│       ├── indexer.js           # Folder sync, incremental indexing, embedding
│       ├── search.js            # BM25, semantic search, RRF fusion
│       ├── extract.js           # TXT / DOCX / PDF text extraction
│       ├── highlight.js         # Match finding with Turkish-aware offset mapping
│       ├── server.js            # Server API client
│       ├── originals.js         # Local copies of original files
│       ├── text.js              # Normalization, tokenization, chunking
│       ├── AppContext.js        # Shared app state
│       ├── components/          # DocumentCard, HighlightedText
│       └── screens/             # Search, Documents, Settings, Document, Original
└── findmydocs-server/           # Python server
    ├── main.py                  # /health, /extract, /extract-base64, /embed
    └── check_embedder.py        # Small script to inspect embedding similarities
```

## Getting started

### Requirements

- Node.js (LTS) and npm
- [uv](https://docs.astral.sh/uv/) for Python
- An iPhone or Android phone with **Expo Go**, on the same Wi-Fi network as the computer

### 1. Start the server

```bash
cd findmydocs-server
uv sync
uv run uvicorn main:app --host 0.0.0.0 --port 8000
```

The first start downloads the embedding model (~470 MB). Check that it works by opening `http://localhost:8000/health`.

On Windows, allow incoming connections on port 8000 in the firewall so the phone can reach the server.

### 2. Start the app

```bash
cd findmydocs
npm install
npx expo start
```

Scan the QR code with your phone (Camera app on iOS, Expo Go on Android).

### 3. Connect and sync

1. In the app, open **Settings** and enter the server address: `http://<your-computer-ip>:8000`. Tap **Test** until it shows **Connected**.
2. Tap **Sync folder** and choose a folder with your notes.
3. Go to **Search** and start typing.

## Design decisions

- **On-device index, stateless server.** Documents and vectors stay on the phone; the server only computes. This keeps personal documents from being stored anywhere else and means the server never gets out of sync with the phone.
- **Keyword search works offline.** BM25 runs entirely on the phone, so the core feature never depends on the network. Semantic search and PDF extraction are added on top when the server is available.
- **Folder sync instead of a share extension.** A share-sheet integration would require the user to remember to share every file. Syncing a folder works even when the user forgets, which is exactly the situation the app is meant for.
- **Local copies of originals.** iOS grants access to a picked folder only temporarily. To open original files later, they are copied into the app's private storage during sync. This uses extra storage; copies are deleted when the document is removed.
- **Incremental indexing.** Files are compared by size and modification time; unchanged files are not re-read or re-embedded. A single "fill in what's missing" query also embeds documents that were added while the server was offline.

## Limitations and future work

- **No stemming yet.** Turkish is agglutinative: `modelin` does not match `modele`. Adding a Turkish stemmer would improve keyword recall.
- **Threshold tuned on a small set.** The 0.35 similarity threshold was chosen on a handful of documents; scores between 0.35 and 0.45 are a grey zone. A larger evaluation set would make this more reliable.
- **Long documents have an advantage** in semantic search, since a document's score is its best chunk and long documents have more chunks.
- **Repeated PDF headers and footers** are indexed on every page, which slightly inflates their keyword weight.
- **Server dependency for PDFs and embeddings.** A production version would run PDF extraction and the embedding model on the device.
- **No OCR.** Scanned PDFs and photos of notes contain no text layer and are not searchable yet.

## Author

Zeynep Sude Kök — [github.com/zeynepkok86](https://github.com/zeynepkok86)
