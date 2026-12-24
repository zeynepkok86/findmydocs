import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput } from 'react-native';
import { useAuth } from '../AuthContext';
import { MIN_PASSWORD } from '../auth';
import AuthLayout, { useAuthStyles } from '../components/AuthLayout';
import { useTheme } from '../theme';

const MIN_USERNAME = 3;

export default function RegisterScreen() {
  const { colors } = useTheme();
  const authStyles = useAuthStyles();
  const { signUp } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleRegister = async () => {
    if (username.trim().length < MIN_USERNAME) {
      setError(`Kullanıcı adı en az ${MIN_USERNAME} karakter olmalı.`);
      return;
    }
    if (password.length < MIN_PASSWORD) {
      setError(`Şifre en az ${MIN_PASSWORD} karakter olmalı.`);
      return;
    }
    if (password !== confirm) {
      setError('Şifreler eşleşmiyor.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await signUp(username, password);
    } catch {
      setError('Hesap oluşturulamadı, tekrar dene.');
      setBusy(false);
    }
  };

  return (
    <AuthLayout subtitle="Belgelerin bu telefonda kalır. Onları korumak için bir hesap oluştur.">
      <Text style={authStyles.label}>Kullanıcı adı</Text>
      <TextInput
        style={authStyles.input}
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="username"
      />

      <Text style={authStyles.label}>Şifre</Text>
      <TextInput
        style={authStyles.input}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        textContentType="newPassword"
      />

      <Text style={authStyles.label}>Şifre (tekrar)</Text>
      <TextInput
        style={authStyles.input}
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry
        textContentType="newPassword"
        onSubmitEditing={handleRegister}
      />

      {error !== '' && <Text style={authStyles.error}>{error}</Text>}

      <Pressable
        onPress={handleRegister}
        disabled={busy}
        style={({ pressed }) => [
          authStyles.primaryButton,
          (pressed || busy) && authStyles.dimmed,
        ]}
      >
        {busy ? (
          <ActivityIndicator color={colors.onPrimary} />
        ) : (
          <Text style={authStyles.primaryButtonText}>Hesap oluştur</Text>
        )}
      </Pressable>

      <Text style={authStyles.hint}>
        Şifren telefonda düz metin olarak değil, tuzlanmış ve hash'lenmiş olarak
        güvenli depoda saklanır.
      </Text>
    </AuthLayout>
  );
}
