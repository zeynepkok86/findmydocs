import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { formatDate } from '../documentList';
import { displayPath, documentType, typeColor } from '../fileTypes';
import { makeExcerpt } from '../highlight';
import HighlightedText from './HighlightedText';
import TagChip from './TagChip';
import { createStyles } from '../theme';

const NO_TOKENS = [];

export default function DocumentCard({ doc, onPress, tokens = NO_TOKENS, tags }) {
  const styles = useStyles();
  const type = documentType(doc);

  const preview = useMemo(
    () => makeExcerpt(doc.snippet ?? doc.content, tokens),
    [doc.snippet, doc.content, tokens]
  );

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.titleRow}>
        <Text style={[styles.type, { backgroundColor: typeColor(type) }]}>
          {type}
        </Text>
        <Text style={styles.title} numberOfLines={1}>
          {doc.name}
        </Text>
        {doc.mtime ? <Text style={styles.date}>{formatDate(doc.mtime)}</Text> : null}
      </View>
      <Text style={styles.path} numberOfLines={1}>
        {displayPath(doc)}
      </Text>
      <HighlightedText
        text={preview}
        tokens={tokens}
        style={styles.preview}
        numberOfLines={3}
      />
      {tags && tags.length > 0 && (
        <View style={styles.tagRow}>
          {tags.map((tag) => (
            <TagChip key={tag.id} tag={tag} small />
          ))}
        </View>
      )}
      {(doc.bm25 != null || doc.semantic != null) && (
        <View style={styles.badgeRow}>
          {doc.bm25 != null && (
            <Text style={[styles.badge, styles.badgeWord]}>Kelime eşleşmesi</Text>
          )}
          {doc.semantic != null && (
            <Text style={[styles.badge, styles.badgeMeaning]}>
              Anlam {doc.semantic.toFixed(2)}
            </Text>
          )}
        </View>
      )}
    </Pressable>
  );
}

const useStyles = createStyles((colors) => ({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
  },
  pressed: { opacity: 0.6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  type: {
    color: colors.onPrimary,
    fontSize: 10,
    fontWeight: 'bold',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginRight: 8,
    overflow: 'hidden',
  },
  title: { flex: 1, color: colors.text, fontWeight: 'bold', fontSize: 15 },
  date: { color: colors.textSecondary, fontSize: 12, marginLeft: 8 },
  path: { color: colors.textSecondary, fontSize: 12, marginBottom: 6 },
  preview: { color: colors.text, lineHeight: 20 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  badgeRow: { flexDirection: 'row', marginTop: 8 },
  badge: {
    fontSize: 11,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    marginRight: 6,
    overflow: 'hidden',
  },
  badgeWord: { backgroundColor: colors.successSurface, color: colors.success },
  badgeMeaning: { backgroundColor: colors.primarySurface, color: colors.primary },
}));
