import { useEffect } from 'react';
import {
  createNavigationContainerRef,
  NavigationContainer,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { TabNavigator } from './tabNavigator';
import { useApp } from '../context/AppContext';
import { AuthWelcomeScreen } from '../screens/AuthWelcomeScreen';
import { BuyerDetailScreen } from '../screens/BuyerDetailScreen';
import { ChatGateScreen } from '../screens/ChatGateScreen';
import { ChatScreen } from '../screens/ChatScreen';
import { ConfirmPurchaseScreen } from '../screens/ConfirmPurchaseScreen';
import { ConfirmSaleScreen } from '../screens/ConfirmSaleScreen';
import { CompanyChatScreen } from '../screens/CompanyChatScreen';
import { CompleteProfileScreen } from '../screens/CompleteProfileScreen';
import { CreateListingScreen } from '../screens/CreateListingScreen';
import { EndBuyerCategoryScreen } from '../screens/EndBuyerCategoryScreen';
import { ForgotPasswordScreen } from '../screens/ForgotPasswordScreen';
import { ListingDetailScreen } from '../screens/ListingDetailScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { MyGradesScreen } from '../screens/MyGradesScreen';
import { MyOrdersScreen } from '../screens/MyOrdersScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { ResetPasswordScreen } from '../screens/ResetPasswordScreen';
import { ScanMatchesScreen } from '../screens/ScanMatchesScreen';
import { SplashScreen } from '../screens/SplashScreen';
import { TipsScreen } from '../screens/TipsScreen';
import { VerifyCodeScreen } from '../screens/VerifyCodeScreen';
import { WhoAreYouScreen } from '../screens/WhoAreYouScreen';
import { SCREEN_TO_ROUTE, type RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

/** Detail / overlay routes that should not be yanked back to Main by ScreenSync. */
const PRESERVE_WHEN_MAIN = new Set<keyof RootStackParamList>([
  'BuyerDetail',
  'ListingDetail',
  'CompanyChat',
  'ConfirmSale',
  'ConfirmPurchase',
  'CreateListing',
  'MyOrders',
  'MyGrades',
  'Tips',
  'Notifications',
  'ScanMatches',
]);

function ScreenSync() {
  const { currentScreen, isSplashVisible } = useApp();

  useEffect(() => {
    if (!navigationRef.isReady()) return;

    const key = isSplashVisible ? 'splash' : currentScreen;
    const routeName = SCREEN_TO_ROUTE[key];
    if (!routeName) return;

    const current = navigationRef.getCurrentRoute()?.name as
      | keyof RootStackParamList
      | undefined;
    if (!current || current === routeName) return;

    if (routeName === 'Main' && PRESERVE_WHEN_MAIN.has(current)) {
      return;
    }

    navigationRef.navigate(routeName as never);
  }, [currentScreen, isSplashVisible]);

  return null;
}

function StackScreens() {
  return (
    <Stack.Navigator
      initialRouteName="Splash"
      screenOptions={{
        headerShown: false,
        animation: 'fade',
      }}
    >
      <Stack.Screen name="Splash" component={SplashScreen} />
      <Stack.Screen name="Onboarding" component={OnboardingScreen} />
      <Stack.Screen name="AuthWelcome" component={AuthWelcomeScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <Stack.Screen name="VerifyCode" component={VerifyCodeScreen} />
      <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
      <Stack.Screen name="WhoAreYou" component={WhoAreYouScreen} />
      <Stack.Screen
        name="EndBuyerCategory"
        component={EndBuyerCategoryScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="CompleteProfile"
        component={CompleteProfileScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen name="Main" component={TabNavigator} />
      <Stack.Screen
        name="BuyerDetail"
        component={BuyerDetailScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="ListingDetail"
        component={ListingDetailScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="CompanyChat"
        component={CompanyChatScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="ConfirmSale"
        component={ConfirmSaleScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="ConfirmPurchase"
        component={ConfirmPurchaseScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="CreateListing"
        component={CreateListingScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="MyOrders"
        component={MyOrdersScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="MyGrades"
        component={MyGradesScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="Tips"
        component={TipsScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="ScanMatches"
        component={ScanMatchesScreen}
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen name="ChatGate" component={ChatGateScreen} />
      <Stack.Screen name="Chat" component={ChatScreen} />
    </Stack.Navigator>
  );
}

export function MainStackNavigator() {
  return (
    <NavigationContainer ref={navigationRef}>
      <StackScreens />
      <ScreenSync />
    </NavigationContainer>
  );
}
