import { useEffect, useLayoutEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePreventRemove } from '@react-navigation/native';
import { useApp } from '../AppContext';
import { getDocument } from '../db';
import { choosePhoto, recognizeText, takePhoto } from '../scan';
import { createNote, deleteNote, embedNotes, updateNote } from '../notes';
import { createStyles, useTheme } from '../theme';

const EMPTY_NOTE = { title: '', content: '' };

export default function NoteEditorScreen({ route, navigation }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const noteId = route.params?.id ?? null;
  const { serverUrl, notifyDataChanged } = useApp();
  const [saved, setSaved] = useState(noteId === null ? EMPTY_NOTE : null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [finished, setFinished] = useState(null);

  useEffect(() => {
    if (noteId === null) {
      return;
    }
    getDocument(noteId).then((doc) => {
      setTitle(doc.name);
      setContent(doc.content);
      setSaved({ title: doc.name, content: doc.content });
    });
  }, [noteId]);

  const isDirty =
    saved !== null && (title !== saved.title || content !== saved.content);

  usePreventRemove(isDirty && finished === null, ({ data }) => {
    Alert.alert('Not kaydedilmedi', 'Yaptığın değişiklikler silinsin mi?', [
      { text: 'Yazmaya devam et', style: 'cancel' },
      {
        text: 'Değişiklikleri sil',
        style: 'destructive',
        onPress: () => navigation.dispatch(data.action),
      },
    ]);
  });

  // Leave only after the unsaved-changes guard above has been released.
  useEffect(() => {
    if (finished === 'saved') {
      navigation.goBack();
    } else if (finished === 'deleted') {
      navigation.popToTop();
    }
  }, [finished, navigation]);

  const handleScan = async (getPhoto) => {
    try {
      const photo = await getPhoto();
      if (photo === null) {
        return;
      }
      setScanning(true);
      const text = await recognizeText(photo, serverUrl);
      if (text === '') {
        Alert.alert('Metin bulunamadı', 'Sayfayı daha yakından ve aydınlık bir yerde çekmeyi dene.');
        return;
      }
      setContent((current) =>
        current.trim() === '' ? text : `${current.trimEnd()}\n\n${text}`
      );
    } catch (err) {
      if (err?.message === 'CAMERA_DENIED') {
        Alert.alert('Kamera izni yok', 'Telefonunun ayarlarından kameraya izin verebilirsin.');
      } else {
        Alert.alert('Metin okunamadı', 'Sunucuya ulaşılamadı ya da fotoğraf okunamadı.');
      }
    } finally {
      setScanning(false);
    }
  };

  const handleSave = async () => {
    if (busy || scanning) {
      return;
    }
    if (!title.trim() && !content.trim()) {
      Alert.alert('Not boş', 'Kaydetmek için bir başlık ya da metin yaz.');
      return;
    }
    setBusy(true);
    try {
      if (noteId === null) {
        await createNote(title, content);
      } else {
        await updateNote(noteId, title, content);
      }
      notifyDataChanged();
      setFinished('saved');
      embedNotes(serverUrl).then(notifyDataChanged);
    } catch {
      setBusy(false);
      Alert.alert('Not kaydedilemedi', 'Lütfen tekrar dene.');
    }
  };

  const handleDelete = () => {
    Alert.alert('Notu sil', 'Bu not kalıcı olarak silinecek. Devam edilsin mi?', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          await deleteNote(noteId);
          notifyDataChanged();
          setFinished('deleted');
        },
      },
    ]);
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      headerLeft: () => (
        <Pressable onPress={() => navigation.goBack()} hitSlop={10}>
          <Text style={styles.cancel}>Vazgeç</Text>
        </Pressable>
      ),
      headerRight: () => (
        <Pressable onPress={handleSave} disabled={busy || scanning} hitSlop={10}>
          <Text style={[styles.save, (busy || scanning) && styles.dimmed]}>Kaydet</Text>
        </Pressable>
      ),
    });
  }, [navigation, noteId, title, content, busy, scanning, serverUrl, styles]);

  if (saved === null) {
    return <ActivityIndicator style={styles.loading} color={colors.primary} />;
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
    >
      <TextInput
        style={styles.title}
        value={title}
        onChangeText={setTitle}
        placeholder="Başlık"
        placeholderTextColor={colors.muted}
        maxLength={80}
      />

      {scanning ? (
        <View style={styles.scanning}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.scanningText}>
            Fotoğraftaki metin okunuyor, bu biraz sürebilir...
          </Text>
        </View>
      ) : (
        <View style={styles.scanRow}>
          <Pressable
            onPress={() => handleScan(takePhoto)}
            style={({ pressed }) => [styles.scanButton, pressed && styles.dimmed]}
          >
            <Ionicons name="camera-outline" size={18} color={colors.primary} />
            <Text style={styles.scanText}>Fotoğraf çek</Text>
          </Pressable>
          <Pressable
            onPress={() => handleScan(choosePhoto)}
            style={({ pressed }) => [styles.scanButton, pressed && styles.dimmed]}
          >
            <Ionicons name="image-outline" size={18} color={colors.primary} />
            <Text style={styles.scanText}>Galeriden seç</Text>
          </Pressable>
        </View>
      )}

      <TextInput
        style={styles.body}
        value={content}
        onChangeText={setContent}
        placeholder="Notunu buraya yaz..."
        placeholderTextColor={colors.muted}
        multiline
        scrollEnabled={false}
        textAlignVertical="top"
      />

      {noteId !== null && (
        <Pressable
          onPress={handleDelete}
          style={({ pressed }) => [styles.deleteButton, pressed && styles.dimmed]}
        >
          <Ionicons name="trash-outline" size={18} color={colors.danger} />
          <Text style={styles.deleteText}>Notu sil</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const useStyles = createStyles((colors) => ({
  loading: { marginTop: 40 },
  container: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 20, paddingBottom: 60 },
  cancel: { color: colors.textSecondary, fontSize: 16 },
  save: { color: colors.primary, fontSize: 16, fontWeight: '600' },
  dimmed: { opacity: 0.5 },
  title: { fontSize: 22, fontWeight: '700', color: colors.text, marginBottom: 12 },
  scanRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  scanButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySurface,
    borderRadius: 8,
    paddingVertical: 11,
  },
  scanText: { color: colors.primary, fontWeight: '600', marginLeft: 6 },
  scanning: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, marginBottom: 16 },
  scanningText: { flex: 1, color: colors.textSecondary, marginLeft: 10 },
  body: { fontSize: 16, lineHeight: 24, color: colors.text, minHeight: 260 },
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
