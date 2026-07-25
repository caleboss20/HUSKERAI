import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider } from './src/context/AppContext';
import { MainStackNavigator } from './src/navigation/MainStackNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <MainStackNavigator />
      </AppProvider>
    </SafeAreaProvider>
  );
}
