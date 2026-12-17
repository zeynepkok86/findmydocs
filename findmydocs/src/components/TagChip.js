import { Pressable, StyleSheet, Text } from 'react-native';

export default function TagChip({ tag, selected = true, onPress, small = false }) {
  const colorStyle = selected
    ? { backgroundColor: tag.color, borderColor: tag.color, color: '#fff' }
    : { backgroundColor: '#fff', borderColor: tag.color, color: tag.color };

  const chip = (
    <Text style={[styles.chip, small && styles.small, colorStyle]}>{tag.name}</Text>
  );

  if (!onPress) {
    return chip;
  }

  return (
    <Pressable onPress={onPress} hitSlop={4}>
      {chip}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginRight: 8,
    marginBottom: 8,
    fontSize: 13,
    fontWeight: '600',
    overflow: 'hidden',
  },
  small: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    fontSize: 11,
    marginRight: 6,
    marginBottom: 0,
  },
});
