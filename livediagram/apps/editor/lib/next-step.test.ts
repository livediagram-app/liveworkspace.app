import { describe, expect, it } from 'vitest';
import {
  createImage,
  createPinnedArrow,
  createShape,
  createSticky,
  createTable,
  createText,
  type Element,
  type ShapeElement,
} from '@livediagram/document';
import { NEXT_STEP_MIN_GAP, flowDirection, planNextStep, takesNextStep } from './next-step';

// Next Step (docs/specs/008-canvas/canvas-and-palette.md "Next Step", Work Tracker 1640).

const box = (
  id: string,
  x: number,
  y: number,
  extra: Partial<ShapeElement> = {},
): ShapeElement => ({
  ...createShape('square', x, y),
  id,
  width: 100,
  height: 50,
  ...extra,
});
const ids = { step: 'new', arrow: 'arr' };

describe('takesNextStep', () => {
  it('takes a labelled shape and a sticky note', () => {
    expect(takesNextStep(box('a', 0, 0))).toBe(true);
    expect(takesNextStep(createShape('diamond', 0, 0))).toBe(true);
    expect(takesNextStep(createSticky(0, 0))).toBe(true);
  });

  it('leaves out text, images, tables, stickers, frames, concept graphics, Sankeys and the growers', () => {
    const out: (Element | undefined | null)[] = [
      undefined,
      null,
      createText(0, 0),
      createImage(0, 0),
      createTable(0, 0),
      createShape('sticker', 0, 0),
      createShape('frame', 0, 0),
      createShape('pyramid', 0, 0),
      createShape('sankey', 0, 0),
      createShape('mind-node', 0, 0),
      createPinnedArrow('a', 'e', 'b', 'w'),
    ];
    for (const el of out) expect(takesNextStep(el), JSON.stringify(el?.type)).toBe(false);
  });
});

describe('flowDirection', () => {
  it('runs right with nothing leading in', () => {
    expect(flowDirection([box('a', 0, 0)], box('a', 0, 0))).toBe('right');
  });

  it('follows the arrow that leads in, by its larger axis', () => {
    const a = box('a', 0, 0);
    const b = box('b', 0, 200);
    const into = { ...createPinnedArrow('a', 's', 'b', 'n'), id: 'ab' };
    expect(flowDirection([a, b, into], b)).toBe('below');
    const c = box('c', -300, 210);
    const left = { ...createPinnedArrow('b', 'w', 'c', 'e'), id: 'bc' };
    expect(flowDirection([a, b, c, into, left], c)).toBe('left');
    const d = box('d', -300, -200);
    const up = { ...createPinnedArrow('c', 'n', 'd', 's'), id: 'cd' };
    expect(flowDirection([c, d, up], d)).toBe('above');
    expect(
      flowDirection(
        [d, { ...createPinnedArrow('c', 'n', 'd', 's'), id: 'x' }, box('c', -600, -200)],
        d,
      ),
    ).toBe('right');
  });

  it('ignores a free-ended arrow, a self-loop and an arrow out of the shape', () => {
    const a = box('a', 0, 0);
    const out = { ...createPinnedArrow('a', 'e', 'z', 'w'), id: 'out' };
    const self = { ...createPinnedArrow('a', 'e', 'a', 'w'), id: 'self' };
    expect(flowDirection([a, out, self], a)).toBe('right');
  });
});

describe('planNextStep', () => {
  it('copies the shape on that side with an arrow between the facing anchors', () => {
    const source = box('a', 0, 0, {
      label: 'Start',
      locked: true,
      fill: '#fee',
      layerId: 'L1',
    } as Partial<ShapeElement>);
    const { step, arrow } = planNextStep([source], source, 'right', ids);
    expect(step).toMatchObject({
      id: 'new',
      type: 'shape',
      shape: 'square',
      x: 100 + NEXT_STEP_MIN_GAP,
      y: 0,
    });
    expect(step).toMatchObject({ width: 100, height: 50, fill: '#fee', layerId: 'L1' });
    expect('label' in step).toBe(false);
    expect('locked' in step).toBe(false);
    expect(arrow).toEqual({
      id: 'arr',
      type: 'arrow',
      from: { kind: 'pinned', elementId: 'a', anchor: 'e' },
      to: { kind: 'pinned', elementId: 'new', anchor: 'w' },
    });
    const below = planNextStep([source], source, 'below', ids);
    expect(below.step).toMatchObject({ x: 0, y: 50 + NEXT_STEP_MIN_GAP });
    expect(below.arrow.from).toMatchObject({ anchor: 's' });
    expect(below.arrow.to).toMatchObject({ anchor: 'n' });
    expect(planNextStep([source], source, 'left', ids).arrow.from).toMatchObject({ anchor: 'w' });
    expect(planNextStep([source], source, 'above', ids).arrow.to).toMatchObject({ anchor: 's' });
  });

  it('keeps a chain on one rhythm and never lands on another element', () => {
    const a = box('a', 0, 0);
    const b = box('b', 100 + NEXT_STEP_MIN_GAP, 0);
    // From b, a sits one gap behind: the next step lands one gap ahead.
    expect(planNextStep([a, b], b, 'right', ids).step.x).toBe(b.x + 100 + NEXT_STEP_MIN_GAP);
    // Something already in that slot: stepped past it.
    const blocker = box('z', b.x + 100 + NEXT_STEP_MIN_GAP, 0);
    const { step } = planNextStep([a, b, blocker], b, 'right', ids);
    expect(step.x).toBeGreaterThanOrEqual(blocker.x + blocker.width);
  });
});
