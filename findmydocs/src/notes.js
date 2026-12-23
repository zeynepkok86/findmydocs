import { getDb } from './db';
import { NOTE_PREFIX } from './fileTypes';
import { deleteDocument, embedMissing, writeFts } from './indexer';
import { clearChunkCache } from './search';
import { checkServer, cleanServerUrl } from './server';

const MAX_AUTO_TITLE = 40;

// Notes without a title are named after their first non-empty line.
export const noteTitle = (title, content) => {
  const firstLine = content.split('\n').find((line) => line.trim()) ?? '';
  return title.trim() || firstLine.trim().slice(0, MAX_AUTO_TITLE);
};

export const createNote = async (title, content) => {
  const db = await getDb();
  const now = Date.now();
  const name = noteTitle(title, content);
  const res = await db.runAsync(
    'INSERT INTO documents (path, name, content, size, mtime) VALUES (?, ?, ?, ?, ?)',
    NOTE_PREFIX + now,
    name,
    content,
    content.length,
    now
  );
  await writeFts(db, res.lastInsertRowId, name, content);
  return res.lastInsertRowId;
};

export const updateNote = async (id, title, content) => {
  const db = await getDb();
  const name = noteTitle(title, content);
  await db.runAsync(
    'UPDATE documents SET name = ?, content = ?, size = ?, mtime = ? WHERE id = ?',
    name,
    content,
    content.length,
    Date.now(),
    id
  );
  await db.runAsync('DELETE FROM chunks WHERE doc_id = ?', id);
  await writeFts(db, id, name, content);
  clearChunkCache();
};

export const deleteNote = async (id) => {
  const db = await getDb();
  await deleteDocument(db, { id, local_uri: null });
  clearChunkCache();
};

// Runs one at a time so that two quick saves never embed the same note twice.
let embedQueue = Promise.resolve();

export const embedNotes = (rawServerUrl) => {
  embedQueue = embedQueue.then(async () => {
    try {
      const serverUrl = cleanServerUrl(rawServerUrl);
      if (await checkServer(serverUrl)) {
        await embedMissing(await getDb(), serverUrl, true);
        clearChunkCache();
      }
    } catch {
      // The next folder sync picks up whatever is still missing.
    }
  });
  return embedQueue;
};
