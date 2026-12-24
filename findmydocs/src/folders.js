import { assertNameIsFree, getDb } from './db';

export const MAX_FOLDER_NAME = 40;

export const listFolders = async () => {
  const db = await getDb();
  return db.getAllAsync(
    `SELECT f.id, f.name, COUNT(d.id) AS count
     FROM folders f
     LEFT JOIN documents d ON d.folder_id = f.id
     GROUP BY f.id
     ORDER BY f.name COLLATE NOCASE`
  );
};

export const createFolder = async (name) => {
  await assertNameIsFree('folders', name);
  const db = await getDb();
  const res = await db.runAsync('INSERT INTO folders (name) VALUES (?)', name.trim());
  return res.lastInsertRowId;
};

export const renameFolder = async (id, name) => {
  await assertNameIsFree('folders', name, id);
  const db = await getDb();
  await db.runAsync('UPDATE folders SET name = ? WHERE id = ?', name.trim(), id);
};

// Deleting a folder never deletes the documents inside it.
export const deleteFolder = async (id) => {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE documents SET folder_id = NULL WHERE folder_id = ?', id);
    await db.runAsync('DELETE FROM folders WHERE id = ?', id);
  });
};

export const getDocumentsByFolder = async (folderId) => {
  const db = await getDb();
  return db.getAllAsync(
    `SELECT id, path, name, content, mtime
     FROM documents
     WHERE folder_id = ?
     ORDER BY name COLLATE NOCASE`,
    folderId
  );
};

export const getFolderByDocument = async () => {
  const db = await getDb();
  const rows = await db.getAllAsync(
    `SELECT d.id AS doc_id, f.id, f.name
     FROM documents d
     JOIN folders f ON f.id = d.folder_id`
  );
  return new Map(rows.map((row) => [row.doc_id, { id: row.id, name: row.name }]));
};

// A document lives in one folder at a time, so adding it here also moves it out of
// its previous folder. A null folder leaves the document without one.
export const moveDocument = async (docId, folderId) => {
  const db = await getDb();
  await db.runAsync('UPDATE documents SET folder_id = ? WHERE id = ?', folderId, docId);
};

export const updateFolderDocuments = async (folderId, addedIds, removedIds) => {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const docId of addedIds) {
      await moveDocument(docId, folderId);
    }
    for (const docId of removedIds) {
      await moveDocument(docId, null);
    }
  });
};
