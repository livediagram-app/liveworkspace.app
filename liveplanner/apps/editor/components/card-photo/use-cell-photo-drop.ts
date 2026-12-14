'use client';

// An image dropped on a cell's empty space opens Add from Photo for that cell with the photo chosen
// (docs/specs/026-plan/card-from-photo.md "Where it starts"). While an image is over the cell it rings in the brand
// colour and reads Drop to Add from Photo. A drop on a card is the card's (card-file-drop.ts attaches it, or the card
// takes none); a file that is not an image does nothing: no ring, no dialog.
import { useState, type DragEvent } from 'react';
import { firstPhoto } from './card-photo-copies';

type CellPhotoDrop = {
  over: boolean;
  handlers: {
    onDragOver?: (e: DragEvent<HTMLElement>) => void;
    onDragLeave?: (e: DragEvent<HTMLElement>) => void;
    onDrop?: (e: DragEvent<HTMLElement>) => void;
  };
};

const NONE: CellPhotoDrop = { over: false, handlers: {} };

// Whether the drag holds an image file (its items' types are readable while it is over the page).
const holdsImage = (e: DragEvent<HTMLElement>) =>
  Array.from(e.dataTransfer?.items ?? []).some(
    (i) => i.kind === 'file' && i.type.startsWith('image/'),
  );

const onCard = (e: DragEvent<HTMLElement>) =>
  e.target instanceof Element && !!e.target.closest('[data-plan-card]');

export function useCellPhotoDrop(
  enabled: boolean,
  open: (photo: { file: File; more: boolean }) => void,
): CellPhotoDrop {
  const [over, setOver] = useState(false);
  if (!enabled) return NONE;
  return {
    over,
    handlers: {
      onDragOver: (e) => {
        if (!holdsImage(e) || onCard(e)) {
          if (over) setOver(false);
          return;
        }
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        if (!over) setOver(true);
      },
      onDragLeave: (e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      },
      onDrop: (e) => {
        setOver(false);
        if (onCard(e)) return;
        const { file, more } = firstPhoto(e.dataTransfer.files);
        if (!file) return;
        e.preventDefault();
        e.stopPropagation();
        open({ file, more });
      },
    },
  };
}
