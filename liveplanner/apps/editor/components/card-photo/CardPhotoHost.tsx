'use client';

// Add from Photo's dialog for a board, loaded with its own chunk on the first press (never with the board), over the
// cell it was opened from. Focus goes back to that cell's camera button on close.
import dynamic from 'next/dynamic';
import type { ItemTypeDef } from '@liveplanner/items';
import type { CardPhotoAt } from './CardPhotoDialog';

const CardPhotoDialog = dynamic(() => import('./CardPhotoDialog').then((m) => m.CardPhotoDialog), {
  ssr: false,
});

export function CardPhotoHost({
  at,
  types,
  onClose,
}: {
  at: CardPhotoAt | null;
  types: readonly ItemTypeDef[];
  onClose: () => void;
}) {
  if (!at) return null;
  return <CardPhotoDialog at={at} types={types} onClose={onClose} />;
}
