'use client';

import { useLayoutEffect } from 'react';

// The bare editor index of an editor whose item lives at `/document/<id>` (livediagram, livehuddle), served as its
// app/page.tsx. Hard cutover (each product's docs/specs/007-editor/new-document-route.md): `/live` no longer hosts
// the editor. The canonical owner URL is `/document/<id>`; `/new` owns the welcome / create-new flow. Anyone
// landing on bare `/live` is redirected to `/new` so they start in the right place.
//
// Visitor `?s=<code>` URLs are exempt (that scheme stays a query param because the code is the lookup key, not a
// path id), so those are forwarded into the editor, which still reads `?s=` via the path under
// `/document/placeholder` thanks to the worker rewrite.
export function DocumentLiveIndex() {
  useLayoutEffect(() => {
    const url = new URL(window.location.href);
    const shareCode = url.searchParams.get('s');
    if (shareCode) {
      window.location.replace(`${window.location.origin}/document/shared?s=${shareCode}`);
      return;
    }
    window.location.replace(`${window.location.origin}/new`);
  }, []);
  return null;
}
