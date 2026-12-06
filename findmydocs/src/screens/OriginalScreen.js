import { useLayoutEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import { WebView } from 'react-native-webview';
import { originalsRootUri } from '../originals';

export default function OriginalScreen({ route, navigation }) {
  const { uri } = route.params;
  const [failed, setFailed] = useState(false);

  const share = () => {
    Sharing.shareAsync(uri).catch(() => {});
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable onPress={share} hitSlop={10}>
          <Ionicons name="share-outline" size={24} color="#1a73e8" />
        </Pressable>
      ),
    });
  }, [navigation, uri]);

  if (failed) {
    return (
      <View style={styles.center}>
        <Text style={styles.message}>
          Bu dosya uygulama içinde gösterilemedi. Sağ üstteki paylaş düğmesiyle başka
          bir uygulamada açabilirsin.
        </Text>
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  message: { color: '#5f6368', textAlign: 'center', lineHeight: 20 },
});
