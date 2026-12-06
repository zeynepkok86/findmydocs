import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../AppContext';
import DocumentCard from '../components/DocumentCard';
import { listAllDocuments } from '../search';

export default function DocumentsScreen({ navigation }) {
  const { dataVersion } = useApp();
  const [docs, setDocs] = useState([]);

  useEffect(() => {
    listAllDocuments().then(setDocs);
  }, [dataVersion]);

  return (
    <View style={styles.container}>
      <FlatList
        data={docs}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <Text style={styles.count}>{docs.length} belge indekslendi</Text>
        }
        ListEmptyComponent={
          <Text style={styles.empty}>
            Henüz belge yok. Ayarlar sekmesinden bir klasörü senkronize et.
          </Text>
        }
        renderItem={({ item }) => (
          <DocumentCard
            doc={item}
            onPress={() =>
              navigation.navigate('Document', { id: item.id, name: item.name })
            }
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f3f4' },
  list: { padding: 16 },
  count: { color: '#5f6368', marginBottom: 8 },
  empty: { color: '#5f6368', textAlign: 'center', marginTop: 24 },
});
