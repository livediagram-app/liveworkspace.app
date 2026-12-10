import { describe, expect, it } from 'vitest';
import { AI_DRAW_TITLE_MAX } from '@livediagram/api-schema';
import type { Element, ElementOp } from '@livediagram/document';
import { drawingTitle, prominentLabel } from './title';

// A create's title (docs/specs/024-agents/ai-drawing.md "Naming"; blueprint AD9): the answer's, else the graph's, else
// the largest added box's label.

const add = (id: string, label: string | undefined, width: number, height: number): ElementOp => ({
  kind: 'add',
  at: 0,
  element: { id, type: 'shape', shape: 'square', x: 0, y: 0, width, height, label } as Element,
});
const arrow: ElementOp = {
  kind: 'add',
  at: 0,
  element: {
    id: 'ab',
    type: 'arrow',
    label: 'A very long arrow label',
    from: { kind: 'free', x: 0, y: 0 },
    to: { kind: 'free', x: 900, y: 900 },
  } as unknown as Element,
};

describe('prominentLabel', () => {
  it('names the largest added box with words, the first of equal ones, never an arrow or a removal', () => {
    const ops: ElementOp[] = [
      arrow,
      add('a', 'Start', 100, 50),
      add('big', '', 900, 900),
      add('b', 'Online shop', 300, 200),
      add('c', 'Same size', 300, 200),
      { kind: 'remove', id: 'gone' } as ElementOp,
    ];
    expect(prominentLabel(ops)).toBe('Online shop');
    expect(prominentLabel([arrow])).toBe('');
  });
});

describe('drawingTitle', () => {
  it("prefers the answer's title, then the graph's, then the largest box's label, in Title Case", () => {
    const ops = [add('a', 'customer   checkout', 200, 100)];
    expect(drawingTitle({ title: 'login flow with errors', graph: { title: 'G' } }, ops)).toBe(
      'Login Flow with Errors',
    );
    expect(drawingTitle({ title: '  ', graph: { title: 'payment states' } }, ops)).toBe(
      'Payment States',
    );
    expect(drawingTitle({ graph: {} }, ops)).toBe('Customer Checkout');
  });

  it('cuts a long title on a word within the cap, and gives none when nothing has words', () => {
    const long = drawingTitle({ title: 'word '.repeat(20), graph: {} }, []);
    expect(long!.length).toBeLessThanOrEqual(AI_DRAW_TITLE_MAX);
    expect(long).toMatch(/Word$/);
    const unbroken = drawingTitle({ title: 'x'.repeat(100), graph: {} }, []);
    expect(unbroken).toHaveLength(AI_DRAW_TITLE_MAX);
    expect(drawingTitle({ graph: {} }, [arrow])).toBeUndefined();
  });
});
