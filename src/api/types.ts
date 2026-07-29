/** Mirrors of the backend's JSON DTOs (com.huskerai.backend.*). Field names/casing match exactly. */

export type ApiUserRole = 'FARMER' | 'MANUFACTURER' | 'END_BUYER' | 'ADMIN';

export type ApiEndBuyerCategory =
  | 'POULTRY_FARMER'
  | 'PIG_REARER'
  | 'GOAT_SHEEP_REARER'
  | 'FISH_FARMER'
  | 'CROP_GARDENER'
  | 'OTHER_BUYER';

export type ApiProductFocus = 'ANIMAL_FEED' | 'BIOCHAR' | 'BOTH';

export type ApiHuskGrade = 'A' | 'B' | 'C';

export type ApiHuskUseCase = 'FEED' | 'BIOCHAR' | 'OTHER';

export type ApiListingDirection = 'SELLING' | 'BUYING';

export type ApiListingKind = 'RAW_HUSK' | 'PROCESSED';

export type ApiListingStatus = 'LISTED' | 'RESERVED' | 'SOLD' | 'CANCELLED';

export type ApiOrderStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'COMPLETED'
  | 'CANCELLED';

export type ApiOtpPurpose = 'REGISTER' | 'RESET';

export type Page<T> = {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
  empty: boolean;
};

export type UserSummaryResponse = {
  id: string;
  fullName: string;
  email: string;
  role: ApiUserRole | null;
  status: 'PENDING_VERIFICATION' | 'ACTIVE' | 'SUSPENDED';
  endBuyerCategory: ApiEndBuyerCategory | null;
  profileCompleted: boolean;
};

export type AuthTokensResponse = {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInSeconds: number;
  user: UserSummaryResponse;
};

export type OtpChallengeResponse = {
  message: string;
  email: string;
  purpose: ApiOtpPurpose;
};

export type OtpVerifyResult = {
  tokens: AuthTokensResponse | null;
  resetToken: string | null;
};

export type UserProfileResponse = {
  phone: string | null;
  whatsapp: string | null;
  region: string | null;
  town: string | null;
  address: string | null;
  businessName: string | null;
  ghanaCardNumber: string | null;
  ghanaCardImageUrl: string | null;
  productFocus: ApiProductFocus | null;
  weeklyVolumeBags: number | null;
  monthlyDemandBags: number | null;
  showContactOnMarket: boolean;
  endBuyerCategory: ApiEndBuyerCategory | null;
  completed: boolean;
  verified: boolean;
};

export type FeedRecommendationResponse = {
  animalType: string;
  maxInclusionRatePercent: number;
  processingMethod: string;
  notes: string | null;
};

export type FeedGuidance = {
  summary: string;
  recommendations: FeedRecommendationResponse[];
};

export type ValueEstimateResponse = {
  freshWeightKg: number;
  driedWeightKg: number;
  suggestedBags: number;
  referencePricePerKg: number;
  pricePerBagGhs: number;
  gradeMultiplier: number;
  estimatedValue: number;
  currency: string;
};

export type GradeBreakdownEntry = {
  grade: ApiHuskGrade;
  count: number;
  percentage: number;
};

export type ScanResponse = {
  id: string;
  imageUrl: string;
  /** Dominant grade of gradeBreakdown (most individually-classified husks) - a single-husk scan's
   * breakdown is just one 100% entry. */
  grade: ApiHuskGrade;
  useCases: ApiHuskUseCase[];
  confidence: number;
  huskCount: number;
  moistureEstimatePercent: number;
  modelVersion: string;
  freshWeightKg: number | null;
  createdAt: string;
  gradeBreakdown: GradeBreakdownEntry[];
  feedGuidance: FeedGuidance;
  valueEstimate: ValueEstimateResponse | null;
};

export type ScanSummaryResponse = {
  id: string;
  imageUrl: string;
  grade: ApiHuskGrade;
  useCases: ApiHuskUseCase[];
  confidence: number;
  moistureEstimatePercent: number;
  huskCount: number;
  freshWeightKg: number | null;
  estimatedBags: number | null;
  createdAt: string;
};

export type ListingResponse = {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerRole: ApiUserRole;
  ownerPhone: string | null;
  ownerWhatsapp: string | null;
  ownerVerified: boolean;
  region: string | null;
  direction: ApiListingDirection;
  kind: ApiListingKind;
  title: string | null;
  grade: ApiHuskGrade | null;
  productType: string | null;
  quantityBags: number | null;
  /** The scan's own AI weight estimate, for transparency alongside the declared bag count - null
   * unless this listing is sourced from a scan (SELLING+RAW_HUSK). */
  estimatedFreshWeightKg: number | null;
  /** When the grade was verified by a scan - null unless sourced from a scan. */
  gradeVerifiedAt: string | null;
  /** True once gradeVerifiedAt is older than the server's staleness threshold - null (not
   * applicable) for listings with no scan behind them. */
  gradeStale: boolean | null;
  pricePerBagGhs: number;
  totalAskingPrice: number | null;
  estimatedValue: number | null;
  status: ApiListingStatus;
  createdAt: string;
};

export type OrderResponse = {
  id: string;
  listingId: string;
  listingTitle: string | null;
  listingKind: ApiListingKind;
  listingGrade: ApiHuskGrade | null;
  listingProductType: string | null;
  listingEstimatedFreshWeightKg: number | null;
  buyerId: string;
  buyerName: string;
  buyerPhone: string | null;
  buyerWhatsapp: string | null;
  sellerId: string;
  sellerName: string;
  sellerPhone: string | null;
  sellerWhatsapp: string | null;
  quantityBags: number;
  agreedPricePerBagGhs: number;
  totalPrice: number;
  status: ApiOrderStatus;
  message: string | null;
  viewerRole: 'BUYER' | 'SELLER';
  createdAt: string;
};

export type ManufacturerBuyingOffer = {
  listingId: string;
  grade: ApiHuskGrade;
  pricePerBagGhs: number;
};

export type ManufacturerProductListing = {
  listingId: string;
  productType: string;
  pricePerBagGhs: number;
  quantityBags: number | null;
};

export type ManufacturerSummaryResponse = {
  id: string;
  businessName: string;
  phone: string | null;
  whatsapp: string | null;
  region: string | null;
  town: string | null;
  address: string | null;
  verified: boolean;
  productFocus: ApiProductFocus | null;
  buyingOffers: ManufacturerBuyingOffer[];
  products: ManufacturerProductListing[];
};
