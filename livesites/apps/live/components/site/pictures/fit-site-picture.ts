'use client';
// An Offline site keeps its pictures in itself (docs/specs/030-site/site-model.md "Sections and nodes"): the picture
// is its own address (`data:`). A site keeps a picture address of at most SITE_PICTURE_MAX characters (parse.ts), so
// a larger one is drawn smaller, as WebP then JPEG, until it fits. A cut-out (Remove Background) keeps its
// transparency, so it is drawn smaller as WebP alone.

/** The longest picture address a site keeps (parse.ts `src`). */
export const SITE_PICTURE_MAX = 200_000;

const EDGES = [1600, 1280, 1024, 800, 640];
const QUALITIES = [0.82, 0.7, 0.58];

function load(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('unreadable'));
    img.src = src;
  });
}

/** The picture as an address a site keeps, or null when it can't be made to fit. `alpha` keeps its transparency
 *  (never JPEG). */
export async function fitSitePicture(
  dataUrl: string,
  { alpha = false }: { alpha?: boolean } = {},
): Promise<string | null> {
  if (dataUrl.length <= SITE_PICTURE_MAX) return dataUrl;
  let img: HTMLImageElement;
  try {
    img = await load(dataUrl);
  } catch {
    return null;
  }
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  for (const edge of EDGES) {
    const scale = Math.min(1, edge / Math.max(img.naturalWidth, img.naturalHeight));
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const type of alpha ? ['image/webp'] : ['image/webp', 'image/jpeg']) {
      for (const q of QUALITIES) {
        const out = canvas.toDataURL(type, q);
        if (out.startsWith(`data:${type}`) && out.length <= SITE_PICTURE_MAX) return out;
      }
    }
  }
  return null;
}
