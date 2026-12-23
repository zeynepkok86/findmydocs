import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useApp } from '../AppContext';
import DocumentCard from '../components/DocumentCard';
import RecentActivity from '../components/RecentActivity';
import { SEARCH_DELAY_MS } from '../config';
import { addRecentSearch } from '../history';
import { search } from '../search';
import { tokenize } from '../text';

export default function SearchScreen({ navigation }) {
  const { serverUrl, dataVersion } = useApp();
  const [query, setQuery] = useState('');
  const [resultQuery, setResultQuery] = useState('');
  const [results, setResults] = useState([]);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);

  const tokens = useMemo(() => tokenize(resultQuery), [resultQuery]);

  useEffect(() => {
    const id = ++requestId.current;
    const trimmed = query.trim();

    if (!trimmed) {
      setResults([]);
      setResultQuery('');
      setNote('');
      setLoading(false);
      return;
    }

    setLoading(true);
    const timer = setTimeout(async () => {
      const result = await search(trimmed, serverUrl);
      if (id === requestId.current) {
        setResults(result.rows);
        setResultQuery(trimmed);
        setNote(result.note);
        setLoading(false);
      }
    }, SEARCH_DELAY_MS);

    return () => clearTimeout(timer);
  }, [query, serverUrl, dataVersion]);

  const hasQuery = query.trim() !== '';

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.searchBox}
        placeholder="Belgelerinde ne arıyorsun?"
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        clearButtonMode="while-editing"
        returnKeyType="search"
        onSubmitEditing={() => addRecentSearch(query)}
      />

      {note !== '' && <Text style={styles.note}>{note}</Text>}

      {!hasQuery && (
        <RecentActivity
          onSelectSearch={setQuery}
          onOpenDocument={(doc) =>
            navigation.navigate('Document', { id: doc.id, name: doc.name })
          }
        />
      )}

      {hasQuery && loading && (
        <ActivityIndicator style={styles.loading} color="#1a73e8" />
      )}

      {hasQuery && !loading && (
        <FlatList
          data={results}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <Text style={styles.count}>{results.length} sonuç</Text>
          }
          ListEmptyComponent={
            <Text style={styles.empty}>Bu aramayla eşleşen belge bulunamadı.</Text>
          }
          renderItem={({ item }) => (
            <DocumentCard
              doc={item}
              tokens={tokens}
              onPress={() => {
                addRecentSearch(resultQuery);
                navigation.navigate('Document', {
                  id: item.id,
                  name: item.name,
                  query: resultQuery,
                  snippet: item.snippet ?? null,
                });
              }}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f3f4', paddingHorizontal: 16 },
  searchBox: {
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 12,
    fontSize: 16,
  },
  note: { marginTop: 8, color: '#b06000', textAlign: 'center' },
  loading: { marginTop: 24 },
  list: { paddingTop: 12, paddingBottom: 24 },
  count: { color: '#5f6368', marginBottom: 8 },
  empty: { color: '#5f6368', textAlign: 'center', marginTop: 24 },
});
