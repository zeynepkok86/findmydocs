import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AppProvider } from './src/AppContext';
import { AuthProvider, useAuth } from './src/AuthContext';
import DocumentScreen from './src/screens/DocumentScreen';
import DocumentsScreen from './src/screens/DocumentsScreen';
import LoginScreen from './src/screens/LoginScreen';
import NoteEditorScreen from './src/screens/NoteEditorScreen';
import OriginalScreen from './src/screens/OriginalScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import SearchScreen from './src/screens/SearchScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import TagDocumentsScreen from './src/screens/TagDocumentsScreen';
import TagsScreen from './src/screens/TagsScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const TAB_ICONS = {
  Search: 'search',
  Documents: 'documents-outline',
  Tags: 'pricetags-outline',
  Settings: 'settings-outline',
};

function Tabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => (
          <Ionicons name={TAB_ICONS[route.name]} size={size} color={color} />
        ),
        tabBarActiveTintColor: '#1a73e8',
      })}
    >
      <Tab.Screen
        name="Search"
        component={SearchScreen}
        options={{ title: 'FindMyDocs', tabBarLabel: 'Ara' }}
      />
      <Tab.Screen
        name="Documents"
        component={DocumentsScreen}
        options={{ title: 'Belgeler', tabBarLabel: 'Belgeler' }}
      />
      <Tab.Screen
        name="Tags"
        component={TagsScreen}
        options={{ title: 'Etiketler', tabBarLabel: 'Etiketler' }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: 'Ayarlar', tabBarLabel: 'Ayarlar' }}
      />
    </Tab.Navigator>
  );
}

function RootNavigator() {
  const { status } = useAuth();

  if (status === 'loading') {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#1a73e8" />
      </View>
    );
  }

  return (
    <Stack.Navigator>
      {status === 'loggedIn' ? (
        <>
          <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
          <Stack.Screen
            name="TagDocuments"
            component={TagDocumentsScreen}
            options={({ route }) => ({ title: route.params.name, headerBackTitle: 'Etiketler' })}
          />
          <Stack.Screen
            name="Document"
            component={DocumentScreen}
            options={({ route }) => ({ title: route.params.name, headerBackTitle: 'Geri' })}
          />
          <Stack.Screen
            name="Original"
            component={OriginalScreen}
            options={({ route }) => ({ title: route.params.name, headerBackTitle: 'Metin' })}
          />
          <Stack.Screen
            name="NoteEditor"
            component={NoteEditorScreen}
            options={({ route }) => ({
              title: route.params?.id ? 'Notu düzenle' : 'Yeni not',
              presentation: 'modal',
            })}
          />
        </>
      ) : status === 'noAccount' ? (
        <Stack.Screen name="Register" component={RegisterScreen} options={{ headerShown: false }} />
      ) : (
        <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
      )}
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppProvider>
        <NavigationContainer>
          <RootNavigator />
        </NavigationContainer>
        <StatusBar style="auto" />
      </AppProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
