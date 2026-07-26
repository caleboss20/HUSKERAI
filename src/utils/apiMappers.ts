import type {
  ApiEndBuyerCategory,
  ApiOtpPurpose,
  ApiUserRole,
  UserProfileResponse,
} from '../api/types';
import type { EndBuyerCategory, UserProfile, UserRole, VerifyPurpose } from '../types';

/** Naming conventions line up exactly (farmer<->FARMER, poultry_farmer<->POULTRY_FARMER), so a
 * plain case transform is the whole mapping - kept as named functions for call-site clarity. */

export function roleToApi(role: Exclude<UserRole, null>): Exclude<ApiUserRole, 'ADMIN'> {
  return role.toUpperCase() as Exclude<ApiUserRole, 'ADMIN'>;
}

export function roleFromApi(role: ApiUserRole | null): UserRole {
  if (!role || role === 'ADMIN') return null;
  return role.toLowerCase() as UserRole;
}

export function categoryToApi(category: Exclude<EndBuyerCategory, null>): ApiEndBuyerCategory {
  return category.toUpperCase() as ApiEndBuyerCategory;
}

export function categoryFromApi(category: ApiEndBuyerCategory | null): EndBuyerCategory {
  return category ? (category.toLowerCase() as EndBuyerCategory) : null;
}

export function purposeToApi(purpose: VerifyPurpose): ApiOtpPurpose {
  return purpose.toUpperCase() as ApiOtpPurpose;
}

export function profileFromApi(profile: UserProfileResponse): UserProfile {
  return {
    phone: profile.phone ?? '',
    whatsapp: profile.whatsapp ?? '',
    region: profile.region ?? '',
    town: profile.town ?? '',
    address: profile.address ?? '',
    businessName: profile.businessName ?? '',
    ghanaCardNumber: profile.ghanaCardNumber ?? '',
    ghanaCardUri: profile.ghanaCardImageUrl,
    productFocus: profile.productFocus
      ? (profile.productFocus.toLowerCase() as UserProfile['productFocus'])
      : null,
    weeklyVolume: profile.weeklyVolumeBags != null ? String(profile.weeklyVolumeBags) : '',
    monthlyDemand: profile.monthlyDemandBags != null ? String(profile.monthlyDemandBags) : '',
    showContactOnMarket: profile.showContactOnMarket,
    completed: profile.completed,
  };
}
