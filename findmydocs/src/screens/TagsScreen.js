import { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../AppContext';
import { createTag, deleteTag, listTags, TAG_COLORS, updateTag } from '../tags';

function ColorPicker({ value, onChange }) {
  return (
    <View style={styles.colorRow}>
      {TAG_COLORS.map((color) => (
        <Pressable
          key={color}
          onPress={() => onChange(color)}
          style={[
            styles.colorDot,
            { backgroundColor: color },
            value === color && styles.colorDotSelected,
          ]}
        >
          {value === color && <Ionicons name="checkmark" size={16} color="#fff" />}
        </Pressable>
      ))}
    </View>
  );
}

export default function TagsScreen({ navigation }) {
  const { dataVersion, notifyDataChanged } = useApp();
  const [tags, setTags] = useState([]);
  const [name, setName] = useState('');
  const [color, setColor] = useState(TAG_COLORS[0]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [editError, setEditError] = useState('');

  useEffect(() => {
    listTags().then(setTags);
  }, [dataVersion]);

  const handleCreate = async () => {
    if (!name.trim()) {
      setError('Etiket adı boş olamaz.');
      return;
    }
    try {
      await createTag(name, color);
      setName('');
      setError('');
      notifyDataChanged();
    } catch {
      setError('Bu adda bir etiket zaten var.');
    }
  };

  const handleSave = async () => {
    if (!editing.name.trim()) {
      setEditError('Etiket adı boş olamaz.');
      return;
    }
    try {
      await updateTag(editing.id, editing.name, editing.color);
      setEditing(null);
      notifyDataChanged();
    } catch {
      setEditError('Bu adda bir etiket zaten var.');
    }
  };

  const handleDelete = () => {
    const tag = editing;
    Alert.alert(
      'Etiketi sil',
      `"${tag.name}" etiketi silinsin mi? Belgeler silinmez, sadece bu etiket kaldırılır.`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: async () => {
            await deleteTag(tag.id);
            setEditing(null);
            notifyDataChanged();
          },
        },
      ]
    );
  };

  const openEditor = (tag) => {
    setEditError('');
    setEditing({ id: tag.id, name: tag.name, color: tag.color });
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={tags}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Yeni etiket</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Örneğin: Vize, Final, Önemli"
              onSubmitEditing={handleCreate}
              returnKeyType="done"
            />
            <ColorPicker value={color} onChange={setColor} />
            {error !== '' && <Text style={styles.error}>{error}</Text>}
            <Pressable
              onPress={handleCreate}
              style={({ pressed }) => [styles.primaryButton, pressed && styles.dimmed]}
            >
              <Text style={styles.primaryButtonText}>Ekle</Text>
            </Pressable>
          </View>
        }
        ListEmptyComponent={
          <Text style={styles.empty}>
            Henüz etiket yok. Yukarıdan bir etiket oluştur, sonra belge ekranından
            belgelerine ekle.
          </Text>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() =>
              navigation.navigate('TagDocuments', {
                id: item.id,
                name: item.name,
                color: item.color,
              })
            }
            style={({ pressed }) => [styles.row, pressed && styles.dimmed]}
          >
            <View style={[styles.rowDot, { backgroundColor: item.color }]} />
            <Text style={styles.rowName}>{item.name}</Text>
            <Text style={styles.rowCount}>{item.count} belge</Text>
            <Pressable
              onPress={() => openEditor(item)}
              hitSlop={10}
              style={styles.editButton}
              accessibilityLabel={`${item.name} etiketini düzenle`}
            >
              <Ionicons name="pencil-outline" size={18} color="#1a73e8" />
            </Pressable>
            <Ionicons name="chevron-forward" size={18} color="#9aa0a6" />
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
              <Text style={styles.modalTitle}>Etiketi düzenle</Text>
              <Pressable onPress={handleSave} hitSlop={10}>
                <Text style={styles.modalSave}>Kaydet</Text>
              </Pressable>
            </View>

            <Text style={styles.label}>Ad</Text>
            <TextInput
              style={styles.input}
              value={editing.name}
              onChangeText={(text) => setEditing({ ...editing, name: text })}
            />

            <Text style={styles.label}>Renk</Text>
            <ColorPicker
              value={editing.color}
              onChange={(c) => setEditing({ ...editing, color: c })}
            />

            {editError !== '' && <Text style={styles.error}>{editError}</Text>}

            <Pressable
              onPress={handleDelete}
              style={({ pressed }) => [styles.deleteButton, pressed && styles.dimmed]}
            >
              <Ionicons name="trash-outline" size={18} color="#d93025" />
              <Text style={styles.deleteText}>Etiketi sil</Text>
            </Pressable>
          </View>
        )}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f3f4' },
  list: { padding: 16 },
  card: { backgroundColor: '#fff', borderRadius: 10, padding: 16, marginBottom: 16 },
  cardTitle: { fontSize: 16, fontWeight: '600', marginBottom: 10 },
  input: {
    borderWidth: 1,
    borderColor: '#dadce0',
    borderRadius: 8,
    padding: 10,
    fontSize: 15,
    backgroundColor: '#fff',
  },
  colorRow: { flexDirection: 'row', marginTop: 12 },
  colorDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorDotSelected: { borderWidth: 3, borderColor: '#dadce0' },
  error: { color: '#d93025', marginTop: 10 },
  primaryButton: {
    backgroundColor: '#1a73e8',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 14,
  },
  primaryButtonText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  dimmed: { opacity: 0.6 },
  empty: { color: '#5f6368', textAlign: 'center', marginTop: 8, lineHeight: 20 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
  },
  rowDot: { width: 14, height: 14, borderRadius: 7, marginRight: 12 },
  rowName: { flex: 1, fontSize: 16, fontWeight: '500' },
  rowCount: { color: '#5f6368', marginRight: 6 },
  editButton: { paddingHorizontal: 8, marginRight: 4 },
  modal: { flex: 1, backgroundColor: '#fff', padding: 20 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalCancel: { color: '#5f6368', fontSize: 16 },
  modalTitle: { fontSize: 17, fontWeight: '600' },
  modalSave: { color: '#1a73e8', fontSize: 16, fontWeight: '600' },
  label: { color: '#5f6368', marginBottom: 6, marginTop: 12 },
  deleteButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#d93025',
    borderRadius: 8,
    paddingVertical: 12,
    marginTop: 32,
  },
  deleteText: { color: '#d93025', fontWeight: '600', marginLeft: 8 },
});
