import { describe, expect, it } from 'vitest';
import {
  createShape,
  layOutPages,
  pagesOf,
  pageScreenRect,
  type Element,
  type Page,
} from '@livedesign/design';
import {
  ALIGN_ITEMS,
  ALIGN_TELEMETRY,
  alignChoices,
  alignedElements,
  alignHeldIds,
  alignKeys,
  alignPageTarget,
} from './align-selection';

// docs/specs/008-canvas/align-and-distribute.md.
const sq = (id: string, x: number, y: number, extra: Partial<Element> = {}): Element =>
  ({ ...createShape('square', x, y), id, width: 100, height: 100, ...extra }) as Element;
const at = (els: Element[], id: string) => els.find((e) => e.id === id) as { x: number; y: number };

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

describe('alignChoices', () => {
  it('offers Align from two, or one on a page, and Distribute from three', () => {
    expect(alignChoices(0, false)).toEqual({ align: false, distribute: false, toPage: false });
    expect(alignChoices(1, false).align).toBe(false);
    expect(alignChoices(1, true)).toEqual({ align: true, distribute: false, toPage: true });
    expect(alignChoices(2, false)).toEqual({ align: true, distribute: false, toPage: false });
    expect(alignChoices(3, true)).toEqual({ align: true, distribute: true, toPage: false });
  });
});

describe('alignedElements', () => {
  const els = [sq('a', 0, 0), sq('b', 300, 50), sq('c', 700, 10)];
  const ids = new Set(['a', 'b', 'c']);
  it('aligns, distributes, and names what moved', () => {
    const top = alignedElements(els, ids, { kind: 'align', edge: 'top' }, new Set(), null);
    expect(els.map((e) => at(top.elements, e.id).y)).toEqual([0, 0, 0]);
    expect([...top.movedIds].sort()).toEqual(['b', 'c']);
    const spread = alignedElements(
      els,
      ids,
      { kind: 'distribute', axis: 'horizontal' },
      new Set(),
      null,
    );
    expect(at(spread.elements, 'b').x).toBe(350);
  });

  it('aligns one element to a target box, and hands back the board when nothing moves', () => {
    const one = alignedElements(els, new Set(['a']), { kind: 'align', edge: 'right' }, new Set(), {
      x: 0,
      y: 0,
      width: 400,
      height: 400,
    });
    expect(at(one.elements, 'a').x).toBe(300);
    const none = alignedElements(
      els,
      ids,
      { kind: 'align', edge: 'left' },
      new Set(['b', 'c']),
      null,
    );
    expect(none.elements).toBe(els);
    expect(none.movedIds.size).toBe(0);
  });
});

describe('ALIGN_ITEMS', () => {
  it('gives every action a distinct key and a telemetry type', () => {
    const keys = ALIGN_ITEMS.map((i) => alignKeys(i).join(''));
    expect(new Set(keys).size).toBe(ALIGN_ITEMS.length);
    expect(keys).toEqual(['⌥A', '⌥H', '⌥D', '⌥W', '⌥V', '⌥S', '⌥⇧H', '⌥⇧V']);
    for (const { action } of ALIGN_ITEMS) {
      expect(ALIGN_TELEMETRY[action.kind === 'align' ? action.edge : action.axis]).toBeTruthy();
    }
  });
});
