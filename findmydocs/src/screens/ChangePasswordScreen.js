import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, TextInput } from 'react-native';
import { useAuth } from '../AuthContext';
import { MIN_PASSWORD } from '../auth';
import { useAuthStyles } from '../components/AuthLayout';
import { createStyles, useTheme } from '../theme';

export default function ChangePasswordScreen({ navigation }) {
  const { colors } = useTheme();
  const authStyles = useAuthStyles();
  const styles = useStyles();
  const { changePassword } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    if (busy) {
      return;
    }
    if (!current) {
      setError('Mevcut şifreni gir.');
      return;
    }
    if (next.length < MIN_PASSWORD) {
      setError(`Yeni şifre en az ${MIN_PASSWORD} karakter olmalı.`);
      return;
    }
    if (next !== confirm) {
      setError('Yeni şifreler eşleşmiyor.');
      return;
    }
    if (next === current) {
      setError('Yeni şifre mevcut şifreden farklı olmalı.');
      return;
    }

    setError('');
    setBusy(true);
    try {
      if (await changePassword(current, next)) {
        navigation.goBack();
        Alert.alert('Şifren değişti', 'Bir sonraki girişte yeni şifreni kullan.');
        return;
      }
      setCurrent('');
      setError('Mevcut şifre hatalı.');
    } catch {
      setError('Şifre değiştirilemedi, tekrar dene.');
    }
    setBusy(false);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
    >
      <Text style={authStyles.label}>Mevcut şifre</Text>
      <TextInput
        style={authStyles.input}
        value={current}
        onChangeText={setCurrent}
        secureTextEntry
        textContentType="password"
      />

      <Text style={authStyles.label}>Yeni şifre</Text>
      <TextInput
        style={authStyles.input}
        value={next}
        onChangeText={setNext}
        secureTextEntry
        textContentType="newPassword"
      />

      <Text style={authStyles.label}>Yeni şifre (tekrar)</Text>
      <TextInput
        style={authStyles.input}
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry
        textContentType="newPassword"
        onSubmitEditing={handleSubmit}
      />

      {error !== '' && <Text style={authStyles.error}>{error}</Text>}

      <Pressable
        onPress={handleSubmit}
        disabled={busy}
        style={({ pressed }) => [
          authStyles.primaryButton,
          (pressed || busy) && authStyles.dimmed,
        ]}
      >
        {busy ? (
          <ActivityIndicator color={colors.onPrimary} />
        ) : (
          <Text style={authStyles.primaryButtonText}>Şifreyi değiştir</Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const useStyles = createStyles((colors) => ({
  container: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 20, paddingBottom: 40 },
}));
