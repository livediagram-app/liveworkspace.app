// A blob's bytes as a `data:` URL, read by the browser's FileReader. One helper for every reader of an image's bytes:
// the api's image fetch, an import's pictures, the GIF snapshot's media and an embedded upload.
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    // A data URL read always answers a string.
    reader.onload = () =>
      typeof reader.result === 'string'
        ? resolve(reader.result)
        : reject(new Error('image read gave no data URL'));
    reader.onerror = () => reject(reader.error ?? new Error('image read failed'));
    reader.readAsDataURL(blob);
  });
}

/** The other way: a base64 `data:` URL as a file, for an upload. Null for anything else. */
export function dataUrlToFile(dataUrl: string, name = 'offline-image'): File | null {
  const match = /^data:([^;,]+);base64,(.*)$/s.exec(dataUrl);
  if (!match) return null;
  const [, mime, payload] = match;
  try {
    const binary = atob(payload!);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new File([bytes], name, { type: mime! });
  } catch {
    return null;
  }
}
