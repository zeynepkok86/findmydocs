import { Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { documentType, typeColor } from '../fileTypes';

export default function DocumentRow({ doc, detail, onPress }) {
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
      <Ionicons name="chevron-forward" size={16} color="#9aa0a6" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e8eaed',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 8,
  },
  pressed: { opacity: 0.6 },
  type: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginRight: 10,
    overflow: 'hidden',
  },
  name: { flex: 1, fontSize: 15, fontWeight: '500', color: '#202124' },
  detail: { color: '#1a73e8', fontSize: 12, marginRight: 6 },
});
