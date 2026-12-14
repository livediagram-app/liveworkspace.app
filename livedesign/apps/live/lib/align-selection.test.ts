import { describe, expect, it } from 'vitest';
import {
  createShape,
  layOutPages,
  pagesOf,
  pageScreenRect,
  type Element,
  type Page,
} from '@livedesign/design';
import { alignHeldIds, alignPageTarget } from './align-selection';

// docs/specs/008-canvas/align-and-distribute.md.
const sq = (id: string, x: number, y: number, extra: Partial<Element> = {}): Element =>
  ({ ...createShape('square', x, y), id, width: 100, height: 100, ...extra }) as Element;

describe('alignHeldIds', () => {
  it('holds locked elements, a locked layer, a locked page and what a stack lays out', () => {
    const page: Page = { id: 'p1', orientation: 'portrait', kind: 'logo', locked: true };
    const pages = layOutPages(pagesOf({ pages: [page] }));
    const r = pages[0]!.rect;
    const els: Element[] = [
      sq('locked', 5000, 0, { locked: true }),
      sq('layered', 5000, 300, { layerId: 'L' }),
      sq('onPage', r.x + 10, r.y + 10),
      { ...createShape('stack', 8000, 0), id: 'stack', width: 400, height: 200 },
      sq('stacked', 8010, 10),
      sq('free', 9000, 0),
    ];
    const layers = [
      { id: 'base', name: 'Base' },
      { id: 'L', name: 'L', locked: true },
    ];
    const held = alignHeldIds(els, layers, pages);
    expect([...held].sort()).toEqual(['layered', 'locked', 'onPage', 'stacked']);
  });
});

describe('alignPageTarget', () => {
  const pages = layOutPages(
    pagesOf({ pages: [{ id: 'w', orientation: 'portrait', kind: 'wireframe', device: 'iphone' }] }),
  );
  it("is the screen of the page under the element's centre", () => {
    const s = pageScreenRect(pages[0]!);
    expect(alignPageTarget(sq('a', s.x + 10, s.y + 10), pages)).toEqual(s);
  });
  it('is null off every page, for an arrow, and without pages', () => {
    expect(alignPageTarget(sq('a', -9000, -9000), pages)).toBeNull();
    const arrow: Element = {
      id: 'ar',
      type: 'arrow',
      from: { kind: 'free', x: 0, y: 0 },
      to: { kind: 'free', x: 10, y: 10 },
    };
    expect(alignPageTarget(arrow, pages)).toBeNull();
    expect(alignPageTarget(undefined, pages)).toBeNull();
    expect(alignPageTarget(sq('a', 0, 0), [])).toBeNull();
  });
});
