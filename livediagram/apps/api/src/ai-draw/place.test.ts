import { describe, expect, it } from 'vitest';
import type { Element, Tab } from '@livediagram/document';
import { emptyFrameOf, extentOf, placeGraph, shifted, tabLineStyle } from './place';

// Placing a create (blueprint ai-drawing.md "Placing a create").

const box = (id: string, x: number, y = 0, extra: Record<string, unknown> = {}): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y,
  width: 100,
  height: 50,
  label: id,
  ...extra,
});
const arrow = (id: string, from: string, to: string, arrowStyle?: string): Element =>
  ({
    id,
    type: 'arrow',
    from: { kind: 'pinned', elementId: from, anchor: 'e' },
    to: { kind: 'pinned', elementId: to, anchor: 'w' },
    ...(arrowStyle ? { arrowStyle } : {}),
  }) as Element;
const freeArrow = (id: string): Element => ({
  id,
  type: 'arrow',
  from: { kind: 'free', x: 0, y: 0 },
  to: { kind: 'free', x: 9, y: 9 },
});
const tab = (elements: Element[], extra: Partial<Tab> = {}): Tab => ({
  id: 't',
  name: 'T',
  elements,
  ...extra,
});
const graph = {
  nodes: [
    { id: 'a', label: 'One' },
    { id: 'b', label: 'Two' },
  ],
  edges: [{ from: 'a', to: 'b' }],
};

describe('extentOf', () => {
  it('spans boxed elements only, null for none', () => {
    expect(extentOf([box('a', 10, 20), box('b', 200, 0), freeArrow('x')])).toEqual({
      x: 10,
      y: 0,
      width: 290,
      height: 70,
    });
    expect(extentOf([freeArrow('x')])).toBeNull();
  });
});

describe('tabLineStyle', () => {
  it('is the style most pinned arrows wear, straight when unset, null with none', () => {
    expect(
      tabLineStyle(
        tab([
          box('a', 0),
          box('b', 0),
          arrow('1', 'a', 'b', 'curved'),
          arrow('2', 'a', 'b', 'curved'),
          arrow('3', 'a', 'b'),
        ]),
      ),
    ).toBe('curved');
    expect(tabLineStyle(tab([arrow('3', 'a', 'b')]))).toBe('straight');
    expect(tabLineStyle(tab([freeArrow('x')]))).toBeNull();
  });
});

describe('emptyFrameOf', () => {
  const frame = box('f', 0, 0, { shape: 'frame', width: 400, height: 300 });
  it('is the one selected frame or lane holding nothing', () => {
    expect(emptyFrameOf(tab([frame]), ['f'])?.id).toBe('f');
    expect(emptyFrameOf(tab([box('l', 0, 0, { shape: 'lane' })]), ['l'])?.id).toBe('l');
  });
  it('is null for a frame holding something, a plain box, several or none selected', () => {
    expect(emptyFrameOf(tab([frame, box('in', 50, 50)]), ['f'])).toBeNull();
    expect(emptyFrameOf(tab([box('a', 0)]), ['a'])).toBeNull();
    expect(emptyFrameOf(tab([frame, box('a', 900)]), ['f', 'a'])).toBeNull();
    expect(emptyFrameOf(tab([frame]), [])).toBeNull();
    expect(emptyFrameOf(tab([frame]), ['gone'])).toBeNull();
  });
});

describe('placeGraph', () => {
  it('adds whole elements in the tab look, at the origin of the layout on an empty tab', () => {
    const placed = placeGraph(tab([], { theme: 'ocean' }), graph);
    expect(placed.created).toEqual(expect.arrayContaining(['a', 'b']));
    expect(placed.operations.every((op) => op.op === 'add')).toBe(true);
  });

  it("wears the tab's line style when the graph names none", () => {
    const existing = [box('x', 0), box('y', 200), arrow('xy', 'x', 'y', 'curved')];
    const placed = placeGraph(tab(existing), graph);
    const added = placed.operations.flatMap((op) =>
      op.op === 'add' && 'element' in op ? [op.element] : [],
    );
    expect(added.find((el) => el.type === 'arrow')).toMatchObject({ arrowStyle: 'curved' });
  });

  it('renames ids the tab holds, references following, words never', () => {
    const existing = [box('a', 0), box('a-2', 200)];
    const placed = placeGraph(tab(existing), {
      nodes: [
        { id: 'a', label: 'a' },
        { id: 'b', label: 'b' },
      ],
      edges: [{ from: 'a', to: 'b' }],
    });
    expect(placed.created).toContain('a-3');
    const added = placed.operations.flatMap((op) =>
      op.op === 'add' && 'element' in op ? [op.element] : [],
    );
    const node = added.find((el) => el.id === 'a-3')!;
    expect(node.label).toBe('a');
    const edge = added.find((el) => el.type === 'arrow') as { from: { elementId: string } };
    expect(edge.from.elementId).toBe('a-3');
  });

  it('grows a frame too small to hold the drawing, and sets nothing on one that fits', () => {
    const small = box('f', 0, 0, { shape: 'frame', width: 50, height: 50 });
    const grown = placeGraph(tab([small]), graph, { frameId: 'f' });
    expect(grown.operations[0]).toMatchObject({ op: 'set', target: 'f' });
    const big = box('f', 0, 0, { shape: 'frame', width: 4000, height: 4000 });
    expect(placeGraph(tab([big]), graph, { frameId: 'f' }).operations[0]!.op).toBe('add');
  });

  it('moves a box, and an arrow by its free ends only', () => {
    expect(shifted(box('x', 0, 0), 5, 7)).toMatchObject({ x: 5, y: 7 });
    expect(shifted(freeArrow('f'), 5, 7)).toMatchObject({
      from: { x: 5, y: 7 },
      to: { x: 14, y: 16 },
    });
    expect(shifted(arrow('p', 'a', 'b'), 5, 7)).toMatchObject({ from: { elementId: 'a' } });
  });
});
