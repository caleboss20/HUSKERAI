import { Platform } from 'react-native';

/**
 * Converts a `file://`/`data:` URI into a Blob - needed on web, where FormData can only take a
 * Blob/File, not a bare `{uri}` descriptor.
 */
export async function uriToBlob(uri: string): Promise<Blob> {
  const response = await fetch(uri);
  return response.blob();
}

function mimeTypeFor(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase();
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  return 'image/jpeg';
}

export async function appendImageField(
  form: FormData,
  field: string,
  uri: string,
  filename = 'photo.jpg',
) {
  if (Platform.OS === 'web') {
    // Only representation the DOM's fetch/FormData accepts.
    const blob = await uriToBlob(uri);
    form.append(field, blob, filename);
    return;
  }
  // React Native's own documented FormData file-upload shape: a plain {uri, name, type}
  // descriptor, handled natively by the networking bridge. Going through fetch(uri).blob() first
  // (the web path) is unreliable here - it can silently fail ("Network request failed") once the
  // upload actually has to cross a real, non-localhost network instead of a simulator/USB link.
  form.append(field, {
    uri,
    name: filename,
    type: mimeTypeFor(filename),
  } as unknown as Blob);
}
