import * as SQLite from 'expo-sqlite';
import { DB_NAME } from './config';
import { normalize } from './text';

const dbPromise = SQLite.openDatabaseAsync(DB_NAME);

export const getDb = () => dbPromise;

const addColumnIfMissing = async (db, table, column, type) => {
  const columns = await db.getAllAsync(`PRAGMA table_info(${table})`);
  if (!columns.some((c) => c.name === column)) {
    await db.execAsync(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  }
};

export const initDb = async () => {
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
    CREATE TABLE IF NOT EXISTS tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      color TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS document_tags (
      doc_id INTEGER NOT NULL,
      tag_id INTEGER NOT NULL,
      PRIMARY KEY (doc_id, tag_id)
    );
    CREATE TABLE IF NOT EXISTS folders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE
    );
    CREATE TABLE IF NOT EXISTS recent_searches (
      query TEXT PRIMARY KEY COLLATE NOCASE,
      searched_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS recent_documents (
      doc_id INTEGER PRIMARY KEY,
      opened_at INTEGER NOT NULL
    );
    CREATE VIRTUAL TABLE IF NOT EXISTS docs_fts USING fts5(name, content);
    DELETE FROM docs_fts;
  `);

  await addColumnIfMissing(db, 'documents', 'local_uri', 'TEXT');
  await addColumnIfMissing(db, 'documents', 'folder_id', 'INTEGER');

  const all = await db.getAllAsync('SELECT id, name, content FROM documents');
  for (const d of all) {
    await db.runAsync(
      'INSERT INTO docs_fts (rowid, name, content) VALUES (?, ?, ?)',
      d.id,
      normalize(d.name),
      normalize(d.content)
    );
  }
};

// SQLite compares only English letters case-insensitively, so "Ödev" and "ödev"
// would pass its unique constraint as two different names.
export const assertNameIsFree = async (table, name, ownId = null) => {
  const db = await dbPromise;
  const rows = await db.getAllAsync(`SELECT id, name FROM ${table}`);
  const key = normalize(name.trim());
  if (rows.some((row) => row.id !== ownId && normalize(row.name) === key)) {
    throw new Error('NAME_TAKEN');
  }
};

export const getCounts = async () => {
  const db = await dbPromise;
  const docRow = await db.getFirstAsync('SELECT COUNT(*) AS n FROM documents');
  const chunkRow = await db.getFirstAsync('SELECT COUNT(*) AS n FROM chunks');
  return { documents: docRow.n, chunks: chunkRow.n };
};

export const getDocument = async (id) => {
  const db = await dbPromise;
  return db.getFirstAsync(
    'SELECT id, path, name, content, local_uri, folder_id FROM documents WHERE id = ?',
    id
  );
};
