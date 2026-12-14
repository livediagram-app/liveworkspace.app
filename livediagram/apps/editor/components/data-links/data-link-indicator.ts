'use client';

// A linked shape's indicator (docs/specs/009-elements/data-links.md "How it is drawn", indicator option A): a table
// glyph among the shape's own indicators, a lock for a reader who cannot open the plan; pressing it opens the row card.
import { lucideGlyph, SheetLinkIcon } from '@liveworkspace/ui';
import { lucideLock } from '@liveworkspace/icons/lucide';
import type { BoxedElement } from '@livediagram/document';
import type { DataLinkIndicator } from '@/components/canvas/indicator-items';
import { useDataLinkMeta, useDataLinkView } from './data-link-store';

/** The glyphs ElementIndicators draws for the two data kinds. */
export const DATA_LINK_GLYPHS = {
  data: SheetLinkIcon,
  'data-locked': lucideGlyph(lucideLock, 14),
} as const;

/** The shape's data indicator, or undefined when it follows nothing (or sits outside an editor). */
export function useDataLinkIndicator(element: BoxedElement): DataLinkIndicator | undefined {
  const linked = element.type === 'shape' && element.dataLink !== undefined;
  const view = useDataLinkView(linked ? element.id : null);
  const { actions } = useDataLinkMeta();
  if (!view || !actions) return undefined;
  const where =
    view.state === 'live'
      ? `${view.read.itemName} · ${view.read.kind === 'rows' ? 'row ' : ''}${view.eval.record?.n ?? ''}`
      : view.state === 'missing'
        ? `${view.read.itemName} › ${view.read.sourceName}`
        : 'a plan';
  return {
    onOpen: () => actions.openCard(element.id),
    locked: view.state === 'locked',
    where,
  };
}
