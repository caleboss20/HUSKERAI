/**
 * Converts whatever URI an image picker/camera gave us (a `file://` path OR a `data:` URI - both
 * occur in this app depending on platform/picker options) into a Blob, the one representation
 * `FormData` uploads reliably on both native RN and Expo web.
 */
export async function uriToBlob(uri: string): Promise<Blob> {
  const response = await fetch(uri);
  return response.blob();
}

export async function appendImageField(
  form: FormData,
  field: string,
  uri: string,
  filename = 'photo.jpg',
) {
  const blob = await uriToBlob(uri);
  form.append(field, blob, filename);
}
