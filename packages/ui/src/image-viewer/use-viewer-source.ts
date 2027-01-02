'use client';

// A picture's URL as the image viewer shows it (liveworkspace/docs/specs/006-media/image-viewer.md "Cost"): a string is
// shown as it is; a loader is asked once the picture is shown, told to stop (its signal) when the viewer moves away
// or closes first, and every URL it answered is handed back to the host (`release`) when the viewer has done with it,
// at once for one that lands too late.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ViewerImage } from './types';

export type ViewerSource =
  | { state: 'loading' }
  /** `again`: it would not load. True when another address was asked for (a picture whose address runs out, once). */
  | { state: 'shown'; url: string; again: () => boolean }
  | { state: 'missing' };

const LOADING: ViewerSource = { state: 'loading' };
const MISSING: ViewerSource = { state: 'missing' };

// One warning per picture that can't be shown, never with its address.
const warned = new Set<string>();
export function warnMissing(key: string): void {
  if (warned.has(key)) return;
  warned.add(key);
  console.warn('[image-viewer] image failed', key);
}

async function load(
  image: ViewerImage,
  signal: AbortSignal,
  again = false,
): Promise<string | null> {
  if (typeof image.src === 'string') return image.src;
  try {
    return await image.src(signal, again);
  } catch {
    return null;
  }
}

export function useViewerSource(image: ViewerImage | undefined): ViewerSource {
  const [got, setGot] = useState<{ key: string; url: string | null } | null>(null);
  // The picture whose address stopped working, so it is asked for again, once.
  const [renewing, setRenewing] = useState<string | null>(null);
  // The latest picture handed in: a host re-rendering the same list hands a new object for the same picture, which
  // is the same key, so it is read here rather than fetched again.
  const latest = useRef(image);
  useLayoutEffect(() => {
    latest.current = image;
  });
  const key = image?.key;
  const again = key !== undefined && renewing === key;
  useEffect(() => {
    const image = latest.current;
    if (!image || key === undefined) return;
    const stop = new AbortController();
    let url: string | null = null;
    let live = true;
    void load(image, stop.signal, again).then((u) => {
      if (!live) {
        if (u && typeof image.src !== 'string') image.release?.(u);
        return;
      }
      url = u;
      if (!u) warnMissing(image.key);
      setGot({ key: image.key, url: u });
    });
    return () => {
      live = false;
      stop.abort();
      if (url && typeof image.src !== 'string') image.release?.(url);
    };
  }, [key, again]);
  if (!image) return MISSING;
  const renew = () => {
    if (!image.renews || typeof image.src === 'string' || again) return false;
    setGot(null);
    setRenewing(image.key);
    return true;
  };
  if (!got || got.key !== image.key) {
    return typeof image.src === 'string'
      ? { state: 'shown', url: image.src, again: renew }
      : LOADING;
  }
  return got.url ? { state: 'shown', url: got.url, again: renew } : MISSING;
}

/** Asks a neighbour's loader ahead, so a move shows it at once, and gives its URL straight back: the host's cache keeps
 *  the bytes. A string source needs nothing. Never rejects. */
export function preloadViewerImage(image: ViewerImage | undefined): void {
  if (!image || typeof image.src === 'string') return;
  const stop = new AbortController();
  void load(image, stop.signal).then((u) => {
    if (u) image.release?.(u);
  });
}
