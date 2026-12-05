import { useEffect, useRef, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  Button,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Directory } from 'expo-file-system';
import * as SQLite from 'expo-sqlite';
import Storage from 'expo-sqlite/kv-store';
import JSZip from 'jszip';

const dbPromise = SQLite.openDatabaseAsync('findmydocs_v2.db');
const DEFAULT_SERVER = 'http://192.168.1.122:8000';
const CHUNK_MAX_LEN = 350;
const EMBED_BATCH = 64;
const TOP_K = 10;
const SEARCH_DELAY_MS = 400;
const SEMANTIC_THRESHOLD = 0.35;
const RRF_K = 60;

let chunkCache = null;

const normalize = (text) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .toLowerCase();

const fetchWithTimeout = async (url, options = {}, ms = 20000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

const checkServer = async (serverUrl) => {
  try {
    const res = await fetchWithTimeout(`${serverUrl}/health`, {}, 3000);
    return res.ok;
  } catch {
    return false;
  }
};

const chunkText = (text, maxLen = CHUNK_MAX_LEN) => {
  const pieces = [];
  for (const line of text.split('\n')) {
    const clean = line.trim();
    if (!clean) {
      continue;
    }
    if (clean.length <= maxLen) {
      pieces.push(clean);
      continue;
    }
    let current = '';
    for (const word of clean.split(' ')) {
      if (current && current.length + word.length + 1 > maxLen) {
        pieces.push(current);
        current = word;
      } else {
        current = current ? current + ' ' + word : word;
      }
    }
    if (current) {
      pieces.push(current);
    }
  }

  const chunks = [];
  let current = '';
  for (const piece of pieces) {
    if (current && current.length + piece.length + 1 > maxLen) {
      chunks.push(current);
      current = piece;
    } else {
      current = current ? current + ' ' + piece : piece;
    }
  }
  if (current) {
    chunks.push(current);
  }
  return chunks;
};

const embedTexts = async (texts, serverUrl) => {
  const vectors = [];
  for (let i = 0; i < texts.length; i += EMBED_BATCH) {
    const batch = texts.slice(i, i + EMBED_BATCH);
    const res = await fetchWithTimeout(
      `${serverUrl}/embed`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texts: batch }),
      },
      60000
    );
    if (!res.ok) {
      throw new Error('Embed hatası: ' + res.status);
    }
    const json = await res.json();
    vectors.push(...json.vectors);
  }
  return vectors;
};

const embedQuery = async (text, serverUrl) => {
  const res = await fetchWithTimeout(
    `${serverUrl}/embed`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texts: [text] }),
    },
    8000
  );
  if (!res.ok) {
    throw new Error('Embed hatası: ' + res.status);
  }
  const json = await res.json();
  return json.vectors[0];
};

const dot = (a, b) => {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += a[i] * b[i];
  }
  return sum;
};

const loadChunkCache = async () => {
  if (chunkCache) {
    return chunkCache;
  }
  const db = await dbPromise;
  const rows = await db.getAllAsync('SELECT doc_id, text, vec FROM chunks');
  chunkCache = rows.map((r) => ({
    docId: r.doc_id,
    text: r.text,
    vec: JSON.parse(r.vec),
  }));
  return chunkCache;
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

const extractDocxText = async (file) => {
  const bytes = await file.bytes();
  const zip = await JSZip.loadAsync(bytes);
  const xml = await zip.file('word/document.xml').async('string');

  const paragraphs = xml.split('</w:p>').map((p) => {
    const parts = [...p.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map(
      (m) => m[1]
    );
    return parts.join('');
  });

  return paragraphs
    .join('\n')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();
};

const extractPdfText = async (file, serverUrl) => {
  const data = await file.base64();
  const res = await fetchWithTimeout(
    `${serverUrl}/extract-base64`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename: file.name, data }),
    },
    60000
  );
  if (!res.ok) {
    throw new Error('Sunucu hatası: ' + res.status);
  }
  const json = await res.json();
  return json.text;
};

const readText = async (file, serverUrl) => {
  const name = file.name.toLowerCase();
  if (name.endsWith('.docx')) {
    return extractDocxText(file);
  }
  if (name.endsWith('.pdf')) {
    return extractPdfText(file, serverUrl);
  }
  return file.text();
};

const walk = (dir, prefix, out) => {
  for (const entry of dir.list()) {
    const name = entry.name.toLowerCase();
    if (name.startsWith('.') || name.startsWith('~$')) {
      continue;
    }
    if (entry instanceof Directory) {
      walk(entry, prefix + entry.name + '/', out);
    } else if (
      name.endsWith('.txt') ||
      name.endsWith('.docx') ||
      name.endsWith('.pdf')
    ) {
      out.push({ file: entry, path: prefix + entry.name });
    }
  }
};

export default function App() {
  const [ready, setReady] = useState(false);
  const [shownDocs, setShownDocs] = useState([]);
  const [total, setTotal] = useState(0);
  const [chunkTotal, setChunkTotal] = useState(0);
  const [query, setQuery] = useState('');
  const [searchNote, setSearchNote] = useState('');
  const [openDoc, setOpenDoc] = useState(null);
  const [status, setStatus] = useState('');
  const [serverUrl, setServerUrl] = useState(DEFAULT_SERVER);
  const [dataVersion, setDataVersion] = useState(0);
  const requestId = useRef(0);

  const updateCounts = async () => {
    const db = await dbPromise;
    const countRow = await db.getFirstAsync('SELECT COUNT(*) AS n FROM documents');
    setTotal(countRow.n);
    const chunkRow = await db.getFirstAsync('SELECT COUNT(*) AS n FROM chunks');
    setChunkTotal(chunkRow.n);
  };

  const bm25Search = async (q) => {
    const db = await dbPromise;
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

  const semanticSearch = async (q) => {
    const cleanUrl = serverUrl.trim().replace(/\/+$/, '');
    const chunks = await loadChunkCache();
    if (chunks.length === 0) {
      return [];
    }

    const qVec = await embedQuery(q, cleanUrl);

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

    const db = await dbPromise;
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

  const runSearch = async (q) => {
    const trimmed = q.trim();
    if (!trimmed) {
      const db = await dbPromise;
      const rows = await db.getAllAsync(
        'SELECT id, path, name, content FROM documents ORDER BY id DESC'
      );
      return { rows, note: '' };
    }

    const bm25Rows = await bm25Search(trimmed);

    let semanticRows = [];
    let note = '';
    try {
      semanticRows = await semanticSearch(trimmed);
    } catch {
      note = 'Sunucuya ulaşılamadı, yalnızca kelime eşleşmeleri gösteriliyor.';
    }

    return { rows: fuseRRF(bm25Rows, semanticRows), note };
  };

  useEffect(() => {
    const init = async () => {
      const savedUrl = await Storage.getItem('serverUrl');
      if (savedUrl) {
        setServerUrl(savedUrl);
      }

      const db = await dbPromise;
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS documents (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          path TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL,
          content TEXT NOT NULL,
          size INTEGER,
          mtime REAL
        );
        CREATE TABLE IF NOT EXISTS chunks (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          doc_id INTEGER NOT NULL,
          idx INTEGER NOT NULL,
          text TEXT NOT NULL,
          vec TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_chunks_doc ON chunks(doc_id);
        CREATE VIRTUAL TABLE IF NOT EXISTS docs_fts USING fts5(name, content);
        DELETE FROM docs_fts;
      `);
      const all = await db.getAllAsync('SELECT id, name, content FROM documents');
      for (const d of all) {
        await db.runAsync(
          'INSERT INTO docs_fts (rowid, name, content) VALUES (?, ?, ?)',
          d.id,
          normalize(d.name),
          normalize(d.content)
        );
      }
      setReady(true);
    };
    init();
  }, []);

  useEffect(() => {
    if (!ready) {
      return;
    }
    const id = ++requestId.current;
    const delay = query.trim() ? SEARCH_DELAY_MS : 0;

    const timer = setTimeout(async () => {
      await updateCounts();
      const result = await runSearch(query);
      if (id === requestId.current) {
        setShownDocs(result.rows);
        setSearchNote(result.note);
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [query, ready, dataVersion]);

  const changeServerUrl = (value) => {
    setServerUrl(value);
    Storage.setItem('serverUrl', value);
  };

  const syncFolder = async () => {
    try {
      const dir = await Directory.pickDirectoryAsync();
      setStatus('Taranıyor...');

      const cleanUrl = serverUrl.trim().replace(/\/+$/, '');
      const serverOk = await checkServer(cleanUrl);

      const found = [];
      walk(dir, dir.name + '/', found);

      const db = await dbPromise;
      const rows = await db.getAllAsync('SELECT id, path, size, mtime FROM documents');
      const known = new Map(rows.map((r) => [r.path, r]));

      let added = 0;
      let updated = 0;
      let unchanged = 0;
      let failed = 0;
      let skipped = 0;

      for (const { file, path } of found) {
        try {
          const size = file.size ?? 0;
          const mtime = file.modificationTime ?? 0;
          const old = known.get(path);

          if (old && old.size === size && old.mtime === mtime) {
            unchanged++;
            continue;
          }

          if (file.name.toLowerCase().endsWith('.pdf') && !serverOk) {
            skipped++;
            continue;
          }

          setStatus('Okunuyor: ' + file.name);
          const text = await readText(file, cleanUrl);

          if (old) {
            await db.runAsync(
              'UPDATE documents SET content = ?, size = ?, mtime = ? WHERE id = ?',
              text,
              size,
              mtime,
              old.id
            );
            await db.runAsync('DELETE FROM docs_fts WHERE rowid = ?', old.id);
            await db.runAsync(
              'INSERT INTO docs_fts (rowid, name, content) VALUES (?, ?, ?)',
              old.id,
              normalize(file.name),
              normalize(text)
            );
            await db.runAsync('DELETE FROM chunks WHERE doc_id = ?', old.id);
            updated++;
          } else {
            const res = await db.runAsync(
              'INSERT INTO documents (path, name, content, size, mtime) VALUES (?, ?, ?, ?, ?)',
              path,
              file.name,
              text,
              size,
              mtime
            );
            await db.runAsync(
              'INSERT INTO docs_fts (rowid, name, content) VALUES (?, ?, ?)',
              res.lastInsertRowId,
              normalize(file.name),
              normalize(text)
            );
            added++;
          }
        } catch (fileErr) {
          failed++;
        }
      }

      const foundPaths = new Set(found.map((f) => f.path));
      const rootPrefix = dir.name + '/';
      let removed = 0;

      for (const row of rows) {
        if (row.path.startsWith(rootPrefix) && !foundPaths.has(row.path)) {
          await db.runAsync('DELETE FROM documents WHERE id = ?', row.id);
          await db.runAsync('DELETE FROM docs_fts WHERE rowid = ?', row.id);
          await db.runAsync('DELETE FROM chunks WHERE doc_id = ?', row.id);
          removed++;
        }
      }

      const missing = await db.getAllAsync(
        `SELECT d.id, d.content FROM documents d
         WHERE NOT EXISTS (SELECT 1 FROM chunks c WHERE c.doc_id = d.id)`
      );

      let embedded = 0;
      let pending = 0;

      for (const doc of missing) {
        const pieces = chunkText(doc.content);
        if (pieces.length === 0) {
          continue;
        }
        if (!serverOk) {
          pending++;
          continue;
        }
        try {
          setStatus(`Vektörleniyor: ${embedded + 1}/${missing.length}`);
          const vectors = await embedTexts(pieces, cleanUrl);
          await db.withTransactionAsync(async () => {
            for (let i = 0; i < pieces.length; i++) {
              await db.runAsync(
                'INSERT INTO chunks (doc_id, idx, text, vec) VALUES (?, ?, ?, ?)',
                doc.id,
                i,
                pieces[i],
                JSON.stringify(vectors[i])
              );
            }
          });
          embedded++;
        } catch (embedErr) {
          pending++;
        }
      }

      setStatus(
        `${found.length} dosya bulundu: ${added} yeni, ${updated} güncellendi, ${unchanged} değişmedi, ${removed} silindi` +
          (failed > 0 ? `, ${failed} okunamadı` : '') +
          (skipped > 0 ? `, ${skipped} PDF atlandı (sunucuya ulaşılamadı)` : '') +
          `\n${embedded} belge vektörlendi` +
          (pending > 0 ? `, ${pending} belge anlam araması için bekliyor` : '')
      );

      chunkCache = null;
      setDataVersion((v) => v + 1);
    } catch (err) {
      setStatus('Senkronizasyon başarısız: ' + String(err?.message ?? err));
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>FindMyDocs</Text>
      <Button title="Klasörü senkronize et" onPress={syncFolder} />
      {status !== '' && <Text style={styles.status}>{status}</Text>}

      <TextInput
        style={styles.serverBox}
        value={serverUrl}
        onChangeText={changeServerUrl}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="Sunucu adresi (http://...:8000)"
      />

      <TextInput
        style={styles.searchBox}
        placeholder="Belgelerde ara..."
        value={query}
        onChangeText={setQuery}
      />

      {searchNote !== '' && <Text style={styles.note}>{searchNote}</Text>}

      <Text style={styles.count}>
        {shownDocs.length} belge gösteriliyor (toplam {total} belge, {chunkTotal} parça)
      </Text>

      <FlatList
        style={styles.list}
        data={shownDocs}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <Pressable onPress={() => setOpenDoc(item)}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{item.name}</Text>
              <Text style={styles.path}>{item.path}</Text>
              <Text numberOfLines={3}>{item.snippet ?? item.content}</Text>
              {(item.bm25 != null || item.semantic != null) && (
                <View style={styles.badgeRow}>
                  {item.bm25 != null && (
                    <Text style={[styles.badge, styles.badgeWord]}>Kelime eşleşmesi</Text>
                  )}
                  {item.semantic != null && (
                    <Text style={[styles.badge, styles.badgeMeaning]}>
                      Anlam {item.semantic.toFixed(2)}
                    </Text>
                  )}
                </View>
              )}
            </View>
          </Pressable>
        )}
      />

      <Modal
        visible={openDoc !== null}
        animationType="slide"
        onRequestClose={() => setOpenDoc(null)}
      >
        <View style={styles.modalContainer}>
          <Text style={styles.modalTitle}>{openDoc?.name}</Text>
          <ScrollView style={styles.modalBody}>
            <Text style={styles.modalText}>{openDoc?.content}</Text>
          </ScrollView>
          <Button title="Kapat" onPress={() => setOpenDoc(null)} />
        </View>
      </Modal>

      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#e8f0fe',
    alignItems: 'center',
    paddingTop: 80,
    paddingHorizontal: 20,
  },
  title: { fontSize: 28, fontWeight: 'bold', marginBottom: 20 },
  status: { marginTop: 10, textAlign: 'center' },
  serverBox: {
    alignSelf: 'stretch',
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 8,
    marginTop: 12,
    fontSize: 12,
    color: '#555',
  },
  searchBox: {
    alignSelf: 'stretch',
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
    fontSize: 16,
  },
  note: { marginTop: 8, color: '#b06000', textAlign: 'center' },
  count: { marginTop: 12 },
  list: { alignSelf: 'stretch', marginTop: 12 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
  },
  cardTitle: { fontWeight: 'bold', marginBottom: 4 },
  path: { color: '#777', fontSize: 12, marginBottom: 4 },
  badgeRow: { flexDirection: 'row', marginTop: 8 },
  badge: {
    fontSize: 11,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    marginRight: 6,
    overflow: 'hidden',
  },
  badgeWord: { backgroundColor: '#e6f4ea', color: '#137333' },
  badgeMeaning: { backgroundColor: '#e8f0fe', color: '#1a73e8' },
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
    paddingTop: 70,
    paddingHorizontal: 20,
    paddingBottom: 30,
  },
  modalTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 16 },
  modalBody: { flex: 1, marginBottom: 16 },
  modalText: { fontSize: 16, lineHeight: 24 },
});