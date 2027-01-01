import type { ArticleFlow, ArticleZoneBlock } from '@liveworkspace/article/article-flow';
import { createShape, isBoxed, type Element } from '@liveworkspace/document-model';
import { describe, expect, it, vi } from 'vitest';
import { drawingsNeedingRoom, type RoomSide } from './zone-room';

const zone = (id: string, y: number, more: Partial<ArticleZoneBlock> = {}): ArticleZoneBlock => ({
  id,
  type: 'zone',
  zone: 'drawing',
  width: 300,
  height: 100,
  at: { page: 'p', x: 0, y },
  ...more,
});
const box = (id: string, y: number, x = 10): Element => ({
  ...createShape('square', x, y),
  id,
  width: 40,
  height: 20,
});
const boxes = vi.fn();
const side = (elements: readonly Element[], docs: Record<string, ArticleFlow>): RoomSide => ({
  elements,
  docs,
  boxes: () => {
    boxes();
    return (_flow, z) => (z.at ? { ...z.at, width: z.width, height: z.height } : null);
  },
});
const members = (els: readonly Element[], b: { y: number; height: number }) =>
  new Set(els.filter((e) => isBoxed(e) && e.y >= b.y && e.y <= b.y + b.height).map((e) => e.id));
const needing = (a: RoomSide, b: RoomSide) => [...drawingsNeedingRoom(a, b, members)];

describe('drawingsNeedingRoom', () => {
  const doc = (...blocks: ArticleFlow['blocks']) => ({ f: { blocks } });
  const text = { id: 'p', type: 'paragraph' as const, runs: [] };

  it('is none for typing, and measures nothing', () => {
    boxes.mockClear();
    const els = [box('a', 95)];
    expect(needing(side(els, doc(zone('z', 0))), side(els, doc(text, zone('z', 0))))).toEqual([]);
    expect(boxes).not.toHaveBeenCalled();
  });

  it('is a drawing new to the writing, or to an article new to the tab, and never an object', () => {
    const els = [box('a', 5)];
    const now = doc(zone('n', 0), zone('o', 300, { zone: 'object' }));
    expect(needing(side(els, doc(text)), side(els, now))).toEqual(['n']);
    expect(needing(side(els, {}), side(els, now))).toEqual(['n']);
  });

  it('is one whose elements reach further down or right, wherever the writing has moved it', () => {
    const was = doc(zone('y', 0), zone('z', 200));
    const before = side([box('a', 50), box('b', 250)], was);
    // Moved down with its drawing: it reaches no further.
    const moved = doc(zone('y', 0), zone('z', 260));
    expect(needing(before, side([box('a', 50), box('b', 310)], moved))).toEqual([]);
    expect(needing(before, side([box('a', 50), box('b', 290)], was))).toEqual(['z']);
    expect(needing(before, side([box('a', 50, 200), box('b', 250)], was))).toEqual(['y']);
    // Up, or taken out: less room, not more.
    expect(needing(before, side([box('a', 20)], was))).toEqual([]);
  });

  it('asks nothing of a drawing not laid out yet', () => {
    const was = doc(zone('z', 0, { at: undefined }));
    expect(needing(side([box('a', 5)], was), side([box('a', 9)], was))).toEqual([]);
  });
});
