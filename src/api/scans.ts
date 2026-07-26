import { apiRequest, apiUpload } from './client';
import { appendImageField } from './media';
import type { Page, ScanResponse, ScanSummaryResponse } from './types';

export async function createScan(imageUri: string, freshWeightKg?: number) {
  const form = new FormData();
  await appendImageField(form, 'image', imageUri, 'husk.jpg');
  if (freshWeightKg != null) {
    form.append('freshWeightKg', String(freshWeightKg));
  }
  return apiUpload<ScanResponse>('/scans', form);
}

export function getScan(id: string) {
  return apiRequest<ScanResponse>(`/scans/${id}`);
}

export function listScans(page = 0, size = 20) {
  return apiRequest<Page<ScanSummaryResponse>>('/scans', { query: { page, size } });
}

export function updateScanWeight(id: string, freshWeightKg: number) {
  return apiRequest<ScanResponse>(`/scans/${id}`, {
    method: 'PATCH',
    body: { freshWeightKg },
  });
}
