import { describe, expect, it } from 'vitest';
import {
  boxCentre,
  boxHoldsPoint,
  contentOrigin,
  containerContents,
  deriveContainers,
  holdsAsContainer,
  isContainer,
  smallestHolder,
  takesContainerSwitch,
  withContainer,
  withHeldContents,
  containersFirst,
  containersByArea,
  holderAmong,
} from './containment';
import { createPinnedArrow, createShape } from './testing/elements';
import type { Element, ShapeElement } from './element';

function box(
  kind: Parameters<typeof createShape>[0],
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  return { ...createShape(kind, x, y), id, width: w, height: h } satisfies ShapeElement;
}

function mind(id: string, parent?: string): ShapeElement {
  return { ...box('mind-node', id, 0, 0, 100, 40), ...(parent ? { mindParentId: parent } : {}) };
}

describe('boxCentre and boxHoldsPoint', () => {
  it('finds the centre and holds points on the edges', () => {
    const b = { x: 10, y: 20, width: 100, height: 40 };
    expect(boxCentre(b)).toEqual({ x: 60, y: 40 });
    expect(boxHoldsPoint(b, { x: 10, y: 20 })).toBe(true);
    expect(boxHoldsPoint(b, { x: 110, y: 60 })).toBe(true);
    expect(boxHoldsPoint(b, { x: 110.5, y: 60 })).toBe(false);
    expect(boxHoldsPoint(b, { x: 50, y: 19 })).toBe(false);
  });
});

describe('smallestHolder', () => {
  it('picks the smallest box holding the point, the earlier on a tie (E4)', () => {
    const big = { x: 0, y: 0, width: 100, height: 100 };
    const small = { x: 0, y: 0, width: 50, height: 50 };
    const twin = { x: 10, y: 10, width: 50, height: 50 };
    expect(smallestHolder({ x: 20, y: 20 }, [big, small, twin])).toBe(small);
    expect(smallestHolder({ x: 20, y: 20 }, [big, twin, small])).toBe(twin);
    expect(smallestHolder({ x: 200, y: 20 }, [big, small])).toBeNull();
  });
});

describe('deriveContainers (R11)', () => {
  it('nests an element under the smallest frame or lane holding its centre', () => {
    const outer = box('frame', 'outer', 0, 0, 1000, 1000);
    const lane = box('lane', 'lane', 0, 0, 500, 200);
    const node = box('square', 'node', 10, 10, 100, 50);
    const loose = box('square', 'loose', 2000, 0, 100, 50);
    const map = deriveContainers([outer, lane, node, loose]);
    expect(map.get('node')).toBe('lane');
    expect(map.get('lane')).toBe('outer');
    expect(map.get('outer')).toBeNull();
    expect(map.get('loose')).toBeNull();
  });

  it('never nests an element under a container no larger than it (E5)', () => {
    const frame = box('frame', 'f', 0, 0, 100, 100);
    const huge = box('square', 'huge', -100, -100, 300, 300);
    const twin = box('frame', 'twin', 0, 0, 100, 100);
    const map = deriveContainers([frame, huge, twin]);
    expect(map.get('huge')).toBeNull();
    expect(map.get('f')).toBeNull();
    expect(map.get('twin')).toBeNull();
  });

  it('ignores ordinary shapes as containers', () => {
    const square = box('square', 'sq', 0, 0, 500, 500);
    const node = box('square', 'n', 10, 10, 10, 10);
    expect(deriveContainers([square, node]).get('n')).toBeNull();
  });

  it('goes by the stored box of a rotated element (E6)', () => {
    const frame = box('frame', 'f', 0, 0, 100, 100);
    const node = { ...box('square', 'n', 40, 40, 20, 20), rotation: 45 };
    expect(deriveContainers([frame, node]).get('n')).toBe('f');
  });

  it('leaves arrows out', () => {
    const a = box('square', 'a', 0, 0, 10, 10);
    const arrow = { ...createPinnedArrow(a.id, 'e', a.id, 'w'), id: 'arr' };
    expect(deriveContainers([a, arrow]).has('arr')).toBe(false);
  });

  it('puts an element without geometry at the root (E13)', () => {
    const frame = box('frame', 'f', 0, 0, 100, 100);
    const odd = { id: 'odd', type: 'hologram' } as unknown as Element;
    const lopsided = { ...box('frame', 'g', 0, 0, 100, 100), width: Number.NaN };
    const map = deriveContainers([frame, odd, lopsided]);
    expect(map.get('odd')).toBeNull();
    expect(map.get('g')).toBeNull();
  });

  it('lets a mind map parent link win over geometry', () => {
    const frame = box('frame', 'f', -500, -500, 2000, 2000);
    const map = deriveContainers([
      frame,
      mind('root'),
      mind('child', 'root'),
      mind('leaf', 'child'),
    ]);
    expect(map.get('root')).toBe('f');
    expect(map.get('child')).toBe('root');
    expect(map.get('leaf')).toBe('child');
  });

  it('reads a dangling or non-mind parent as a root (E11)', () => {
    const square = box('square', 'sq', 0, 0, 10, 10);
    const map = deriveContainers([square, mind('a', 'gone'), mind('b', 'sq')]);
    expect(map.get('a')).toBeNull();
    expect(map.get('b')).toBeNull();
  });

  it('breaks a parent loop at its lowest array index (E11)', () => {
    const map = deriveContainers([
      mind('x', 'z'),
      mind('y', 'x'),
      mind('z', 'y'),
      mind('tail', 'z'),
    ]);
    expect(map.get('x')).toBeNull();
    expect(map.get('y')).toBe('x');
    expect(map.get('z')).toBe('y');
    expect(map.get('tail')).toBe('z');
  });

  it('breaks a self-parent and a loop reached from its tail', () => {
    const self = deriveContainers([mind('s', 's')]);
    expect(self.get('s')).toBeNull();
    const tailFirst = deriveContainers([mind('tail', 'b'), mind('a', 'b'), mind('b', 'a')]);
    expect(tailFirst.get('tail')).toBe('b');
    expect(tailFirst.get('a')).toBeNull();
    expect(tailFirst.get('b')).toBe('a');
  });
});

describe('contentOrigin', () => {
  it('is the rounded top-left of the boxed content', () => {
    const a = box('square', 'a', 40.4, 120.6, 10, 10);
    const b = box('square', 'b', 100, 20.2, 10, 10);
    const arrow = { ...createPinnedArrow(a.id, 'e', b.id, 'w'), id: 'arr' };
    expect(contentOrigin([a, b, arrow])).toEqual({ x: 40, y: 20 });
  });

  it('is 0,0 without boxed content', () => {
    expect(contentOrigin([])).toEqual({ x: 0, y: 0 });
  });
});

describe('isContainer', () => {
  it('is a frame or a lane', () => {
    expect(isContainer(box('frame', 'f', 0, 0, 10, 10))).toBe(true);
    expect(isContainer(box('lane', 'l', 0, 0, 10, 10))).toBe(true);
    expect(isContainer(box('square', 's', 0, 0, 10, 10))).toBe(false);
    expect(isContainer({ ...createPinnedArrow('a', 'e', 'b', 'w'), id: 'arr' })).toBe(false);
  });
});

describe('containerContents', () => {
  const frame = box('frame', 'frame', 100, 100, 200, 200);
  const inside = box('square', 'inside', 130, 130, 40, 40);
  const outside = box('square', 'outside', 480, 480, 40, 40);

  it('returns ids itself when no id is a container', () => {
    const ids = new Set(['inside']);
    expect(containerContents([frame, inside], ids)).toBe(ids);
  });

  it('carries what the container holds, not what lies outside', () => {
    expect([...containerContents([frame, inside, outside], new Set(['frame']))].sort()).toEqual([
      'frame',
      'inside',
    ]);
  });

  it('carries a box straddling the edge by its centre', () => {
    const centreIn = box('square', 'centre-in', 270, 130, 40, 40);
    const centreOut = box('square', 'centre-out', 290, 130, 40, 40);
    const out = containerContents([frame, centreIn, centreOut], new Set(['frame']));
    expect(out.has('centre-in')).toBe(true);
    expect(out.has('centre-out')).toBe(false);
  });

  it('carries a nested container with all it holds, never one that only overlaps', () => {
    const nested = box('frame', 'nested', 120, 120, 100, 100);
    const inNested = box('square', 'in-nested', 140, 140, 20, 20);
    const overlapping = box('frame', 'overlapping', 250, 250, 200, 200);
    const out = containerContents([frame, nested, inNested, overlapping], new Set(['frame']));
    expect([...out].sort()).toEqual(['frame', 'in-nested', 'nested']);
  });

  it('gives an element in overlapping containers to the smallest', () => {
    const big = box('frame', 'big', 0, 0, 400, 400);
    const small = box('lane', 'small', 100, 100, 150, 150);
    const el = box('square', 'el', 150, 150, 20, 20);
    // Dragging the smaller carries it; the bigger carries the smaller and so the element too.
    expect(containerContents([big, small, el], new Set(['small'])).has('el')).toBe(true);
    expect(containerContents([big, small, el], new Set(['big'])).has('el')).toBe(true);
    // Overlapping, not nested: the lane's centre (150,150) lies outside it, the element (170,170) in both.
    const lane = box('lane', 'lane', 100, 100, 100, 100);
    const sibling = box('frame', 'sibling', 155, 155, 300, 300);
    const shared = box('square', 'shared', 160, 160, 20, 20);
    expect(containerContents([sibling, lane, shared], new Set(['sibling'])).has('shared')).toBe(
      false,
    );
    expect(containerContents([sibling, lane, shared], new Set(['lane'])).has('shared')).toBe(true);
  });

  it('carries an arrow whose free ends all lie inside, not one reaching out or fully pinned', () => {
    const freeIn = {
      ...createPinnedArrow('x', 'e', 'y', 'w'),
      id: 'free-in',
      from: { kind: 'free' as const, x: 120, y: 120 },
      to: { kind: 'free' as const, x: 200, y: 200 },
    };
    const freeOut = { ...freeIn, id: 'free-out', to: { kind: 'free' as const, x: 480, y: 480 } };
    const halfPinned = {
      ...freeIn,
      id: 'half',
      to: { kind: 'pinned' as const, elementId: 'outside', anchor: 'n' as const },
    };
    const pinned = { ...createPinnedArrow('inside', 'e', 'outside', 'w'), id: 'pinned' };
    const out = containerContents(
      [frame, inside, outside, freeIn, freeOut, halfPinned, pinned],
      new Set(['frame']),
    );
    expect(out.has('free-in')).toBe(true);
    expect(out.has('half')).toBe(true);
    expect(out.has('free-out')).toBe(false);
    expect(out.has('pinned')).toBe(false);
  });

  it('carries a mind map child through its root in the container', () => {
    const map = deriveContainers;
    expect(map).toBeTypeOf('function');
    const root = { ...mind('root'), x: 130, y: 130, width: 40, height: 20 };
    const child = { ...mind('child', 'root'), x: 900, y: 900 };
    expect(containerContents([frame, root, child], new Set(['frame'])).has('child')).toBe(true);
  });
});

// livediagram/docs/specs/009-elements/container-shapes.md: Acts As > Container on any closed shape.
describe('container shapes', () => {
  const folder = (id: string, x: number, y: number, w: number, h: number, over = {}) =>
    ({
      ...box('icon', id, x, y, w, h),
      iconId: 'folder',
      iconMode: 'shape',
      container: true,
      ...over,
    }) as ShapeElement;

  it('takes the switch on the closed shapes and a glyph in Shape mode only', () => {
    for (const kind of ['square', 'circle', 'document', 'cloud', 'phone', 'browser'] as const)
      expect(takesContainerSwitch(createShape(kind, 0, 0))).toBe(true);
    for (const kind of ['frame', 'lane', 'boundary', 'stack', 'mind-node', 'sticker'] as const)
      expect(takesContainerSwitch(createShape(kind, 0, 0))).toBe(false);
    expect(takesContainerSwitch(folder('f', 0, 0, 10, 10))).toBe(true);
    expect(takesContainerSwitch(folder('f', 0, 0, 10, 10, { iconMode: undefined }))).toBe(false);
    expect(takesContainerSwitch({ type: 'text' })).toBe(false);
  });

  it('holds only when switched on, and a stored switch on a kind that does not take it is ignored', () => {
    expect(holdsAsContainer(box('square', 'a', 0, 0, 10, 10))).toBe(false);
    expect(holdsAsContainer({ ...box('square', 'a', 0, 0, 10, 10), container: true })).toBe(true);
    expect(holdsAsContainer({ ...box('mind-node', 'm', 0, 0, 10, 10), container: true })).toBe(
      false,
    );
    expect(isContainer({ ...box('square', 'a', 0, 0, 10, 10), container: true })).toBe(true);
    expect(isContainer(box('square', 'a', 0, 0, 10, 10))).toBe(false);
    expect(isContainer(folder('f', 0, 0, 10, 10, { iconMode: undefined }))).toBe(false);
  });

  it('switches on and off, dropping the field when off, and leaves a non-taking element alone', () => {
    const sq = box('square', 'a', 0, 0, 10, 10);
    const on = withContainer(sq, true);
    expect(on.container).toBe(true);
    expect(withContainer(on, true)).toBe(on);
    expect('container' in withContainer(on, false)).toBe(false);
    expect(withContainer(sq, false)).toBe(sq);
    const fr = box('frame', 'f', 0, 0, 10, 10);
    expect(withContainer(fr, true)).toBe(fr);
  });

  it('holds by the frame rule, nesting with frames in either order', () => {
    const outer = folder('outer', 0, 0, 400, 400);
    const frame = box('frame', 'frame', 20, 20, 200, 200);
    const inner = { ...box('square', 'inner', 40, 40, 100, 100), container: true };
    const file = box('square', 'file', 60, 60, 20, 20);
    const loose = box('square', 'loose', 300, 300, 20, 20);
    const holders = deriveContainers([outer, frame, inner, file, loose]);
    expect(holders.get('file')).toBe('inner');
    expect(holders.get('inner')).toBe('frame');
    expect(holders.get('frame')).toBe('outer');
    expect(holders.get('loose')).toBe('outer');
    expect(holders.get('outer')).toBeNull();
    // A frame inside a shape, a shape inside a frame: moving the outermost carries the whole chain.
    const moved = containerContents([outer, frame, inner, file, loose], new Set(['outer']));
    expect([...moved].sort()).toEqual(['file', 'frame', 'inner', 'loose', 'outer']);
    // Off, the shape holds nothing: what sat on it belongs to the frame or the root.
    const off = deriveContainers([{ ...outer, container: false }, frame, file]);
    expect(off.get('frame')).toBeNull();
  });

  // Owner, 2026-12-18: every container takes its contents on copy, duplicate and delete.
  it.each(['frame', 'lane', 'boundary', 'stack'] as const)(
    'takes what a %s holds for copy and delete, as a container shape does',
    (kind) => {
      const holder = box(kind, 'c', 0, 0, 200, 200);
      const inside = box('square', 'a', 50, 50, 20, 20);
      const outside = box('square', 'z', 500, 500, 20, 20);
      const els = [holder, inside, outside];
      expect([...withHeldContents(els, new Set(['c']))].sort()).toEqual(['a', 'c']);
    },
  );

  it('takes what a container shape holds, and nothing for a plain shape', () => {
    const shape = { ...box('square', 'sq', 0, 0, 200, 200), container: true };
    const plain = box('square', 'pl', 400, 0, 200, 200);
    const els = [
      shape,
      plain,
      box('square', 'a', 50, 50, 20, 20),
      box('square', 'b', 450, 50, 20, 20),
    ];
    expect([...withHeldContents(els, new Set(['sq']))].sort()).toEqual(['a', 'sq']);
    const plainOnly = new Set(['pl']);
    expect(withHeldContents(els, plainOnly)).toBe(plainOnly);
  });

  it('takes nested containers once, with their contents, whichever of them are selected', () => {
    const frame = box('frame', 'fr', 0, 0, 600, 600);
    const lane = box('lane', 'ln', 20, 20, 400, 400);
    const folder = { ...box('square', 'sq', 40, 40, 200, 200), container: true };
    const file = box('square', 'f', 60, 60, 20, 20);
    const inLane = box('square', 'l', 300, 300, 20, 20);
    const els = [frame, lane, folder, file, inLane];
    const all = ['f', 'fr', 'l', 'ln', 'sq'];
    expect([...withHeldContents(els, new Set(['fr']))].sort()).toEqual(all);
    expect([...withHeldContents(els, new Set(['fr', 'ln', 'sq']))].sort()).toEqual(all);
    expect([...withHeldContents(els, new Set(['ln']))].sort()).toEqual(['f', 'l', 'ln', 'sq']);
  });

  it('leaves a locked container with all it holds on a delete', () => {
    const frame = box('frame', 'fr', 0, 0, 200, 200);
    const els = [frame, box('square', 'a', 50, 50, 20, 20)];
    expect([...withHeldContents(els, new Set(['fr']), (el) => el.id === 'fr')]).toEqual(['fr']);
  });
});

// Owner rework, 2026-12-18: a duplicate or paste lands 24px off its original, the same size, its contents' centres in
// both; each copy must hold its own copies.
describe('equal-size containers', () => {
  const at = (kind: Parameters<typeof createShape>[0], id: string, x: number, w: number) =>
    box(kind, id, x, x, w, w);

  it.each(['frame', 'lane', 'boundary', 'stack', 'container'] as const)(
    'a %s copied over its original holds its own copies, the original its own',
    (kind) => {
      const c = (id: string, x: number) =>
        kind === 'container'
          ? { ...at('square', id, x, 200), container: true }
          : at(kind, id, x, 200);
      const original = [c('c', 0), at('square', 'a', 40, 20), at('square', 'b', 80, 20)];
      const copies = containersFirst([
        at('square', 'a2', 64, 20),
        at('square', 'b2', 104, 20),
        c('c2', 24),
      ]);
      const els = [...original, ...copies];
      const holders = deriveContainers(els);
      expect([holders.get('a'), holders.get('b')]).toEqual(['c', 'c']);
      expect([holders.get('a2'), holders.get('b2')]).toEqual(['c2', 'c2']);
      expect([...containerContents(els, new Set(['c2']))].sort()).toEqual(['a2', 'b2', 'c2']);
      expect([...withHeldContents(els, new Set(['c']))].sort()).toEqual(['a', 'b', 'c']);
    },
  );

  it('holds when the original contents came before their container too', () => {
    const els = [
      at('square', 'a', 40, 20),
      at('frame', 'f', 0, 200),
      ...containersFirst([at('square', 'a2', 64, 20), at('frame', 'f2', 24, 200)]),
    ];
    const holders = deriveContainers(els);
    expect(holders.get('a')).toBe('f');
    expect(holders.get('a2')).toBe('f2');
  });

  it('keeps nesting through a copied pair', () => {
    const els = [
      at('frame', 'outer', 0, 400),
      at('frame', 'inner', 20, 200),
      at('square', 'a', 40, 20),
      ...containersFirst([
        at('frame', 'outer2', 24, 400),
        at('frame', 'inner2', 44, 200),
        at('square', 'a2', 64, 20),
      ]),
    ];
    const holders = deriveContainers(els);
    expect([holders.get('inner'), holders.get('a')]).toEqual(['outer', 'inner']);
    expect([holders.get('inner2'), holders.get('a2')]).toEqual(['outer2', 'inner2']);
  });

  it('gives an element before two equal containers that are no copies to the earlier', () => {
    const els = [at('square', 'a', 40, 20), at('frame', 'f1', 0, 200), at('frame', 'f2', 10, 200)];
    expect(deriveContainers(els).get('a')).toBe('f1');
    const later = [
      at('frame', 'f1', 0, 200),
      at('frame', 'f2', 10, 200),
      at('square', 'a', 40, 20),
    ];
    expect(deriveContainers(later).get('a')).toBe('f2');
  });

  it('puts the containers of a batch first, the rest in order, and returns a batch with none as it is', () => {
    const batch = [at('square', 'a', 0, 20), at('frame', 'f', 0, 200), at('square', 'b', 0, 20)];
    expect(containersFirst(batch).map((el) => el.id)).toEqual(['f', 'a', 'b']);
    const plain = [at('square', 'a', 0, 20)];
    expect(containersFirst(plain)).toBe(plain);
  });
});

describe('holderAmong (livediagram/docs/specs/008-canvas/drag-preview.md "Dropping into a container")', () => {
  const els: Element[] = [
    box('frame', 'frame', 0, 0, 1000, 1000),
    box('boundary', 'boundary', 50, 50, 600, 600),
    box('lane', 'lane', 0, 800, 1000, 150),
    { ...box('square', 'shape', 100, 100, 300, 300), container: true },
    box('stack', 'stack', 700, 50, 100, 100),
    box('square', 'plain', 120, 120, 40, 40),
    box('square', 'hugged', 700, 50, 100, 100),
  ];
  const index = new Map(els.map((el, i) => [el.id, i] as const));

  it('lists every container kind smallest first, and no plain shape', () => {
    expect(containersByArea(els).map((c) => c.id)).toEqual([
      'stack',
      'shape',
      'lane',
      'boundary',
      'frame',
    ]);
  });

  it('answers what deriveContainers answers for every element on the board', () => {
    const byArea = containersByArea(els);
    const derived = deriveContainers(els);
    els.forEach((el, i) => {
      const box = el as Element & { x: number; y: number; width: number; height: number };
      expect([el.id, holderAmong(byArea, box, i, index)?.id ?? null]).toEqual([
        el.id,
        derived.get(el.id),
      ]);
    });
  });

  it('names the holder of a box not on the board yet, a stack hugging one of its own size', () => {
    const byArea = containersByArea(els);
    const incoming = (x: number, y: number, w = 20) =>
      ({ ...box('square', 'new', x, y, w, w) }) satisfies ShapeElement;
    expect(holderAmong(byArea, incoming(800, 850), els.length, index)?.id).toBe('lane');
    expect(holderAmong(byArea, incoming(2000, 2000), els.length, index)).toBeNull();
    expect(holderAmong(byArea, incoming(700, 50, 100), els.length, index)?.id).toBe('stack');
  });
});
