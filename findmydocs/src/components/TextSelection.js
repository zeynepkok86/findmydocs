import { Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { createStyles } from '../theme';

// iOS can only copy a whole <Text>, so a read-only TextInput is used there to
// let the user pick any part. Android supports partial selection in <Text>.
export default function TextSelection({ text, onDone }) {
  const styles = useStyles();

  return (
    <View style={styles.container}>
      <View style={styles.bar}>
        <Text style={styles.hint}>Bir kelimeye basılı tut, uçlarından sürükleyip kopyala.</Text>
        <Pressable onPress={onDone} hitSlop={10}>
          <Text style={styles.done}>Bitti</Text>
        </Pressable>
      </View>

      {Platform.OS === 'ios' ? (
        <TextInput
          style={[styles.body, styles.input]}
          value={text}
          editable={false}
          multiline
          scrollEnabled
        />
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <Text style={styles.body} selectable>
            {text}
          </Text>
        </ScrollView>
      )}
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  container: { flex: 1, backgroundColor: colors.surface },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primarySurface,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  hint: { flex: 1, color: colors.text, fontSize: 13, marginRight: 12 },
  done: { color: colors.primary, fontSize: 16, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24, color: colors.text },
  input: { flex: 1, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 },
  scrollContent: { padding: 20, paddingBottom: 60 },
}));
