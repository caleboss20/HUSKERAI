import { AppProvider, useApp } from './src/context/AppContext';
import { HomeScreen } from './src/screens/HomeScreen';
import { SplashScreen } from './src/screens/SplashScreen';

function RootNavigator() {
  const { isSplashVisible } = useApp();

  if (isSplashVisible) {
    return <SplashScreen />;
  }

  return <HomeScreen />;
}

export default function App() {
  return (
    <AppProvider>
      <RootNavigator />
    </AppProvider>
  );
}
