// The Flowchart template's Key takes no dot (Work Tracker 1843; @livediagram/document keyLegendIds): its card and its
// five sample shapes are key parts, and every step of the flow stays votable.
import { describe, expect, it } from 'vitest';
import { isVotableInVote, keyLegendIds, type Element } from '@livediagram/document';
import { buildFlowchart } from './template-builders-flowchart';

const labelOf = (el: Element) => ((el as { label?: string }).label ?? '').trim();

describe('the Flowchart template’s Key in a vote', () => {
  it('keeps vote handles off the key card and its samples, on every step', () => {
    const els = buildFlowchart(0, 0);
    const parts = keyLegendIds(els);
    // The card and one sample a symbol.
    expect(parts.size).toBe(6);
    for (const el of els.filter((e) => e.type === 'shape' && labelOf(e)))
      expect(isVotableInVote(el, null, undefined, parts)).toBe(true);
    for (const id of parts) {
      const el = els.find((e) => e.id === id)!;
      expect(isVotableInVote(el, null, undefined, parts)).toBe(false);
    }
  });
});
