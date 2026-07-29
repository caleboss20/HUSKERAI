import { apiRequest, apiUpload } from './client';
import { appendImageField } from './media';
import type { Page, ScanResponse, ScanSummaryResponse } from './types';

/** imageUris is 1-to-N photos - several shots of one husk pile that didn't fit in one frame, or
 * just the ordinary single photo (N=1). The backend pools every photo's individually-detected
 * husks into one grade breakdown. */
export async function createScan(imageUris: string[], freshWeightKg?: number) {
  const form = new FormData();
  for (const [index, uri] of imageUris.entries()) {
    await appendImageField(form, 'images', uri, `husk-${index}.jpg`);
  }
  if (freshWeightKg != null) {
    form.append('freshWeightKg', String(freshWeightKg));
  }
  return apiUpload<ScanResponse>('/scans', form);
}

/** Used while taking multiple shots of one pile, to warn a farmer off re-photographing a section
 * they've already covered - which would double-count husks in the final tally. */
export async function checkOverlap(imageUri1: string, imageUri2: string) {
  const form = new FormData();
  await appendImageField(form, 'image1', imageUri1, 'shot-a.jpg');
  await appendImageField(form, 'image2', imageUri2, 'shot-b.jpg');
  return apiUpload<{ overlapping: boolean }>('/scans/check-overlap', form);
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
