// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  anchorOf,
  cursorInContent,
  placeInContent,
  pointInContent,
  type ContentCursor,
} from './content-cursor';
import { planCursorSpace } from './plan-cursors';

// docs/specs/012-collaboration/README.md "Cursors on board and sheet tabs": a cursor lands on the same card or cell
// on every screen.

type Box = { left: number; top: number; width: number; height: number };

function boxed<T extends HTMLElement>(el: T, box: Box, layoutWidth = box.width): T {
  el.getBoundingClientRect = () =>
    ({
      ...box,
      right: box.left + box.width,
      bottom: box.top + box.height,
      x: box.left,
      y: box.top,
    }) as DOMRect;
  Object.defineProperty(el, 'offsetWidth', { value: layoutWidth, configurable: true });
  return el;
}

// A board: its grid scrolled so its content starts 200px left of the screen's page, with one column and one card.
function board(gridBox: Box, columnBox: Box, cardBox: Box) {
  const grid = boxed(document.createElement('div'), gridBox);
  const column = boxed(document.createElement('div'), columnBox);
  column.setAttribute('data-plan-column', 'todo');
  const card = boxed(document.createElement('div'), cardBox);
  card.setAttribute('data-plan-card', 'c1');
  const title = document.createElement('span');
  card.append(title);
  column.append(card);
  grid.append(column);
  return { grid, column, card, title };
}

describe('cursors on board and sheet tabs (lib/content-cursor.ts)', () => {
  it('carries a Board or Sheet tab in its content, a Dashboard on the canvas', () => {
    expect(planCursorSpace({ kind: 'board' } as never)).toBe('content');
    expect(planCursorSpace({ kind: 'sheet' } as never)).toBe('content');
    expect(planCursorSpace({ kind: 'dashboard' } as never)).toBe('canvas');
    expect(planCursorSpace({ kind: 'form' } as never)).toBe('none');
  });

  it("measures a point in the content's px, its scroll included", () => {
    const { grid } = board(
      { left: -200, top: 50, width: 2000, height: 900 },
      { left: 0, top: 0, width: 0, height: 0 },
      { left: 0, top: 0, width: 0, height: 0 },
    );
    expect(pointInContent(grid, { x: 100, y: 150 })).toEqual({ x: 300, y: 100 });
    // A Sheet at 200% lays its cells out twice the size: the point is sent at a zoom of 1.
    expect(pointInContent(grid, { x: 100, y: 150 }, 2)).toEqual({ x: 150, y: 50 });
    // A CSS-scaled page is read back in its layout px.
    const scaled = boxed(
      document.createElement('div'),
      { left: 0, top: 0, width: 1000, height: 500 },
      500,
    );
    expect(pointInContent(scaled, { x: 100, y: 40 })).toEqual({ x: 50, y: 20 });
  });

  it('sends the card under the pointer and where within it', () => {
    const { grid, title } = board(
      { left: 0, top: 0, width: 2000, height: 900 },
      { left: 100, top: 0, width: 300, height: 900 },
      { left: 110, top: 100, width: 280, height: 80 },
    );
    const sent = cursorInContent(grid, { x: 250, y: 120 }, title);
    expect(sent).toEqual({ x: 250, y: 120, anchor: { id: 'card:c1', fx: 0.5, fy: 0.25 } });
  });

  it("puts a peer's cursor on this screen's copy of the card, wherever it stands", () => {
    // Here the column is narrower and further down the page.
    const { grid } = board(
      { left: 0, top: 0, width: 1200, height: 900 },
      { left: 40, top: 0, width: 220, height: 900 },
      { left: 50, top: 300, width: 200, height: 100 },
    );
    const peer: ContentCursor = { x: 250, y: 120, anchor: { id: 'card:c1', fx: 0.5, fy: 0.25 } };
    expect(placeInContent(grid, peer)).toEqual({ x: 150, y: 325 });
    // A card this screen does not show: the point instead, at this Sheet's zoom.
    expect(
      placeInContent(grid, { x: 250, y: 120, anchor: { id: 'card:gone', fx: 0, fy: 0 } }, 2),
    ).toEqual({
      x: 500,
      y: 240,
    });
  });

  it("checks a peer's anchor", () => {
    expect(anchorOf({ id: 'card:c1', fx: 2, fy: -1 })).toEqual({ id: 'card:c1', fx: 1, fy: 0 });
    expect(anchorOf({ id: '', fx: 0, fy: 0 })).toBeUndefined();
    expect(anchorOf({ id: 'card:c1', fx: Number.NaN, fy: 0 })).toBeUndefined();
    expect(anchorOf(null)).toBeUndefined();
  });
});
