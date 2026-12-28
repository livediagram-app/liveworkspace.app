'use client';

// An app's old Offline page (`/offline`). What it listed is the Explorer's Offline view on liveworkspace.app now
// (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on liveworkspace.app"), and an app shows no Explorer
// pages of its own. A Take Offline, Sync or Delete an older link still asks for (`?convert=…&item=…`) goes straight
// to the item in the app's editor, which runs it (ThisBrowser.tsx). Anything else goes to `/explorer/offline`, its
// query and hash kept, which the app's router sends on to liveworkspace.app. The history entry is replaced either
// way, so Back never lands here again.

import { useEffect } from 'react';
import { APP_ITEMS, type AppName } from '@liveworkspace/sites';
import { readThisBrowserConversion, thisBrowserConvertHref } from './this-browser';

export const THIS_BROWSER_VIEW_PATH = '/explorer/offline';

/** Where an address under `/offline` goes: the item a conversion names, else the Explorer's Offline view. */
export function thisBrowserViewHref(
  app: AppName,
  location: Pick<Location, 'search' | 'hash'>,
): string {
  const asked = readThisBrowserConversion(location.search);
  if (asked) {
    const address = `${APP_ITEMS[app].itemPath}${encodeURIComponent(asked.id)}`;
    return thisBrowserConvertHref(address, asked.conversion, asked.id);
  }
  return `${THIS_BROWSER_VIEW_PATH}${location.search}${location.hash}`;
}

export function OfflineRedirect({ app }: { app: AppName }) {
  useEffect(() => {
    window.location.replace(thisBrowserViewHref(app, window.location));
  }, [app]);
  return (
    <p role="status" className="sr-only">
      Opening Offline in the Explorer…
    </p>
  );
}
