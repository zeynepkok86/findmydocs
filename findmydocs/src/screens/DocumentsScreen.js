import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../AppContext';
import DocumentCard from '../components/DocumentCard';
import TagChip from '../components/TagChip';
import { filterAndSort, SORT_OPTIONS } from '../documentList';
import { FILE_TYPES, typeColor } from '../fileTypes';
import { listAllDocuments } from '../search';
import { getTagsByDocument, listTags } from '../tags';

const ALL = { id: null, name: 'Tümü', color: '#5f6368' };

export default function DocumentsScreen({ navigation }) {
  const { dataVersion } = useApp();
  const [docs, setDocs] = useState([]);
  const [tags, setTags] = useState([]);
  const [tagsByDoc, setTagsByDoc] = useState(new Map());
  const [selectedTagId, setSelectedTagId] = useState(null);
  const [selectedType, setSelectedType] = useState(null);
  const [sortIndex, setSortIndex] = useState(0);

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
      if (selectedTagId !== null && !allTags.some((t) => t.id === selectedTagId)) {
        setSelectedTagId(null);
      }
    };
    load();
  }, [dataVersion]);

  const shownDocs = useMemo(
    () =>
      filterAndSort(docs, {
        tagId: selectedTagId,
        type: selectedType,
        sort: sort.key,
        tagsByDoc,
      }),
    [docs, tagsByDoc, selectedTagId, selectedType, sort]
  );

  const isFiltered = selectedTagId !== null || selectedType !== null;

  return (
    <View style={styles.container}>
      {tags.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterBar}
          contentContainerStyle={styles.filterContent}
        >
          {[ALL, ...tags].map((tag) => (
            <TagChip
              key={String(tag.id)}
              tag={tag}
              selected={selectedTagId === tag.id}
              onPress={() => setSelectedTagId(tag.id)}
            />
          ))}
        </ScrollView>
      )}

      {docs.length > 0 && (
        <View style={styles.toolbar}>
          <View style={styles.types}>
            {FILE_TYPES.map((type) => (
              <TagChip
                key={type}
                tag={{ name: type, color: typeColor(type) }}
                selected={selectedType === type}
                onPress={() => setSelectedType(selectedType === type ? null : type)}
              />
            ))}
          </View>
          <Pressable
            onPress={() => setSortIndex((sortIndex + 1) % SORT_OPTIONS.length)}
            hitSlop={8}
            style={({ pressed }) => [styles.sortButton, pressed && styles.dimmed]}
            accessibilityLabel={`Sıralama: ${sort.label}`}
          >
            <Ionicons name="swap-vertical" size={16} color="#1a73e8" />
            <Text style={styles.sortText}>{sort.label}</Text>
          </Pressable>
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
        <Ionicons name="add" size={30} color="#fff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f3f4' },
  filterBar: { flexGrow: 0 },
  filterContent: { paddingHorizontal: 16, paddingTop: 12 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  types: { flexDirection: 'row' },
  sortButton: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  sortText: { color: '#1a73e8', fontWeight: '600', fontSize: 14, marginLeft: 4 },
  dimmed: { opacity: 0.6 },
  list: { padding: 16, paddingTop: 8, paddingBottom: 90 },
  addButton: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#1a73e8',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  count: { color: '#5f6368', marginBottom: 8 },
  empty: { color: '#5f6368', textAlign: 'center', marginTop: 24 },
});
