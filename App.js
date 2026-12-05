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
import Storage from 'expo-sqlite/kv-store';
import { DEFAULT_SERVER, SEARCH_DELAY_MS } from './src/config';
import { getCounts, initDb } from './src/db';
import { formatSyncSummary, syncFolder } from './src/indexer';
import { search } from './src/search';

export default function App() {
  const [ready, setReady] = useState(false);
  const [shownDocs, setShownDocs] = useState([]);
  const [counts, setCounts] = useState({ documents: 0, chunks: 0 });
  const [query, setQuery] = useState('');
  const [searchNote, setSearchNote] = useState('');
  const [openDoc, setOpenDoc] = useState(null);
  const [status, setStatus] = useState('');
  const [serverUrl, setServerUrl] = useState(DEFAULT_SERVER);
  const [dataVersion, setDataVersion] = useState(0);
  const requestId = useRef(0);

  useEffect(() => {
    const init = async () => {
      const savedUrl = await Storage.getItem('serverUrl');
      if (savedUrl) {
        setServerUrl(savedUrl);
      }
      await initDb();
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
      setCounts(await getCounts());
      const result = await search(query, serverUrl);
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

  const handleSync = async () => {
    try {
      const summary = await syncFolder(serverUrl, setStatus);
      setStatus(formatSyncSummary(summary));
      setDataVersion((v) => v + 1);
    } catch (err) {
      setStatus('Senkronizasyon başarısız: ' + String(err?.message ?? err));
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>FindMyDocs</Text>
      <Button title="Klasörü senkronize et" onPress={handleSync} />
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
        {shownDocs.length} belge gösteriliyor (toplam {counts.documents} belge, {counts.chunks} parça)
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