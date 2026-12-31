import { describe, expect, it } from 'vitest';
import { createShape, type Element, type Rect } from '@livediagram/document';
import {
  GHOST_TOUCH_PX,
  MAX_GHOSTS,
  ghostExtent,
  ghostSides,
  ghostsShown,
  overlaps,
  placeGhosts,
  type GhostSlot,
  type GhostSlots,
  type NextGhost,
} from './next-ghosts';

// docs/specs/008-canvas/next-item-ghosts.md: where any diagram's ghost may be drawn, and who sees one.

const at = (x: number, y: number, width: number, height: number): Rect => ({ x, y, width, height });
const node = at(0, 0, 200, 80);
const slot = (key: string, rect: Rect, extra: Partial<GhostSlot> = {}): GhostSlot => ({
  key,
  action: { type: 'row' },
  name: `Add ${key}`,
  label: key,
  side: 'below',
  rect,
  outline: '',
  connector: '',
  ...extra,
});
const place = (slots: GhostSlot[], extra: Partial<GhostSlots> = {}, zoom = 1, hit = 0) =>
  placeGhosts(
    { nodeId: 'n', node, slots, obstacles: [], marks: [], label: null, mustPlace: false, ...extra },
    zoom,
    hit,
  );
const under = at(0, 170, 200, 80);

describe('placeGhosts', () => {
  it('draws a clear slot whole, and at most three of them', () => {
    expect(place([slot('a', under)])[0]!.form).toBe('node');
    const four = ['a', 'b', 'c', 'd'].map((k, i) => slot(k, at(i * 260, 170, 200, 80)));
    expect(place(four).map((g) => g.key)).toEqual(['a', 'b', 'c']);
    expect(MAX_GHOSTS).toBe(3);
  });

  it('never covers a connector or its label: the ghost becomes a chip clear of it', () => {
    const line = at(-300, 200, 600, 8);
    const [ghost] = place([slot('a', under)], { marks: [line] });
    expect(ghost!.form).toBe('chip');
    expect(overlaps(ghost!.rect, line, 0)).toBe(false);
  });

  it('drops a ghost with nowhere clear, unless its diagram keeps one in the corner', () => {
    const everywhere = [at(-900, -900, 2000, 2000)];
    expect(place([slot('a', under)], { obstacles: everywhere })).toEqual([]);
    expect(place([slot('a', under)], { obstacles: everywhere, mustPlace: true })).toHaveLength(1);
  });

  it('keeps two targets of a finger apart, whatever the zoom', () => {
    const pair = [slot('a', under), slot('b', at(256, 170, 200, 80))];
    for (const zoom of [0.1, 0.2, 0.4, 0.7, 1, 2]) {
      const ghosts = place(pair, {}, zoom, GHOST_TOUCH_PX);
      const min = GHOST_TOUCH_PX / zoom;
      const targets = ghosts.map((g) => {
        const px = Math.max(0, (min - g.rect.width) / 2);
        const py = Math.max(0, (min - g.rect.height) / 2);
        return at(g.rect.x - px, g.rect.y - py, g.rect.width + px * 2, g.rect.height + py * 2);
      });
      expect(targets.length).toBeGreaterThan(0);
      if (targets.length === 2) expect(overlaps(targets[0]!, targets[1]!, 0)).toBe(false);
    }
  });

  it('draws a ghost sized to a gap whole only while it is big enough to see and to tap', () => {
    const ring = slot('a', at(0, 170, 60, 60), { minPx: 28 });
    expect(place([ring], {}, 1)[0]!.form).toBe('node');
    expect(place([ring], {}, 0.4)[0]!.form).toBe('chip');
    expect(place([ring], {}, 0.6, GHOST_TOUCH_PX)[0]!.form).toBe('chip');
  });
});

describe('ghostSides and ghostExtent', () => {
  const ghost = (rect: NextGhost['rect'], side: NextGhost['side']): NextGhost => ({
    key: 'sibling',
    action: { type: 'mind', kind: 'sibling' },
    name: 'Add Sibling',
    label: 'Add Sibling',
    side,
    rect,
    outline: '',
    connector: '',
    form: 'node',
  });

  it('names the sides the ghosts grow toward', () => {
    const sides = ghostSides([
      ghost({ x: 0, y: 0, width: 1, height: 1 }, 'right'),
      ghost({ x: 0, y: 0, width: 1, height: 1 }, 'below'),
    ]);
    expect([...sides].sort()).toEqual(['below', 'right']);
  });

  it('grows the toolbar anchor over a ghost under the node, not one beside it', () => {
    const bounds = { x: 0, y: 0, width: 250, height: 80 };
    expect(ghostExtent(bounds, [ghost({ x: 314, y: 0, width: 250, height: 80 }, 'right')])).toBe(
      bounds,
    );
    expect(ghostExtent(bounds, [ghost({ x: 0, y: 98, width: 250, height: 80 }, 'below')])).toEqual({
      x: 0,
      y: 0,
      width: 250,
      height: 178,
    });
    expect(ghostExtent(bounds, [ghost({ x: 0, y: -98, width: 250, height: 80 }, 'above')])).toEqual(
      { x: 0, y: -98, width: 250, height: 178 },
    );
  });
});

describe('the toolbar and a ghost to the side', () => {
  it('reaches past one the toolbar would cover, wider than the item at this zoom', () => {
    const bounds = at(0, 0, 200, 72);
    const beside = { ...slot('a', at(256, 162, 200, 72)), form: 'node' as const };
    expect(ghostExtent(bounds, [beside], 2)).toBe(bounds);
    expect(ghostExtent(bounds, [beside], 0.6)).toEqual(at(0, 0, 200, 234));
  });
});

describe('ghostsShown', () => {
  const mind = { ...createShape('mind-node', 0, 0), id: 'm' };
  const base = {
    selected: mind as Element,
    multiSelectedCount: 0,
    readOnly: false,
    participant: false,
    tabLocked: false,
    isPaintMode: false,
    elementMenuOpen: false,
    esBoard: false,
    inert: false,
    moving: false,
    can: () => true,
  };

  it('shows for an Editor on one unlocked mind node', () => {
    expect(ghostsShown(base)).toBe(true);
  });

  it('shows for a Participant, who grows maps, and never for a Viewer', () => {
    expect(ghostsShown({ ...base, readOnly: true, participant: true })).toBe(true);
    expect(ghostsShown({ ...base, readOnly: true })).toBe(false);
  });

  it('hides on a locked node, a locked or hidden layer and a locked tab', () => {
    expect(ghostsShown({ ...base, selected: { ...mind, locked: true } })).toBe(false);
    expect(ghostsShown({ ...base, inert: true })).toBe(false);
    expect(ghostsShown({ ...base, tabLocked: true })).toBe(false);
  });

  it('hides while the session may not grow, during a gesture, and with other chrome in charge', () => {
    expect(ghostsShown({ ...base, can: () => false })).toBe(false);
    expect(ghostsShown({ ...base, moving: true })).toBe(false);
    expect(ghostsShown({ ...base, multiSelectedCount: 2 })).toBe(false);
    expect(ghostsShown({ ...base, elementMenuOpen: true })).toBe(false);
    expect(ghostsShown({ ...base, isPaintMode: true })).toBe(false);
    expect(ghostsShown({ ...base, esBoard: true })).toBe(false);
  });

  it('shows none with nothing selected', () => {
    expect(ghostsShown({ ...base, selected: null })).toBe(false);
  });
});
