import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Text,
  TextInput,
  View,
} from 'react-native';
import DocumentCard from '../components/DocumentCard';
import RecentActivity from '../components/RecentActivity';
import { addRecentSearch } from '../history';
import { tokenize } from '../text';
import { createStyles, useTheme } from '../theme';
import { useSearch } from '../useSearch';

export default function SearchScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [query, setQuery] = useState('');
  const { rows: results, query: resultQuery, note, loading } = useSearch(query);

  const tokens = useMemo(() => tokenize(resultQuery), [resultQuery]);

  const hasQuery = query.trim() !== '';

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.searchBox}
        placeholder="Belgelerinde ne arıyorsun?"
        placeholderTextColor={colors.muted}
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
        <ActivityIndicator style={styles.loading} color={colors.primary} />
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

const useStyles = createStyles((colors) => ({
  container: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 16 },
  searchBox: {
    backgroundColor: colors.surface,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 12,
    fontSize: 16,
    color: colors.text,
  },
  note: { marginTop: 8, color: colors.warning, textAlign: 'center' },
  loading: { marginTop: 24 },
  list: { paddingTop: 12, paddingBottom: 24 },
  count: { color: colors.textSecondary, marginBottom: 8 },
  empty: { color: colors.textSecondary, textAlign: 'center', marginTop: 24 },
}));
