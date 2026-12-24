import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../AppContext';
import DocumentCard from '../components/DocumentCard';
import FilterSheet from '../components/FilterSheet';
import TagChip from '../components/TagChip';
import { filterAndSort, SORT_OPTIONS } from '../documentList';
import { typeColor } from '../fileTypes';
import { listAllDocuments } from '../search';
import { getTagsByDocument, listTags } from '../tags';
import { createStyles, useTheme } from '../theme';

const toggle = (list, value) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

export default function DocumentsScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { dataVersion } = useApp();
  const [docs, setDocs] = useState([]);
  const [tags, setTags] = useState([]);
  const [tagsByDoc, setTagsByDoc] = useState(new Map());
  const [tagIds, setTagIds] = useState([]);
  const [types, setTypes] = useState([]);
  const [sortIndex, setSortIndex] = useState(0);
  const [filterOpen, setFilterOpen] = useState(false);

  const sort = SORT_OPTIONS[sortIndex];

  useEffect(() => {
    const load = async () => {
      const [allDocs, allTags, byDoc] = await Promise.all([
        listAllDocuments(),
        listTags(),
        getTagsByDocument(),
      ]);
      setDocs(allDocs);
      setTags(allTags);
      setTagsByDoc(byDoc);
      setTagIds((ids) => ids.filter((id) => allTags.some((t) => t.id === id)));
    };
    load();
  }, [dataVersion]);

  const shownDocs = useMemo(
    () =>
      filterAndSort(docs, {
        tagIds,
        types,
        sort: sort.key,
        tagsByDoc,
      }),
    [docs, tagsByDoc, tagIds, types, sort]
  );

  const toggleTag = (id) => setTagIds((ids) => toggle(ids, id));
  const toggleType = (type) => setTypes((current) => toggle(current, type));
  const clearFilters = () => {
    setTagIds([]);
    setTypes([]);
  };

  const activeFilters = [
    ...tags
      .filter((t) => tagIds.includes(t.id))
      .map((t) => ({ key: `tag-${t.id}`, ...t, clear: () => toggleTag(t.id) })),
    ...types.map((type) => ({
      key: type,
      name: type,
      color: typeColor(type),
      clear: () => toggleType(type),
    })),
  ];
  const isFiltered = activeFilters.length > 0;

  return (
    <View style={styles.container}>
      {docs.length > 0 && (
        <View style={styles.toolbar}>
          <Pressable
            onPress={() => setFilterOpen(true)}
            style={({ pressed }) => [
              styles.filterButton,
              isFiltered && styles.filterButtonActive,
              pressed && styles.dimmed,
            ]}
          >
            <Ionicons name="options-outline" size={18} color={colors.primary} />
            <Text style={styles.filterText}>
              {isFiltered ? `Filtrele (${activeFilters.length})` : 'Filtrele'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setSortIndex((sortIndex + 1) % SORT_OPTIONS.length)}
            hitSlop={8}
            style={({ pressed }) => [styles.sortButton, pressed && styles.dimmed]}
            accessibilityLabel={`Sıralama: ${sort.label}`}
          >
            <Ionicons name="swap-vertical" size={16} color={colors.primary} />
            <Text style={styles.sortText}>{sort.label}</Text>
          </Pressable>
        </View>
      )}

      {isFiltered && (
        <View style={styles.activeFilters}>
          {activeFilters.map(({ key, name, color, clear }) => (
            <TagChip key={key} tag={{ name: `${name}  ✕`, color }} onPress={clear} />
          ))}
        </View>
      )}

      <FlatList
        data={shownDocs}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <Text style={styles.count}>
            {isFiltered
              ? `${docs.length} belgeden ${shownDocs.length} tanesi gösteriliyor`
              : `${docs.length} belge`}
          </Text>
        }
        ListEmptyComponent={
          <Text style={styles.empty}>
            {isFiltered
              ? 'Bu filtreye uyan belge yok.'
              : 'Henüz belge yok. Ayarlar sekmesinden bir klasörü senkronize et ya da + ile not yaz.'}
          </Text>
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

      <Pressable
        onPress={() => navigation.navigate('NoteEditor')}
        style={({ pressed }) => [styles.addButton, pressed && styles.dimmed]}
        accessibilityLabel="Yeni not"
      >
        <Ionicons name="add" size={30} color={colors.onPrimary} />
      </Pressable>

      <FilterSheet
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        tags={tags}
        tagIds={tagIds}
        onToggleTag={toggleTag}
        types={types}
        onToggleType={toggleType}
        onClear={clearFilters}
        resultCount={shownDocs.length}
      />
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  container: { flex: 1, backgroundColor: colors.background },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  filterButtonActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySurface,
  },
  filterText: { color: colors.primary, fontWeight: '600', fontSize: 14, marginLeft: 6 },
  activeFilters: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, paddingTop: 10 },
  sortButton: { flexDirection: 'row', alignItems: 'center' },
  sortText: { color: colors.primary, fontWeight: '600', fontSize: 14, marginLeft: 4 },
  dimmed: { opacity: 0.6 },
  list: { padding: 16, paddingTop: 10, paddingBottom: 90 },
  addButton: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primaryFill,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  count: { color: colors.textSecondary, marginBottom: 8 },
  empty: { color: colors.textSecondary, textAlign: 'center', marginTop: 24 },
}));
