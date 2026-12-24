import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { createStyles, useTheme } from '../theme';

const COPIED_MESSAGE_MS = 2000;

export default function CopyActions({ text, onSelectText }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return undefined;
    }
    const timer = setTimeout(() => setCopied(false), COPIED_MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const handleCopyAll = async () => {
    try {
      await Clipboard.setStringAsync(text);
      setCopied(true);
    } catch {
      Alert.alert('Metin kopyalanamadı', 'Lütfen tekrar dene.');
    }
  };

  return (
    <View style={styles.row}>
      <Pressable
        onPress={handleCopyAll}
        style={({ pressed }) => [styles.button, pressed && styles.dimmed]}
      >
        <Ionicons
          name={copied ? 'checkmark' : 'copy-outline'}
          size={17}
          color={colors.primary}
        />
        <Text style={styles.label}>{copied ? 'Kopyalandı' : 'Tümünü kopyala'}</Text>
      </Pressable>
      <Pressable
        onPress={onSelectText}
        style={({ pressed }) => [styles.button, pressed && styles.dimmed]}
      >
        <Ionicons name="text-outline" size={17} color={colors.primary} />
        <Text style={styles.label}>Metin seç</Text>
      </Pressable>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  row: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySurface,
    borderRadius: 8,
    paddingVertical: 11,
  },
  label: { color: colors.primary, fontWeight: '600', marginLeft: 6 },
  dimmed: { opacity: 0.6 },
}));
