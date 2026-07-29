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
  | 'resetPassword'
  | 'whoAreYou'
  | 'endBuyerCategory'
  | 'completeProfile'
  | 'home'
  | 'chatGate'
  | 'chat';

export type UserRole = 'farmer' | 'manufacturer' | 'end_buyer' | null;

export type ThemeMode = 'light' | 'dark';

/** Subtype when role is end_buyer */
export type EndBuyerCategory =
  | 'poultry_farmer'
  | 'pig_rearer'
  | 'goat_sheep_rearer'
  | 'fish_farmer'
  | 'crop_gardener'
  | 'other_buyer'
  | null;

export type VerifyPurpose = 'register' | 'reset';

export type ManufacturerFocus = 'animal_feed' | 'biochar' | 'both' | null;

export type ScanResult = {
  /** Backend scan id - required to create a raw-husk listing from this scan. Null for a scan that
   * hasn't round-tripped through the API yet. */
  id: string | null;
  grade: HuskGrade;
  useCases: HuskUseCase[];
  confidence: number | null;
  imageUri: string | null;
  /** AI moisture % from scan */
  moisture: number | null;
  /** AI estimated husk weight in kg (volume/weight metrics) */
  estimatedWeightKg: number | null;
  /** AI suggested bag/sac count from that weight */
  estimatedBags: number | null;
  /** Real backend-computed price per bag (ValueEstimationService) - null until the scan has
   * round-tripped through the API. This is the number CreateListingScreen should default to,
   * not the client-side placeholder in aiPriceEstimate.ts. */
  pricePerBagGhs: number | null;
};

/** One completed farmer scan kept in history */
export type ScanRecord = {
  id: string;
  grade: Exclude<HuskGrade, null>;
  confidence: number | null;
  useCases: HuskUseCase[];
  imageUri: string | null;
  moisture: number | null;
  estimatedWeightKg: number | null;
  estimatedBags: number | null;
  createdAt: number;
};

export type AuthDraft = {
  fullName: string;
  email: string;
  password: string;
  rememberMe: boolean;
  agreeTerms: boolean;
  otp: string;
};

/** Marketplace-facing profile collected after role / category selection */
export type UserProfile = {
  phone: string;
  whatsapp: string;
  region: string;
  town: string;
  address: string;
  businessName: string;
  ghanaCardNumber: string;
  ghanaCardUri: string | null;
  productFocus: ManufacturerFocus;
  weeklyVolume: string;
  monthlyDemand: string;
  showContactOnMarket: boolean;
  completed: boolean;
};

export type AppState = {
  currentScreen: AppScreen;
  isSplashVisible: boolean;
  hasCompletedOnboarding: boolean;
  isAuthenticated: boolean;
  verifyPurpose: VerifyPurpose;
  authDraft: AuthDraft;
  userProfile: UserProfile;
  scanResult: ScanResult;
  scanHistory: ScanRecord[];
  chatSeedMessage: string | null;
  userRole: UserRole;
  endBuyerCategory: EndBuyerCategory;
  themeMode: ThemeMode;
  avatarUri: string | null;
};
