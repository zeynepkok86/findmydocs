import { Directory } from 'expo-file-system';
import { SUPPORTED_EXTENSIONS } from './config';
import { getDb } from './db';
import { isPdf, readText } from './extract';
import { isNote, NOTE_PREFIX } from './fileTypes';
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

export const writeFts = async (db, id, name, text) => {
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

export const deleteDocument = async (db, row) => {
  deleteOriginal(row.local_uri);
  await db.runAsync('DELETE FROM documents WHERE id = ?', row.id);
  await db.runAsync('DELETE FROM docs_fts WHERE rowid = ?', row.id);
  await db.runAsync('DELETE FROM chunks WHERE doc_id = ?', row.id);
  await db.runAsync('DELETE FROM document_tags WHERE doc_id = ?', row.id);
  await db.runAsync('DELETE FROM recent_documents WHERE doc_id = ?', row.id);
};

// A note's title is written by the user and often names the topic, so it is embedded too.
const embeddingText = (doc) =>
  isNote(doc) && !doc.content.trimStart().startsWith(doc.name)
    ? `${doc.name}\n${doc.content}`
    : doc.content;

export const embedMissing = async (db, serverUrl, serverOk, onProgress = () => {}) => {
  const missing = await db.getAllAsync(
    `SELECT d.id, d.path, d.name, d.content FROM documents d
     WHERE NOT EXISTS (SELECT 1 FROM chunks c WHERE c.doc_id = d.id)`
  );

  let embedded = 0;
  let pending = 0;

  for (const doc of missing) {
    const pieces = chunkText(embeddingText(doc));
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
        // The document may have been edited or deleted while the server was working.
        const current = await db.getFirstAsync(
          'SELECT name, content FROM documents WHERE id = ?',
          doc.id
        );
        if (current?.content !== doc.content || current.name !== doc.name) {
          return;
        }
        await db.runAsync('DELETE FROM chunks WHERE doc_id = ?', doc.id);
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

const isSameFile = (row, path, size, mtime) =>
  row.path !== path &&
  row.size === size &&
  row.mtime === mtime &&
  (row.path.endsWith('/' + path) || path.endsWith('/' + row.path));

// Picking a folder and later its parent gives the same file two different paths.
// Keep one record per file and move the tags and folder of the others onto it.
const mergeDuplicates = async (db, found, rows) => {
  let kept = rows;
  let merged = 0;

  for (const { file, path } of found) {
    const size = file.size ?? 0;
    const mtime = file.modificationTime ?? 0;
    const copies = kept.filter((row) => isSameFile(row, path, size, mtime));
    if (copies.length === 0) {
      continue;
    }

    let main = kept.find((row) => row.path === path);
    if (!main) {
      main = copies.shift();
      await db.runAsync('UPDATE documents SET path = ? WHERE id = ?', path, main.id);
      main.path = path;
    }
    for (const copy of copies) {
      await db.runAsync(
        `INSERT OR IGNORE INTO document_tags (doc_id, tag_id)
         SELECT ?, tag_id FROM document_tags WHERE doc_id = ?`,
        main.id,
        copy.id
      );
      await db.runAsync(
        `UPDATE documents
         SET folder_id = COALESCE(folder_id, (SELECT folder_id FROM documents WHERE id = ?))
         WHERE id = ?`,
        copy.id,
        main.id
      );
      await deleteDocument(db, copy);
      kept = kept.filter((row) => row !== copy);
      merged++;
    }
  }
  return { rows: kept, merged };
};

export const syncFolder = async (rawServerUrl, onProgress = () => {}) => {
  const dir = await Directory.pickDirectoryAsync();
  onProgress('Taranıyor...');

  const serverUrl = cleanServerUrl(rawServerUrl);
  const serverOk = await checkServer(serverUrl);

  const found = [];
  walk(dir, dir.name + '/', found);

  const db = await getDb();
  const { rows, merged } = await mergeDuplicates(
    db,
    found,
    await db.getAllAsync('SELECT id, path, size, mtime, local_uri FROM documents')
  );
  const known = new Map(rows.map((r) => [r.path, r]));

  const summary = {
    found: found.length,
    added: 0,
    updated: 0,
    unchanged: 0,
    removed: 0,
    merged,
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
    // Notes exist only inside the app, so they are never cleared with the index.
    const synced = `SELECT id FROM documents WHERE path NOT LIKE '${NOTE_PREFIX}%'`;
    await db.runAsync(`DELETE FROM document_tags WHERE doc_id IN (${synced})`);
    await db.runAsync(`DELETE FROM recent_documents WHERE doc_id IN (${synced})`);
    await db.runAsync(`DELETE FROM chunks WHERE doc_id IN (${synced})`);
    await db.runAsync(`DELETE FROM docs_fts WHERE rowid IN (${synced})`);
    await db.runAsync(`DELETE FROM documents WHERE id IN (${synced})`);
  });
  deleteAllOriginals();
  clearChunkCache();
};

export const formatSyncSummary = (s) =>
  `${s.found} dosya bulundu: ${s.added} yeni, ${s.updated} güncellendi, ${s.unchanged} değişmedi, ${s.removed} silindi` +
  (s.merged > 0 ? `, ${s.merged} yinelenen kayıt birleştirildi` : '') +
  (s.failed > 0 ? `, ${s.failed} okunamadı` : '') +
  (s.skipped > 0 ? `, ${s.skipped} PDF atlandı (sunucuya ulaşılamadı)` : '') +
  `\n${s.embedded} belge vektörlendi` +
  (s.pending > 0 ? `, ${s.pending} belge anlam araması için bekliyor` : '') +
  (s.copied > 0 ? `\n${s.copied} orijinal dosya kopyalandı` : '');
