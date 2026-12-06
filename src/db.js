import * as SQLite from 'expo-sqlite';
import { DB_NAME } from './config';
import { normalize } from './text';

const dbPromise = SQLite.openDatabaseAsync(DB_NAME);

export const getDb = () => dbPromise;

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
    'SELECT id, path, name, content FROM documents WHERE id = ?',
    id
  );
};
