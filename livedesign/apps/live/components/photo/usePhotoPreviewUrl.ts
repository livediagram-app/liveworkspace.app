'use client';

// A photo's preview as an object URL (docs/specs/031-photo/photo-store.md "Previews"), fetched once
// per preview and kept for the few most recently shown, so a page scrolled back to shows at once.
import { useEffect, useEffectEvent, useState } from 'react';
import { fetchBlob, type PhotoBlobScope } from '@/lib/photo-editor/blob-client';

// Previews kept as object URLs (each up to 2048 px a side, encoded): the pages of a tab or two.
const PREVIEW_URL_CACHE = 12;

const urls = new Map<string, string>();
const loading = new Map<string, Promise<string | null>>();
// How many are showing or waiting for each preview: its URL is never taken back meanwhile.
const held = new Map<string, number>();

function trim(): void {
  for (const [key, old] of urls) {
    if (urls.size <= PREVIEW_URL_CACHE) break;
    if (held.has(key)) continue;
    urls.delete(key);
    URL.revokeObjectURL(old);
  }
}

// The newest used last, so the one longest unused goes first.
function keep(id: string, url: string): void {
  urls.delete(id);
  urls.set(id, url);
  trim();
}

/** Holds a preview's URL while something shows it, or waits for it. The answer lets it go. */
export function holdPreview(id: string): () => void {
  held.set(id, (held.get(id) ?? 0) + 1);
  return () => {
    const left = (held.get(id) ?? 1) - 1;
    if (left > 0) held.set(id, left);
    else held.delete(id);
    // After whatever takes its place has taken hold.
    queueMicrotask(trim);
  };
}

/** The preview's object URL, made here (the session's own blob) or fetched. */
export function previewUrlFor(
  scope: PhotoBlobScope,
  tabId: string,
  id: string,
  own?: Blob,
): Promise<string | null> {
  const hit = urls.get(id);
  if (hit) {
    keep(id, hit);
    return Promise.resolve(hit);
  }
  const inFlight = loading.get(id);
  if (inFlight) return inFlight;
  const p = (own ? Promise.resolve(own) : fetchBlob(scope, tabId, id))
    .then((blob) => {
      if (!blob) return null;
      const url = URL.createObjectURL(blob);
      keep(id, url);
      return url;
    })
    .catch((err: unknown) => {
      console.warn('[photo] preview-missing', { id, error: String(err) });
      return null;
    })
    .finally(() => loading.delete(id));
  loading.set(id, p);
  return p;
}

export function usePhotoPreviewUrl(
  scope: PhotoBlobScope | null,
  tabId: string,
  id: string | undefined,
  own?: (id: string) => Blob | undefined,
): string | null {
  // The preview showing, with its id: a newer one on its way leaves the older showing.
  const [shown, setShown] = useState<{ id: string; url: string } | null>(() => {
    const url = id ? urls.get(id) : undefined;
    return id && url ? { id, url } : null;
  });
  // No preview to show (or no place to fetch it from): none, at once, while rendering.
  const shows = !!id && !!scope;
  if (!shows && shown !== null) setShown(null);
  // The scope's identity changes with each render; the effect keys on its design alone and reads it at its newest.
  const designId = scope?.designId ?? null;
  const load = useEffectEvent((preview: string) =>
    scope ? previewUrlFor(scope, tabId, preview, own?.(preview)) : Promise.resolve(null),
  );
  useEffect(() => {
    if (!id || designId === null) return;
    let live = true;
    const release = holdPreview(id);
    void load(id).then((url) => {
      if (live && url) setShown((was) => (was?.url === url ? was : { id, url }));
    });
    return () => {
      live = false;
      release();
    };
  }, [id, tabId, designId]);
  const shownId = shown?.id;
  useEffect(() => (shownId ? holdPreview(shownId) : undefined), [shownId]);
  return shown?.url ?? null;
}
