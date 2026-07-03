import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { PairingProvider } from './src/PairingContext';
import LoginScreen from './src/screens/LoginScreen';
import ScanQRScreen from './src/screens/ScanQRScreen';
import SiteDetailsScreen from './src/screens/SiteDetailsScreen';
import ChecklistScreen from './src/screens/ChecklistScreen';
import CameraModelScreen from './src/screens/CameraModelScreen';
import StreamTestScreen from './src/screens/StreamTestScreen';
import CameraNameScreen from './src/screens/CameraNameScreen';
import SubmitScreen from './src/screens/SubmitScreen';
import SuccessScreen from './src/screens/SuccessScreen';

const Stack = createNativeStackNavigator();

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: '#0a0e17',
    card: '#0f1522',
    primary: '#0ea5e9',
    text: '#e2e8f0',
    border: '#243149',
  },
};

export default function App() {
  return (
    <PairingProvider>
      <NavigationContainer theme={theme}>
        <StatusBar style="light" />
        <Stack.Navigator
          initialRouteName="Login"
          screenOptions={{
            headerStyle: { backgroundColor: '#0f1522' },
            headerTintColor: '#e2e8f0',
            headerTitleStyle: { fontWeight: '600' },
          }}
        >
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
          <Stack.Screen name="ScanQR" component={ScanQRScreen} options={{ title: 'Pairing', headerBackVisible: false }} />
          <Stack.Screen name="SiteDetails" component={SiteDetailsScreen} options={{ title: 'Site' }} />
          <Stack.Screen name="Checklist" component={ChecklistScreen} options={{ title: 'Checklist' }} />
          <Stack.Screen name="CameraModel" component={CameraModelScreen} options={{ title: 'Hardware' }} />
          <Stack.Screen name="StreamTest" component={StreamTestScreen} options={{ title: 'Stream Test' }} />
          <Stack.Screen name="CameraName" component={CameraNameScreen} options={{ title: 'Naming' }} />
          <Stack.Screen name="Submit" component={SubmitScreen} options={{ title: 'Register' }} />
          <Stack.Screen name="Success" component={SuccessScreen} options={{ headerShown: false }} />
        </Stack.Navigator>
      </NavigationContainer>
    </PairingProvider>
  );
}
