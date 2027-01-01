'use client';
// A site's own pictures in the editor (docs/specs/030-site/site-model.md "Sections and nodes"; site-editor.md "Right
// panel"): a picture chosen in the image picker is stored as its picture address, `/api/images/<id>?d=<site>`, which
// the published site serves from its own address. The editor reads that address with the person's token, so the
// canvas never lets the browser ask for it bare: the address waits in `data-ls-picture` until its bytes are here.
import { useEffect, useState } from 'react';
import { apiFetchImageBlobUrl } from '@/lib/api/images';

const PICTURES_PATH = '/api/images/';
/** Where a deferred picture's address waits on the canvas until its bytes are fetched. */
export const PICTURE_ATTR = 'data-ls-picture';

/** The address a picture of the gallery is stored as on a site. */
export function sitePictureAddress(imageId: string, siteId: string): string {
  return `${PICTURES_PATH}${encodeURIComponent(imageId)}?d=${encodeURIComponent(siteId)}`;
}

/** The picture and the site an editor's own picture address names; null for any other address. */
export function parseSitePicture(src: string): { imageId: string; siteId: string | null } | null {
  if (!src.startsWith(PICTURES_PATH)) return null;
  let url: URL;
  try {
    url = new URL(src, 'https://picture.invalid');
  } catch {
    return null;
  }
  const raw = url.pathname.slice(PICTURES_PATH.length);
  if (!raw || raw.includes('/')) return null;
  try {
    return { imageId: decodeURIComponent(raw), siteId: url.searchParams.get('d') };
  } catch {
    return null;
  }
}

/** Rendered HTML with every `<img>` of the editor's own pictures holding its address back (PICTURE_ATTR). */
export function deferPictures(html: string): string {
  if (!html.includes(PICTURES_PATH)) return html;
  return html.replaceAll(`<img src="${PICTURES_PATH}`, `<img ${PICTURE_ATTR}="${PICTURES_PATH}`);
}

/** An address `apiFetchImageBlobUrl` made: the only thing the canvas ever puts in an `<img>` it filled. */
export function isBlobUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    return new URL(url).protocol === 'blob:';
  } catch {
    return false;
  }
}

// One fetch per picture for the page's life: every frame and thumbnail that shows it shares the one copy.
const fetched = new Map<string, Promise<string | null>>();

type SitePicture = NonNullable<ReturnType<typeof parseSitePicture>>;

/** The blob copy of one of the editor's own pictures, fetched with the person's token; null when it can't be. */
function fetchSitePicture(ownerId: string, picture: SitePicture): Promise<string | null> {
  const key = `${ownerId}\0${picture.imageId}\0${picture.siteId ?? ''}`;
  let got = fetched.get(key);
  if (!got) {
    got = apiFetchImageBlobUrl(ownerId, picture.imageId, {
      siteId: picture.siteId ?? undefined,
    }).catch(() => null);
    fetched.set(key, got);
  }
  return got;
}

/** The picture's address as one the browser can show: its fetched copy for the editor's own, else itself. */
export function shownPicture(ownerId: string | null, src: string): Promise<string | null> {
  const named = parseSitePicture(src);
  if (!named) return Promise.resolve(src);
  if (!ownerId) return Promise.resolve(null);
  return fetchSitePicture(ownerId, named);
}

/** Fills each deferred picture under `root` with its fetched copy; one that can't be is left showing nothing. */
export function fillPictures(root: ParentNode, ownerId: string | null): void {
  if (!ownerId) return;
  for (const img of root.querySelectorAll<HTMLImageElement>(`img[${PICTURE_ATTR}]`)) {
    // Only an address that parses as one of the editor's own pictures is fetched, by its id, and only the blob
    // address that fetch made is shown: the attribute's text never reaches `src`.
    const named = parseSitePicture(img.getAttribute(PICTURE_ATTR) ?? '');
    if (!named) continue;
    void fetchSitePicture(ownerId, named).then((url) => {
      if (isBlobUrl(url) && img.getAttribute(PICTURE_ATTR) !== null) img.src = url;
    });
  }
}

/** Leaves out each link's share picture under `root` that can't be loaded, frame and all, as a published page does
 *  (docs/specs/030-site/section-library.md "A link's share picture"). */
export function leaveOutBroken(root: ParentNode & EventTarget): void {
  const leaveOut = (img: Element) => {
    const frame = img.closest<HTMLElement>('figure,.ls-lc-pic');
    if (frame) frame.style.display = 'none';
  };
  for (const img of root.querySelectorAll<HTMLImageElement>('img[data-share]')) {
    if (img.complete && img.src && !img.naturalWidth) leaveOut(img);
    else img.addEventListener('error', () => leaveOut(img), { once: true });
  }
}

/** A picture's address as one to show in the editor's own chrome (the Design panel's thumbnail): null while it is
 *  fetched, or when it can't be. */
export function useShownPicture(ownerId: string | null, src: string | undefined): string | null {
  const [shown, setShown] = useState<{ src: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!src) return;
    let live = true;
    void shownPicture(ownerId, src).then((url) => {
      // An editor picture shows only as the blob its fetch made; any other address is shown as it is.
      const safe = parseSitePicture(src) && !isBlobUrl(url) ? null : url;
      if (live) setShown({ src, url: safe });
    });
    return () => {
      live = false;
    };
  }, [ownerId, src]);
  return src && shown?.src === src ? shown.url : null;
}
