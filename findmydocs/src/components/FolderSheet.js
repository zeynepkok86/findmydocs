import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MAX_FOLDER_NAME } from '../folders';
import { createStyles, useTheme } from '../theme';
import BottomSheet from './BottomSheet';
import OptionRow from './OptionRow';

const NO_FOLDER = { id: null, name: 'Klasörsüz' };

function NewFolderForm({ onCreate }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const handleCreate = async () => {
    if (!name.trim()) {
      setError('Klasör adı boş olamaz.');
      return;
    }
    try {
      await onCreate(name);
    } catch {
      setError('Bu adda bir klasör zaten var.');
    }
  };

  return (
    <View style={styles.form}>
      <TextInput
        style={styles.input}
        placeholder="Klasör adı"
        placeholderTextColor={colors.muted}
        value={name}
        onChangeText={setName}
        maxLength={MAX_FOLDER_NAME}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={handleCreate}
      />
      {error !== '' && <Text style={styles.error}>{error}</Text>}
      <Pressable
        onPress={handleCreate}
        style={({ pressed }) => [styles.createButton, pressed && styles.dimmed]}
      >
        <Text style={styles.createText}>Oluştur ve taşı</Text>
      </Pressable>
    </View>
  );
}

// Mounted only while the sheet is open, so every opening starts from the list.
function FolderOptions({ folders, folderId, onSelect, onCreate }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [creating, setCreating] = useState(false);

  if (creating) {
    return <NewFolderForm onCreate={onCreate} />;
  }

  return (
    <>
      <Pressable
        onPress={() => setCreating(true)}
        style={({ pressed }) => [styles.newFolder, pressed && styles.dimmed]}
      >
        <Ionicons name="add-circle-outline" size={22} color={colors.primary} />
        <Text style={styles.newFolderText}>Yeni klasör oluştur</Text>
      </Pressable>
      {folders.length > 0 && (
        <ScrollView style={styles.options}>
          {[NO_FOLDER, ...folders].map(({ id, name }) => (
            <OptionRow
              key={String(id)}
              icon={
                <Ionicons
                  name={id === null ? 'remove-circle-outline' : 'folder'}
                  size={20}
                  color={id === null ? colors.muted : colors.primary}
                />
              }
              label={name}
              selected={folderId === id}
              onPress={() => onSelect(id)}
            />
          ))}
        </ScrollView>
      )}
    </>
  );
}

export default function FolderSheet({ visible, onClose, ...options }) {
  return (
    <BottomSheet visible={visible} title="Klasöre taşı" onClose={onClose}>
      <FolderOptions {...options} />
    </BottomSheet>
  );
}

const useStyles = createStyles((colors) => ({
  options: { maxHeight: 320, marginTop: 8 },
  newFolder: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  newFolderText: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 10,
  },
  form: { marginTop: 8 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  error: { color: colors.danger, marginTop: 10 },
  createButton: {
    backgroundColor: colors.primaryFill,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 14,
  },
  createText: { color: colors.onPrimary, fontWeight: '600', fontSize: 15 },
  dimmed: { opacity: 0.6 },
}));
