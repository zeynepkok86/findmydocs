import { useEffect, useState } from 'react';
import { Alert, FlatList, Modal, Pressable, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../AppContext';
import {
  createFolder,
  deleteFolder,
  listFolders,
  MAX_FOLDER_NAME,
  renameFolder,
} from '../folders';
import { createStyles, useTheme } from '../theme';

export default function FoldersScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { dataVersion, notifyDataChanged } = useApp();
  const [folders, setFolders] = useState([]);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [editError, setEditError] = useState('');

  useEffect(() => {
    listFolders().then(setFolders);
  }, [dataVersion]);

  const handleCreate = async () => {
    if (!name.trim()) {
      setError('Klasör adı boş olamaz.');
      return;
    }
    try {
      const id = await createFolder(name);
      setName('');
      setError('');
      notifyDataChanged();
      navigation.navigate('FolderDocuments', { id, name: name.trim() });
    } catch {
      setError('Bu adda bir klasör zaten var.');
    }
  };

  const handleSave = async () => {
    if (!editing.name.trim()) {
      setEditError('Klasör adı boş olamaz.');
      return;
    }
    try {
      await renameFolder(editing.id, editing.name);
      setEditing(null);
      notifyDataChanged();
    } catch {
      setEditError('Bu adda bir klasör zaten var.');
    }
  };

  const handleDelete = () => {
    const { id } = editing;
    const folder = folders.find((f) => f.id === id);
    Alert.alert(
      'Klasörü sil',
      `"${folder.name}" klasörü silinsin mi? İçindeki belgeler silinmez, klasörsüz kalır.`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: async () => {
            await deleteFolder(id);
            setEditing(null);
            notifyDataChanged();
          },
        },
      ]
    );
  };

  const openEditor = (folder) => {
    setEditError('');
    setEditing({ id: folder.id, name: folder.name });
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={folders}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Yeni klasör</Text>
            <TextInput
              style={styles.input}
              placeholder="Klasör adı"
              placeholderTextColor={colors.muted}
              value={name}
              onChangeText={setName}
              maxLength={MAX_FOLDER_NAME}
              returnKeyType="done"
              onSubmitEditing={handleCreate}
            />
            {error !== '' && <Text style={styles.error}>{error}</Text>}
            <Pressable
              onPress={handleCreate}
              style={({ pressed }) => [styles.primaryButton, pressed && styles.dimmed]}
            >
              <Text style={styles.primaryButtonText}>Oluştur</Text>
            </Pressable>
          </View>
        }
        ListEmptyComponent={
          <Text style={styles.empty}>
            Henüz klasör yok. Belgelerini ders ya da döneme göre gruplamak için bir klasör
            oluştur.
          </Text>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() =>
              navigation.navigate('FolderDocuments', { id: item.id, name: item.name })
            }
            style={({ pressed }) => [styles.row, pressed && styles.dimmed]}
          >
            <Ionicons name="folder" size={22} color={colors.primary} />
            <Text style={styles.rowName} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.rowCount}>{item.count} belge</Text>
            <Pressable
              onPress={() => openEditor(item)}
              hitSlop={10}
              style={styles.editButton}
              accessibilityLabel={`${item.name} klasörünü düzenle`}
            >
              <Ionicons name="pencil-outline" size={18} color={colors.primary} />
            </Pressable>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>
        )}
      />

      <Modal
        visible={editing !== null}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setEditing(null)}
      >
        {editing && (
          <View style={styles.modal}>
            <View style={styles.modalHeader}>
              <Pressable onPress={() => setEditing(null)} hitSlop={10}>
                <Text style={styles.modalCancel}>Vazgeç</Text>
              </Pressable>
              <Text style={styles.modalTitle}>Klasörü düzenle</Text>
              <Pressable onPress={handleSave} hitSlop={10}>
                <Text style={styles.modalSave}>Kaydet</Text>
              </Pressable>
            </View>

            <Text style={styles.label}>Ad</Text>
            <TextInput
              style={styles.input}
              value={editing.name}
              onChangeText={(text) => setEditing({ ...editing, name: text })}
              maxLength={MAX_FOLDER_NAME}
            />
            {editError !== '' && <Text style={styles.error}>{editError}</Text>}

            <Pressable
              onPress={handleDelete}
              style={({ pressed }) => [styles.deleteButton, pressed && styles.dimmed]}
            >
              <Ionicons name="trash-outline" size={18} color={colors.danger} />
              <Text style={styles.deleteText}>Klasörü sil</Text>
            </Pressable>
          </View>
        )}
      </Modal>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  container: { flex: 1, backgroundColor: colors.background },
  list: { padding: 16 },
  card: { backgroundColor: colors.surface, borderRadius: 10, padding: 16, marginBottom: 16 },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '600', marginBottom: 10 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 10,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  error: { color: colors.danger, marginTop: 10 },
  primaryButton: {
    backgroundColor: colors.primaryFill,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 14,
  },
  primaryButtonText: { color: colors.onPrimary, fontWeight: '600', fontSize: 15 },
  dimmed: { opacity: 0.6 },
  empty: { color: colors.textSecondary, textAlign: 'center', marginTop: 8, lineHeight: 20 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
  },
  rowName: {
    flex: 1,
    color: colors.text,
    fontSize: 16,
    fontWeight: '500',
    marginHorizontal: 12,
  },
  rowCount: { color: colors.textSecondary, marginRight: 6 },
  editButton: { paddingHorizontal: 8, marginRight: 4 },
  modal: { flex: 1, backgroundColor: colors.surface, padding: 20 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalCancel: { color: colors.textSecondary, fontSize: 16 },
  modalTitle: { color: colors.text, fontSize: 17, fontWeight: '600' },
  modalSave: { color: colors.primary, fontSize: 16, fontWeight: '600' },
  label: { color: colors.textSecondary, marginBottom: 6 },
  deleteButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: 8,
    paddingVertical: 12,
    marginTop: 32,
  },
  deleteText: { color: colors.danger, fontWeight: '600', marginLeft: 8 },
}));
