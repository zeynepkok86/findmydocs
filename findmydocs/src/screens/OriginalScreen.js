import { useLayoutEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import { WebView } from 'react-native-webview';
import { originalsRootUri } from '../originals';

const MIME_TYPES = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

const mimeTypeOf = (name) => MIME_TYPES[name.split('.').pop().toLowerCase()];

export default function OriginalScreen({ route, navigation }) {
  const { uri, name } = route.params;
  const [failed, setFailed] = useState(false);

  const openExternally = () => {
    Sharing.shareAsync(uri, {
      mimeType: mimeTypeOf(name),
      dialogTitle: name,
    }).catch(() => {});
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable onPress={openExternally} hitSlop={10}>
          <Ionicons name="share-outline" size={24} color="#1a73e8" />
        </Pressable>
      ),
    });
  }, [navigation, uri]);

  if (Platform.OS === 'android' || failed) {
    return (
      <View style={styles.center}>
        <Ionicons name="document-outline" size={56} color="#1a73e8" />
        <Text style={styles.fileName}>{name}</Text>
        <Text style={styles.message}>
          {Platform.OS === 'android'
            ? 'Android, PDF ve Word dosyalarını uygulama içinde gösteremiyor. Dosyayı telefonundaki bir uygulamada açabilirsin.'
            : 'Bu dosya uygulama içinde gösterilemedi. Başka bir uygulamada açabilirsin.'}
        </Text>
        <Pressable
          onPress={openExternally}
          style={({ pressed }) => [styles.button, pressed && styles.dimmed]}
        >
          <Text style={styles.buttonText}>Başka bir uygulamada aç</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <WebView
      source={{ uri }}
      originWhitelist={['*']}
      allowingReadAccessToURL={originalsRootUri()}
      allowFileAccess
      startInLoadingState
      renderLoading={() => (
        <ActivityIndicator style={styles.loading} color="#1a73e8" />
      )}
      onError={() => setFailed(true)}
      style={styles.webview}
    />
  );
}

const styles = StyleSheet.create({
  webview: { flex: 1 },
  loading: { position: 'absolute', top: 40, left: 0, right: 0 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    backgroundColor: '#fff',
  },
  fileName: { fontSize: 17, fontWeight: '600', marginTop: 12, textAlign: 'center' },
  message: { color: '#5f6368', textAlign: 'center', lineHeight: 20, marginTop: 8 },
  button: {
    backgroundColor: '#1a73e8',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginTop: 20,
  },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  dimmed: { opacity: 0.6 },
});
