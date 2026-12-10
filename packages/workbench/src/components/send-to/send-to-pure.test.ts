// Send To's rules (liveworkspace/docs/specs/004-index/send-to.md "When a tile is out of reach", "What is sent to the
// AI"): each tile's reason in the spec's order, and the selection's outline: frames as parents, arrows as connections,
// reading order, the cap, and its cost on a long input.
import { DOCUMENT_SEND_WORDS_MAX } from '@liveworkspace/index-client';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { afterEach, describe, expect, it } from 'vitest';
import { canSendToHere, onSendTo, openSendTo, type SendToAsk } from './send-to-entry';
import { SEND_TO_WHY, sendToTiles, sendToWhy, type SendToState } from './send-to-tiles';
import { elementsSelection, outlineHasWords, selectionOutline } from './selection-outline';

const READY: SendToState = {
  app: 'livedesign',
  signedIn: true,
  offline: false,
  planWords: true,
  knowledge: true,
  draftWords: true,
};

describe('the tiles', () => {
  it('offers every destination when nothing stands in the way', () => {
    const tiles = sendToTiles(READY);
    expect(tiles.map((t) => [t.id, t.name, t.available])).toEqual([
      ['plan', 'Plan', true],
      ['knowledge', 'Knowledge Base', true],
      ['slides', 'Slide Deck', true],
      ['infographic', 'Infographic', true],
    ]);
    expect(tiles[2]!.line).toBe('AI drafts a new deck from these');
  });

  it('says why, Offline first, then signed out, then each tile its own', () => {
    for (const id of ['plan', 'knowledge', 'slides', 'infographic'] as const) {
      expect(sendToWhy(id, { ...READY, offline: true, signedIn: false })).toBe(SEND_TO_WHY.offline);
      expect(sendToWhy(id, { ...READY, signedIn: false, planWords: false })).toBe(
        SEND_TO_WHY.signedOut,
      );
    }
    const bare = { ...READY, planWords: false, knowledge: false, draftWords: false };
    expect(sendToTiles(bare).map((t) => [t.available, t.line])).toEqual([
      [false, 'Nothing selected has words to make a card from.'],
      [false, 'Not offered in livedesign yet.'],
      [false, 'Nothing selected has words for AI to draft from.'],
      [false, 'Nothing selected has words for AI to draft from.'],
    ]);
  });
});

describe('the entry', () => {
  let stop = () => {};
  afterEach(() => stop());

  it('reaches the host only while one is up, and never with nothing selected', () => {
    const heard: SendToAsk[] = [];
    expect(canSendToHere()).toBe(false);
    openSendTo({ elements: [{ id: 'a', type: 'shape' }] });
    stop = onSendTo((ask) => heard.push(ask));
    expect(canSendToHere()).toBe(true);
    openSendTo({ elements: [] });
    openSendTo({ elements: [{ id: 'a', type: 'shape' }] });
    expect(heard).toHaveLength(1);
    stop();
    expect(canSendToHere()).toBe(false);
  });
});

describe('the outline', () => {
  it('nests a frame’s items under it and lists the arrows between items', () => {
    const outline = selectionOutline(
      {
        items: [
          { id: 'f', kind: 'frame', label: 'Onboarding' },
          { id: 'a', kind: 'rectangle', label: 'Offer\nsigned', note: 'HR  sends it', in: 'f' },
          { id: 'b', kind: 'rectangle', label: 'Laptop', in: 'f' },
          { id: 'blank', kind: 'frame', label: '' },
          { id: 'c', kind: 'sticky', label: 'Day one', in: 'blank' },
          { id: 'loop', kind: 'frame', label: 'Self', in: 'loop' },
          { id: 'orphan', kind: 'sticky', label: 'Free', in: 'gone' },
          { id: 'nothing', kind: 'arrow', label: '' },
        ],
        links: [
          { from: 'a', to: 'b', label: 'then' },
          { from: 'b', to: 'nothing' },
          { from: 'a', to: null },
          { from: 'ghost', to: 'b' },
        ],
      },
      '  Team  handbook ',
    );
    expect(outline.markdown).toBe(
      [
        '# Team handbook',
        '',
        '- Onboarding',
        '  - Offer signed — HR sends it',
        '  - Laptop',
        '- Day one',
        '- Self',
        '- Free',
        '',
        'Connections:',
        '- Offer signed — HR sends it → Laptop: then',
        '- Laptop → arrow',
      ].join('\n'),
    );
    expect(outline).toMatchObject({ items: 6, points: 4, links: 2, cut: false });
    expect(outlineHasWords(outline)).toBe(true);
  });

  it('says frames that hold each other at the top, each once', () => {
    const outline = selectionOutline(
      {
        items: [
          { id: 'a', kind: 'frame', label: 'A', in: 'b' },
          { id: 'b', kind: 'frame', label: 'B', in: 'a' },
        ],
        links: [],
      },
      'T',
    );
    expect(outline.markdown).toBe('# T\n\n- A\n  - B');
  });

  it('says a note alone, names an untitled source, and holds nothing for an empty selection', () => {
    const outline = selectionOutline(
      { items: [{ id: 'a', kind: 'shape', label: '', note: 'Only a note' }], links: [] },
      '',
    );
    expect(outline.markdown).toBe('# Untitled\n\n- Only a note');
    const empty = selectionOutline({ items: [], links: [], cut: true }, 'T');
    expect(empty).toMatchObject({ markdown: '# T', items: 0, cut: true });
    expect(outlineHasWords(empty)).toBe(false);
  });

  it('cuts at a whole line, the heading always kept', () => {
    const items = Array.from({ length: 50 }, (_, i) => ({
      id: `i${i}`,
      kind: 'sticky',
      label: `Item ${i}`,
    }));
    const outline = selectionOutline({ items, links: [] }, 'Board', 40);
    expect(outline.cut).toBe(true);
    expect(outline.markdown.length).toBeLessThanOrEqual(40);
    expect(
      outline.markdown
        .split('\n')
        .every((l) => l === '' || l.startsWith('#') || l.startsWith('- Item')),
    ).toBe(true);
    const tiny = selectionOutline({ items, links: [] }, 'A very long heading', 5);
    expect(tiny.markdown).toBe('# A v');
  });

  it('reads plain elements top to bottom, then left to right, leaving out those without words', () => {
    const selection = elementsSelection([
      { id: 'low', type: 'sticky', label: 'Low', x: 0, y: 50 },
      { id: 'right', type: 'shape', label: 'Right', x: 90, y: 0 },
      { id: 'left', type: 'text', label: 'Left', note: 'A note', x: 10, y: 0 },
      { id: 'pic', type: 'image', x: 0, y: 0 },
      { id: 'rich', type: 'text', label: { doc: [] } },
      { id: 'noted', type: 'shape', note: 'Only noted' },
      { id: 'twin', type: 'shape', label: 'Twin' },
    ]);
    expect(selection.items.map((i) => i.id)).toEqual(['noted', 'twin', 'left', 'right', 'low']);
    expect(selection.items[2]).toEqual({ id: 'left', kind: 'text', label: 'Left', note: 'A note' });
  });

  it('builds a long selection in linear time', () => {
    const items = Array.from({ length: 2_000 }, (_, i) => ({
      id: `i${i}`,
      kind: 'sticky',
      label: `${' '.repeat(40)}word ${i}${' '.repeat(40)}`,
      ...(i % 3 ? { in: `i${i - (i % 3)}` } : {}),
    }));
    const links = items.slice(1).map((item, i) => ({ from: items[i]!.id, to: item.id }));
    const ms = cpuMsOf(() => {
      const outline = selectionOutline({ items, links }, 'x'.repeat(50_000));
      expect(outline.markdown.length).toBeLessThanOrEqual(DOCUMENT_SEND_WORDS_MAX);
    });
    expect(ms).toBeLessThan(cpuBudgetMs(400));
  });
});
