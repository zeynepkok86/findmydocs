import { RRF_K, SEMANTIC_THRESHOLD, TOP_K } from './config';
import { getDb } from './db';
import { cleanServerUrl, embedQuery } from './server';
import { normalize } from './text';

let chunkCache = null;

export const clearChunkCache = () => {
  chunkCache = null;
};

const loadChunkCache = async () => {
  if (chunkCache) {
    return chunkCache;
  }
  const db = await getDb();
  const rows = await db.getAllAsync('SELECT doc_id, text, vec FROM chunks');
  chunkCache = rows.map((r) => ({
    docId: r.doc_id,
    text: r.text,
    vec: JSON.parse(r.vec),
  }));
  return chunkCache;
};

const dot = (a, b) => {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += a[i] * b[i];
  }
  return sum;
};

const bm25Search = async (q) => {
  const db = await getDb();
  const tokens = normalize(q).split(/[^a-z0-9]+/).filter(Boolean);
  if (tokens.length === 0) {
    return [];
  }
  const ftsQuery = tokens.map((t) => `${t}*`).join(' OR ');
  return db.getAllAsync(
    `SELECT d.id, d.path, d.name, d.content, bm25(docs_fts) AS score
     FROM docs_fts
     JOIN documents d ON d.id = docs_fts.rowid
     WHERE docs_fts MATCH ?
     ORDER BY score
     LIMIT ${TOP_K}`,
    ftsQuery
  );
};

const semanticSearch = async (q, serverUrl) => {
  const chunks = await loadChunkCache();
  if (chunks.length === 0) {
    return [];
  }

  const qVec = await embedQuery(q, cleanServerUrl(serverUrl));

  const best = new Map();
  for (const c of chunks) {
    const score = dot(qVec, c.vec);
    const prev = best.get(c.docId);
    if (!prev || score > prev.score) {
      best.set(c.docId, { score, snippet: c.text });
    }
  }

  const ranked = [...best.entries()]
    .filter(([, r]) => r.score >= SEMANTIC_THRESHOLD)
    .sort((a, b) => b[1].score - a[1].score)
    .slice(0, TOP_K);
  if (ranked.length === 0) {
    return [];
  }

  const db = await getDb();
  const ids = ranked.map(([id]) => id);
  const placeholders = ids.map(() => '?').join(', ');
  const docs = await db.getAllAsync(
    `SELECT id, path, name, content FROM documents WHERE id IN (${placeholders})`,
    ...ids
  );
  const byId = new Map(docs.map((d) => [d.id, d]));

  return ranked
    .filter(([id]) => byId.has(id))
    .map(([id, r]) => ({ ...byId.get(id), score: r.score, snippet: r.snippet }));
};

const fuseRRF = (bm25Rows, semanticRows) => {
  const merged = new Map();

  const add = (rows, field) => {
    rows.forEach((row, rank) => {
      const entry = merged.get(row.id) ?? {
        id: row.id,
        path: row.path,
        name: row.name,
        content: row.content,
        rrf: 0,
        bm25: null,
        semantic: null,
        snippet: null,
      };
      entry.rrf += 1 / (RRF_K + rank + 1);
      entry[field] = row.score;
      if (row.snippet) {
        entry.snippet = row.snippet;
      }
      merged.set(row.id, entry);
    });
  };

  add(bm25Rows, 'bm25');
  add(semanticRows, 'semantic');

  return [...merged.values()].sort((a, b) => b.rrf - a.rrf);
};

export const listAllDocuments = async () => {
  const db = await getDb();
  return db.getAllAsync('SELECT id, path, name, content FROM documents ORDER BY id DESC');
};

export const search = async (query, serverUrl) => {
  const trimmed = query.trim();
  if (!trimmed) {
    return { rows: await listAllDocuments(), note: '' };
  }

  const bm25Rows = await bm25Search(trimmed);

  let semanticRows = [];
  let note = '';
  try {
    semanticRows = await semanticSearch(trimmed, serverUrl);
  } catch {
    note = 'Sunucuya ulaşılamadı, yalnızca kelime eşleşmeleri gösteriliyor.';
  }

  return { rows: fuseRRF(bm25Rows, semanticRows), note };
};