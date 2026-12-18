'use client';

// Opening a card's picture whole in a new browser tab (the image viewer's Open in New Tab, docs/specs/026-plan/
// plan-board.md "Viewing a card's pictures", and a PDF attachment, items.md "Attachments"), and saving it. The new
// tab opens at once, inside the press, so the browser lets it; the picture fills it once read.
import { downloadBlob } from '@liveworkspace/ui/download-blob';
import { apiImageOriginal, type ImagesScope } from '@/lib/api/images';

export async function openImageWhole(scope: ImagesScope, imageId: string): Promise<void> {
  const tab = window.open('', '_blank');
  const blob = await apiImageOriginal(scope, imageId);
  if (!blob) {
    tab?.close();
    return;
  }
  const url = URL.createObjectURL(blob);
  if (tab) tab.location.href = url;
  else window.open(url, '_blank');
  // Long enough for the tab to read it.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// The extension a saved picture takes from its type when its name has none ("Screenshot" saved as "Screenshot.png").
const EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

/** The name a picture of type `type` is saved under: `name` as it is when it has an extension, else with its type's. */
export function savedImageName(name: string, type: string): string {
  const ext = EXTENSIONS[type];
  if (!ext || /\.[a-z0-9]{2,5}$/i.test(name)) return name;
  return `${name}.${ext}`;
}

/** Saves a card's picture as it was uploaded (docs/specs/026-plan/plan-board.md "Viewing a card's pictures"), read
 *  through the plan's checked image route, under `name`. Nothing happens when it can't be read. */
export async function downloadImage(
  scope: ImagesScope,
  imageId: string,
  name: string,
): Promise<void> {
  const blob = await apiImageOriginal(scope, imageId);
  if (!blob) return;
  downloadBlob(blob, savedImageName(name, blob.type));
}
