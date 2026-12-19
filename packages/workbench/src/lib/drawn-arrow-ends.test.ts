import { describe, expect, it } from 'vitest';
import type { ArrowElement, Element, ShapeElement } from '@liveworkspace/element-model/element';
import { drawnArrowEnd, drawnArrowEnds, pageJoins } from './drawn-arrow-ends';

// livediagram docs/specs/008-canvas/canvas-and-palette.md "Adding an arrow": a drawn arrow's ends land on what
// they were drawn onto, in every editor with the Arrow tool.

const box = (id: string, x: number, y: number): ShapeElement => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y,
  width: 100,
  height: 100,
  textSize: 'md',
});
const a = box('a', 0, 0);
const b = box('b', 300, 0);
const line: ArrowElement = {
  id: 'line',
  type: 'arrow',
  from: { kind: 'free', x: 0, y: 400 },
  to: { kind: 'free', x: 400, y: 400 },
};
const board: Element[] = [a, b, line];
const diagram = { pinToShapes: true };

describe('drawnArrowEnds', () => {
  it('connects a drag from one shape to another to both', () => {
    const { from, to } = drawnArrowEnds({ x: 40, y: 60 }, { x: 360, y: 40 }, board, diagram);
    expect(from).toMatchObject({ kind: 'pinned', elementId: 'a' });
    expect(to).toMatchObject({ kind: 'pinned', elementId: 'b' });
  });

  it('pins a shape drop to the anchor facing the other end', () => {
    const { from, to } = drawnArrowEnds({ x: 40, y: 60 }, { x: 360, y: 40 }, board, diagram);
    expect(from).toEqual({ kind: 'pinned', elementId: 'a', anchor: 'e' });
    expect(to).toEqual({ kind: 'pinned', elementId: 'b', anchor: 'w' });
  });

  it('leaves the end free exactly where it was released on empty canvas', () => {
    const { from, to } = drawnArrowEnds({ x: 40, y: 60 }, { x: 213, y: 287 }, board, diagram);
    expect(from).toMatchObject({ kind: 'pinned', elementId: 'a' });
    expect(to).toEqual({ kind: 'free', x: 213, y: 287 });
  });

  it('pins the end of a drag from empty canvas onto a shape', () => {
    const { from, to } = drawnArrowEnds({ x: 213, y: 287 }, { x: 360, y: 40 }, board, diagram);
    expect(from).toEqual({ kind: 'free', x: 213, y: 287 });
    expect(to).toMatchObject({ kind: 'pinned', elementId: 'b' });
  });

  it('snaps an end within reach of an anchor onto it', () => {
    // 10 px left of b's west edge midpoint.
    const { to } = drawnArrowEnds({ x: 213, y: 287 }, { x: 290, y: 50 }, board, diagram);
    expect(to).toEqual({ kind: 'pinned', elementId: 'b', anchor: 'w' });
  });

  it('never pins the end back onto the shape it leaves', () => {
    const { from, to } = drawnArrowEnds({ x: 20, y: 50 }, { x: 70, y: 50 }, [a], diagram);
    expect(from).toMatchObject({ kind: 'pinned', elementId: 'a' });
    expect(to).toEqual({ kind: 'free', x: 70, y: 50 });
  });

  it('lands an end on another arrow drawn onto its line', () => {
    const { to } = drawnArrowEnds({ x: 213, y: 287 }, { x: 200, y: 404 }, board, diagram);
    expect(to).toMatchObject({ kind: 'on-arrow', arrowId: 'line' });
  });

  it('keeps a whiteboard line free over shapes, still joining arrows', () => {
    const ink = { pinToShapes: false };
    expect(drawnArrowEnds({ x: 40, y: 60 }, { x: 360, y: 40 }, board, ink)).toEqual({
      from: { kind: 'free', x: 40, y: 60 },
      to: { kind: 'free', x: 360, y: 40 },
    });
    expect(drawnArrowEnds({ x: 40, y: 60 }, { x: 200, y: 404 }, board, ink).to).toMatchObject({
      kind: 'on-arrow',
    });
  });

  it('leaves the end free where the board refuses the join (another page)', () => {
    const joins = (_from: unknown, id: string) => id !== 'b' && id !== 'line';
    const opts = { pinToShapes: true, joins };
    expect(drawnArrowEnds({ x: 40, y: 60 }, { x: 360, y: 40 }, board, opts).to).toEqual({
      kind: 'free',
      x: 360,
      y: 40,
    });
    expect(drawnArrowEnds({ x: 40, y: 60 }, { x: 290, y: 50 }, board, opts).to).toEqual({
      kind: 'free',
      x: 290,
      y: 50,
    });
    expect(drawnArrowEnds({ x: 40, y: 60 }, { x: 200, y: 404 }, board, opts).to).toEqual({
      kind: 'free',
      x: 200,
      y: 404,
    });
  });
});

describe('drawnArrowEnd', () => {
  it('is free on an empty board', () => {
    expect(drawnArrowEnd({ x: 5, y: 6 }, [], { x: 0, y: 0 }, null, true)).toEqual({
      kind: 'free',
      x: 5,
      y: 6,
    });
  });
});

describe('pageJoins', () => {
  const pages = [
    { id: 'p1', rect: { x: -50, y: -50, width: 250, height: 600 } },
    { id: 'p2', rect: { x: 250, y: -50, width: 250, height: 600 } },
  ];

  it('joins nothing on another page than the start', () => {
    const joins = pageJoins(pages, board);
    const opts = { pinToShapes: true, joins };
    expect(drawnArrowEnds({ x: 40, y: 60 }, { x: 360, y: 40 }, board, opts).to).toEqual({
      kind: 'free',
      x: 360,
      y: 40,
    });
    const same = drawnArrowEnds({ x: 150, y: 300 }, { x: 40, y: 60 }, board, opts);
    expect(same.to).toMatchObject({ kind: 'pinned', elementId: 'a' });
  });

  it('lets everything join without two pages', () => {
    expect(pageJoins(null, board)).toBeUndefined();
    expect(pageJoins([pages[0]!], board)).toBeUndefined();
  });
});
