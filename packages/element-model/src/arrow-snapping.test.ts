import { describe, expect, it } from 'vitest';
import { snapToArrowPoint } from './arrow-snapping';
import { endpointPosition } from './geometry';
import type { ArrowElement, Element } from './element';

const free = (x: number, y: number) => ({ kind: 'free' as const, x, y });
const on = (arrowId: string, t = 0.5) => ({ kind: 'on-arrow' as const, arrowId, t });
const arrow = (id: string, from: ArrowElement['from'], to: ArrowElement['to']): ArrowElement => ({
  id,
  type: 'arrow',
  from,
  to,
});

describe('snapToArrowPoint never closes a loop (docs/specs/008-canvas/arrow-to-arrow.md)', () => {
  // A is a free line; B hangs off A; C hangs off B. Dragging A's end onto C would make A hang off C, which hangs off
  // B, which hangs off A: no end of the three resolves, and every one was drawn (and saved) at the canvas origin.
  const a = arrow('a', free(0, 0), free(240, 0));
  const b = arrow('b', on('a'), free(120, 240));
  const c = arrow('c', on('b'), free(400, 120));
  const elements: Element[] = [a, b, c];

  it('skips an arrow that hangs off the dragged one through another arrow', () => {
    // A point on C's line, well away from A and B.
    const onC = endpointPosition(on('c', 0.75), elements);
    const hit = snapToArrowPoint(onC, elements, 12, 'a');
    expect(hit?.arrowId).not.toBe('c');
  });

  it('still connects to an arrow that does not hang off the dragged one', () => {
    // C dragged onto A: A does not depend on C, so the connection is offered.
    const onA = endpointPosition(on('a', 0.25), elements);
    expect(snapToArrowPoint(onA, elements, 12, 'c')?.arrowId).toBe('a');
  });
});
