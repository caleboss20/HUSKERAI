import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  AppScreen,
  AppState,
  AuthDraft,
  EndBuyerCategory,
  ScanRecord,
  ScanResult,
  ThemeMode,
  UserProfile,
  UserRole,
  VerifyPurpose,
} from '../types';
import { hydrateOrders, hydrateUserListings } from '../data/marketplace';
import {
  clearPendingGateSeed,
  setPendingGateSeed,
  type ChatGateSeed,
} from '../utils/chatSeed';

const AVATAR_KEY = '@husker/avatarUri';
const THEME_KEY = '@husker/themeMode';
const PROFILE_KEY = '@husker/userProfile';
const SESSION_KEY = '@husker/session';
const SCAN_HISTORY_KEY = '@husker/scanHistory';

type SessionBlob = {
  hasCompletedOnboarding: boolean;
  isAuthenticated: boolean;
  userRole: UserRole;
  endBuyerCategory: EndBuyerCategory;
  fullName: string;
  email: string;
  rememberMe: boolean;
};

type AppContextValue = AppState & {
  hideSplash: () => void;
  completeOnboarding: () => void;
  goToOnboarding: () => void;
  goToLogin: () => void;
  goToRegister: () => void;
  goToAuthWelcome: () => void;
  goToForgotPassword: () => void;
  goToVerifyCode: (purpose?: VerifyPurpose) => void;
  goToChat: () => void;
  enterChat: (seedMessage?: string | ChatGateSeed | null) => void;
  leaveChat: () => void;
  consumeChatSeed: () => string | null;
  completeWhoAreYou: (role: Exclude<UserRole, null>) => void;
  completeEndBuyerCategory: (category: Exclude<EndBuyerCategory, null>) => void;
  completeUserProfile: () => void;
  goToEditProfile: () => void;
  updateUserRole: (role: Exclude<UserRole, null>) => void;
  updateEndBuyerCategory: (category: EndBuyerCategory) => void;
  updateAuthDraft: (patch: Partial<AuthDraft>) => void;
  updateUserProfile: (patch: Partial<UserProfile>) => void;
  setThemeMode: (mode: ThemeMode) => void;
  setAvatarUri: (uri: string | null) => Promise<void>;
  login: () => void;
  register: () => void;
  sendResetCode: () => void;
  verifyCode: () => void;
  resendCode: () => void;
  logout: () => void;
  setScreen: (screen: AppScreen) => void;
  setScanResult: (
    result: Partial<ScanResult>,
    options?: { record?: boolean },
  ) => void;
  resetScan: () => void;
};

const initialScanResult: ScanResult = {
  grade: null,
  useCases: [],
  confidence: null,
  imageUri: null,
  moisture: null,
  estimatedWeightKg: null,
  estimatedBags: null,
};

const initialAuthDraft: AuthDraft = {
  fullName: '',
  email: '',
  password: '',
  rememberMe: true,
  agreeTerms: false,
  otp: '',
};

const initialUserProfile: UserProfile = {
  phone: '',
  whatsapp: '',
  region: '',
  town: '',
  address: '',
  businessName: '',
  ghanaCardNumber: '',
  ghanaCardUri: null,
  productFocus: null,
  weeklyVolume: '',
  monthlyDemand: '',
  showContactOnMarket: true,
  completed: false,
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [currentScreen, setCurrentScreen] = useState<AppScreen>('splash');
  const [isSplashVisible, setIsSplashVisible] = useState(true);
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [verifyPurpose, setVerifyPurpose] = useState<VerifyPurpose>('register');
  const [chatReturnTo, setChatReturnTo] = useState<AppScreen>('authWelcome');
  const [chatSeedMessage, setChatSeedMessage] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<UserRole>(null);
  const [endBuyerCategory, setEndBuyerCategory] =
    useState<EndBuyerCategory>(null);
  const [themeMode, setThemeModeState] = useState<ThemeMode>('light');
  const [avatarUri, setAvatarUriState] = useState<string | null>(null);
  const [scanResult, setScanResultState] = useState<ScanResult>(initialScanResult);
  const [scanHistory, setScanHistory] = useState<ScanRecord[]>([]);
  const [authDraft, setAuthDraft] = useState<AuthDraft>(initialAuthDraft);
  const [userProfile, setUserProfile] = useState<UserProfile>(initialUserProfile);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [savedAvatar, savedTheme, savedProfile, savedSession, savedScans] =
          await Promise.all([
            AsyncStorage.getItem(AVATAR_KEY),
            AsyncStorage.getItem(THEME_KEY),
            AsyncStorage.getItem(PROFILE_KEY),
            AsyncStorage.getItem(SESSION_KEY),
            AsyncStorage.getItem(SCAN_HISTORY_KEY),
          ]);
        if (!alive) return;
        if (savedAvatar) setAvatarUriState(savedAvatar);
        if (savedTheme === 'light' || savedTheme === 'dark') {
          setThemeModeState(savedTheme);
        }
        if (savedProfile) {
          const parsed = JSON.parse(savedProfile) as Partial<UserProfile>;
          setUserProfile((prev) => ({ ...prev, ...parsed }));
        }
        if (savedSession) {
          const session = JSON.parse(savedSession) as SessionBlob;
          setHasCompletedOnboarding(Boolean(session.hasCompletedOnboarding));
          setIsAuthenticated(Boolean(session.isAuthenticated));
          setUserRole(session.userRole ?? null);
          setEndBuyerCategory(session.endBuyerCategory ?? null);
          setAuthDraft((prev) => ({
            ...prev,
            fullName: session.fullName ?? prev.fullName,
            email: session.email ?? prev.email,
            rememberMe: session.rememberMe ?? true,
            password: '',
            otp: '',
          }));
        }
        if (savedScans) {
          const parsed = JSON.parse(savedScans) as Partial<ScanRecord>[];
          if (Array.isArray(parsed)) {
            setScanHistory(
              parsed
                .filter(
                  (r): r is Partial<ScanRecord> & { id: string; grade: 'A' | 'B' | 'C' } =>
                    Boolean(r?.id) &&
                    (r.grade === 'A' || r.grade === 'B' || r.grade === 'C'),
                )
                .map((r) => ({
                  id: r.id,
                  grade: r.grade,
                  confidence: r.confidence ?? null,
                  useCases: Array.isArray(r.useCases) ? r.useCases : [],
                  imageUri: r.imageUri ?? null,
                  moisture: r.moisture ?? null,
                  estimatedWeightKg: r.estimatedWeightKg ?? null,
                  estimatedBags: r.estimatedBags ?? null,
                  createdAt: typeof r.createdAt === 'number' ? r.createdAt : Date.now(),
                })),
            );
          }
        }
        await Promise.all([hydrateUserListings(), hydrateOrders()]);
      } catch {
        // ignore storage read errors
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const persistSession = useCallback(
    async (patch?: Partial<SessionBlob>) => {
      try {
        const blob: SessionBlob = {
          hasCompletedOnboarding,
          isAuthenticated,
          userRole,
          endBuyerCategory,
          fullName: authDraft.fullName,
          email: authDraft.email,
          rememberMe: authDraft.rememberMe,
          ...patch,
        };
        await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(blob));
      } catch {
        // ignore
      }
    },
    [
      hasCompletedOnboarding,
      isAuthenticated,
      userRole,
      endBuyerCategory,
      authDraft.fullName,
      authDraft.email,
      authDraft.rememberMe,
    ],
  );

  const hideSplash = useCallback(() => {
    setIsSplashVisible(false);
    void (async () => {
      try {
        const raw = await AsyncStorage.getItem(SESSION_KEY);
        if (raw) {
          const session = JSON.parse(raw) as SessionBlob;
          if (session.isAuthenticated) {
            setIsAuthenticated(true);
            setHasCompletedOnboarding(true);
            setUserRole(session.userRole ?? null);
            setEndBuyerCategory(session.endBuyerCategory ?? null);
            setAuthDraft((prev) => ({
              ...prev,
              fullName: session.fullName ?? prev.fullName,
              email: session.email ?? prev.email,
              rememberMe: session.rememberMe ?? true,
            }));
            const profileRaw = await AsyncStorage.getItem(PROFILE_KEY);
            const profile = profileRaw
              ? (JSON.parse(profileRaw) as Partial<UserProfile>)
              : null;
            const completed = Boolean(profile?.completed ?? userProfile.completed);
            if (!session.userRole) {
              setCurrentScreen('whoAreYou');
              return;
            }
            if (session.userRole === 'end_buyer' && !session.endBuyerCategory) {
              setCurrentScreen('endBuyerCategory');
              return;
            }
            if (!completed) {
              setCurrentScreen('completeProfile');
              return;
            }
            setCurrentScreen('home');
            return;
          }
          if (session.hasCompletedOnboarding) {
            setHasCompletedOnboarding(true);
            setCurrentScreen('authWelcome');
            return;
          }
        }
      } catch {
        // fall through
      }
      setCurrentScreen('onboarding');
    })();
  }, [userProfile.completed]);

  const completeOnboarding = useCallback(() => {
    setHasCompletedOnboarding(true);
    setCurrentScreen('authWelcome');
    void AsyncStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        hasCompletedOnboarding: true,
        isAuthenticated: false,
        userRole: null,
        endBuyerCategory: null,
        fullName: '',
        email: '',
        rememberMe: true,
      } satisfies SessionBlob),
    ).catch(() => undefined);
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

  // Bot tap → gate (big bot + voice), not straight into chat
  const goToChat = useCallback(() => {
    clearPendingGateSeed();
    setChatSeedMessage(null);
    setCurrentScreen((prev) => {
      if (prev !== 'chat' && prev !== 'chatGate') {
        setChatReturnTo(prev);
      }
      return 'chatGate';
    });
  }, []);

  const enterChat = useCallback((seedMessage?: string | ChatGateSeed | null) => {
    setPendingGateSeed(seedMessage ?? null);
    const label =
      typeof seedMessage === 'string'
        ? seedMessage.trim() || null
        : seedMessage?.userText?.trim() || null;
    setChatSeedMessage(label);
    setCurrentScreen('chat');
  }, []);

  const leaveChat = useCallback(() => {
    clearPendingGateSeed();
    setChatSeedMessage(null);
    const next = isAuthenticated ? 'home' : chatReturnTo;
    setCurrentScreen(next);
  }, [isAuthenticated, chatReturnTo]);

  const consumeChatSeed = useCallback(() => {
    const seed = chatSeedMessage;
    setChatSeedMessage(null);
    return seed;
  }, [chatSeedMessage]);

  const updateAuthDraft = useCallback((patch: Partial<AuthDraft>) => {
    setAuthDraft((prev) => ({ ...prev, ...patch }));
  }, []);

  const login = useCallback(() => {
    setVerifyPurpose('login');
    setAuthDraft((prev) => ({ ...prev, otp: '' }));
    setCurrentScreen('verifyCode');
  }, []);

  const register = useCallback(() => {
    setVerifyPurpose('register');
    setAuthDraft((prev) => ({ ...prev, otp: '' }));
    setCurrentScreen('verifyCode');
  }, []);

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
    const nextRole = userRole;
    const nextCategory = endBuyerCategory;
    const profileDone = userProfile.completed;
    void persistSession({
      isAuthenticated: true,
      hasCompletedOnboarding: true,
      userRole: nextRole,
      endBuyerCategory: nextCategory,
      fullName: authDraft.fullName,
      email: authDraft.email,
      rememberMe: authDraft.rememberMe,
    });
    if (!nextRole) {
      setCurrentScreen('whoAreYou');
    } else if (nextRole === 'end_buyer' && !nextCategory) {
      setCurrentScreen('endBuyerCategory');
    } else if (!profileDone) {
      setCurrentScreen('completeProfile');
    } else {
      setCurrentScreen('home');
    }
  }, [
    verifyPurpose,
    userRole,
    endBuyerCategory,
    userProfile.completed,
    persistSession,
    authDraft.fullName,
    authDraft.email,
    authDraft.rememberMe,
  ]);

  const completeWhoAreYou = useCallback(
    (role: Exclude<UserRole, null>) => {
      setUserRole(role);
      void persistSession({ userRole: role, endBuyerCategory: null });
      if (role === 'end_buyer') {
        setEndBuyerCategory(null);
        setCurrentScreen('endBuyerCategory');
        return;
      }
      setEndBuyerCategory(null);
      setCurrentScreen('completeProfile');
    },
    [persistSession],
  );

  const completeEndBuyerCategory = useCallback(
    (category: Exclude<EndBuyerCategory, null>) => {
      setUserRole('end_buyer');
      setEndBuyerCategory(category);
      void persistSession({
        userRole: 'end_buyer',
        endBuyerCategory: category,
      });
      setCurrentScreen('completeProfile');
    },
    [persistSession],
  );

  const updateUserProfile = useCallback((patch: Partial<UserProfile>) => {
    setUserProfile((prev) => {
      const next = { ...prev, ...patch };
      void AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(next)).catch(
        () => undefined,
      );
      return next;
    });
  }, []);

  const completeUserProfile = useCallback(() => {
    setUserProfile((prev) => {
      const next = { ...prev, completed: true };
      void AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(next)).catch(
        () => undefined,
      );
      return next;
    });
    void persistSession({ isAuthenticated: true });
    setCurrentScreen('home');
  }, [persistSession]);

  const goToEditProfile = useCallback(() => {
    setCurrentScreen('completeProfile');
  }, []);

  const updateUserRole = useCallback((role: Exclude<UserRole, null>) => {
    setUserRole(role);
    if (role !== 'end_buyer') {
      setEndBuyerCategory(null);
    }
  }, []);

  const updateEndBuyerCategory = useCallback((category: EndBuyerCategory) => {
    setEndBuyerCategory(category);
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    void AsyncStorage.setItem(THEME_KEY, mode).catch(() => undefined);
  }, []);

  const setAvatarUri = useCallback(async (uri: string | null) => {
    setAvatarUriState(uri);
    try {
      if (uri) await AsyncStorage.setItem(AVATAR_KEY, uri);
      else await AsyncStorage.removeItem(AVATAR_KEY);
    } catch {
      // ignore storage write errors
    }
  }, []);

  const resendCode = useCallback(() => {
    setAuthDraft((prev) => ({ ...prev, otp: '' }));
  }, []);

  const logout = useCallback(() => {
    setIsAuthenticated(false);
    setAuthDraft(initialAuthDraft);
    setUserProfile(initialUserProfile);
    setChatSeedMessage(null);
    setUserRole(null);
    setEndBuyerCategory(null);
    void AsyncStorage.multiRemove([SESSION_KEY, PROFILE_KEY, SCAN_HISTORY_KEY]).catch(
      () => undefined,
    );
    setScanHistory([]);
    setCurrentScreen('authWelcome');
  }, []);

  const setScreen = useCallback((screen: AppScreen) => {
    setCurrentScreen(screen);
  }, []);

  const setScanResult = useCallback(
    (result: Partial<ScanResult>, options?: { record?: boolean }) => {
      const shouldRecord = options?.record !== false;
      setScanResultState((prev) => {
        const next = { ...prev, ...result };
        const grade = next.grade;
        if (
          shouldRecord &&
          (grade === 'A' || grade === 'B' || grade === 'C')
        ) {
          const record: ScanRecord = {
            id: `scan_${Date.now()}`,
            grade,
            confidence: next.confidence,
            useCases: next.useCases ?? [],
            imageUri: next.imageUri,
            moisture: next.moisture ?? null,
            estimatedWeightKg: next.estimatedWeightKg ?? null,
            estimatedBags: next.estimatedBags ?? null,
            createdAt: Date.now(),
          };
          setScanHistory((history) => {
            const updated = [record, ...history].slice(0, 50);
            void AsyncStorage.setItem(
              SCAN_HISTORY_KEY,
              JSON.stringify(updated),
            ).catch(() => undefined);
            return updated;
          });
        }
        return next;
      });
    },
    [],
  );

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
      userProfile,
      scanResult,
      scanHistory,
      chatSeedMessage,
      userRole,
      endBuyerCategory,
      themeMode,
      avatarUri,
      hideSplash,
      completeOnboarding,
      goToOnboarding,
      goToLogin,
      goToRegister,
      goToAuthWelcome,
      goToForgotPassword,
      goToVerifyCode,
      goToChat,
      enterChat,
      leaveChat,
      consumeChatSeed,
      completeWhoAreYou,
      completeEndBuyerCategory,
      completeUserProfile,
      goToEditProfile,
      updateUserRole,
      updateEndBuyerCategory,
      updateAuthDraft,
      updateUserProfile,
      setThemeMode,
      setAvatarUri,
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
      userProfile,
      scanResult,
      scanHistory,
      chatSeedMessage,
      userRole,
      endBuyerCategory,
      themeMode,
      avatarUri,
      hideSplash,
      completeOnboarding,
      goToOnboarding,
      goToLogin,
      goToRegister,
      goToAuthWelcome,
      goToForgotPassword,
      goToVerifyCode,
      goToChat,
      enterChat,
      leaveChat,
      consumeChatSeed,
      completeWhoAreYou,
      completeEndBuyerCategory,
      completeUserProfile,
      goToEditProfile,
      updateUserRole,
      updateEndBuyerCategory,
      updateAuthDraft,
      updateUserProfile,
      setThemeMode,
      setAvatarUri,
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
