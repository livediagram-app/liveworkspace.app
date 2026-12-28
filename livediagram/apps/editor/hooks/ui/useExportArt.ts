'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Tab } from '@livediagram/document';
import { ensureIconCatalogs } from '@liveworkspace/workbench/lib/icon-registry';
import { loadTabImages } from '@/lib/export-tab';
import { tabImageKey, type ExportImageMap } from '@/lib/export-tab-images';

export type ImageSource = { ownerId: string; documentId: string; shareCode: string | null };

/** `iconsReady` says when the renderer's own read of the icon catalogues changes: a drawing is worked out with
 *  `readAt(art.iconsReady, …)` (docs/specs/003-system-architecture/react-state-and-effects.md "The React Compiler"). */
export type ExportArt = { images: ExportImageMap | undefined; iconsReady: boolean };

/** What the export renderer needs fetched before a picture drawn on screen with it matches the canvas: the tab's
 *  photos, and the icon catalogues (a glyph is a placeholder until they land). A new object as either arrives, so a
 *  picture memoised on it is drawn again then, and not for an edit that changes neither. */
export function useExportArt(
  tab: Tab | null | undefined,
  source: ImageSource | null | undefined,
): ExportArt {
  const [iconsReady, setIconsReady] = useState(false);
  const [images, setImages] = useState<ExportImageMap | undefined>(undefined);

  useEffect(() => {
    let live = true;
    void ensureIconCatalogs().then(() => live && setIconsReady(true));
    return () => {
      live = false;
    };
  }, []);

  const wanted = tab ? tabImageKey(tab) : '';
  const { ownerId, documentId, shareCode } = source ?? {};
  useEffect(() => {
    if (!tab || !wanted || !ownerId || !documentId) return;
    let live = true;
    void loadTabImages(tab, { ownerId, documentId, shareCode: shareCode ?? null }).then(
      (map) => live && setImages(map),
    );
    return () => {
      live = false;
    };
    // oxlint-disable-next-line react/exhaustive-deps -- keyed on the ids, not the tab: the bitmaps only change when the set of photos does
  }, [wanted, ownerId, documentId, shareCode]);

  return useMemo(() => ({ images, iconsReady }), [images, iconsReady]);
}
