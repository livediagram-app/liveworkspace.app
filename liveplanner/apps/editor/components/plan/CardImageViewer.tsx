'use client';

// Viewing a card's pictures (docs/specs/026-plan/plan-board.md "Viewing a card's pictures"): the shared image viewer
// (@liveworkspace/ui/image-viewer) over the open card, which stays open under it. The card's panel holds the provider;
// every picture on it (an Image field, a Several Images thumbnail, an attachment, the Bento Description tile) asks
// `useCardImageViewer()` to open it, and the viewer walks the card's pictures in the panel's order. Each picture is
// read through the plan's checked image route (apiImageUrl), so a Viewer and a link visitor get only what they may
// read; Download and Open in New Tab read the original the same way.
import { createContext, useContext, useState, type ReactNode } from 'react';
import { LazyImageViewer, type ViewerImage } from '@liveworkspace/ui/image-viewer';
import { useModalGuard } from '@liveworkspace/workbench/hooks/ui/useModalGuard';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { apiImageUrl, releaseImageUrl, type ImagesScope } from '@/lib/api/images';
import { track } from '@/lib/telemetry';
import type { CardPicture } from './card-images';
import { downloadImage, openImageWhole } from './image-open';
import { usePlan } from './PlanContext';

export type CardImageViewer = {
  /** Opens the viewer on picture `id` of the card. */
  open: (id: string) => void;
  /** Fetches the viewer's code ahead of a press (a pointer coming over a picture, or it taking focus). */
  preload: () => void;
};

const CardImageViewerContext = createContext<CardImageViewer | null>(null);

/** The open card's viewer, or null where none is (a sample card, a practice card, outside a card's panel). */
export function useCardImageViewer(): CardImageViewer | null {
  return useContext(CardImageViewerContext);
}

/** What a picture on the card spreads on the control that opens it: the press opens the viewer, and a pointer coming
 *  over it or focus fetches the viewer's code first. Nothing where the card has no viewer. */
export function viewerOpener(viewer: CardImageViewer | null, id: string) {
  if (!viewer) return {};
  return {
    onClick: () => viewer.open(id),
    onPointerEnter: viewer.preload,
    onFocus: viewer.preload,
  };
}

const preload = () => void LazyImageViewer.preload();

/** The viewer's pictures from the card's, each read and saved through the plan's checked image route. */
export function viewerImages(scope: ImagesScope, pictures: readonly CardPicture[]): ViewerImage[] {
  return pictures.map((p) => ({
    key: p.id,
    name: p.name,
    alt: p.alt,
    src: () => apiImageUrl(scope, p.id),
    release: releaseImageUrl,
    download: () => downloadImage(scope, p.id, p.fileName),
    openInNewTab: () => openImageWhole(scope, p.id),
  }));
}

export function CardImageViewerProvider({
  pictures,
  enabled,
  children,
}: {
  // The card's pictures in the panel's order (card-images.ts).
  pictures: readonly CardPicture[];
  // Off for a sample or practice card, which opens no viewer.
  enabled: boolean;
  children: ReactNode;
}) {
  const scope = usePlan()?.itemsScope ?? null;
  // The picture the viewer opened on, and the list as it was then: a picture moved or added while it is open does
  // not shift the one being looked at.
  const [shown, setShown] = useState<{ list: readonly CardPicture[]; start: number } | null>(null);
  useModalGuard(shown !== null);
  const viewer: CardImageViewer | null =
    enabled && scope
      ? {
          open: (id) => {
            const at = pictures.findIndex((p) => p.id === id);
            // A picture the list does not hold (a tab hidden as it was pressed): it alone.
            const list =
              at >= 0 ? pictures : [{ id, name: 'Image', alt: 'Image', fileName: 'Image' }];
            setShown({ list, start: Math.max(0, at) });
            track('Plan', 'Opened', 'CardImage');
          },
          preload,
        }
      : null;
  return (
    <CardImageViewerContext value={viewer}>
      {children}
      {shown && scope ? (
        <LazyImageViewer
          images={viewerImages(scope, shown.list)}
          start={shown.start}
          // Its Help, in the bar's dark Help and close pill: the cards article, which says how to view pictures.
          help={<HelpArticleLink article="planCards" variant="header" />}
          onClose={() => setShown(null)}
        />
      ) : null}
    </CardImageViewerContext>
  );
}
