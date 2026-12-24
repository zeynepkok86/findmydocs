import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../AuthContext';
import AuthLayout, { useAuthStyles } from '../components/AuthLayout';
import { useTheme } from '../theme';

export default function LoginScreen() {
  const { colors } = useTheme();
  const authStyles = useAuthStyles();
  const {
    username: savedUsername,
    signIn,
    signInWithBiometrics,
    biometricAvailable,
    biometricEnabled,
  } = useAuth();
  const [username, setUsername] = useState(savedUsername ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const canUseBiometrics = biometricAvailable && biometricEnabled;

  const handleBiometric = async () => {
    setError('');
    const { success, cancelled } = await signInWithBiometrics();
    if (!success && !cancelled) {
      setError('Cihaz doğrulaması yapılamadı. Uygulama şifrenle giriş yapabilirsin.');
    }
  };

  useEffect(() => {
    if (canUseBiometrics) {
      handleBiometric();
    }
  }, []);

  const handleLogin = async () => {
    if (!username.trim() || !password) {
      setError('Kullanıcı adı ve şifreyi gir.');
      return;
    }
    setError('');
    setBusy(true);
    const ok = await signIn(username, password);
    if (!ok) {
      setError('Kullanıcı adı ya da şifre hatalı.');
      setPassword('');
      setBusy(false);
    }
  };

  return (
    <AuthLayout subtitle="Belgelerine ulaşmak için giriş yap.">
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
        textContentType="password"
        onSubmitEditing={handleLogin}
      />

      {error !== '' && <Text style={authStyles.error}>{error}</Text>}

      <Pressable
        onPress={handleLogin}
        disabled={busy}
        style={({ pressed }) => [
          authStyles.primaryButton,
          (pressed || busy) && authStyles.dimmed,
        ]}
      >
        {busy ? (
          <ActivityIndicator color={colors.onPrimary} />
        ) : (
          <Text style={authStyles.primaryButtonText}>Giriş yap</Text>
        )}
      </Pressable>

      {canUseBiometrics && (
        <Pressable
          onPress={handleBiometric}
          style={({ pressed }) => [authStyles.secondaryButton, pressed && authStyles.dimmed]}
        >
          <Ionicons name="lock-closed-outline" size={20} color={colors.primary} />
          <Text style={authStyles.secondaryButtonText}>Cihaz kilidiyle giriş</Text>
        </Pressable>
      )}
    </AuthLayout>
  );
}
