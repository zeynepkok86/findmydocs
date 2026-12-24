import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { FILE_TYPES, typeColor } from '../fileTypes';
import { createStyles } from '../theme';
import BottomSheet from './BottomSheet';
import OptionRow from './OptionRow';

const TYPE_LABELS = { PDF: 'PDF', DOCX: 'Word (DOCX)', TXT: 'Metin (TXT)', NOT: 'Not' };

const TYPE_OPTIONS = FILE_TYPES.map((type) => ({
  value: type,
  label: TYPE_LABELS[type],
  color: typeColor(type),
}));

export default function FilterSheet({
  visible,
  onClose,
  tags,
  tagIds,
  onToggleTag,
  types,
  onToggleType,
  onClear,
  resultCount,
}) {
  const styles = useStyles();
  const [activeTab, setActiveTab] = useState('tag');

  const tabs = [
    {
      key: 'tag',
      label: 'Etiket',
      options: tags.map((t) => ({ value: t.id, label: t.name, color: t.color })),
      selected: tagIds,
      onToggle: onToggleTag,
    },
    {
      key: 'type',
      label: 'Dosya türü',
      options: TYPE_OPTIONS,
      selected: types,
      onToggle: onToggleType,
    },
  ];
  const tab = tabs.find((t) => t.key === activeTab);
  const hasFilter = tagIds.length > 0 || types.length > 0;

  return (
    <BottomSheet visible={visible} title="Filtrele" onClose={onClose}>
      <View style={styles.tabs}>
        {tabs.map(({ key, label, selected }) => (
          <Pressable
            key={key}
            onPress={() => setActiveTab(key)}
            style={[styles.tab, activeTab === key && styles.tabActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === key }}
          >
            <Text style={[styles.tabText, activeTab === key && styles.tabTextActive]}>
              {selected.length > 0 ? `${label} (${selected.length})` : label}
            </Text>
          </Pressable>
        ))}
      </View>

      <ScrollView style={styles.options}>
        {tab.options.map(({ value, label, color }) => (
          <OptionRow
            key={String(value)}
            multiple
            icon={<View style={[styles.dot, { backgroundColor: color }]} />}
            label={label}
            selected={tab.selected.includes(value)}
            onPress={() => tab.onToggle(value)}
          />
        ))}
        {tab.options.length === 0 && (
          <Text style={styles.empty}>
            Henüz etiket yok. Etiketler sekmesinden ekleyebilirsin.
          </Text>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          onPress={onClear}
          disabled={!hasFilter}
          style={({ pressed }) => [
            styles.clearButton,
            (pressed || !hasFilter) && styles.dimmed,
          ]}
        >
          <Text style={styles.clearText}>Temizle</Text>
        </Pressable>
        <Pressable
          onPress={onClose}
          style={({ pressed }) => [styles.applyButton, pressed && styles.dimmed]}
        >
          <Text style={styles.applyText}>{resultCount} belgeyi göster</Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

const useStyles = createStyles((colors) => ({
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    marginBottom: -1,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: { borderBottomColor: colors.primary },
  tabText: { fontSize: 15, fontWeight: '600', color: colors.textSecondary },
  tabTextActive: { color: colors.primary },
  // Fixed height keeps the sheet still when the tab changes.
  options: { height: 232, marginTop: 10 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  empty: { color: colors.textSecondary, textAlign: 'center', marginTop: 32 },
  footer: { flexDirection: 'row', marginTop: 12 },
  clearButton: {
    paddingHorizontal: 20,
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 10,
  },
  clearText: { color: colors.text, fontWeight: '600', fontSize: 15 },
  applyButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 13,
    borderRadius: 10,
    backgroundColor: colors.primaryFill,
  },
  applyText: { color: colors.onPrimary, fontWeight: '600', fontSize: 15 },
  dimmed: { opacity: 0.5 },
}));
