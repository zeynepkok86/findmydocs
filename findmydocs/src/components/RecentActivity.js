import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useApp } from '../AppContext';
import { clearRecentSearches, listRecentDocuments, listRecentSearches } from '../history';
import DocumentRow from './DocumentRow';

export default function RecentActivity({ onSelectSearch, onOpenDocument }) {
  const { dataVersion } = useApp();
  const [searches, setSearches] = useState([]);
  const [docs, setDocs] = useState([]);

  // Reload whenever the search tab comes back into view.
  useFocusEffect(
    useCallback(() => {
      listRecentSearches().then(setSearches);
      listRecentDocuments().then(setDocs);
    }, [dataVersion])
  );

  const handleClear = async () => {
    await clearRecentSearches();
    setSearches([]);
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {searches.length === 0 && docs.length === 0 && (
        <View style={styles.hint}>
          <Text style={styles.hintTitle}>Belgeyi içeriğinden bul</Text>
          <Text style={styles.hintText}>
            Aradığın konuyu yaz. Belgede geçen kelimeyi tam hatırlamasan da olur,
            FindMyDocs anlamca yakın belgeleri de bulur.
          </Text>
        </View>
      )}

      {searches.length > 0 && (
        <View style={styles.section}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>Son aramalar</Text>
            <Pressable onPress={handleClear} hitSlop={10}>
              <Text style={styles.clear}>Temizle</Text>
            </Pressable>
          </View>
          <View style={styles.chips}>
            {searches.map((query) => (
              <Pressable
                key={query}
                onPress={() => onSelectSearch(query)}
                style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
              >
                <Ionicons name="time-outline" size={15} color="#5f6368" />
                <Text style={styles.chipText} numberOfLines={1}>
                  {query}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {docs.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.title, styles.docsTitle]}>Son açılan belgeler</Text>
          {docs.map((doc) => (
            <DocumentRow key={doc.id} name={doc.name} onPress={() => onOpenDocument(doc)} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 24 },
  hint: { marginTop: 40, alignItems: 'center', paddingHorizontal: 16 },
  hintTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 8 },
  hintText: { color: '#5f6368', textAlign: 'center', lineHeight: 20 },
  section: { marginTop: 22 },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  title: { fontSize: 15, fontWeight: '600', color: '#202124' },
  docsTitle: { marginBottom: 10 },
  clear: { color: '#1a73e8', fontSize: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginRight: 8,
    marginBottom: 8,
    maxWidth: '100%',
  },
  chipText: { marginLeft: 6, fontSize: 14, color: '#202124', flexShrink: 1 },
  pressed: { opacity: 0.6 },
});
