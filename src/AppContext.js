import { createContext, useContext, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Storage from 'expo-sqlite/kv-store';
import { DEFAULT_SERVER } from './config';
import { initDb } from './db';

const AppContext = createContext(null);

export const AppProvider = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [serverUrl, setServerUrlState] = useState(DEFAULT_SERVER);
  const [dataVersion, setDataVersion] = useState(0);

  useEffect(() => {
    const init = async () => {
      const saved = await Storage.getItem('serverUrl');
      if (saved) {
        setServerUrlState(saved);
      }
      await initDb();
      setReady(true);
    };
    init();
  }, []);

  const setServerUrl = (value) => {
    setServerUrlState(value);
    Storage.setItem('serverUrl', value);
  };

  const notifyDataChanged = () => setDataVersion((v) => v + 1);

  if (!ready) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#1a73e8" />
      </View>
    );
  }

  return (
    <AppContext.Provider
      value={{ serverUrl, setServerUrl, dataVersion, notifyDataChanged }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => useContext(AppContext);

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
