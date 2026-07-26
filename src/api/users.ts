import { apiRequest, apiUpload, setTokens } from './client';
import { appendImageField } from './media';
import type {
  ApiEndBuyerCategory,
  ApiProductFocus,
  ApiUserRole,
  AuthTokensResponse,
  UserProfileResponse,
  UserSummaryResponse,
} from './types';

export function getMe() {
  return apiRequest<UserSummaryResponse>('/users/me');
}

export function updateMe(fullName: string) {
  return apiRequest<UserSummaryResponse>('/users/me', {
    method: 'PATCH',
    body: { fullName },
  });
}

/** Persists the fresh token pair the endpoint returns - the old token's role claim is now stale. */
export async function updateRole(role: Exclude<ApiUserRole, 'ADMIN'>) {
  const tokens = await apiRequest<AuthTokensResponse>('/users/me/role', {
    method: 'PATCH',
    body: { role },
  });
  await setTokens(tokens);
  return tokens;
}

export function updateEndBuyerCategory(category: ApiEndBuyerCategory) {
  return apiRequest<UserSummaryResponse>('/users/me/end-buyer-category', {
    method: 'PATCH',
    body: { category },
  });
}

export function getMyProfile() {
  return apiRequest<UserProfileResponse>('/users/me/profile');
}

export type UpdateProfileInput = {
  phone?: string;
  whatsapp?: string;
  region?: string;
  town?: string;
  address?: string;
  businessName?: string;
  ghanaCardNumber?: string;
  productFocus?: ApiProductFocus;
  weeklyVolumeBags?: number;
  monthlyDemandBags?: number;
  showContactOnMarket?: boolean;
  /** Local file/data URI from the image picker - omit to leave the existing photo unchanged. */
  ghanaCardImageUri?: string;
};

export async function updateMyProfile(input: UpdateProfileInput) {
  const form = new FormData();
  const setIfPresent = (key: string, value: unknown) => {
    if (value !== undefined && value !== null && value !== '') {
      form.append(key, String(value));
    }
  };
  setIfPresent('phone', input.phone);
  setIfPresent('whatsapp', input.whatsapp);
  setIfPresent('region', input.region);
  setIfPresent('town', input.town);
  setIfPresent('address', input.address);
  setIfPresent('businessName', input.businessName);
  setIfPresent('ghanaCardNumber', input.ghanaCardNumber);
  setIfPresent('productFocus', input.productFocus);
  setIfPresent('weeklyVolumeBags', input.weeklyVolumeBags);
  setIfPresent('monthlyDemandBags', input.monthlyDemandBags);
  if (input.showContactOnMarket !== undefined) {
    form.append('showContactOnMarket', String(input.showContactOnMarket));
  }
  if (input.ghanaCardImageUri) {
    await appendImageField(form, 'ghanaCardImage', input.ghanaCardImageUri, 'ghana-card.jpg');
  }

  return apiUpload<UserProfileResponse>('/users/me/profile', form, { method: 'PUT' });
}
