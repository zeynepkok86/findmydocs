import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { fileType } from '../components/DocumentCard';
import HighlightedText from '../components/HighlightedText';
import { getDocument } from '../db';
import { findMatches, findTargetParagraph } from '../highlight';
import { hasOriginal } from '../originals';
import { tokenize } from '../text';

const VIEWABLE_TYPES = ['PDF', 'DOCX'];

export default function DocumentScreen({ route, navigation }) {
  const { id, query = '', snippet = null } = route.params;
  const [doc, setDoc] = useState(null);
  const scrollRef = useRef(null);
  const hasScrolled = useRef(false);

  const tokens = useMemo(() => tokenize(query), [query]);

  useEffect(() => {
    getDocument(id).then(setDoc);
  }, [id]);

  const canOpenOriginal =
    doc !== null &&
    VIEWABLE_TYPES.includes(fileType(doc.name)) &&
    hasOriginal(doc.local_uri);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: canOpenOriginal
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
  }, [navigation, canOpenOriginal, doc]);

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
    return <ActivityIndicator style={styles.loading} color="#1a73e8" />;
  }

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
        <Text style={styles.type}>{fileType(doc.name)}</Text>
        <Text style={styles.path}>{doc.path}</Text>
      </View>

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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: 40 },
  headerButton: { color: '#1a73e8', fontSize: 16, fontWeight: '600' },
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 20, paddingBottom: 60 },
  meta: { marginBottom: 12 },
  type: { color: '#1a73e8', fontWeight: 'bold', marginBottom: 4 },
  path: { color: '#777', fontSize: 12 },
  banner: {
    backgroundColor: '#fef7e0',
    color: '#7a5a00',
    padding: 10,
    borderRadius: 8,
    marginBottom: 16,
    fontSize: 13,
  },
  target: {
    borderLeftWidth: 3,
    borderLeftColor: '#1a73e8',
    paddingLeft: 10,
    marginLeft: -13,
    backgroundColor: '#f1f6fe',
  },
  body: { fontSize: 16, lineHeight: 24, color: '#202124' },
});
