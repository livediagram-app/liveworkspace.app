'use client';
// A link typed into Add a Video or Add an Embed, read a moment after the last key (docs/specs/030-site/
// video-and-embeds.md "In the editor"): one read at a time, and an answer to an older link never shown for a newer.
import { useEffect, useState } from 'react';
import type { SiteMediaFound } from '@livesites/api-schema';
import { apiSiteMedia } from '@/lib/api/site-media';

const SETTLE_MS = 350;

export type FoundState =
  | { state: 'idle' }
  | { state: 'reading' }
  | { state: 'found'; found: SiteMediaFound }
  | { state: 'refused'; words: string };

export function useFoundMedia(ownerId: string | null, typed: string): FoundState {
  const url = typed.trim();
  const [answer, setAnswer] = useState<{ url: string; is: FoundState } | null>(null);
  useEffect(() => {
    if (!url || !ownerId) return;
    const stop = new AbortController();
    const timer = setTimeout(() => {
      void apiSiteMedia(ownerId, url, stop.signal).then((out) => {
        if (stop.signal.aborted) return;
        setAnswer({
          url,
          is:
            'found' in out
              ? { state: 'found', found: out.found }
              : { state: 'refused', words: out.words },
        });
      });
    }, SETTLE_MS);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [url, ownerId]);
  if (!url) return { state: 'idle' };
  return answer?.url === url ? answer.is : { state: 'reading' };
}
