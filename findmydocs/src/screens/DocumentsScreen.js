import { useEffect, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../AppContext';
import DocumentCard from '../components/DocumentCard';
import TagChip from '../components/TagChip';
import { listAllDocuments } from '../search';
import { getTagsByDocument, listTags } from '../tags';

const ALL = { id: null, name: 'Tümü', color: '#5f6368' };

export default function DocumentsScreen({ navigation }) {
  const { dataVersion } = useApp();
  const [docs, setDocs] = useState([]);
  const [tags, setTags] = useState([]);
  const [tagsByDoc, setTagsByDoc] = useState(new Map());
  const [selectedTagId, setSelectedTagId] = useState(null);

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

  const shownDocs =
    selectedTagId === null
      ? docs
      : docs.filter((d) => (tagsByDoc.get(d.id) ?? []).some((t) => t.id === selectedTagId));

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

      <FlatList
        data={shownDocs}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <Text style={styles.count}>
            {selectedTagId === null
              ? `${docs.length} belge indekslendi`
              : `${shownDocs.length} belge bu etikette`}
          </Text>
        }
        ListEmptyComponent={
          <Text style={styles.empty}>
            {selectedTagId === null
              ? 'Henüz belge yok. Ayarlar sekmesinden bir klasörü senkronize et.'
              : 'Bu etikette belge yok. Belge ekranından etiket ekleyebilirsin.'}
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f3f4' },
  filterBar: { flexGrow: 0 },
  filterContent: { paddingHorizontal: 16, paddingTop: 12 },
  list: { padding: 16 },
  count: { color: '#5f6368', marginBottom: 8 },
  empty: { color: '#5f6368', textAlign: 'center', marginTop: 24 },
});
