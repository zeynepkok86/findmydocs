import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../AppContext';
import CopyActions from '../components/CopyActions';
import DocumentRow from '../components/DocumentRow';
import FolderSheet from '../components/FolderSheet';
import HighlightedText from '../components/HighlightedText';
import TagChip from '../components/TagChip';
import TextSelection from '../components/TextSelection';
import { getDocument } from '../db';
import { displayPath, documentType, isNote } from '../fileTypes';
import { createFolder, listFolders, moveDocument } from '../folders';
import { findMatches, findTargetParagraph } from '../highlight';
import { addRecentDocument } from '../history';
import { deleteNote } from '../notes';
import { hasOriginal } from '../originals';
import { findSimilarDocuments } from '../search';
import { getDocumentTagIds, listTags, setDocumentTag } from '../tags';
import { tokenize } from '../text';
import { createStyles, useTheme } from '../theme';

const VIEWABLE_TYPES = ['PDF', 'DOCX'];

export default function DocumentScreen({ route, navigation }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { id, query = '', snippet = null } = route.params;
  const { dataVersion, notifyDataChanged } = useApp();
  const [doc, setDoc] = useState(null);
  const [similar, setSimilar] = useState({ ready: false, documents: [] });
  const [allTags, setAllTags] = useState([]);
  const [docTagIds, setDocTagIds] = useState(new Set());
  const [folders, setFolders] = useState([]);
  const [folderSheetOpen, setFolderSheetOpen] = useState(false);
  const [tab, setTab] = useState('text');
  const [selecting, setSelecting] = useState(false);
  const scrollRef = useRef(null);
  const hasScrolled = useRef(false);

  const tokens = useMemo(() => tokenize(query), [query]);

  useEffect(() => {
    const load = async () => {
      const [document, similarDocs] = await Promise.all([
        getDocument(id),
        findSimilarDocuments(id).catch(() => ({ ready: false, documents: [] })),
      ]);
      if (document) {
        setSimilar(similarDocs);
        setDoc(document);
      }
    };
    load();
  }, [id, dataVersion]);

  useEffect(() => {
    addRecentDocument(id);
  }, [id]);

  useEffect(() => {
    listTags().then(setAllTags);
    listFolders().then(setFolders);
    getDocumentTagIds(id).then((ids) => setDocTagIds(new Set(ids)));
  }, [id, dataVersion]);

  const toggleTag = async (tagId) => {
    const enabled = !docTagIds.has(tagId);
    await setDocumentTag(id, tagId, enabled);
    const next = new Set(docTagIds);
    if (enabled) {
      next.add(tagId);
    } else {
      next.delete(tagId);
    }
    setDocTagIds(next);
    notifyDataChanged();
  };

  const handleMove = async (folderId) => {
    setFolderSheetOpen(false);
    await moveDocument(id, folderId);
    notifyDataChanged();
  };

  const handleCreateFolder = async (name) => {
    await handleMove(await createFolder(name));
  };

  const canEdit = doc !== null && isNote(doc);

  const canOpenOriginal =
    doc !== null &&
    VIEWABLE_TYPES.includes(documentType(doc)) &&
    hasOriginal(doc.local_uri);

  useLayoutEffect(() => {
    const confirmDelete = () => {
      Alert.alert('Notu sil', `"${doc.name}" kalıcı olarak silinecek. Devam edilsin mi?`, [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteNote(id);
              navigation.goBack();
              notifyDataChanged();
            } catch {
              Alert.alert('Not silinemedi', 'Lütfen tekrar dene.');
            }
          },
        },
      ]);
    };

    navigation.setOptions({
      title: doc?.name ?? route.params.name,
      headerRight: canEdit
        ? () => (
            <View style={styles.headerActions}>
              <Pressable
                hitSlop={8}
                onPress={() => navigation.navigate('NoteEditor', { id })}
              >
                <Text style={styles.headerButton}>Düzenle</Text>
              </Pressable>
              <Pressable hitSlop={8} onPress={confirmDelete} accessibilityLabel="Notu sil">
                <Ionicons name="trash-outline" size={21} color={colors.danger} />
              </Pressable>
            </View>
          )
        : canOpenOriginal
        ? () => (
            <Pressable
              hitSlop={10}
              onPress={() =>
                navigation.navigate('Original', { uri: doc.local_uri, name: doc.name })
              }
            >
              <Text style={styles.headerButton}>Orijinal</Text>
            </Pressable>
          )
        : undefined,
    });
  }, [navigation, canEdit, canOpenOriginal, doc, id, route.params.name, styles, colors, notifyDataChanged]);

  const paragraphs = useMemo(() => (doc ? doc.content.split('\n') : []), [doc]);

  const matchCount = useMemo(
    () => (doc ? findMatches(doc.content, tokens).length : 0),
    [doc, tokens]
  );

  const targetIndex = useMemo(
    () => findTargetParagraph(paragraphs, tokens, snippet),
    [paragraphs, tokens, snippet]
  );

  const handleTargetLayout = (event) => {
    if (hasScrolled.current) {
      return;
    }
    hasScrolled.current = true;
    const { y } = event.nativeEvent.layout;
    scrollRef.current?.scrollTo({ y: Math.max(0, y - 24), animated: true });
  };

  if (!doc) {
    return <ActivityIndicator style={styles.loading} color={colors.primary} />;
  }

  if (selecting) {
    return <TextSelection text={doc.content} onDone={() => setSelecting(false)} />;
  }

  const folder = folders.find((f) => f.id === doc.folder_id);

  let banner = null;
  if (query) {
    if (matchCount > 0) {
      banner = `"${query}" için ${matchCount} kelime eşleşmesi vurgulandı`;
    } else if (targetIndex !== -1) {
      banner = `"${query}" kelime olarak geçmiyor, anlamca en yakın bölüm işaretlendi`;
    }
  }

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.container}
      contentContainerStyle={styles.content}
    >
      <View style={styles.meta}>
        <Text style={styles.type}>{documentType(doc)}</Text>
        <Text style={styles.path}>{displayPath(doc)}</Text>
      </View>

      <Pressable
        onPress={() => setFolderSheetOpen(true)}
        hitSlop={6}
        style={({ pressed }) => [styles.folderButton, pressed && styles.dimmed]}
      >
        <Ionicons
          name={folder ? 'folder' : 'folder-outline'}
          size={18}
          color={colors.primary}
        />
        <Text style={styles.folderText} numberOfLines={1}>
          {folder ? folder.name : 'Klasöre ekle'}
        </Text>
        <Ionicons name="chevron-forward" size={14} color={colors.muted} />
      </Pressable>

      <FolderSheet
        visible={folderSheetOpen}
        onClose={() => setFolderSheetOpen(false)}
        folders={folders}
        folderId={folder?.id ?? null}
        onSelect={handleMove}
        onCreate={handleCreateFolder}
      />

      <View style={styles.tagSection}>
        {allTags.length === 0 ? (
          <Text style={styles.tagHint}>
            Etiket eklemek için önce Etiketler sekmesinden etiket oluştur.
          </Text>
        ) : (
          <View style={styles.tagRow}>
            {allTags.map((tag) => (
              <TagChip
                key={tag.id}
                tag={tag}
                selected={docTagIds.has(tag.id)}
                onPress={() => toggleTag(tag.id)}
              />
            ))}
          </View>
        )}
      </View>

      <View style={styles.tabs}>
        <Pressable
          onPress={() => setTab('text')}
          style={[styles.tab, tab === 'text' && styles.tabActive]}
        >
          <Text style={[styles.tabLabel, tab === 'text' && styles.tabLabelActive]}>
            Metin
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setTab('similar')}
          style={[styles.tab, tab === 'similar' && styles.tabActive]}
        >
          <Text style={[styles.tabLabel, tab === 'similar' && styles.tabLabelActive]}>
            Benzer belgeler ({similar.documents.length})
          </Text>
        </Pressable>
      </View>

      {tab === 'similar' ? (
        <>
          {similar.documents.map((item) => (
            <DocumentRow
              key={item.id}
              doc={item}
              detail={`Benzerlik ${item.score.toFixed(2)}`}
              onPress={() =>
                navigation.push('Document', { id: item.id, name: item.name })
              }
            />
          ))}
          {similar.documents.length === 0 && (
            <Text style={styles.similarEmpty}>
              {similar.ready
                ? 'Konusu buna yeterince yakın başka belge bulunamadı.'
                : 'Bu belge henüz karşılaştırmaya hazır değil. Sunucu açıkken Ayarlar sekmesinden bir klasörü senkronize et.'}
            </Text>
          )}
        </>
      ) : (
        <>
          {doc.content.trim() !== '' && (
            <CopyActions text={doc.content} onSelectText={() => setSelecting(true)} />
          )}

          {banner && <Text style={styles.banner}>{banner}</Text>}

          {paragraphs.map((paragraph, i) => (
            <View
              key={i}
              onLayout={i === targetIndex ? handleTargetLayout : undefined}
              style={i === targetIndex ? styles.target : null}
            >
              <HighlightedText
                text={paragraph || ' '}
                tokens={tokens}
                style={styles.body}
                selectable
              />
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const useStyles = createStyles((colors) => ({
  loading: { marginTop: 40 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 18, paddingHorizontal: 6 },
  headerButton: { color: colors.primary, fontSize: 16, fontWeight: '600' },
  container: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 20, paddingBottom: 60 },
  meta: { marginBottom: 12 },
  type: { color: colors.primary, fontWeight: 'bold', marginBottom: 4 },
  path: { color: colors.textSecondary, fontSize: 12 },
  folderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginBottom: 14,
  },
  folderText: {
    flexShrink: 1,
    color: colors.primary,
    fontWeight: '600',
    fontSize: 14,
    marginHorizontal: 6,
  },
  dimmed: { opacity: 0.6 },
  tagSection: { marginBottom: 12 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap' },
  tagHint: { color: colors.textSecondary, fontSize: 12 },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    marginBottom: 16,
  },
  tab: {
    paddingVertical: 10,
    marginRight: 24,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: { borderBottomColor: colors.primary },
  tabLabel: { fontSize: 15, fontWeight: '600', color: colors.textSecondary },
  similarEmpty: { color: colors.textSecondary, lineHeight: 20 },
  tabLabelActive: { color: colors.primary },
  banner: {
    backgroundColor: colors.warningSurface,
    color: colors.warning,
    padding: 10,
    borderRadius: 8,
    marginBottom: 16,
    fontSize: 13,
  },
  target: {
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
    paddingLeft: 10,
    marginLeft: -13,
    backgroundColor: colors.targetSurface,
  },
  body: { fontSize: 16, lineHeight: 24, color: colors.text },
}));
