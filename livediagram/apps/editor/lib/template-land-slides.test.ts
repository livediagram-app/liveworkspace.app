import { describe, expect, it } from 'vitest';
import type { Deck, Slide, Tab } from '@livediagram/document';
import { followTemplateLand, newTemplateLand } from './template-land-slides';

// docs/specs/012-collaboration/presentation-mode.md "A template's slides follow its land" (Work Tracker 1962).

const box = (id: string) => ({ id, type: 'shape', x: 0, y: 0, width: 10, height: 10 }) as never;
const tab = (...ids: string[]): Tab => ({ id: 't', name: 'T', elements: ids.map(box) });
const slide = (id: string, elementIds: string[], tabId = 't'): Slide => ({ id, tabId, elementIds });

const mine = slide('mine', ['other'], 'u');
const seeded = [slide('s1', ['a', 'b']), slide('s2', ['b'])];
const deck: Deck = { slides: [seeded[0]!, mine, seeded[1]!] };

describe('followTemplateLand', () => {
  it('waits until the landed elements have been on the tab', () => {
    const land = newTemplateLand('t', ['a', 'b'], seeded);
    expect(followTemplateLand(deck, land, tab()).deck).toBe(deck);
    const seen = followTemplateLand(deck, land, tab('a', 'b'));
    expect(seen.deck).toBe(deck);
    expect(seen.land.seen).toBe(true);
    expect(followTemplateLand(deck, seen.land, tab('a', 'b')).land).toBe(seen.land);
  });

  it('parks the slides when the land is undone, and puts them back in place when it is redone', () => {
    const seen = followTemplateLand(
      deck,
      newTemplateLand('t', ['a', 'b'], seeded),
      tab('a', 'b'),
    ).land;
    const undone = followTemplateLand(deck, seen, tab());
    expect(undone.deck.slides.map((s) => s.id)).toEqual(['mine']);
    // Still undone: nothing more happens.
    expect(followTemplateLand(undone.deck, undone.land, tab()).deck).toBe(undone.deck);
    const redone = followTemplateLand(undone.deck, undone.land, tab('a', 'b'));
    expect(redone.deck.slides.map((s) => s.id)).toEqual(['s1', 'mine', 's2']);
    expect(redone.land.parked).toEqual([]);
  });

  it('keeps a seeded slide the person filled with their own work, and never touches their slides', () => {
    const seen = followTemplateLand(
      deck,
      newTemplateLand('t', ['a', 'b'], seeded),
      tab('a', 'b'),
    ).land;
    const grown: Deck = { slides: [slide('s1', ['a', 'theirs']), mine, seeded[1]!] };
    const undone = followTemplateLand(grown, seen, tab('theirs'));
    expect(undone.deck.slides.map((s) => s.id)).toEqual(['s1', 'mine']);
  });

  it('skips a parked slide the deck already holds again, and a tab that is gone', () => {
    const seen = followTemplateLand(
      deck,
      newTemplateLand('t', ['a', 'b'], seeded),
      tab('a', 'b'),
    ).land;
    const undone = followTemplateLand(deck, seen, tab());
    const back: Deck = { slides: [seeded[0]!, mine] };
    expect(followTemplateLand(back, undone.land, tab('a')).deck.slides.map((s) => s.id)).toEqual([
      's1',
      'mine',
      's2',
    ]);
    expect(followTemplateLand(deck, seen, undefined).deck).toBe(deck);
  });

  it('changes nothing when no seeded slide is left to park', () => {
    const seen = followTemplateLand(deck, newTemplateLand('t', ['a'], seeded), tab('a')).land;
    const without: Deck = { slides: [mine] };
    const undone = followTemplateLand(without, seen, tab());
    expect(undone.deck).toBe(without);
    expect(undone.land).toBe(seen);
  });
});
