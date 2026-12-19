// @vitest-environment jsdom

import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Element } from '@livediagram/document';
import { QuickConnectPluses } from './QuickConnectPluses';

// docs/specs/008-canvas/canvas-and-palette.md "Quick add + connect": a "+" keeps clear of a node close beside the
// selection. An org chart's manager on a phone, its report 40px beneath: the plus below it used to sit on the
// report's label.

const shape = (id: string, x: number, y: number, width: number, height: number): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y,
  width,
  height,
});

const manager = shape('m', 0, 0, 160, 60);
const report = shape('r', 10, 100, 140, 60);

function pluses(elements: Element[], zoom: number) {
  return render(
    <QuickConnectPluses
      selectedElement={manager}
      bounds={{ x: 0, y: 0, width: 160, height: 60 }}
      elements={elements}
      zoom={zoom}
      quickRingOpen={null}
      setQuickRingOpen={vi.fn()}
      openOnHover={false}
      onSpawnConnect={vi.fn()}
      onStartArrow={vi.fn()}
      onStartPencil={vi.fn()}
      onAddTableRow={vi.fn()}
      onAddTableColumn={vi.fn()}
    />,
  );
}

// The ring wrapper holding a side's plus: its centre in canvas coords.
const centreOf = (c: HTMLElement, side: string) => {
  const ring = c.querySelector<HTMLElement>(`[data-quick-plus="${side}"]`)!.parentElement!;
  return { x: parseFloat(ring.style.left), y: parseFloat(ring.style.top) };
};

afterEach(cleanup);

describe('QuickConnectPluses beside a close neighbour', () => {
  it('stands the plus below at its usual distance with nothing under it', () => {
    const { container } = pluses([manager], 0.6);
    // 24 screen px beyond the bottom edge, at 0.6.
    expect(centreOf(container, 'below')).toEqual({ x: 80, y: 100 });
  });

  it('keeps the plus below clear of the report beneath, on a phone zoom', () => {
    const { container } = pluses([manager, report], 0.6);
    const { x, y } = centreOf(container, 'below');
    expect(x).toBe(80);
    // The drawn plus (12 screen px each way, 20 canvas px at 0.6) ends above the report's top.
    expect(y + 12 / 0.6).toBeLessThanOrEqual(100);
    // The other sides are untouched.
    expect(centreOf(container, 'right')).toEqual({ x: 200, y: 30 });
  });

  it('gives each plus a 44px fingertip pad on touch, leaning away from the element', () => {
    const { container } = pluses([manager], 1);
    const plus = container.querySelector<HTMLElement>('[data-quick-plus="below"]')!;
    expect(plus.className).toContain('pointer-coarse:before:-inset-x-[10px]');
    expect(plus.className).toContain('pointer-coarse:before:-bottom-[18px]');
  });
});
