'use client';

import { useMemo } from 'react';
import {
  canvasSurface,
  contentBounds,
  elementPageTones,
  isBoxed,
  layOutPages,
  pagesOf,
  svgBoxed,
  svgShadowDefs,
  tagColoursOf,
  type BoxedElement,
} from '@livedesign/design';
import { useIconCatalogs } from '@liveworkspace/workbench/hooks/ui/useIconCatalogs';
import {
  drawElementPicture,
  type ElementPicture,
} from '@liveworkspace/workbench/lib/element-picture';
import {
  resolveIconArtLoaded,
  resolveStickerArtLoaded,
} from '@liveworkspace/workbench/lib/icon-registry';
import { useEditorContext } from '@/app/design/[id]/EditorContext';
import { useImageBlobUrl } from '@/hooks/persistence/useImageBlobUrl';
import { useAppearance } from '@/hooks/ui/useAppearance';
import { expandForExport } from '@/lib/component-registry';
import { exportChartInk } from '@/lib/export-chart-ink';
import { tabAsSeen } from '@/lib/export-as-seen';
import { CANVAS_PAPER } from '@/lib/page-paint';

// The element the Resources dialog is for, as this viewer's canvas draws it (docs/specs/008-canvas/
// element-menu-quick-bar.md "Resources"): its theme and stock colours in this appearance, on the page it sits on
// (tabAsSeen, as the exports see it), an instance as its main's elements (expandForExport), drawn by the same headless
// renderer as the exports and the layout previews, its picture's bytes the canvas's own blob URL. Drawn again only
// when the element, the tab or the look changes: one element, no per-frame work.
export function useElementPicture(el: BoxedElement): ElementPicture | null {
  const { activeTab: tab, imageContext } = useEditorContext();
  const { appearance } = useAppearance();
  // The icon catalogues land after the editor: an icon's glyph pops in with them.
  const iconsLoaded = useIconCatalogs();
  const imageId = el.type === 'image' ? (el.imageId ?? null) : null;
  const image = useImageBlobUrl(imageContext?.ownerId ?? '', imageId, {
    designId: imageContext?.designId ?? '',
    shareCode: imageContext?.shareCode,
  });
  const src = image.status === 'ready' ? image.src : undefined;
  return useMemo(
    () =>
      drawElementPicture(el.type, () => {
        const seen = tabAsSeen({ ...tab, elements: [el] }, appearance);
        const drawn = expandForExport(seen).elements.filter(isBoxed);
        const surface = canvasSurface(seen.backgroundColor);
        // What it sits on: its filled page's tone, a plain page's paper, else the canvas.
        const pages = layOutPages(pagesOf(tab));
        const paper =
          elementPageTones([el], pages).get(el.id) ??
          (pages.length ? CANVAS_PAPER[surface] : (seen.backgroundColor ?? CANVAS_PAPER.light));
        const art = iconsLoaded
          ? { resolveIconArt: resolveIconArtLoaded, resolveStickerArt: resolveStickerArtLoaded }
          : {};
        const faces = drawn.map((d) =>
          svgBoxed(d, {
            ...art,
            resolveImageHref: (id) => (id === imageId ? src : undefined),
            tagColours: tagColoursOf(tab),
            tabFont: tab.font,
            tabFinish: tab.finish,
            surface: canvasSurface(paper),
            paper,
            chartPalette: exportChartInk(tab, undefined).chartPalette,
          }),
        );
        return {
          markup: svgShadowDefs(drawn) + faces.join(''),
          bounds: contentBounds(drawn),
          paper,
        };
      }),
    [el, tab, appearance, iconsLoaded, imageId, src],
  );
}
