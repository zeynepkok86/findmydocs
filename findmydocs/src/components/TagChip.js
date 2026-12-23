import { Pressable, Text } from 'react-native';
import { createStyles, useTheme } from '../theme';

export default function TagChip({ tag, selected = true, onPress, small = false }) {
  const { colors, scheme } = useTheme();
  const styles = useStyles();
  const colorStyle = selected
    ? { backgroundColor: tag.color, borderColor: tag.color, color: colors.onPrimary }
    : {
        backgroundColor: colors.surface,
        borderColor: tag.color,
        // Tag colors are too dark to read on the dark surface.
        color: scheme === 'dark' ? colors.text : tag.color,
      };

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

const useStyles = createStyles(() => ({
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
}));
