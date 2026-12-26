import { describe, expect, it } from 'vitest';
import {
  applyMindMoves,
  createShape,
  planMindGrowth,
  type Element,
  type MindFlow,
  type ShapeElement,
} from '@livediagram/document';
import {
  MIND_GHOST_CHIP_PX,
  MIND_GHOST_TOUCH_PX,
  isMindCentre,
  mindLabelBox,
  mindGhostExtent,
  mindGhostSides,
  mindGhostSlots,
  mindGhostsShown,
  placeMindGhosts,
  type MindGhost,
} from './mind-ghosts';

// docs/specs/009-elements/mind-node.md "Ghost child and sibling": a ghost sits exactly where Tab or Enter
// would put its node, the centre has no sibling, a held slot becomes a chip that covers no neighbour, and only
// someone who may grow the map, on an unlocked node, sees them.

const node = (id: string, extra: Partial<ShapeElement> = {}): ShapeElement => ({
  ...createShape('mind-node', 0, 0),
  id,
  label: id,
  ...extra,
});

let n = 0;
// Grow as the keyboard does: the planner's node, its connector and its moves, in one go.
function grow(elements: Element[], from: string, kind: 'child' | 'sibling') {
  n += 1;
  const ids = { node: `n${n}`, arrow: `a${n}` };
  const plan = planMindGrowth(elements, from, kind, ids)!;
  const next = [
    ...applyMindMoves(elements, plan.moves, plan.reanchored),
    { ...plan.node, label: ids.node },
    ...(plan.arrow ? [plan.arrow] : []),
  ];
  return { elements: next, id: ids.node };
}

const byId = (els: Element[], id: string) => els.find((e) => e.id === id) as ShapeElement;

const overlaps = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

// A root with `count` children grown from the keyboard (a tidy map), in `flow`.
function mapOf(count: number, flow?: MindFlow) {
  let els: Element[] = [node('root', flow ? { mindFlow: flow } : {})];
  const kids: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const g = grow(els, 'root', 'child');
    els = g.elements;
    kids.push(g.id);
  }
  return { els, kids };
}

const place = (els: Element[], id: string, zoom = 1, hitPx = 0) =>
  placeMindGhosts(mindGhostSlots(els, id)!, zoom, hitPx);

describe('mindGhostSlots', () => {
  it('gives the central node only a ghost child, where Tab puts it, to its right', () => {
    const els: Element[] = [node('root')];
    const slots = mindGhostSlots(els, 'root')!;
    expect(slots.slots.map((s) => s.kind)).toEqual(['child']);
    const child = slots.slots[0]!;
    const grown = byId(grow(els, 'root', 'child').elements, `n${n}`);
    expect(child.rect).toEqual({
      x: grown.x,
      y: grown.y,
      width: grown.width,
      height: grown.height,
    });
    expect(child.side).toBe('right');
    // Its connector leaves the root's east face.
    expect(child.connector.startsWith(`M ${250} ${40}`)).toBe(true);
  });

  it('counts a node whose parent is gone as a centre', () => {
    const orphan = node('orphan', { mindParentId: 'gone' });
    expect(isMindCentre([orphan], orphan)).toBe(true);
    expect(mindGhostSlots([orphan], 'orphan')!.slots.map((s) => s.kind)).toEqual(['child']);
  });

  it('gives a branch a ghost child and a ghost sibling, each where its key would put it', () => {
    const { els, kids } = mapOf(2);
    const last = kids[1]!;
    const slots = mindGhostSlots(els, last)!;
    expect(slots.slots.map((s) => s.kind)).toEqual(['child', 'sibling']);
    // Relative to the node as drawn now, the ghost sits where the growth leaves its node relative to it.
    for (const slot of slots.slots) {
      const g = grow(els, last, slot.kind);
      const from = byId(g.elements, last);
      const made = byId(g.elements, g.id);
      const at = byId(els, last);
      expect(slot.rect.x - at.x).toBeCloseTo(made.x - from.x);
      expect(slot.rect.y - at.y).toBeCloseTo(made.y - from.y);
    }
    const sibling = slots.slots.find((s) => s.kind === 'sibling')!;
    expect(sibling.side).toBe('below');
    expect(slots.slots.find((s) => s.kind === 'child')!.side).toBe('right');
  });

  it('is null for anything but a mind node', () => {
    const square = { ...createShape('square', 0, 0), id: 'sq' } as Element;
    expect(mindGhostSlots([square], 'sq')).toBeNull();
    expect(mindGhostSlots([], 'missing')).toBeNull();
  });

  it('follows the flow: leftward, downward, upward and bubble', () => {
    const side = (flow: MindFlow) => mindGhostSlots([node('root', { mindFlow: flow })], 'root')!;
    expect(side('leftward').slots[0]!.side).toBe('left');
    expect(side('downward').slots[0]!.side).toBe('below');
    expect(side('upward').slots[0]!.side).toBe('above');
    expect(side('downward').slots[0]!.connector).toContain(' C ');
    // A bubble map's spoke is straight.
    expect(side('bubble').slots[0]!.connector).toMatch(/^M [\d.-]+ [\d.-]+ L /);
  });

  it("puts a balanced map's left branch ghosts on the left", () => {
    const { els, kids } = mapOf(2, 'balanced');
    const left = kids.find((k) => byId(els, k).x < byId(els, 'root').x)!;
    const child = mindGhostSlots(els, left)!.slots.find((s) => s.kind === 'child')!;
    expect(child.side).toBe('left');
    expect(child.rect.x).toBeLessThan(byId(els, left).x);
  });

  it('is round where its level is round', () => {
    let els: Element[] = [node('root')];
    const g = grow(els, 'root', 'child');
    els = g.elements.map((e) => (e.id === g.id ? { ...e, borderRadius: 'full' } : e)) as Element[];
    const sibling = mindGhostSlots(els, g.id)!.slots.find((s) => s.kind === 'sibling')!;
    expect(sibling.round).toBe(true);
    expect(mindGhostSlots(els, 'root')!.slots[0]!.round).toBe(true);
  });

  it('leaves out arrows, the node itself and a frame it sits in as obstacles', () => {
    const frame = {
      ...createShape('square', -500, -500),
      id: 'frame',
      width: 3000,
      height: 3000,
    } as Element;
    const far = { ...createShape('square', 9000, 9000), id: 'far' } as Element;
    const near = { ...createShape('square', 0, 300), id: 'near' } as Element;
    const els: Element[] = [frame, node('root'), far, near];
    const slots = mindGhostSlots(els, 'root')!;
    expect(slots.obstacles).toHaveLength(1);
  });
});

describe('placeMindGhosts', () => {
  it('draws a clear slot whole, with its connector', () => {
    const [child] = place([node('root')], 'root');
    expect(child!.form).toBe('node');
  });

  it('turns a slot a neighbour holds into a chip on the node edge, over no neighbour', () => {
    const { els, kids } = mapOf(3);
    const middle = kids[1]!;
    const ghosts = place(els, middle);
    const sibling = ghosts.find((g) => g.kind === 'sibling')!;
    expect(sibling.form).toBe('chip');
    expect(sibling.round).toBe(true);
    expect(sibling.rect.width).toBeCloseTo(MIND_GHOST_CHIP_PX);
    for (const other of [kids[0]!, kids[2]!, 'root'])
      expect(overlaps(sibling.rect, byId(els, other))).toBe(false);
  });

  it('tries outside the edge, then across it, then just inside it', () => {
    const nodeRect = { x: 0, y: 0, width: 250, height: 80 };
    const slot = {
      kind: 'sibling' as const,
      side: 'below' as const,
      rect: { x: 0, y: 98, width: 250, height: 80 },
      round: false,
      connector: '',
    };
    const at = (obstacles: { x: number; y: number; width: number; height: number }[]) =>
      placeMindGhosts(
        { nodeId: 'a', node: nodeRect, slots: [slot], obstacles, label: null },
        1,
      )[0]!;
    // Held slot, room under the edge: just outside it, centred.
    const outside = at([{ x: 0, y: 140, width: 250, height: 80 }]);
    expect(outside.form).toBe('chip');
    expect(outside.rect.y).toBeGreaterThan(80);
    expect(outside.rect.x + outside.rect.width / 2).toBeCloseTo(125);
    // A neighbour 20px under the edge: across it, off its middle grip.
    const across = at([{ x: 0, y: 100, width: 250, height: 80 }]);
    expect(across.rect.y + across.rect.height / 2).toBeCloseTo(80);
    expect(across.rect.x + across.rect.width / 2).toBeCloseTo(125 - MIND_GHOST_CHIP_PX);
    // A neighbour flush on the edge: just inside the node.
    const inside = at([{ x: -100, y: 80, width: 500, height: 100 }]);
    expect(inside.rect.y + inside.rect.height).toBeLessThan(80);
    // Nowhere clear: still inside, never over the neighbour's middle.
    const nowhere = at([{ x: -100, y: -100, width: 500, height: 400 }]);
    expect(nowhere.rect).toEqual(inside.rect);
  });

  it('puts a chip on the left or top edge for a ghost growing that way', () => {
    const nodeRect = { x: 0, y: 0, width: 250, height: 80 };
    const chipOn = (side: 'left' | 'above') => {
      const held =
        side === 'left'
          ? { x: -300, y: 0, width: 250, height: 80 }
          : { x: 0, y: -200, width: 250, height: 80 };
      const slot = { kind: 'child' as const, side, rect: held, round: false, connector: '' };
      return placeMindGhosts(
        { nodeId: 'a', node: nodeRect, slots: [slot], obstacles: [held], label: null },
        1,
      )[0]!;
    };
    const left = chipOn('left');
    expect(left.form).toBe('chip');
    expect(left.rect.x + left.rect.width).toBeLessThanOrEqual(0);
    const above = chipOn('above');
    expect(above.rect.y + above.rect.height).toBeLessThanOrEqual(0);
  });

  it("never lays a chip over the node's own short, centred label", () => {
    // Idea 2 on a phone: the gap to Idea 3 is too small for the edge spots, so the chip goes inside,
    // into a corner, clear of the label.
    const { els, kids } = mapOf(3);
    const labelled = els.map<Element>((e) =>
      e.type === 'shape' && kids.includes(e.id)
        ? { ...e, label: `Idea ${kids.indexOf(e.id) + 1}` }
        : e,
    );
    const middle = byId(labelled, kids[1]!);
    const box = mindLabelBox(middle)!;
    // From a phone's fitted view (about half size) in: a chip no taller than the node fits a corner.
    for (const zoom of [0.5, 0.75, 1, 2]) {
      const sibling = place(labelled, middle.id, zoom, MIND_GHOST_TOUCH_PX).find(
        (g) => g.kind === 'sibling',
      )!;
      expect(sibling.form).toBe('chip');
      expect(overlaps(sibling.rect, box)).toBe(false);
    }
  });

  it('estimates a label box centred in the node, wrapping a long line, and none for no text', () => {
    const short = mindLabelBox(node('a', { label: 'Idea 2' }))!;
    expect(short.x + short.width / 2).toBeCloseTo(125);
    expect(short.y + short.height / 2).toBeCloseTo(40);
    expect(short.width).toBeLessThan(120);
    const long = mindLabelBox(node('b', { label: 'x'.repeat(80) }))!;
    expect(long.width).toBeLessThan(250);
    expect(long.height).toBeGreaterThan(short.height);
    expect(mindLabelBox(node('c', { label: '  ' }))).toBeNull();
  });

  it('pads the hit box to a finger on touch, and a pad that reaches a neighbour makes a chip', () => {
    // A lone root with a box placed just past where its child lands: clear by sight at 10%, not by finger.
    const root = node('root');
    const slot = mindGhostSlots([root], 'root')!.slots[0]!;
    const blocker = {
      ...createShape('square', slot.rect.x, slot.rect.y + slot.rect.height + 60),
      id: 'blk',
    } as Element;
    expect(place([root, blocker], 'root', 0.1, 0)[0]!.form).toBe('node');
    expect(place([root, blocker], 'root', 0.1, MIND_GHOST_TOUCH_PX)[0]!.form).toBe('chip');
  });

  it('never lays one ghost over the other', () => {
    const { els, kids } = mapOf(3);
    const [a, b] = place(els, kids[1]!, 0.4);
    expect(overlaps(a!.rect, b!.rect)).toBe(false);
  });

  it('reads a zero zoom as 100%', () => {
    expect(place([node('root')], 'root', 0)[0]!.form).toBe('node');
  });
});

describe('mindGhostSides and mindGhostExtent', () => {
  const ghost = (rect: MindGhost['rect'], side: MindGhost['side']): MindGhost => ({
    kind: 'sibling',
    side,
    rect,
    round: false,
    connector: '',
    form: 'node',
  });

  it('names the sides the ghosts grow toward', () => {
    const sides = mindGhostSides([
      ghost({ x: 0, y: 0, width: 1, height: 1 }, 'right'),
      ghost({ x: 0, y: 0, width: 1, height: 1 }, 'below'),
    ]);
    expect([...sides].sort()).toEqual(['below', 'right']);
  });

  it('grows the toolbar anchor over a ghost under the node, not one beside it', () => {
    const bounds = { x: 0, y: 0, width: 250, height: 80 };
    expect(
      mindGhostExtent(bounds, [ghost({ x: 314, y: 0, width: 250, height: 80 }, 'right')]),
    ).toBe(bounds);
    expect(
      mindGhostExtent(bounds, [ghost({ x: 0, y: 98, width: 250, height: 80 }, 'below')]),
    ).toEqual({ x: 0, y: 0, width: 250, height: 178 });
    expect(
      mindGhostExtent(bounds, [ghost({ x: 0, y: -98, width: 250, height: 80 }, 'above')]),
    ).toEqual({ x: 0, y: -98, width: 250, height: 178 });
  });
});

describe('mindGhostsShown', () => {
  const mind = node('m');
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
    canGrow: () => true,
  };

  it('shows for an Editor on one unlocked mind node', () => {
    expect(mindGhostsShown(base)).toBe(true);
  });

  it('shows for a Participant, who grows maps, and never for a Viewer', () => {
    expect(mindGhostsShown({ ...base, readOnly: true, participant: true })).toBe(true);
    expect(mindGhostsShown({ ...base, readOnly: true })).toBe(false);
  });

  it('hides on a locked node, a locked or hidden layer and a locked tab', () => {
    expect(mindGhostsShown({ ...base, selected: { ...mind, locked: true } })).toBe(false);
    expect(mindGhostsShown({ ...base, inert: true })).toBe(false);
    expect(mindGhostsShown({ ...base, tabLocked: true })).toBe(false);
  });

  it('hides while the session may not grow, during a gesture, and with other chrome in charge', () => {
    expect(mindGhostsShown({ ...base, canGrow: () => false })).toBe(false);
    expect(mindGhostsShown({ ...base, moving: true })).toBe(false);
    expect(mindGhostsShown({ ...base, multiSelectedCount: 2 })).toBe(false);
    expect(mindGhostsShown({ ...base, elementMenuOpen: true })).toBe(false);
    expect(mindGhostsShown({ ...base, isPaintMode: true })).toBe(false);
    expect(mindGhostsShown({ ...base, esBoard: true })).toBe(false);
  });

  it('is the mind node alone: no ghosts on any other element or with nothing selected', () => {
    const step = { ...createShape('square', 0, 0), id: 'sq' } as Element;
    expect(mindGhostsShown({ ...base, selected: step })).toBe(false);
    expect(mindGhostsShown({ ...base, selected: null })).toBe(false);
  });
});
