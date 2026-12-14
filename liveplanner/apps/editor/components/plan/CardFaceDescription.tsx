'use client';

import { useMemo } from 'react';
import { cardPreviewText } from '@liveplanner/project';

// A card face's description (docs/specs/026-plan/plan-board.md "Detailed"): its Markdown read as plain words, the
// same run the Inbox card shows, clamped to two lines. The run is worked out once per description, not per render.
export function CardFaceDescription({ text, color }: { text: string; color: string }) {
  const plain = useMemo(() => cardPreviewText(text), [text]);
  if (!plain) return null;
  return (
    <p
      className="line-clamp-2 w-full text-[length:calc(12px*var(--plan-text-scale,1))] leading-snug"
      style={{ color }}
    >
      {plain}
    </p>
  );
}
