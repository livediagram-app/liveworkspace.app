import { describe, expect, it } from 'vitest';
import {
  pageSnapBoxes,
  layOutPages,
  pageMargin,
  type StickyElement,
} from '@liveknowledge/document';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { resolveBoxedMove } from './boxed-drag-resolve';

function note(id: string, x: number, y: number): StickyElement {
  return { id, type: 'sticky', x, y, width: 200, height: 200 };
}

describe('resolveBoxedMove — Page lines', () => {
  // docs/specs/007-editor/pages-mode.md "Snapping to the page".
  const [page] = layOutPages([{ id: 'p', orientation: 'portrait' }]);
  const boxes = pageSnapBoxes([page!]);
  const m = pageMargin(page!);

  it('snaps an edge to the page margin and guides it', () => {
    const left = page!.rect.x + m;
    const out = resolveBoxedMove({
      elements: [note('drag', 0, 0)],
      startBounds: new Map([['drag', { x: 0, y: 0, width: 200, height: 200 }]]),
      primaryId: 'drag',
      dx: left + 3,
      dy: 0,
      noSnap: false,
      guidesOn: true,
      pageSnapBoxes: boxes,
    });
    expect(out.tx).toBe(left);
    expect(out.guides.some((g) => g.axis === 'x' && g.position === left)).toBe(true);
  });

  it('snaps the centre to the page centre line', () => {
    const out = resolveBoxedMove({
      elements: [note('drag', 0, 0)],
      startBounds: new Map([['drag', { x: 0, y: 0, width: 200, height: 200 }]]),
      primaryId: 'drag',
      dx: -104,
      dy: -97,
      noSnap: false,
      guidesOn: true,
      pageSnapBoxes: boxes,
    });
    expect([out.tx, out.ty]).toEqual([-100, -100]);
  });
});

// The move frame on a large tab: 60 pages of 40 boxes (2,400 elements). Measured 0.46 ms a frame (2026-11-27); held
// well under a frame's share, with room for a slow runner.
describe('a move frame stays cheap', () => {
  const PAGES = 60;
  const PER_PAGE = 40;
  const FRAMES = 100;
  const FRAME_BUDGET_MS = 4;

  it(`resolves ${FRAMES} frames on ${PAGES * PER_PAGE} elements within budget`, () => {
    const pages = layOutPages(
      Array.from({ length: PAGES }, (_, i) => ({ id: `p${i}`, orientation: 'portrait' as const })),
    );
    const els: StickyElement[] = pages.flatMap((p) =>
      Array.from({ length: PER_PAGE }, (_, j) =>
        note(
          `${p.id}-${j}`,
          p.rect.x + 40 + (j % 5) * 140,
          p.rect.y + 40 + Math.floor(j / 5) * 130,
        ),
      ),
    );
    const front = pages[PAGES - 1]!;
    const start = { x: front.rect.x + 300, y: front.rect.y + 500, width: 120, height: 90 };
    const boxes = pageSnapBoxes(pages);
    const frame = (i: number) =>
      resolveBoxedMove({
        elements: els,
        startBounds: new Map([['drag', start]]),
        primaryId: 'drag',
        dx: i * 0.37,
        dy: i * 0.21,
        noSnap: false,
        guidesOn: true,
        pages,
        pageSnapBoxes: boxes,
      });
    frame(0);
    const ms = cpuMsOf(() => {
      for (let i = 1; i <= FRAMES; i++) frame(i);
    });
    expect(ms / FRAMES).toBeLessThan(cpuBudgetMs(FRAME_BUDGET_MS));
  });
});
