import { Ionicons } from '@expo/vector-icons';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { createStyles, useTheme } from '../theme';

export default function AuthLayout({ subtitle, children }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.logo}>
          <Ionicons name="document-text" size={44} color={colors.onPrimary} />
        </View>
        <Text style={styles.title}>FindMyDocs</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
        <View style={styles.card}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export const useAuthStyles = createStyles((colors) => ({
  label: { color: colors.textSecondary, marginBottom: 6, marginTop: 12 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: colors.text,
  },
  error: { color: colors.danger, marginTop: 12 },
  primaryButton: {
    backgroundColor: colors.primaryFill,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 20,
  },
  primaryButtonText: { color: colors.onPrimary, fontWeight: '600', fontSize: 16 },
  secondaryButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 8,
    paddingVertical: 12,
    marginTop: 12,
  },
  secondaryButtonText: { color: colors.primary, fontWeight: '600', marginLeft: 8 },
  dimmed: { opacity: 0.6 },
  hint: { color: colors.textSecondary, fontSize: 12, marginTop: 16, lineHeight: 18 },
}));

const useStyles = createStyles((colors) => ({
  flex: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  logo: {
    alignSelf: 'center',
    width: 80,
    height: 80,
    borderRadius: 20,
    backgroundColor: colors.primaryFill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: { color: colors.text, fontSize: 28, fontWeight: 'bold', textAlign: 'center' },
  subtitle: {
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 24,
    lineHeight: 20,
  },
  card: { backgroundColor: colors.surface, borderRadius: 12, padding: 20 },
}));
