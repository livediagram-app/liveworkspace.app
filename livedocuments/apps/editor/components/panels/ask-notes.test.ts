// docs/specs/013-workspace/ask-ai.md "What is read".
import { describe, expect, it } from 'vitest';
import { ASK_MAX_PASSAGE_CHARS } from '@liveworkspace/ask';
import type { Deck, Slide } from '@livedocuments/document';
import { deckNotePassages, deckNotes } from './ask-notes';

const tabs = [
  { id: 't1', name: 'Intro' },
  { id: 't2', name: 'Body' },
];
const slide = (id: string, tabId: string, extra: Partial<Slide> = {}): Slide => ({
  id,
  tabId,
  elementIds: [],
  ...extra,
});

describe('deckNotes', () => {
  it('reads every slide’s notes whole: old notes, cards, and a hidden slide’s', () => {
    const deck: Deck = {
      slides: [
        slide('a', 't1', { notes: 'Opening remarks' }),
        slide('b', 't2', {
          name: 'Results',
          noteCards: [
            { id: 'c1', text: 'First point' },
            { id: 'c2', text: '   ' },
            { id: 'c3', text: 'Second point' },
          ],
        }),
        slide('c', 't2', { hidden: true, notes: 'Backup detail' }),
      ],
    };
    expect(deckNotes(deck, tabs)).toEqual([
      { id: 'a', tabId: 't1', tabName: 'Intro', title: 'Slide 1', text: 'Opening remarks' },
      {
        id: 'b',
        tabId: 't2',
        tabName: 'Body',
        title: 'Results',
        text: 'First point\n\nSecond point',
      },
      { id: 'c', tabId: 't2', tabName: 'Body', title: 'Slide 3', text: 'Backup detail' },
    ]);
  });

  it('reads nothing from a deck without notes, or from a slide whose tab is gone', () => {
    expect(
      deckNotes({ slides: [slide('a', 't1'), slide('b', 't1', { notes: '  ' })] }, tabs),
    ).toEqual([]);
    expect(deckNotes({ slides: [slide('a', 'gone', { notes: 'Lost' })] }, tabs)).toEqual([]);
    expect(deckNotes({ slides: [] }, tabs)).toEqual([]);
  });
});

describe('deckNotePassages', () => {
  it('trims an imported deck’s long notes evenly within the input budget', () => {
    const slides = Array.from({ length: 40 }, (_, i) =>
      slide(`s${i}`, 't1', { notes: `page ${i} `.repeat(500) }),
    );
    const out = deckNotePassages({ slides }, tabs, []);
    expect(out).toHaveLength(40);
    expect(out.reduce((n, p) => n + p.text.length, 0)).toBeLessThanOrEqual(ASK_MAX_PASSAGE_CHARS);
    const sizes = out.map((p) => p.text.length);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
  });
});
