import { apiRequest } from './client';
import type { ManufacturerSummaryResponse, Page } from './types';

export function listManufacturers(page = 0, size = 50) {
  return apiRequest<Page<ManufacturerSummaryResponse>>('/manufacturers', { query: { page, size } });
}

export function getManufacturer(id: string) {
  return apiRequest<ManufacturerSummaryResponse>(`/manufacturers/${id}`);
}
