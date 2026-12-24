import { assertNameIsFree, getDb } from './db';

export const TAG_COLORS = ['#1a73e8', '#d93025', '#188038', '#f29900', '#9334e6', '#12b5cb'];

export const listTags = async () => {
  const db = await getDb();
  return db.getAllAsync(
    `SELECT t.id, t.name, t.color, COUNT(dt.doc_id) AS count
     FROM tags t
     LEFT JOIN document_tags dt ON dt.tag_id = t.id
     GROUP BY t.id
     ORDER BY t.name COLLATE NOCASE`
  );
};

export const createTag = async (name, color) => {
  await assertNameIsFree('tags', name);
  const db = await getDb();
  const res = await db.runAsync(
    'INSERT INTO tags (name, color) VALUES (?, ?)',
    name.trim(),
    color
  );
  return res.lastInsertRowId;
};

export const updateTag = async (id, name, color) => {
  await assertNameIsFree('tags', name, id);
  const db = await getDb();
  await db.runAsync(
    'UPDATE tags SET name = ?, color = ? WHERE id = ?',
    name.trim(),
    color,
    id
  );
};

export const deleteTag = async (id) => {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM document_tags WHERE tag_id = ?', id);
    await db.runAsync('DELETE FROM tags WHERE id = ?', id);
  });
};

export const getDocumentTagIds = async (docId) => {
  const db = await getDb();
  const rows = await db.getAllAsync(
    'SELECT tag_id FROM document_tags WHERE doc_id = ?',
    docId
  );
  return rows.map((r) => r.tag_id);
};

export const setDocumentTag = async (docId, tagId, enabled) => {
  const db = await getDb();
  if (enabled) {
    await db.runAsync(
      'INSERT OR IGNORE INTO document_tags (doc_id, tag_id) VALUES (?, ?)',
      docId,
      tagId
    );
  } else {
    await db.runAsync(
      'DELETE FROM document_tags WHERE doc_id = ? AND tag_id = ?',
      docId,
      tagId
    );
  }
};

export const getDocumentsByTag = async (tagId) => {
  const db = await getDb();
  return db.getAllAsync(
    `SELECT d.id, d.path, d.name, d.content
     FROM documents d
     JOIN document_tags dt ON dt.doc_id = d.id
     WHERE dt.tag_id = ?
     ORDER BY d.name COLLATE NOCASE`,
    tagId
  );
};

export const getTagsByDocument = async () => {
  const db = await getDb();
  const rows = await db.getAllAsync(
    `SELECT dt.doc_id, t.id, t.name, t.color
     FROM document_tags dt
     JOIN tags t ON t.id = dt.tag_id
     ORDER BY t.name COLLATE NOCASE`
  );
  const byDoc = new Map();
  for (const row of rows) {
    const list = byDoc.get(row.doc_id) ?? [];
    list.push({ id: row.id, name: row.name, color: row.color });
    byDoc.set(row.doc_id, list);
  }
  return byDoc;
};
