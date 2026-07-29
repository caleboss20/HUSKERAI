import type { NavigatorScreenParams } from '@react-navigation/native';

export type TabParamList = {
  Home: undefined;
  Marketplace: { q?: string; tab?: string } | undefined;
  Scan: undefined;
  AskAI: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Splash: undefined;
  Onboarding: undefined;
  AuthWelcome: undefined;
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
  VerifyCode: undefined;
  ResetPassword: undefined;
  WhoAreYou: undefined;
  EndBuyerCategory: undefined;
  CompleteProfile: undefined;
  Main: NavigatorScreenParams<TabParamList> | undefined;
  BuyerDetail: { buyerId: string };
  ListingDetail: { listingId: string };
  CompanyChat: { buyerId: string };
  ConfirmSale: { buyerId: string };
  ConfirmPurchase: { listingId: string };
  MyOrders: undefined;
  CreateListing: { listingId?: string; fromScan?: boolean } | undefined;
  MyGrades: undefined;
  Tips: undefined;
  Notifications: undefined;
  ScanMatches: undefined;
  ChatGate: undefined;
  Chat: undefined;
};

// Maps your existing currentScreen string values to route names
export const SCREEN_TO_ROUTE: Record<string, keyof RootStackParamList> = {
  splash: 'Splash',
  onboarding: 'Onboarding',
  authWelcome: 'AuthWelcome',
  login: 'Login',
  register: 'Register',
  forgotPassword: 'ForgotPassword',
  verifyCode: 'VerifyCode',
  resetPassword: 'ResetPassword',
  whoAreYou: 'WhoAreYou',
  endBuyerCategory: 'EndBuyerCategory',
  completeProfile: 'CompleteProfile',
  home: 'Main',
  chatGate: 'ChatGate',
  chat: 'Chat',
};
