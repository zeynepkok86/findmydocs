import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../AppContext';
import DocumentCard from '../components/DocumentCard';
import { getDocumentsByTag, getTagsByDocument } from '../tags';
import { createStyles, useTheme } from '../theme';

export default function TagDocumentsScreen({ route, navigation }) {
  const { colors } = useTheme();
  const styles = useStyles();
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
        <ActivityIndicator size="large" color={colors.primary} />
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

const useStyles = createStyles((colors) => ({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 16 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  dot: { width: 12, height: 12, borderRadius: 6, marginRight: 8 },
  count: { color: colors.textSecondary },
  empty: { alignItems: 'center', marginTop: 40, paddingHorizontal: 24 },
  emptyText: { color: colors.textSecondary, textAlign: 'center', lineHeight: 20, marginTop: 12 },
}));
