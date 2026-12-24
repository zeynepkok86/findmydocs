import { Pressable, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { createStyles, useTheme } from '../theme';

// `multiple` shows a checkbox for lists where several rows can be selected.
export default function OptionRow({ icon, label, selected, multiple = false, onPress }) {
  const { colors } = useTheme();
  const styles = useStyles();

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        selected && styles.selected,
        pressed && styles.pressed,
      ]}
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: selected }}
    >
      {icon}
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      {multiple ? (
        <Ionicons
          name={selected ? 'checkbox' : 'square-outline'}
          size={22}
          color={selected ? colors.primary : colors.muted}
        />
      ) : (
        selected && <Ionicons name="checkmark" size={20} color={colors.primary} />
      )}
    </Pressable>
  );
}

const useStyles = createStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 6,
  },
  selected: { backgroundColor: colors.primarySurface },
  pressed: { opacity: 0.5 },
  label: { flex: 1, fontSize: 16, color: colors.text, marginLeft: 12, marginRight: 8 },
}));
