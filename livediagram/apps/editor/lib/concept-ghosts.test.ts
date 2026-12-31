import { describe, expect, it } from 'vitest';
import {
  appendWebRow,
  canAppendWebRow,
  createShape,
  withPyramidVariant,
  type ConceptShape,
  type Element,
  type Rect,
  type ShapeElement,
} from '@livediagram/document';
import {
  chevronLayout,
  cycleLayout,
  hubLayout,
  layerStackLayout,
  onionLayout,
  pyramidLayout,
} from '@liveworkspace/element-model/concept';
import { timelineLayout } from '@liveworkspace/element-model/concept-timeline';
import { conceptGhostSlots, conceptGrowth } from './concept-ghosts';
import { GHOST_TOUCH_PX, contains, overlaps, placeGhosts } from './next-ghosts';

// docs/specs/008-canvas/next-item-ghosts.md "A concept graphic's ghosts": the row lands where its ghost was drawn, and
// the rows already there keep their size and place.

const make = (kind: ConceptShape, extra: Partial<ShapeElement> = {}): ShapeElement => ({
  ...createShape(kind, 100, 50),
  id: 'g',
  ...extra,
});
const plain = (el: ShapeElement): ShapeElement => ({
  ...el,
  conceptRows: el.conceptRows!.map((r) => ({ label: r.label })),
});
/** The graphic after its ghost is tapped. */
const tapped = (el: ShapeElement): ShapeElement => ({
  ...appendWebRow(el),
  ...conceptGrowth(el)!.box,
});
const place = (els: Element[], zoom = 1, hit = 0) =>
  placeGhosts(conceptGhostSlots(els, 'g')!, zoom, hit);
const close = (a: Rect, b: Rect, within = 0.01) => {
  for (const key of ['x', 'y', 'width', 'height'] as const)
    expect(Math.abs(a[key] - b[key])).toBeLessThan(within);
};
const boundsOf = (points: readonly { x: number; y: number }[], x: number, y: number): Rect => {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return {
    x: x + Math.min(...xs),
    y: y + Math.min(...ys),
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  };
};
const at = (r: Rect, el: ShapeElement): Rect => ({ ...r, x: r.x + el.x, y: r.y + el.y });

// Every row's place, by the layout the face draws with.
const ROWS: Partial<Record<ConceptShape, (el: ShapeElement) => Rect[]>> = {
  'layer-stack': (el) => {
    const rows = el.conceptRows!;
    const l = layerStackLayout(
      el.width,
      el.height,
      rows.length,
      rows.some((r) => !!r.note),
    );
    return l.bands.map((b) => at(b, el));
  },
  pyramid: (el) =>
    pyramidLayout(el.width, el.height, el.conceptRows!.length, 'pyramid').tiers.map((t) =>
      boundsOf(t.points, el.x, el.y),
    ),
  chevrons: (el) => {
    const rows = el.conceptRows!;
    const l = chevronLayout(
      el.width,
      el.height,
      rows.length,
      rows.some((r) => !!r.note),
    );
    return l.stages.map((s) => boundsOf(s.points, el.x, el.y));
  },
  onion: (el) => {
    const l = onionLayout(el.width, el.height, el.conceptRows!.length);
    return l.radii.map((r) =>
      at({ x: l.centre.x - r, y: l.centre.y - r, width: r * 2, height: r * 2 }, el),
    );
  },
};

describe('the row lands on its ghost', () => {
  it.each(Object.keys(ROWS) as ConceptShape[])('%s', (kind) => {
    for (const el of [make(kind), plain(make(kind))]) {
      const before = ROWS[kind]!(el);
      const after = ROWS[kind]!(tapped(el));
      expect(after).toHaveLength(before.length + 1);
      close(after.at(-1)!, conceptGrowth(el)!.rect);
      // Chevrons cut their points from a stage's width, so theirs settle by a pixel or two.
      before.forEach((r, i) => close(after[i]!, r, kind === 'chevrons' ? 3 : 0.01));
    }
  });

  it('timeline: one slot on, on the side whose turn it is, its dots where they were', () => {
    const el = make('timeline-rail');
    const n = el.conceptRows!.length;
    const dots = (e: ShapeElement) =>
      timelineLayout(e.width, e.height, e.conceptRows!.length).milestones.map((m) => m.dot.x);
    const next = tapped(el);
    expect(dots(next).slice(0, n).map(Math.round)).toEqual(dots(el).map(Math.round));
    const m = timelineLayout(next.width, next.height, n + 1).milestones[n]!;
    const { hit } = conceptGrowth(el)!;
    expect(hit!.x + hit!.width / 2).toBeCloseTo(el.x + m.dot.x);
    expect(hit!.y < el.y + m.dot.y).toBe(m.above);
  });

  it('funnel: under its neck, as tall as its bands', () => {
    const el = withPyramidVariant(make('pyramid'), 'funnel');
    const l = pyramidLayout(el.width, el.height, el.conceptRows!.length, 'funnel');
    const neck = boundsOf(l.tiers.at(-1)!.points.slice(2), el.x, el.y);
    const { rect } = conceptGrowth(el)!;
    expect(rect.width).toBeCloseTo(neck.width);
    expect(rect.x).toBeCloseTo(neck.x);
    expect(rect.y).toBeCloseTo(el.y + el.height + 4);
  });

  it.each(['cycle', 'hub'] as const)(
    '%s: in the gap after the last, clear of both sides',
    (kind) => {
      const el = make(kind);
      const n = el.conceptRows!.length;
      const l =
        kind === 'cycle' ? cycleLayout(el.width, el.height, n) : hubLayout(el.width, el.height, n);
      const items = 'discs' in l ? l.discs : l.satellites;
      const r = 'discs' in l ? l.discR : l.satR;
      const { rect, box } = conceptGrowth(el)!;
      const c = { x: rect.x + rect.width / 2 - el.x, y: rect.y + rect.height / 2 - el.y };
      for (const p of [items[0]!, items.at(-1)!])
        expect(Math.hypot(p.x - c.x, p.y - c.y)).toBeGreaterThanOrEqual(r + rect.width / 2 + 5.9);
      // The ring closes up on it: the graphic keeps its box.
      close(box, el);
    },
  );
});

describe('conceptGhostSlots', () => {
  it('offers one ghost, named for its row', () => {
    const name = (kind: ConceptShape) =>
      conceptGhostSlots([make(kind)], 'g')!.slots.map((s) => s.name);
    expect(name('layer-stack')).toEqual(['Add Layer']);
    expect(name('pyramid')).toEqual(['Add Tier']);
    expect(name('onion')).toEqual(['Add Ring']);
    expect(name('chevrons')).toEqual(['Add Stage']);
    expect(name('timeline-rail')).toEqual(['Add Milestone']);
    expect(name('cycle')).toEqual(['Add Step']);
    expect(name('hub')).toEqual(['Add Satellite']);
  });

  it('covers the last arrow of a cycle, past both its ends, and nothing of a hub', () => {
    const el = make('cycle');
    const n = el.conceptRows!.length;
    const l = cycleLayout(el.width, el.height, n);
    const { hides } = conceptGhostSlots([el], 'g')!.slots[0]!;
    const [x0, y0, , , , , , x1, y1] = hides!.d.match(/-?[\d.]+/g)!.map(Number);
    const end = l.arcs[n - 1]!.end;
    const past = Math.hypot(x1! - el.x - end.x, y1! - el.y - end.y);
    expect(past).toBeCloseTo(2, 1);
    // Both ends of the cover are the same way past: it sits about the gap's middle.
    const c = { x: el.x + l.centre.x, y: el.y + l.centre.y };
    expect(x0! + x1!).toBeLessThan(2 * c.x);
    expect(y0! + y1!).toBeLessThan(2 * c.y);
    expect(Math.hypot(x0! - c.x, y0! - c.y)).toBeCloseTo(l.ringR, 1);
    expect(conceptGhostSlots([make('hub')], 'g')!.slots[0]!.hides).toBeUndefined();
  });

  it('offers none on an inverted pyramid, a full graphic or a rotated one', () => {
    const none = (el: ShapeElement) => expect(conceptGhostSlots([el], 'g')).toBeNull();
    none(withPyramidVariant(make('pyramid'), 'inverted'));
    none(make('layer-stack', { rotation: 30 }));
    let full = make('layer-stack');
    while (canAppendWebRow(full)) full = appendWebRow(full);
    none(full);
  });

  it('becomes a chip off its own rows when a neighbour stands where it would grow', () => {
    for (const kind of ['layer-stack', 'pyramid', 'chevrons', 'timeline-rail', 'onion'] as const) {
      const el = make(kind);
      const { rect } = conceptGrowth(el)!;
      const right = kind === 'chevrons' || kind === 'timeline-rail';
      const held = {
        ...createShape('square', 0, 0),
        id: 'held',
        x: right ? el.x + el.width + 50 : rect.x,
        y: kind === 'onion' ? rect.y - 60 : right ? rect.y : el.y + el.height + 50,
        width: 400,
        height: kind === 'onion' ? 64 : 300,
      } as Element & Rect;
      const [ghost] = place([el, held]);
      expect(ghost!.form).toBe('chip');
      expect(overlaps(ghost!.rect, held, 0)).toBe(false);
      expect(contains(el, ghost!.rect)).toBe(false);
    }
  });

  it('is not put off by something standing on the graphic itself', () => {
    const el = make('onion');
    const sticker = {
      ...createShape('circle', el.x + el.width / 2, el.y + el.height / 2),
      id: 'sticker',
      width: 20,
      height: 20,
    } as Element;
    expect(place([el, sticker])[0]!.form).toBe('node');
  });

  it('is a chip outside the ring where the gap is too small for a finger', () => {
    const el = make('cycle');
    const small = place([el], 0.25, GHOST_TOUCH_PX)[0]!;
    expect(small.form).toBe('chip');
    const c = { x: el.x + el.width / 2, y: el.y + el.height / 2 };
    const p = { x: small.rect.x + small.rect.width / 2, y: small.rect.y + small.rect.height / 2 };
    expect(Math.hypot(p.x - c.x, p.y - c.y)).toBeGreaterThan(Math.min(el.width, el.height) / 2);
  });
});
