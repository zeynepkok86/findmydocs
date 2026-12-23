import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useApp } from '../AppContext';
import { useAuth } from '../AuthContext';
import { getCounts } from '../db';
import { clearIndex, formatSyncSummary, syncFolder } from '../indexer';
import { checkServer, cleanServerUrl } from '../server';

const SERVER_LABELS = {
  unknown: { text: 'Kontrol edilmedi', color: '#5f6368' },
  checking: { text: 'Kontrol ediliyor...', color: '#5f6368' },
  ok: { text: 'Bağlı', color: '#137333' },
  down: { text: 'Ulaşılamıyor', color: '#d93025' },
};

export default function SettingsScreen() {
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
      'İndekslenmiş tüm belgeler uygulamadan kaldırılacak. Telefonundaki dosyalar, notların ve etiketlerin silinmez. Devam edilsin mi?',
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
            <ActivityIndicator color="#fff" />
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
        />

        <View style={styles.serverRow}>
          <View style={[styles.dot, { backgroundColor: label.color }]} />
          <Text style={[styles.serverText, { color: label.color }]}>{label.text}</Text>
          <Pressable onPress={testServer} style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>Test et</Text>
          </Pressable>
        </View>

        <Text style={styles.help}>
          Sunucu PDF okuma ve anlam araması için kullanılır. Ulaşılamazsa kelime
          araması çalışmaya devam eder.
        </Text>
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
          onPress={signOut}
          style={({ pressed }) => [styles.signOutButton, pressed && styles.buttonDimmed]}
        >
          <Text style={styles.signOutText}>Çıkış yap</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f3f4' },
  content: { padding: 16 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#5f6368',
    textTransform: 'uppercase',
    marginBottom: 6,
    marginTop: 8,
  },
  section: { backgroundColor: '#fff', borderRadius: 10, padding: 16, marginBottom: 16 },
  statsRow: { flexDirection: 'row', marginBottom: 16 },
  stat: { flex: 1, alignItems: 'center' },
  statNumber: { fontSize: 28, fontWeight: 'bold', color: '#1a73e8' },
  statLabel: { color: '#5f6368' },
  primaryButton: {
    backgroundColor: '#1a73e8',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonDimmed: { opacity: 0.6 },
  primaryButtonText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  syncStatus: { marginTop: 12, color: '#333', lineHeight: 20 },
  clearButton: { alignItems: 'center', paddingVertical: 10, marginTop: 8 },
  clearText: { color: '#d93025', fontWeight: '600' },
  label: { color: '#5f6368', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#dadce0',
    borderRadius: 8,
    padding: 10,
    fontSize: 14,
  },
  serverRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 8 },
  serverText: { flex: 1, fontWeight: '600' },
  secondaryButton: {
    borderWidth: 1,
    borderColor: '#1a73e8',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  secondaryButtonText: { color: '#1a73e8', fontWeight: '600' },
  help: { marginTop: 12, color: '#5f6368', fontSize: 12, lineHeight: 18 },
  accountName: { fontSize: 18, fontWeight: '600', marginBottom: 8 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  switchText: { flex: 1, marginRight: 12 },
  switchLabel: { fontSize: 16 },
  switchHint: { color: '#5f6368', fontSize: 12, marginTop: 2 },
  signOutButton: {
    borderWidth: 1,
    borderColor: '#d93025',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 12,
  },
  signOutText: { color: '#d93025', fontWeight: '600' },
});
