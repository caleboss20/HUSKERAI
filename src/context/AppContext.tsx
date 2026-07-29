import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Alert } from 'react-native';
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
import {
  ApiClientError,
  authApi,
  clearTokens,
  getStoredRefreshToken,
  hasStoredSession,
  onSessionExpired,
  usersApi,
  type AuthTokensResponse,
} from '../api';
import {
  categoryFromApi,
  categoryToApi,
  profileFromApi,
  purposeToApi,
  roleFromApi,
  roleToApi,
} from '../utils/apiMappers';
import {
  clearPendingGateSeed,
  setPendingGateSeed,
} from '../utils/chatSeed';

const AVATAR_KEY = '@husker/avatarUri';
const THEME_KEY = '@husker/themeMode';
const PROFILE_KEY = '@husker/userProfile';
const ONBOARDING_KEY = '@husker/onboardingDone';
const SCAN_HISTORY_KEY = '@husker/scanHistory';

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
  enterChat: (seedMessage?: string | null) => void;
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
  setNewPassword: (password: string) => void;
  logout: () => void;
  setScreen: (screen: AppScreen) => void;
  setScanResult: (
    result: Partial<ScanResult>,
    options?: { record?: boolean },
  ) => void;
  resetScan: () => void;
};

const initialScanResult: ScanResult = {
  id: null,
  grade: null,
  useCases: [],
  confidence: null,
  imageUri: null,
  moisture: null,
  estimatedWeightKg: null,
  estimatedBags: null,
  pricePerBagGhs: null,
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

function errorMessage(err: unknown): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Something went wrong. Please try again.';
}

/** A new local pick from the image library/camera - not yet a hosted URL, so it needs uploading. */
function isNewLocalImage(uri: string | null): uri is string {
  return Boolean(uri) && (uri!.startsWith('data:') || uri!.startsWith('file:'));
}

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
  const [resetToken, setResetToken] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [savedAvatar, savedTheme, savedProfile, savedScans] =
          await Promise.all([
            AsyncStorage.getItem(AVATAR_KEY),
            AsyncStorage.getItem(THEME_KEY),
            AsyncStorage.getItem(PROFILE_KEY),
            AsyncStorage.getItem(SCAN_HISTORY_KEY),
          ]);
        if (!alive) return;
        if (savedAvatar) setAvatarUriState(savedAvatar);
        if (savedTheme === 'light' || savedTheme === 'dark') {
          setThemeModeState(savedTheme);
        }
        if (savedProfile) {
          // Instant-paint cache only - hideSplash() overwrites with the real profile from the API.
          const parsed = JSON.parse(savedProfile) as Partial<UserProfile>;
          setUserProfile((prev) => ({ ...prev, ...parsed }));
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
      } catch {
        // ignore storage read errors
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const logout = useCallback(() => {
    void (async () => {
      try {
        const token = await getStoredRefreshToken();
        if (token) await authApi.logoutRequest(token).catch(() => undefined);
      } finally {
        await clearTokens();
      }
    })();
    setIsAuthenticated(false);
    setAuthDraft(initialAuthDraft);
    setUserProfile(initialUserProfile);
    setChatSeedMessage(null);
    setUserRole(null);
    setEndBuyerCategory(null);
    void AsyncStorage.multiRemove([PROFILE_KEY, SCAN_HISTORY_KEY]).catch(() => undefined);
    setScanHistory([]);
    setCurrentScreen('authWelcome');
  }, []);

  // The refresh-and-retry in the API client already tried once; if it still failed, the session
  // is genuinely dead (refresh token expired/revoked) - force back to a clean signed-out state.
  useEffect(() => onSessionExpired(logout), [logout]);

  const hideSplash = useCallback(() => {
    setIsSplashVisible(false);
    void (async () => {
      try {
        if (await hasStoredSession()) {
          try {
            const me = await usersApi.getMe();
            setIsAuthenticated(true);
            setHasCompletedOnboarding(true);
            void AsyncStorage.setItem(ONBOARDING_KEY, 'true').catch(() => undefined);
            const role = roleFromApi(me.role);
            const category = categoryFromApi(me.endBuyerCategory);
            setUserRole(role);
            setEndBuyerCategory(category);
            setAuthDraft((prev) => ({ ...prev, fullName: me.fullName, email: me.email }));

            let completed = me.profileCompleted;
            try {
              const profile = await usersApi.getMyProfile();
              setUserProfile(profileFromApi(profile));
              completed = profile.completed;
            } catch {
              // keep the profileCompleted flag from /users/me as the fallback signal
            }

            if (!role) {
              setCurrentScreen('whoAreYou');
              return;
            }
            if (role === 'end_buyer' && !category) {
              setCurrentScreen('endBuyerCategory');
              return;
            }
            if (!completed) {
              setCurrentScreen('completeProfile');
              return;
            }
            setCurrentScreen('home');
            return;
          } catch {
            await clearTokens();
            setIsAuthenticated(false);
          }
        }
      } catch {
        // fall through to onboarding/authWelcome below
      }
      const onboardingDone = await AsyncStorage.getItem(ONBOARDING_KEY);
      if (onboardingDone === 'true') {
        setHasCompletedOnboarding(true);
        setCurrentScreen('authWelcome');
        return;
      }
      setCurrentScreen('onboarding');
    })();
  }, []);

  const completeOnboarding = useCallback(() => {
    setHasCompletedOnboarding(true);
    setCurrentScreen('authWelcome');
    void AsyncStorage.setItem(ONBOARDING_KEY, 'true').catch(() => undefined);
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

  const enterChat = useCallback((seedMessage?: string | null) => {
    const seed = seedMessage?.trim() ? seedMessage.trim() : null;
    setPendingGateSeed(seed);
    setChatSeedMessage(seed);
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

  /**
   * Shared by login (no OTP step) and register/verifyCode (OTP-gated) - both end up with a fresh
   * token pair and need the same "where does this user land next" logic (role selection ->
   * end-buyer category -> profile completion -> home).
   */
  const completeAuthentication = useCallback(async (tokens: AuthTokensResponse) => {
    const me = tokens.user;
    setIsAuthenticated(true);
    setHasCompletedOnboarding(true);
    void AsyncStorage.setItem(ONBOARDING_KEY, 'true').catch(() => undefined);
    const role = roleFromApi(me.role);
    const category = categoryFromApi(me.endBuyerCategory);
    setUserRole(role);
    setEndBuyerCategory(category);
    setAuthDraft((prev) => ({
      ...prev,
      fullName: me.fullName,
      email: me.email,
      password: '',
      otp: '',
    }));

    let completed = me.profileCompleted;
    try {
      const profile = await usersApi.getMyProfile();
      setUserProfile(profileFromApi(profile));
      completed = profile.completed;
    } catch {
      // keep the profileCompleted flag from the tokens response
    }

    if (!role) {
      setCurrentScreen('whoAreYou');
    } else if (role === 'end_buyer' && !category) {
      setCurrentScreen('endBuyerCategory');
    } else if (!completed) {
      setCurrentScreen('completeProfile');
    } else {
      setCurrentScreen('home');
    }
  }, []);

  const login = useCallback(() => {
    const email = authDraft.email.trim();
    const password = authDraft.password;
    void (async () => {
      try {
        const tokens = await authApi.login(email, password);
        await completeAuthentication(tokens);
      } catch (err) {
        Alert.alert('Login failed', errorMessage(err));
      }
    })();
  }, [authDraft.email, authDraft.password, completeAuthentication]);

  const register = useCallback(() => {
    const fullName = authDraft.fullName.trim();
    const email = authDraft.email.trim();
    const password = authDraft.password;
    void (async () => {
      try {
        await authApi.register(fullName, email, password);
        setVerifyPurpose('register');
        setAuthDraft((prev) => ({ ...prev, otp: '' }));
        setCurrentScreen('verifyCode');
      } catch (err) {
        Alert.alert('Registration failed', errorMessage(err));
      }
    })();
  }, [authDraft.fullName, authDraft.email, authDraft.password]);

  const sendResetCode = useCallback(() => {
    const email = authDraft.email.trim();
    void (async () => {
      try {
        await authApi.forgotPassword(email);
        setVerifyPurpose('reset');
        setAuthDraft((prev) => ({ ...prev, otp: '' }));
        setCurrentScreen('verifyCode');
      } catch (err) {
        Alert.alert('Could not send code', errorMessage(err));
      }
    })();
  }, [authDraft.email]);

  const verifyCode = useCallback(() => {
    const email = authDraft.email.trim();
    const code = authDraft.otp;
    const purpose = purposeToApi(verifyPurpose);
    void (async () => {
      try {
        const result = await authApi.verifyOtp(email, code, purpose);

        if (verifyPurpose === 'reset' || !result.tokens) {
          setResetToken(result.resetToken);
          setCurrentScreen('resetPassword');
          return;
        }

        await completeAuthentication(result.tokens);
      } catch (err) {
        Alert.alert('Verification failed', errorMessage(err));
      }
    })();
  }, [authDraft.email, authDraft.otp, verifyPurpose, completeAuthentication]);

  const resendCode = useCallback(() => {
    const email = authDraft.email.trim();
    const purpose = purposeToApi(verifyPurpose);
    setAuthDraft((prev) => ({ ...prev, otp: '' }));
    authApi.resendOtp(email, purpose).catch((err) => {
      Alert.alert('Could not resend code', errorMessage(err));
    });
  }, [authDraft.email, verifyPurpose]);

  const setNewPassword = useCallback(
    (password: string) => {
      void (async () => {
        if (!resetToken) {
          Alert.alert('Something went wrong', 'Please request a new reset code.');
          setCurrentScreen('forgotPassword');
          return;
        }
        try {
          await authApi.resetPassword(resetToken, password);
          setResetToken(null);
          Alert.alert('Password updated', 'You can now sign in with your new password.');
          setCurrentScreen('login');
        } catch (err) {
          Alert.alert('Could not reset password', errorMessage(err));
        }
      })();
    },
    [resetToken],
  );

  const completeWhoAreYou = useCallback(
    (role: Exclude<UserRole, null>) => {
      void (async () => {
        try {
          await usersApi.updateRole(roleToApi(role));
          setUserRole(role);
          setEndBuyerCategory(null);
          if (role === 'end_buyer') {
            setCurrentScreen('endBuyerCategory');
            return;
          }
          setCurrentScreen('completeProfile');
        } catch (err) {
          Alert.alert('Could not save role', errorMessage(err));
        }
      })();
    },
    [],
  );

  const completeEndBuyerCategory = useCallback(
    (category: Exclude<EndBuyerCategory, null>) => {
      void (async () => {
        try {
          await usersApi.updateEndBuyerCategory(categoryToApi(category));
          setUserRole('end_buyer');
          setEndBuyerCategory(category);
          setCurrentScreen('completeProfile');
        } catch (err) {
          Alert.alert('Could not save', errorMessage(err));
        }
      })();
    },
    [],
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
    void (async () => {
      try {
        await usersApi.updateMe(authDraft.fullName.trim());

        const updated = await usersApi.updateMyProfile({
          phone: userProfile.phone.trim() || undefined,
          whatsapp: userProfile.whatsapp.trim() || undefined,
          region: userProfile.region.trim() || undefined,
          town: userProfile.town.trim() || undefined,
          address: userProfile.address.trim() || undefined,
          businessName: userProfile.businessName.trim() || undefined,
          ghanaCardNumber: userProfile.ghanaCardNumber.trim() || undefined,
          productFocus: userProfile.productFocus
            ? (userProfile.productFocus.toUpperCase() as 'ANIMAL_FEED' | 'BIOCHAR' | 'BOTH')
            : undefined,
          weeklyVolumeBags: userProfile.weeklyVolume.trim()
            ? Number(userProfile.weeklyVolume)
            : undefined,
          monthlyDemandBags: userProfile.monthlyDemand.trim()
            ? Number(userProfile.monthlyDemand)
            : undefined,
          showContactOnMarket: userProfile.showContactOnMarket,
          ghanaCardImageUri: isNewLocalImage(userProfile.ghanaCardUri)
            ? userProfile.ghanaCardUri
            : undefined,
        });

        const next = profileFromApi(updated);
        setUserProfile(next);
        void AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(next)).catch(() => undefined);
        setCurrentScreen('home');
      } catch (err) {
        Alert.alert('Could not save profile', errorMessage(err));
      }
    })();
  }, [authDraft.fullName, userProfile]);

  const goToEditProfile = useCallback(() => {
    setCurrentScreen('completeProfile');
  }, []);

  const updateUserRole = useCallback((role: Exclude<UserRole, null>) => {
    void (async () => {
      try {
        await usersApi.updateRole(roleToApi(role));
        setUserRole(role);
        if (role !== 'end_buyer') setEndBuyerCategory(null);
      } catch (err) {
        Alert.alert('Could not update role', errorMessage(err));
      }
    })();
  }, []);

  const updateEndBuyerCategory = useCallback((category: EndBuyerCategory) => {
    if (!category) {
      setEndBuyerCategory(null);
      return;
    }
    void (async () => {
      try {
        await usersApi.updateEndBuyerCategory(categoryToApi(category));
        setEndBuyerCategory(category);
      } catch (err) {
        Alert.alert('Could not update buyer type', errorMessage(err));
      }
    })();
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
            id: next.id ?? `scan_${Date.now()}`,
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
      setNewPassword,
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
      setNewPassword,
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
