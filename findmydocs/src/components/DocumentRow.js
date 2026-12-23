import { Pressable, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { documentType, typeColor } from '../fileTypes';
import { createStyles, useTheme } from '../theme';

export default function DocumentRow({ doc, detail, onPress }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const type = documentType(doc);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Text style={[styles.type, { backgroundColor: typeColor(type) }]}>{type}</Text>
      <Text style={styles.name} numberOfLines={1}>
        {doc.name}
      </Text>
      {detail && <Text style={styles.detail}>{detail}</Text>}
      <Ionicons name="chevron-forward" size={16} color={colors.muted} />
    </Pressable>
  );
}

const useStyles = createStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 8,
  },
  pressed: { opacity: 0.6 },
  type: {
    color: colors.onPrimary,
    fontSize: 10,
    fontWeight: 'bold',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginRight: 10,
    overflow: 'hidden',
  },
  name: { flex: 1, fontSize: 15, fontWeight: '500', color: colors.text },
  detail: { color: colors.primary, fontSize: 12, marginRight: 6 },
}));
