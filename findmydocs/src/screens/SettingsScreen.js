import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../AppContext';
import { useAuth } from '../AuthContext';
import { getCounts } from '../db';
import { clearIndex, formatSyncSummary, syncFolder } from '../indexer';
import { checkServer, cleanServerUrl } from '../server';
import { createStyles, THEME_MODES, useTheme } from '../theme';

const SERVER_LABELS = {
  unknown: { text: 'Kontrol edilmedi', color: 'textSecondary' },
  checking: { text: 'Kontrol ediliyor...', color: 'textSecondary' },
  ok: { text: 'Bağlı', color: 'success' },
  down: { text: 'Ulaşılamıyor', color: 'danger' },
};

export default function SettingsScreen({ navigation }) {
  const { colors, mode, setMode } = useTheme();
  const styles = useStyles();
  const { serverUrl, setServerUrl, dataVersion, notifyDataChanged } = useApp();
  const {
    username,
    biometricAvailable,
    biometricEnabled,
    setBiometricEnabled,
    signOut,
  } = useAuth();
  const [counts, setCounts] = useState({ documents: 0, chunks: 0 });
  const [syncStatus, setSyncStatus] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [serverState, setServerState] = useState('unknown');

  useEffect(() => {
    getCounts().then(setCounts);
  }, [dataVersion]);

  const testServer = async () => {
    setServerState('checking');
    const ok = await checkServer(cleanServerUrl(serverUrl));
    setServerState(ok ? 'ok' : 'down');
  };

  useEffect(() => {
    testServer();
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const summary = await syncFolder(serverUrl, setSyncStatus);
      setSyncStatus(formatSyncSummary(summary));
      notifyDataChanged();
    } catch (err) {
      setSyncStatus('Senkronizasyon başarısız: ' + String(err?.message ?? err));
    } finally {
      setSyncing(false);
    }
  };

  const handleClear = () => {
    Alert.alert(
      'İndeksi temizle',
      'Senkronize edilen belgeler uygulamadan kaldırılacak; bu belgelerin etiket ve klasör bilgileri de silinir. Telefonundaki dosyalar ve notların silinmez. Devam edilsin mi?',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Temizle',
          style: 'destructive',
          onPress: async () => {
            await clearIndex();
            setSyncStatus('İndeks temizlendi.');
            notifyDataChanged();
          },
        },
      ]
    );
  };

  const label = SERVER_LABELS[serverState];
  const labelColor = colors[label.color];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.sectionTitle}>Belgeler</Text>
      <View style={styles.section}>
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={styles.statNumber}>{counts.documents}</Text>
            <Text style={styles.statLabel}>belge</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statNumber}>{counts.chunks}</Text>
            <Text style={styles.statLabel}>parça</Text>
          </View>
        </View>

        <Pressable
          onPress={handleSync}
          disabled={syncing}
          style={({ pressed }) => [
            styles.primaryButton,
            (pressed || syncing) && styles.buttonDimmed,
          ]}
        >
          {syncing ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Text style={styles.primaryButtonText}>Klasörü senkronize et</Text>
          )}
        </Pressable>

        {syncStatus !== '' && <Text style={styles.syncStatus}>{syncStatus}</Text>}

        <Pressable
          onPress={handleClear}
          disabled={syncing || counts.documents === 0}
          style={({ pressed }) => [
            styles.clearButton,
            (pressed || syncing || counts.documents === 0) && styles.buttonDimmed,
          ]}
        >
          <Text style={styles.clearText}>İndeksi temizle</Text>
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>Sunucu</Text>
      <View style={styles.section}>
        <Text style={styles.label}>Adres</Text>
        <TextInput
          style={styles.input}
          value={serverUrl}
          onChangeText={setServerUrl}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="http://192.168.1.10:8000"
          placeholderTextColor={colors.muted}
        />

        <View style={styles.serverRow}>
          <View style={[styles.dot, { backgroundColor: labelColor }]} />
          <Text style={[styles.serverText, { color: labelColor }]}>{label.text}</Text>
          <Pressable onPress={testServer} style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>Test et</Text>
          </Pressable>
        </View>

        <Text style={styles.help}>
          Sunucu PDF okuma, fotoğraftan metin okuma ve anlam araması için kullanılır.
          Ulaşılamazsa kelime araması çalışmaya devam eder.
        </Text>
      </View>

      <Text style={styles.sectionTitle}>Görünüm</Text>
      <View style={[styles.section, styles.modeRow]}>
        {THEME_MODES.map(({ key, label: modeLabel }) => (
          <Pressable
            key={key}
            onPress={() => setMode(key)}
            style={[styles.modeButton, mode === key && styles.modeButtonActive]}
          >
            <Text style={[styles.modeText, mode === key && styles.modeTextActive]}>
              {modeLabel}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Hesap</Text>
      <View style={styles.section}>
        <Text style={styles.accountName}>{username}</Text>

        {biometricAvailable && (
          <View style={styles.switchRow}>
            <View style={styles.switchText}>
              <Text style={styles.switchLabel}>Cihaz kilidiyle giriş</Text>
              <Text style={styles.switchHint}>Face ID, Touch ID ya da telefon şifresi</Text>
            </View>
            <Switch value={biometricEnabled} onValueChange={setBiometricEnabled} />
          </View>
        )}

        <Pressable
          onPress={() => navigation.navigate('ChangePassword')}
          style={({ pressed }) => [styles.accountRow, pressed && styles.buttonDimmed]}
        >
          <Text style={styles.switchLabel}>Şifre değiştir</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>

        <Pressable
          onPress={signOut}
          style={({ pressed }) => [styles.signOutButton, pressed && styles.buttonDimmed]}
        >
          <Text style={styles.signOutText}>Çıkış yap</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const useStyles = createStyles((colors) => ({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    marginBottom: 6,
    marginTop: 8,
  },
  section: { backgroundColor: colors.surface, borderRadius: 10, padding: 16, marginBottom: 16 },
  statsRow: { flexDirection: 'row', marginBottom: 16 },
  stat: { flex: 1, alignItems: 'center' },
  statNumber: { fontSize: 28, fontWeight: 'bold', color: colors.primary },
  statLabel: { color: colors.textSecondary },
  primaryButton: {
    backgroundColor: colors.primaryFill,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonDimmed: { opacity: 0.6 },
  primaryButtonText: { color: colors.onPrimary, fontWeight: '600', fontSize: 16 },
  syncStatus: { marginTop: 12, color: colors.text, lineHeight: 20 },
  clearButton: { alignItems: 'center', paddingVertical: 10, marginTop: 8 },
  clearText: { color: colors.danger, fontWeight: '600' },
  label: { color: colors.textSecondary, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 10,
    fontSize: 14,
    color: colors.text,
  },
  serverRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 8 },
  serverText: { flex: 1, fontWeight: '600' },
  secondaryButton: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  secondaryButtonText: { color: colors.primary, fontWeight: '600' },
  help: { marginTop: 12, color: colors.textSecondary, fontSize: 12, lineHeight: 18 },
  modeRow: { flexDirection: 'row', padding: 6 },
  modeButton: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 7 },
  modeButtonActive: { backgroundColor: colors.primaryFill },
  modeText: { color: colors.textSecondary, fontWeight: '600' },
  modeTextActive: { color: colors.onPrimary },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  accountName: { color: colors.text, fontSize: 18, fontWeight: '600', marginBottom: 8 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  switchText: { flex: 1, marginRight: 12 },
  switchLabel: { color: colors.text, fontSize: 16 },
  switchHint: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  signOutButton: {
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 12,
  },
  signOutText: { color: colors.danger, fontWeight: '600' },
}));
