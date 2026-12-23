import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../AppContext';
import DocumentCard from '../components/DocumentCard';
import { getDocumentsByTag, getTagsByDocument } from '../tags';

export default function TagDocumentsScreen({ route, navigation }) {
  const { id, name, color } = route.params;
  const { dataVersion } = useApp();
  const [docs, setDocs] = useState(null);
  const [tagsByDoc, setTagsByDoc] = useState(new Map());

  useEffect(() => {
    const load = async () => {
      const [tagDocs, byDoc] = await Promise.all([
        getDocumentsByTag(id),
        getTagsByDocument(),
      ]);
      setDocs(tagDocs);
      setTagsByDoc(byDoc);
    };
    load();
  }, [id, dataVersion]);

  if (docs === null) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1a73e8" />
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.list}
      data={docs}
      keyExtractor={(item) => String(item.id)}
      ListHeaderComponent={
        <View style={styles.header}>
          <View style={[styles.dot, { backgroundColor: color }]} />
          <Text style={styles.count}>{docs.length} belge</Text>
        </View>
      }
      ListEmptyComponent={
        <View style={styles.empty}>
          <Ionicons name="pricetag-outline" size={44} color={color} />
          <Text style={styles.emptyText}>
            "{name}" etiketinde belge yok. Bir belgeyi açıp üstteki etiketlerden
            ekleyebilirsin.
          </Text>
        </View>
      }
      renderItem={({ item }) => (
        <DocumentCard
          doc={item}
          tags={tagsByDoc.get(item.id)}
          onPress={() =>
            navigation.navigate('Document', { id: item.id, name: item.name })
          }
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f3f4' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 16 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  dot: { width: 12, height: 12, borderRadius: 6, marginRight: 8 },
  count: { color: '#5f6368' },
  empty: { alignItems: 'center', marginTop: 40, paddingHorizontal: 24 },
  emptyText: { color: '#5f6368', textAlign: 'center', lineHeight: 20, marginTop: 12 },
});
