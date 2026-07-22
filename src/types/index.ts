export type HuskGrade = 'A' | 'B' | 'C' | null;

export type HuskUseCase = 'biochar' | 'feed' | 'other' | null;

export type AppScreen =
  | 'splash'
  | 'onboarding'
  | 'authWelcome'
  | 'login'
  | 'register'
  | 'forgotPassword'
  | 'verifyCode'
  | 'home'
  | 'chat';

export type VerifyPurpose = 'login' | 'register' | 'reset';

export type ScanResult = {
  grade: HuskGrade;
  useCases: HuskUseCase[];
  confidence: number | null;
  imageUri: string | null;
};

export type AuthDraft = {
  fullName: string;
  email: string;
  password: string;
  rememberMe: boolean;
  agreeTerms: boolean;
  otp: string;
};

export type AppState = {
  currentScreen: AppScreen;
  isSplashVisible: boolean;
  hasCompletedOnboarding: boolean;
  isAuthenticated: boolean;
  verifyPurpose: VerifyPurpose;
  authDraft: AuthDraft;
  scanResult: ScanResult;
};
