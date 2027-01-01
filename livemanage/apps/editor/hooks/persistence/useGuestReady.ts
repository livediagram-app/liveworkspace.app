'use client';

import { useEffect, useState } from 'react';
import { ensureGuestToken } from '@/lib/guest-token';

/** Whether a page that keeps people in this browser can be used: at once for an account, and for a guest once they have
 *  their token. A first one leaves the page and comes back, so it is fetched before anything can be typed. */
export function useGuestReady(guest: boolean): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!guest) return;
    let live = true;
    void ensureGuestToken()
      .catch(() => null)
      .then(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, [guest]);
  return ready || !guest;
}
