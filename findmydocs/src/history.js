import { MAX_RECENT_DOCUMENTS, MAX_RECENT_SEARCHES } from './config';
import { getDb } from './db';

export const addRecentSearch = async (query) => {
  const trimmed = query.trim();
  if (!trimmed) {
    return;
  }
  const db = await getDb();
  await db.runAsync(
    'INSERT OR REPLACE INTO recent_searches (query, searched_at) VALUES (?, ?)',
    trimmed,
    Date.now()
  );
};

export const listRecentSearches = async () => {
  const db = await getDb();
  const rows = await db.getAllAsync(
    'SELECT query FROM recent_searches ORDER BY searched_at DESC LIMIT ?',
    MAX_RECENT_SEARCHES
  );
  return rows.map((r) => r.query);
};

export const clearRecentSearches = async () => {
  const db = await getDb();
  await db.runAsync('DELETE FROM recent_searches');
};

export const addRecentDocument = async (docId) => {
  const db = await getDb();
  await db.runAsync(
    'INSERT OR REPLACE INTO recent_documents (doc_id, opened_at) VALUES (?, ?)',
    docId,
    Date.now()
  );
};

export const listRecentDocuments = async () => {
  const db = await getDb();
  return db.getAllAsync(
    `SELECT d.id, d.path, d.name
     FROM recent_documents r
     JOIN documents d ON d.id = r.doc_id
     ORDER BY r.opened_at DESC
     LIMIT ?`,
    MAX_RECENT_DOCUMENTS
  );
};
