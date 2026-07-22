import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type {
  AppScreen,
  AppState,
  AuthDraft,
  ScanResult,
  VerifyPurpose,
} from '../types';

type AppContextValue = AppState & {
  hideSplash: () => void;
  completeOnboarding: () => void;
  goToOnboarding: () => void;
  goToLogin: () => void;
  goToRegister: () => void;
  goToAuthWelcome: () => void;
  goToForgotPassword: () => void;
  goToVerifyCode: (purpose?: VerifyPurpose) => void;
  updateAuthDraft: (patch: Partial<AuthDraft>) => void;
  login: () => void;
  register: () => void;
  sendResetCode: () => void;
  verifyCode: () => void;
  resendCode: () => void;
  logout: () => void;
  setScreen: (screen: AppScreen) => void;
  setScanResult: (result: Partial<ScanResult>) => void;
  resetScan: () => void;
};

const initialScanResult: ScanResult = {
  grade: null,
  useCases: [],
  confidence: null,
  imageUri: null,
};

const initialAuthDraft: AuthDraft = {
  fullName: '',
  email: '',
  password: '',
  rememberMe: true,
  agreeTerms: false,
  otp: '',
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [currentScreen, setCurrentScreen] = useState<AppScreen>('splash');
  const [isSplashVisible, setIsSplashVisible] = useState(true);
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [verifyPurpose, setVerifyPurpose] = useState<VerifyPurpose>('register');
  const [authDraft, setAuthDraft] = useState<AuthDraft>(initialAuthDraft);
  const [scanResult, setScanResultState] = useState<ScanResult>(initialScanResult);

  const hideSplash = useCallback(() => {
    setIsSplashVisible(false);
    setCurrentScreen('onboarding');
  }, []);

  const completeOnboarding = useCallback(() => {
    setHasCompletedOnboarding(true);
    setCurrentScreen('authWelcome');
  }, []);

  const goToOnboarding = useCallback(() => {
    setCurrentScreen('onboarding');
  }, []);

  const goToLogin = useCallback(() => setCurrentScreen('login'), []);
  const goToRegister = useCallback(() => setCurrentScreen('register'), []);
  const goToAuthWelcome = useCallback(() => setCurrentScreen('authWelcome'), []);
  const goToForgotPassword = useCallback(
    () => setCurrentScreen('forgotPassword'),
    [],
  );

  const goToVerifyCode = useCallback((purpose: VerifyPurpose = 'register') => {
    setVerifyPurpose(purpose);
    setAuthDraft((prev) => ({ ...prev, otp: '' }));
    setCurrentScreen('verifyCode');
  }, []);

  const updateAuthDraft = useCallback((patch: Partial<AuthDraft>) => {
    setAuthDraft((prev) => ({ ...prev, ...patch }));
  }, []);

  // Sign in → verify email code first
  const login = useCallback(() => {
    setVerifyPurpose('login');
    setAuthDraft((prev) => ({ ...prev, otp: '' }));
    setCurrentScreen('verifyCode');
  }, []);

  // Sign up → verify email code first
  const register = useCallback(() => {
    setVerifyPurpose('register');
    setAuthDraft((prev) => ({ ...prev, otp: '' }));
    setCurrentScreen('verifyCode');
  }, []);

  // Forgot password → send code → verify
  const sendResetCode = useCallback(() => {
    setVerifyPurpose('reset');
    setAuthDraft((prev) => ({ ...prev, otp: '' }));
    setCurrentScreen('verifyCode');
  }, []);

  const verifyCode = useCallback(() => {
    if (verifyPurpose === 'reset') {
      setCurrentScreen('login');
      return;
    }
    setIsAuthenticated(true);
    setCurrentScreen('chat');
  }, [verifyPurpose]);

  const resendCode = useCallback(() => {
    setAuthDraft((prev) => ({ ...prev, otp: '' }));
  }, []);

  const logout = useCallback(() => {
    setIsAuthenticated(false);
    setAuthDraft(initialAuthDraft);
    setCurrentScreen('authWelcome');
  }, []);

  const setScreen = useCallback((screen: AppScreen) => {
    setCurrentScreen(screen);
  }, []);

  const setScanResult = useCallback((result: Partial<ScanResult>) => {
    setScanResultState((prev) => ({ ...prev, ...result }));
  }, []);

  const resetScan = useCallback(() => {
    setScanResultState(initialScanResult);
  }, []);

  const value = useMemo(
    () => ({
      currentScreen,
      isSplashVisible,
      hasCompletedOnboarding,
      isAuthenticated,
      verifyPurpose,
      authDraft,
      scanResult,
      hideSplash,
      completeOnboarding,
      goToOnboarding,
      goToLogin,
      goToRegister,
      goToAuthWelcome,
      goToForgotPassword,
      goToVerifyCode,
      updateAuthDraft,
      login,
      register,
      sendResetCode,
      verifyCode,
      resendCode,
      logout,
      setScreen,
      setScanResult,
      resetScan,
    }),
    [
      currentScreen,
      isSplashVisible,
      hasCompletedOnboarding,
      isAuthenticated,
      verifyPurpose,
      authDraft,
      scanResult,
      hideSplash,
      completeOnboarding,
      goToOnboarding,
      goToLogin,
      goToRegister,
      goToAuthWelcome,
      goToForgotPassword,
      goToVerifyCode,
      updateAuthDraft,
      login,
      register,
      sendResetCode,
      verifyCode,
      resendCode,
      logout,
      setScreen,
      setScanResult,
      resetScan,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
