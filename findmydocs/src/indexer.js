import { Directory } from 'expo-file-system';
import { SUPPORTED_EXTENSIONS } from './config';
import { getDb } from './db';
import { isPdf, readText } from './extract';
import { deleteAllOriginals, deleteOriginal, hasOriginal, saveOriginal } from './originals';
import { clearChunkCache } from './search';
import { checkServer, cleanServerUrl, embedTexts } from './server';
import { chunkText, normalize } from './text';

const isSupported = (name) => SUPPORTED_EXTENSIONS.some((ext) => name.endsWith(ext));

const walk = (dir, prefix, out) => {
  for (const entry of dir.list()) {
    const name = entry.name.toLowerCase();
    if (name.startsWith('.') || name.startsWith('~$')) {
      continue;
    }
    if (entry instanceof Directory) {
      walk(entry, prefix + entry.name + '/', out);
    } else if (isSupported(name)) {
      out.push({ file: entry, path: prefix + entry.name });
    }
  }
};

const writeFts = async (db, id, name, text) => {
  await db.runAsync('DELETE FROM docs_fts WHERE rowid = ?', id);
  await db.runAsync(
    'INSERT INTO docs_fts (rowid, name, content) VALUES (?, ?, ?)',
    id,
    normalize(name),
    normalize(text)
  );
};

const storeOriginal = async (db, file, docId) => {
  try {
    const uri = saveOriginal(file, docId);
    await db.runAsync('UPDATE documents SET local_uri = ? WHERE id = ?', uri, docId);
    return true;
  } catch {
    return false;
  }
};

const deleteDocument = async (db, row) => {
  deleteOriginal(row.local_uri);
  await db.runAsync('DELETE FROM documents WHERE id = ?', row.id);
  await db.runAsync('DELETE FROM docs_fts WHERE rowid = ?', row.id);
  await db.runAsync('DELETE FROM chunks WHERE doc_id = ?', row.id);
  await db.runAsync('DELETE FROM document_tags WHERE doc_id = ?', row.id);
  await db.runAsync('DELETE FROM recent_documents WHERE doc_id = ?', row.id);
};

const embedMissing = async (db, serverUrl, serverOk, onProgress) => {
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
      onProgress(`Vektörleniyor: ${embedded + 1}/${missing.length}`);
      const vectors = await embedTexts(pieces, serverUrl);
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
    } catch {
      pending++;
    }
  }

  return { embedded, pending };
};

export const syncFolder = async (rawServerUrl, onProgress = () => {}) => {
  const dir = await Directory.pickDirectoryAsync();
  onProgress('Taranıyor...');

  const serverUrl = cleanServerUrl(rawServerUrl);
  const serverOk = await checkServer(serverUrl);

  const found = [];
  walk(dir, dir.name + '/', found);

  const db = await getDb();
  const rows = await db.getAllAsync(
    'SELECT id, path, size, mtime, local_uri FROM documents'
  );
  const known = new Map(rows.map((r) => [r.path, r]));

  const summary = {
    found: found.length,
    added: 0,
    updated: 0,
    unchanged: 0,
    removed: 0,
    failed: 0,
    skipped: 0,
    copied: 0,
    embedded: 0,
    pending: 0,
  };

  for (const { file, path } of found) {
    try {
      const size = file.size ?? 0;
      const mtime = file.modificationTime ?? 0;
      const old = known.get(path);

      if (old && old.size === size && old.mtime === mtime) {
        summary.unchanged++;
        if (!hasOriginal(old.local_uri) && (await storeOriginal(db, file, old.id))) {
          summary.copied++;
        }
        continue;
      }

      if (isPdf(file.name) && !serverOk) {
        summary.skipped++;
        continue;
      }

      onProgress('Okunuyor: ' + file.name);
      const text = await readText(file, serverUrl);

      let docId;
      if (old) {
        await db.runAsync(
          'UPDATE documents SET content = ?, size = ?, mtime = ? WHERE id = ?',
          text,
          size,
          mtime,
          old.id
        );
        await db.runAsync('DELETE FROM chunks WHERE doc_id = ?', old.id);
        docId = old.id;
        summary.updated++;
      } else {
        const res = await db.runAsync(
          'INSERT INTO documents (path, name, content, size, mtime) VALUES (?, ?, ?, ?, ?)',
          path,
          file.name,
          text,
          size,
          mtime
        );
        docId = res.lastInsertRowId;
        summary.added++;
      }

      await writeFts(db, docId, file.name, text);
      if (await storeOriginal(db, file, docId)) {
        summary.copied++;
      }
    } catch {
      summary.failed++;
    }
  }

  const foundPaths = new Set(found.map((f) => f.path));
  const rootPrefix = dir.name + '/';
  for (const row of rows) {
    if (row.path.startsWith(rootPrefix) && !foundPaths.has(row.path)) {
      await deleteDocument(db, row);
      summary.removed++;
    }
  }

  const { embedded, pending } = await embedMissing(db, serverUrl, serverOk, onProgress);
  summary.embedded = embedded;
  summary.pending = pending;

  clearChunkCache();
  return summary;
};

export const clearIndex = async () => {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM document_tags');
    await db.runAsync('DELETE FROM recent_documents');
    await db.runAsync('DELETE FROM chunks');
    await db.runAsync('DELETE FROM docs_fts');
    await db.runAsync('DELETE FROM documents');
  });
  deleteAllOriginals();
  clearChunkCache();
};

export const formatSyncSummary = (s) =>
  `${s.found} dosya bulundu: ${s.added} yeni, ${s.updated} güncellendi, ${s.unchanged} değişmedi, ${s.removed} silindi` +
  (s.failed > 0 ? `, ${s.failed} okunamadı` : '') +
  (s.skipped > 0 ? `, ${s.skipped} PDF atlandı (sunucuya ulaşılamadı)` : '') +
  `\n${s.embedded} belge vektörlendi` +
  (s.pending > 0 ? `, ${s.pending} belge anlam araması için bekliyor` : '') +
  (s.copied > 0 ? `\n${s.copied} orijinal dosya kopyalandı` : '');
