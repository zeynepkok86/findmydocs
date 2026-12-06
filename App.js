import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AppProvider } from './src/AppContext';
import DocumentScreen from './src/screens/DocumentScreen';
import DocumentsScreen from './src/screens/DocumentsScreen';
import OriginalScreen from './src/screens/OriginalScreen';
import SearchScreen from './src/screens/SearchScreen';
import SettingsScreen from './src/screens/SettingsScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const TAB_ICONS = {
  Search: 'search',
  Documents: 'documents-outline',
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
        name="Settings"
        component={SettingsScreen}
        options={{ title: 'Ayarlar', tabBarLabel: 'Ayarlar' }}
      />
    </Tab.Navigator>
  );
}

export default function App() {
  return (
    <AppProvider>
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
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
        </Stack.Navigator>
      </NavigationContainer>
      <StatusBar style="auto" />
    </AppProvider>
  );
}
