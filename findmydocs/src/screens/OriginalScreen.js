import { useLayoutEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import { WebView } from 'react-native-webview';
import { originalsRootUri } from '../originals';
import { createStyles, useTheme } from '../theme';

const MIME_TYPES = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

const mimeTypeOf = (name) => MIME_TYPES[name.split('.').pop().toLowerCase()];

export default function OriginalScreen({ route, navigation }) {
  const { colors } = useTheme();
  const styles = useStyles();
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
          <Ionicons name="share-outline" size={24} color={colors.primary} />
        </Pressable>
      ),
    });
  }, [navigation, uri, colors]);

  if (Platform.OS === 'android' || failed) {
    return (
      <View style={styles.center}>
        <Ionicons name="document-outline" size={56} color={colors.primary} />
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
        <ActivityIndicator style={styles.loading} color={colors.primary} />
      )}
      onError={() => setFailed(true)}
      style={styles.webview}
    />
  );
}

const useStyles = createStyles((colors) => ({
  webview: { flex: 1 },
  loading: { position: 'absolute', top: 40, left: 0, right: 0 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    backgroundColor: colors.surface,
  },
  fileName: { color: colors.text, fontSize: 17, fontWeight: '600', marginTop: 12, textAlign: 'center' },
  message: { color: colors.textSecondary, textAlign: 'center', lineHeight: 20, marginTop: 8 },
  button: {
    backgroundColor: colors.primaryFill,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginTop: 20,
  },
  buttonText: { color: colors.onPrimary, fontWeight: '600', fontSize: 15 },
  dimmed: { opacity: 0.6 },
}));
