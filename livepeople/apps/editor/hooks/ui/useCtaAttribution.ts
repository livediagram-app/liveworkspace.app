import { ctaSourceFromSearch, type CtaSource } from '@livepeople/api-schema';
import { useCallback, useEffect, useRef } from 'react';
import { track } from '@/lib/telemetry';

/** Which public page brought this visit to a new person. Counted once: the word is taken out of the address as it is
 *  read, so a reload or a shared link says nothing. */
export function useCtaAttribution(): () => void {
  const source = useRef<CtaSource | null>(null);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('via')) return;
    const found = ctaSourceFromSearch(url.search);
    url.searchParams.delete('via');
    window.history.replaceState(window.history.state, '', url);
    source.current = found;
    if (found) track('Cta', 'Opened', found);
  }, []);
  return useCallback(() => {
    if (source.current) track('Cta', 'Created', source.current);
    source.current = null;
  }, []);
}
