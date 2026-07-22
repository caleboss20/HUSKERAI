import { AppProvider, useApp } from './src/context/AppContext';
import { ScreenFade } from './src/components/ScreenFade';
import { AuthWelcomeScreen } from './src/screens/AuthWelcomeScreen';
import { ChatScreen } from './src/screens/ChatScreen';
import { ForgotPasswordScreen } from './src/screens/ForgotPasswordScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { SplashScreen } from './src/screens/SplashScreen';
import { VerifyCodeScreen } from './src/screens/VerifyCodeScreen';

function RootNavigator() {
  const { currentScreen, isSplashVisible } = useApp();

  const screenKey =
    isSplashVisible || currentScreen === 'splash' ? 'splash' : currentScreen;

  let screen = <HomeScreen />;

  if (isSplashVisible || currentScreen === 'splash') {
    screen = <SplashScreen />;
  } else if (currentScreen === 'onboarding') {
    screen = <OnboardingScreen />;
  } else if (currentScreen === 'authWelcome') {
    screen = <AuthWelcomeScreen />;
  } else if (currentScreen === 'login') {
    screen = <LoginScreen />;
  } else if (currentScreen === 'register') {
    screen = <RegisterScreen />;
  } else if (currentScreen === 'forgotPassword') {
    screen = <ForgotPasswordScreen />;
  } else if (currentScreen === 'verifyCode') {
    screen = <VerifyCodeScreen />;
  } else if (currentScreen === 'chat' || currentScreen === 'home') {
    screen = <ChatScreen />;
  }

  return <ScreenFade screenKey={screenKey}>{screen}</ScreenFade>;
}

export default function App() {
  return (
    <AppProvider>
      <RootNavigator />
    </AppProvider>
  );
}
