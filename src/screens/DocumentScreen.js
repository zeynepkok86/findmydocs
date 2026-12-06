import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { fileType } from '../components/DocumentCard';
import { getDocument } from '../db';

export default function DocumentScreen({ route }) {
  const { id } = route.params;
  const [doc, setDoc] = useState(null);

  useEffect(() => {
    getDocument(id).then(setDoc);
  }, [id]);

  if (!doc) {
    return <ActivityIndicator style={styles.loading} color="#1a73e8" />;
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.meta}>
        <Text style={styles.type}>{fileType(doc.name)}</Text>
        <Text style={styles.path}>{doc.path}</Text>
      </View>
      <Text style={styles.body} selectable>
        {doc.content}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: 40 },
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 20 },
  meta: { marginBottom: 16 },
  type: { color: '#1a73e8', fontWeight: 'bold', marginBottom: 4 },
  path: { color: '#777', fontSize: 12 },
  body: { fontSize: 16, lineHeight: 24, color: '#202124' },
});
