import { useEffect, useState } from 'react';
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
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as SQLite from 'expo-sqlite';

const dbPromise = SQLite.openDatabaseAsync('findmydocs.db');

const normalize = (text) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .toLowerCase();

export default function App() {
  const [ready, setReady] = useState(false);
  const [shownDocs, setShownDocs] = useState([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState('');
  const [openDoc, setOpenDoc] = useState(null);

  const refresh = async (q) => {
    const db = await dbPromise;

    const countRow = await db.getFirstAsync('SELECT COUNT(*) AS n FROM documents');
    setTotal(countRow.n);

    const tokens = normalize(q).split(/[^a-z0-9]+/).filter(Boolean);

    if (tokens.length === 0) {
      const rows = await db.getAllAsync(
        'SELECT id, name, content, NULL AS score FROM documents ORDER BY id DESC'
      );
      setShownDocs(rows);
      return;
    }

    const ftsQuery = tokens.map((t) => `${t}*`).join(' OR ');
    const rows = await db.getAllAsync(
      `SELECT d.id, d.name, d.content, bm25(docs_fts) AS score
       FROM docs_fts
       JOIN documents d ON d.id = docs_fts.rowid
       WHERE docs_fts MATCH ?
       ORDER BY score`,
      ftsQuery
    );
    setShownDocs(rows);
  };

  useEffect(() => {
    const init = async () => {
      const db = await dbPromise;
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS documents (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          content TEXT NOT NULL
        );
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
    if (ready) {
      refresh(query);
    }
  }, [query, ready]);

  const pickDocuments = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: [
        'application/pdf',
        'text/plain',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ],
      copyToCacheDirectory: true,
      multiple: true,
    });

    if (result.canceled) {
      return;
    }

    const db = await dbPromise;
    for (const file of result.assets) {
      if (file.mimeType !== 'text/plain') {
        continue;
      }
      const text = await new File(file.uri).text();

      const existing = await db.getFirstAsync(
        'SELECT id FROM documents WHERE name = ?',
        file.name
      );
      if (existing) {
        await db.runAsync('DELETE FROM documents WHERE id = ?', existing.id);
        await db.runAsync('DELETE FROM docs_fts WHERE rowid = ?', existing.id);
      }

      const res = await db.runAsync(
        'INSERT INTO documents (name, content) VALUES (?, ?)',
        file.name,
        text
      );
      await db.runAsync(
        'INSERT INTO docs_fts (rowid, name, content) VALUES (?, ?, ?)',
        res.lastInsertRowId,
        normalize(file.name),
        normalize(text)
      );
    }
    await refresh(query);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>FindMyDocs</Text>
      <Button title="Belge ekle" onPress={pickDocuments} />

      <TextInput
        style={styles.searchBox}
        placeholder="Belgelerde ara..."
        value={query}
        onChangeText={setQuery}
      />

      <Text style={styles.count}>
        {shownDocs.length} belge gösteriliyor (toplam {total})
      </Text>

      <FlatList
        style={styles.list}
        data={shownDocs}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <Pressable onPress={() => setOpenDoc(item)}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{item.name}</Text>
              <Text numberOfLines={2}>{item.content}</Text>
              {item.score !== null && (
                <Text style={styles.score}>BM25 skoru: {item.score.toFixed(3)}</Text>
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
  searchBox: {
    alignSelf: 'stretch',
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    marginTop: 16,
    fontSize: 16,
  },
  count: { marginTop: 12 },
  list: { alignSelf: 'stretch', marginTop: 12 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
  },
  cardTitle: { fontWeight: 'bold', marginBottom: 4 },
  score: { marginTop: 6, color: '#555', fontSize: 12 },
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