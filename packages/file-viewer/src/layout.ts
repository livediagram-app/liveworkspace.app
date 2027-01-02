'use client';

// Which of the viewer's layouts the window takes (liveworkspace/docs/specs/006-media/file-viewer.md "By width"). Each query
// is phrased so that "no match" is the desktop's.

import { useMemo } from 'react';
import { useMediaQuery } from '@liveworkspace/ui';

export type ViewerLayout = {
  /** Under 640 px: a bottom bar, sheets, no arrows. */
  phone: boolean;
  /** 640 to 1023 px: tools with no words, a PDF's thumbnails behind a button. */
  tablet: boolean;
  /** From 1920 px: Details always open, a PDF two pages at a time. */
  wide: boolean;
  /** A finger is the pointer. */
  touch: boolean;
};

export function useViewerLayout(): ViewerLayout {
  const phone = useMediaQuery('(max-width: 639.98px)');
  const narrow = useMediaQuery('(max-width: 1023.98px)');
  const wide = useMediaQuery('(min-width: 1920px)');
  const touch = useMediaQuery('(pointer: coarse)');
  return useMemo(
    () => ({ phone, tablet: narrow && !phone, wide, touch }),
    [phone, narrow, wide, touch],
  );
}
