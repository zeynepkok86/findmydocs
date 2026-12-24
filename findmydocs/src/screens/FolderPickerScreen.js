import { useEffect, useLayoutEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../AppContext';
import { documentType, typeColor } from '../fileTypes';
import { getFolderByDocument, updateFolderDocuments } from '../folders';
import { listAllDocuments } from '../search';
import { createStyles, useTheme } from '../theme';
import { useSearch } from '../useSearch';

export default function FolderPickerScreen({ route, navigation }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { id: folderId } = route.params;
  const { notifyDataChanged } = useApp();
  const [query, setQuery] = useState('');
  const { rows: results, note, loading } = useSearch(query);
  const [docs, setDocs] = useState([]);
  const [folderByDoc, setFolderByDoc] = useState(new Map());
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    const load = async () => {
      const [allDocs, byDoc] = await Promise.all([
        listAllDocuments(),
        getFolderByDocument(),
      ]);
      const inside = allDocs.filter((doc) => byDoc.get(doc.id)?.id === folderId);
      setDocs(allDocs);
      setFolderByDoc(byDoc);
      setSelected(new Set(inside.map((doc) => doc.id)));
    };
    load();
  }, [folderId]);

  const hasQuery = query.trim() !== '';
  const shown = hasQuery ? results : docs;
  const allShownSelected =
    selected !== null && shown.length > 0 && shown.every((doc) => selected.has(doc.id));

  const setMany = (ids, enabled) => {
    const next = new Set(selected);
    for (const id of ids) {
      if (enabled) {
        next.add(id);
      } else {
        next.delete(id);
      }
    }
    setSelected(next);
  };

  useLayoutEffect(() => {
    const handleSave = async () => {
      const isInside = (doc) => folderByDoc.get(doc.id)?.id === folderId;
      const added = docs.filter((doc) => selected.has(doc.id) && !isInside(doc));
      const removed = docs.filter((doc) => !selected.has(doc.id) && isInside(doc));
      try {
        await updateFolderDocuments(
          folderId,
          added.map((doc) => doc.id),
          removed.map((doc) => doc.id)
        );
        notifyDataChanged();
        navigation.goBack();
      } catch {
        Alert.alert('Klasör güncellenemedi', 'Lütfen tekrar dene.');
      }
    };

    navigation.setOptions({
      headerLeft: () => (
        <Pressable onPress={() => navigation.goBack()} hitSlop={10}>
          <Text style={styles.cancel}>Vazgeç</Text>
        </Pressable>
      ),
      headerRight: () => (
        <Pressable onPress={handleSave} disabled={selected === null} hitSlop={10}>
          <Text style={styles.save}>Kaydet</Text>
        </Pressable>
      ),
    });
  }, [navigation, folderId, docs, folderByDoc, selected, styles, notifyDataChanged]);

  if (selected === null) {
    return <ActivityIndicator style={styles.loading} color={colors.primary} />;
  }

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.searchBox}
        placeholder="Belgelerinde içeriğe göre ara"
        placeholderTextColor={colors.muted}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        clearButtonMode="while-editing"
        returnKeyType="search"
      />
      {note !== '' && <Text style={styles.note}>{note}</Text>}

      <View style={styles.toolbar}>
        <Text style={styles.count}>{selected.size} belge seçili</Text>
        {!loading && shown.length > 0 && (
          <Pressable
            hitSlop={10}
            onPress={() =>
              setMany(
                shown.map((doc) => doc.id),
                !allShownSelected
              )
            }
          >
            <Text style={styles.selectAll}>
              {allShownSelected ? 'Seçimi kaldır' : 'Tümünü seç'}
            </Text>
          </Pressable>
        )}
      </View>

      {loading ? (
        <ActivityIndicator style={styles.loading} color={colors.primary} />
      ) : (
        <FlatList
          data={shown}
          extraData={selected}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <Text style={styles.empty}>
              {hasQuery ? 'Bu aramayla eşleşen belge bulunamadı.' : 'Henüz belge yok.'}
            </Text>
          }
          renderItem={({ item }) => {
            const checked = selected.has(item.id);
            const folder = folderByDoc.get(item.id);
            const type = documentType(item);
            return (
              <Pressable
                onPress={() => setMany([item.id], !checked)}
                style={({ pressed }) => [styles.row, pressed && styles.dimmed]}
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}
              >
                <Ionicons
                  name={checked ? 'checkbox' : 'square-outline'}
                  size={24}
                  color={checked ? colors.primary : colors.muted}
                />
                <View style={styles.rowBody}>
                  <Text style={styles.name} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.detail} numberOfLines={1}>
                    {folder && folder.id !== folderId
                      ? `Şu an "${folder.name}" klasöründe`
                      : item.content.replace(/\s+/g, ' ').slice(0, 80)}
                  </Text>
                </View>
                <Text style={[styles.type, { backgroundColor: typeColor(type) }]}>
                  {type}
                </Text>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  container: { flex: 1, backgroundColor: colors.background },
  loading: { marginTop: 40 },
  cancel: { color: colors.textSecondary, fontSize: 16 },
  save: { color: colors.primary, fontSize: 16, fontWeight: '600' },
  searchBox: {
    backgroundColor: colors.surface,
    color: colors.text,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    margin: 16,
    marginBottom: 0,
  },
  note: { color: colors.warning, fontSize: 13, marginHorizontal: 16, marginTop: 8 },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  count: { color: colors.textSecondary },
  selectAll: { color: colors.primary, fontWeight: '600' },
  list: { paddingHorizontal: 16, paddingBottom: 40 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  dimmed: { opacity: 0.6 },
  rowBody: { flex: 1, marginHorizontal: 12 },
  name: { color: colors.text, fontSize: 15, fontWeight: '600' },
  detail: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  type: {
    color: colors.onPrimary,
    fontSize: 10,
    fontWeight: 'bold',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
  },
  empty: { color: colors.textSecondary, textAlign: 'center', marginTop: 24 },
}));
