'use client';

// The browser's half of an app's old Offline page (offline-redirect.tsx): leaves for where the address asks.

import { useEffect } from 'react';
import { readThisBrowserConversion, thisBrowserConvertHref } from './this-browser';

const THIS_BROWSER_VIEW_PATH = '/explorer/offline';

/** Where an address under `/offline` goes: the item a conversion names (`itemPath`, the app's own), else the Explorer's
 *  Offline view. */
export function thisBrowserViewHref(
  itemPath: string,
  location: Pick<Location, 'search' | 'hash'>,
): string {
  const asked = readThisBrowserConversion(location.search);
  if (asked) {
    const address = `${itemPath}${encodeURIComponent(asked.id)}`;
    return thisBrowserConvertHref(address, asked.conversion, asked.id);
  }
  return `${THIS_BROWSER_VIEW_PATH}${location.search}${location.hash}`;
}

export function OfflineRedirectHere({ itemPath }: { itemPath: string }) {
  useEffect(() => {
    window.location.replace(thisBrowserViewHref(itemPath, window.location));
  }, [itemPath]);
  return (
    <p role="status" className="sr-only">
      Opening Offline in the Explorer…
    </p>
  );
}
