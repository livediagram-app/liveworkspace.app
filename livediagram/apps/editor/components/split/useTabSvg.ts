'use client';

import { useDeferredValue, useMemo } from 'react';
import type { Tab } from '@livediagram/document';
import { tabAsSeen } from '@/lib/export-as-seen';
import { renderTabToSvg } from '@/lib/export-tab';
import { svgFrameOf } from '@liveworkspace/workbench/lib/svg-frame';
import { useAppearance } from '@/hooks/ui/useAppearance';
import { useExportArt } from '@/hooks/ui/useExportArt';
import { useEditorContext } from '@/app/document/[id]/EditorContext';
import { readAt } from '@liveworkspace/workbench/lib/read-at';

type TabSvg = {
  markup: string;
  // The drawing's own size in canvas units (the SVG's width / height), for fitting it to a pane.
  width: number;
  height: number;
  // Where the drawing starts in canvas space (the SVG's viewBox corner): canvas point `origin` is
  // drawn at the SVG's top-left.
  origin: { x: number; y: number };
  // The paper behind the drawing, so the pane around it reads as the same canvas.
  background: string;
};

// A tab drawn as the editor would show it (docs/specs/007-editor/split-view.md "The right pane"):
// the export renderer's SVG, in the viewer's appearance, with the
// tab's photos. Re-rendered when the tab changes (an edit, a collaborator's op) at a deferred
// priority, so a burst of remote edits never competes with the editor beside it.
//
// Drawn by renderTabToSvg, as an export draws it.
export function useTabSvg(tab: Tab | undefined): TabSvg | null {
  const { imageContext } = useEditorContext();
  const { appearance } = useAppearance();
  const deferredTab = useDeferredValue(tab);
  const art = useExportArt(deferredTab, imageContext);

  return useMemo(() => {
    if (!deferredTab) return null;
    const seen = tabAsSeen(deferredTab, appearance);
    // Drawn again once the glyph catalogues land, so icons replace their placeholders.
    const markup = readAt(art.iconsReady, () =>
      renderTabToSvg(seen, {
        pattern: false,
        images: art.images,
      }),
    );
    return {
      markup,
      ...svgFrameOf(markup),
      background: seen.backgroundColor ?? '#ffffff',
    };
  }, [deferredTab, appearance, art]);
}
