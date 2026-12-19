'use client';

import { useMemo } from 'react';
import {
  canvasSurface,
  contentBounds,
  svgBoxed,
  svgShadowDefs,
  type BoxedElement,
} from '@livediagram/document';
import { tagColoursOf } from '@liveworkspace/element-model/tag-colours';
import { useIconCatalogs } from '@liveworkspace/workbench/hooks/ui/useIconCatalogs';
import {
  drawElementPicture,
  type ElementPicture,
} from '@liveworkspace/workbench/lib/element-picture';
import {
  resolveIconArtLoaded,
  resolveStickerArtLoaded,
} from '@liveworkspace/workbench/lib/icon-registry';
import { useEditorContext } from '@/app/document/[id]/EditorContext';
import { useImageBlobUrl } from '@/hooks/persistence/useImageBlobUrl';
import { useAppearance } from '@/hooks/ui/useAppearance';
import { exportChartInk } from '@/lib/export-chart-ink';
import { tabAsSeen } from '@/lib/export-as-seen';

// The element the Resources dialog is for, as this viewer's canvas draws it (docs/specs/008-canvas/
// element-menu-quick-bar.md "Resources"): its theme and stock colours in this appearance (tabAsSeen, as the exports
// see it), drawn by the same headless renderer as the Layers rows and the minimap, its picture's bytes the canvas's
// own blob URL. Drawn again only when the element, the tab or the look changes: one element, no per-frame work.
export function useElementPicture(el: BoxedElement): ElementPicture | null {
  const { activeTab: tab, imageContext } = useEditorContext();
  const { appearance } = useAppearance();
  // The icon catalogues land after the editor: an icon's glyph pops in with them.
  const iconsLoaded = useIconCatalogs();
  const image = useImageBlobUrl(
    imageContext?.ownerId ?? '',
    el.type === 'image' ? (el.imageId ?? null) : null,
    { documentId: imageContext?.documentId ?? '', shareCode: imageContext?.shareCode },
  );
  const src = image.status === 'ready' ? image.src : undefined;
  return useMemo(
    () =>
      drawElementPicture(el.type, () => {
        const seen = tabAsSeen({ ...tab, elements: [el] }, appearance);
        const drawn = seen.elements as BoxedElement[];
        const paper = seen.backgroundColor ?? '#ffffff';
        const art = iconsLoaded
          ? { resolveIconArt: resolveIconArtLoaded, resolveStickerArt: resolveStickerArtLoaded }
          : {};
        const faces = drawn.map((d) =>
          svgBoxed(d, {
            ...art,
            resolveImageHref: src ? () => src : undefined,
            tagColours: tagColoursOf(tab),
            tabFont: tab.font,
            tabFinish: tab.finish,
            surface: canvasSurface(paper),
            ...exportChartInk(tab),
          }),
        );
        return {
          markup: svgShadowDefs(drawn) + faces.join(''),
          bounds: contentBounds(drawn),
          paper,
        };
      }),
    [el, tab, appearance, iconsLoaded, src],
  );
}
