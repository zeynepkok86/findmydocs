import { useEffect, useLayoutEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../AppContext';
import DocumentCard from '../components/DocumentCard';
import { getDocumentsByFolder } from '../folders';
import { getTagsByDocument } from '../tags';
import { createStyles, useTheme } from '../theme';

export default function FolderDocumentsScreen({ route, navigation }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { id, name } = route.params;
  const { dataVersion } = useApp();
  const [docs, setDocs] = useState(null);
  const [tagsByDoc, setTagsByDoc] = useState(new Map());

  useEffect(() => {
    const load = async () => {
      const [folderDocs, byDoc] = await Promise.all([
        getDocumentsByFolder(id),
        getTagsByDocument(),
      ]);
      setDocs(folderDocs);
      setTagsByDoc(byDoc);
    };
    load();
  }, [id, dataVersion]);

  const isEmpty = docs === null || docs.length === 0;

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: isEmpty
        ? undefined
        : () => (
            <Pressable
              hitSlop={10}
              onPress={() => navigation.navigate('FolderPicker', { id, name })}
            >
              <Text style={styles.headerButton}>Ekle / çıkar</Text>
            </Pressable>
          ),
    });
  }, [navigation, isEmpty, id, name, styles]);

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
        isEmpty ? null : <Text style={styles.count}>{docs.length} belge</Text>
      }
      ListEmptyComponent={
        <View style={styles.empty}>
          <Ionicons name="folder-open-outline" size={48} color={colors.primary} />
          <Text style={styles.emptyText}>Bu klasör boş.</Text>
          <Pressable
            onPress={() => navigation.navigate('FolderPicker', { id, name })}
            style={({ pressed }) => [styles.addButton, pressed && styles.dimmed]}
          >
            <Text style={styles.addText}>Belge ekle</Text>
          </Pressable>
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
  headerButton: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '600',
    paddingHorizontal: 6,
  },
  count: { color: colors.textSecondary, marginBottom: 10 },
  empty: { alignItems: 'center', marginTop: 48 },
  emptyText: { color: colors.textSecondary, marginTop: 12, marginBottom: 18 },
  addButton: {
    backgroundColor: colors.primaryFill,
    borderRadius: 10,
    paddingHorizontal: 28,
    paddingVertical: 12,
  },
  addText: { color: colors.onPrimary, fontWeight: '600', fontSize: 15 },
  dimmed: { opacity: 0.6 },
}));
