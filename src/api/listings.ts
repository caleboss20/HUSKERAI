import { apiRequest, apiUpload } from './client';
import { appendImageField } from './media';
import type {
  ApiHuskGrade,
  ApiListingDirection,
  ApiListingKind,
  ApiListingStatus,
  ListingResponse,
  Page,
} from './types';

export type CreateListingInput = {
  direction: ApiListingDirection;
  kind: ApiListingKind;
  title?: string;
  scanId?: string;
  grade?: ApiHuskGrade;
  productType?: string;
  pricePerBagGhs: number;
  quantityBags?: number;
};

export function createListing(input: CreateListingInput) {
  return apiRequest<ListingResponse>('/listings', { method: 'POST', body: input });
}

export type SearchListingsInput = {
  region?: string;
  grade?: ApiHuskGrade;
  status?: ApiListingStatus;
  direction?: ApiListingDirection;
  kind?: ApiListingKind;
  page?: number;
  size?: number;
};

export function searchListings(input: SearchListingsInput = {}) {
  const { page = 0, size = 20, ...rest } = input;
  return apiRequest<Page<ListingResponse>>('/listings', { query: { ...rest, page, size } });
}

export function myListings(page = 0, size = 50) {
  return apiRequest<Page<ListingResponse>>('/listings/mine', { query: { page, size } });
}

export function getListing(id: string) {
  return apiRequest<ListingResponse>(`/listings/${id}`);
}

export type UpdateListingInput = {
  title?: string;
  productType?: string;
  pricePerBagGhs?: number;
  quantityBags?: number;
};

export function updateListing(id: string, input: UpdateListingInput) {
  return apiRequest<ListingResponse>(`/listings/${id}`, {
    method: 'PATCH',
    body: input,
  });
}

export function cancelListing(id: string) {
  return apiRequest<ListingResponse>(`/listings/${id}/cancel`, { method: 'POST' });
}

/** Re-verifies a raw-husk listing with a fresh scan once its grade verification has gone stale -
 * same 1-to-N image shape as createScan. */
export async function rescanListing(id: string, imageUris: string[], freshWeightKg?: number) {
  const form = new FormData();
  for (const [index, uri] of imageUris.entries()) {
    await appendImageField(form, 'images', uri, `husk-${index}.jpg`);
  }
  if (freshWeightKg != null) {
    form.append('freshWeightKg', String(freshWeightKg));
  }
  return apiUpload<ListingResponse>(`/listings/${id}/rescan`, form, { method: 'PATCH' });
}
