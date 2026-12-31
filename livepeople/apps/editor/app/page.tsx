'use client';

import { useLayoutEffect } from 'react';

//
export default function LiveIndex() {
  useLayoutEffect(() => {
    const url = new URL(window.location.href);
    const shareCode = url.searchParams.get('s');
    if (shareCode) {
      window.location.replace(
        `${window.location.origin}/person/shared?s=${encodeURIComponent(shareCode)}`,
      );
      return;
    }
    window.location.replace(`${window.location.origin}/new`);
  }, []);
  return null;
}
