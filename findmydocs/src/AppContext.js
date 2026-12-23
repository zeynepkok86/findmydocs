import { createContext, useContext, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import Storage from 'expo-sqlite/kv-store';
import { DEFAULT_SERVER } from './config';
import { initDb } from './db';
import { createStyles, useTheme } from './theme';

const AppContext = createContext(null);

export const AppProvider = ({ children }) => {
  const { colors } = useTheme();
  const styles = useStyles();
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
        <ActivityIndicator size="large" color={colors.primary} />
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

const useStyles = createStyles((colors) => ({
  loading: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
}));
