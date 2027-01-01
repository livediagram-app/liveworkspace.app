// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  articlesOf,
  CONTINUOUS_PAGE_WIDTH,
  layOutPages,
  pagesOf,
  zoneCanvasRect,
  zoneMemberIds,
  type ArticleBlock,
  type ArticleZoneBlock,
  type Element,
  type Tab,
} from '@liveknowledge/document';
import { liftViewTabs, lowerViewTabs } from '@/lib/page-surface/page-view-lens';
import type { PageViewState } from '@/lib/page-surface/page-view-store';
import { notePastedOnCanvas } from '@liveworkspace/document-editor/lib/article/pasted-together';
import {
  registerArticleHandle,
  type ArticleEditorHandle,
} from '@/lib/article/article-editor-store';
import { useArticleIntake } from './useArticleIntake';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// docs/specs/007-editor/article-pages.md "Zones": typing beside a drawing never changes its size, at any width. A phone
// draws the drawing smaller, and what it measures there is never what is stored.
const box = (id: string, x: number, y: number): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y,
  width: 120,
  height: 60,
});
// The page's column starts at x -380. The drawing is as tall as its shapes and 24 px to spare: 293.
const drawing: ArticleZoneBlock = {
  id: 'z',
  type: 'zone',
  zone: 'drawing',
  width: 960,
  height: 293,
  at: { page: 'p1', x: 48, y: 200 },
};
const words = (id: string, text: string): ArticleBlock => ({
  id,
  type: 'paragraph',
  runs: [{ text }],
});
const page: Tab = {
  id: 't',
  name: 'Runbook',
  elements: [
    box('one', -100, 224),
    box('two', 140, 409),
    {
      id: 'line',
      type: 'arrow',
      label: 'then',
      from: { kind: 'pinned', elementId: 'one', anchor: 's' },
      to: { kind: 'pinned', elementId: 'two', anchor: 'n' },
    },
  ],
  pages: [
    {
      id: 'p1',
      orientation: 'portrait',
      kind: 'article',
      flow: 'f',
      size: 'fit',
      fit: { width: CONTINUOUS_PAGE_WIDTH, height: 1200 },
    },
  ],
  articles: { f: { blocks: [words('a', 'Above'), drawing, words('b', 'Below')] } },
};

/** The stored page after `edit` is made, and settled, in a window `room` wide. */
function settledIn(room: number | null, edit: (drawn: Tab) => Tab): Tab {
  const view: PageViewState = { room, layouts: new Map() };
  const through = (real: Tab, map: (ts: Tab[]) => Tab[]) => {
    const lifted = liftViewTabs([real], 't', view);
    return lowerViewTabs([real], lifted, map(lifted), 't')[0]!;
  };
  const drawn = (real: Tab) => liftViewTabs([real], 't', view)[0]!;
  const seq = { current: 0 };
  const tickTabs = vi.fn<(map: (ts: Tab[]) => Tab[]) => void>();
  const hook = renderHook(
    (tab: Tab) =>
      useArticleIntake({
        activeTab: tab,
        on: true,
        editable: true,
        pages: layOutPages(pagesOf(tab)),
        localEditSeq: seq,
        tickTabs,
      }),
    { initialProps: drawn(page) },
  );
  const edited = through(page, ([t]) => [edit(t!)]);
  seq.current = 1;
  hook.rerender(drawn(edited));
  hook.unmount();
  return tickTabs.mock.calls.reduce((real, [map]) => through(real, map), edited);
}
const zoneOf = (tab: Tab) =>
  articlesOf(tab).f!.blocks.find((b): b is ArticleZoneBlock => b.type === 'zone')!;
const typed = (t: Tab): Tab => ({
  ...t,
  articles: {
    f: {
      blocks: t.articles!.f!.blocks.map((b) => (b.id === 'b' ? words('b', 'Below, typed') : b)),
    },
  },
});

describe.each([
  ['a phone', 340],
  ['a tablet', 700],
  ['a wide window', null],
])('in %s', (_name, room) => {
  it('typing leaves the drawing and its shapes exactly as they were stored', () => {
    const after = settledIn(room, typed);
    expect(zoneOf(after)).toEqual(drawing);
    expect(after.elements).toBe(page.elements);
    expect(articlesOf(after).f!.blocks[2]).toEqual(words('b', 'Below, typed'));
  });

  it('a shape added near its foot makes it as much taller as it needs, the same at any width', () => {
    const scale = room === null ? 1 : room / 960;
    const added = settledIn(room, (t) => {
      const z = zoneOf(t);
      const { rect } = layOutPages(pagesOf(t))[0]!;
      const [x, y] = [rect.x + z.at!.x + 30 * scale, rect.y + z.at!.y + 270 * scale];
      const el = { ...box('new', x, y), width: 120 * scale, height: 40 * scale } as Element;
      return { ...t, elements: [...t.elements, el] };
    });
    // Its foot 310 px down the drawing, and 24 px to spare.
    expect(Math.abs(zoneOf(added).height - 334)).toBeLessThanOrEqual(2);
    expect(zoneOf(added).width).toBe(960);
    expect(added.elements).toHaveLength(4);
  });
});

describe('a shape taken in in a narrow window', () => {
  it('stands clear of the drawing there, in the window and as stored', () => {
    // The writing puts a zone under the last paragraph, and says where every zone lies as drawn.
    let drawn: ArticleBlock[] = [];
    const insertZone = vi.fn((spec: { width: number; height: number }) => ({
      id: 'new',
      blocks: [...drawn, { ...drawing, ...spec, id: 'new' }],
      index: 0,
      x: 17,
      y: 330,
      zones: [{ id: 'z', index: 0, x: 17, y: 71, height: 104 }],
      grown: 0,
    }));
    const leave = registerArticleHandle({
      flow: 'f',
      insertZone,
    } as unknown as ArticleEditorHandle);
    const after = settledIn(340, (t) => {
      const { rect } = layOutPages(pagesOf(t))[0]!;
      drawn = articlesOf(t).f!.blocks;
      return { ...t, elements: [...t.elements, box('new one', rect.x + 40, rect.y + 700)] };
    });
    leave();
    const [old, made] = articlesOf(after).f!.blocks.filter(
      (b): b is ArticleZoneBlock => b.type === 'zone',
    );
    expect(old).toMatchObject({ width: drawing.width, height: drawing.height });
    const foot = old!.at!.y + old!.height;
    expect(made!.at!.y >= foot || made!.at!.y + made!.height <= old!.at!.y).toBe(true);
    expect(after.elements.map((e) => e.id)).toEqual(['one', 'two', 'line', 'new one']);
  });
});

// article-pages.md "Drawings on the clipboard": where a paste comes down says nothing about where it belongs. In a narrow
// window a drawing is drawn smaller and elsewhere than it is stored, so a shape can come down in the one and not the other.
describe('shapes pasted with no caret', () => {
  const GAP = 20;
  /** The writing as a layout of it would: the new zone under the first paragraph, the old one under that. */
  const pasteAt = (room: number | null, pasted: readonly Element[]) => {
    let blocks: ArticleBlock[] = [];
    const top = drawing.at!.y;
    const insertZone = vi.fn((spec: { zone: 'drawing'; width: number; height: number }) => {
      const old = blocks.find((b): b is ArticleZoneBlock => b.id === 'z')!;
      const at = { id: 'z', index: 0, x: 48, y: top + spec.height + GAP, height: old.height };
      return {
        id: 'new',
        blocks: [blocks[0]!, { id: 'new', type: 'zone' as const, ...spec }, ...blocks.slice(1)],
        index: 0,
        x: 48,
        y: top,
        zones: [at],
        grown: 0,
      };
    });
    const leave = registerArticleHandle({
      flow: 'f',
      insertZone,
    } as unknown as ArticleEditorHandle);
    const after = settledIn(room, (t) => {
      blocks = articlesOf(t).f!.blocks;
      notePastedOnCanvas({ ids: new Set(pasted.map((e) => e.id)), fromHere: false });
      return { ...t, elements: [...t.elements, ...pasted] };
    });
    leave();
    expect(insertZone).toHaveBeenCalledTimes(1);
    return after;
  };
  const held = (tab: Tab) =>
    Object.fromEntries(
      articlesOf(tab)
        .f!.blocks.filter((b): b is ArticleZoneBlock => b.type === 'zone')
        .map((z) => {
          const rect = zoneCanvasRect(layOutPages(pagesOf(tab)), z)!;
          return [z.id, [...zoneMemberIds(tab.elements, rect)].sort()];
        }),
    );
  const sizeOf = (tab: Tab, id: string) => {
    const el = tab.elements.find((e) => e.id === id) as { width: number; height: number };
    return [Math.round(el.width), Math.round(el.height)];
  };
  const free = (id: string, y: number): Element => ({
    id,
    type: 'arrow',
    label: '',
    from: { kind: 'free', x: -300, y },
    to: { kind: 'free', x: -260, y: y + 10 },
  });
  const pinned: Element = {
    id: 'n-line',
    type: 'arrow',
    label: '',
    from: { kind: 'pinned', elementId: 'n1', anchor: 'e' },
    to: { kind: 'pinned', elementId: 'n2', anchor: 'w' },
  };
  // Half above the page, on its title, over the drawing as drawn (from 200), where only the stored one reaches (to 493),
  // and below both.
  const heights = [-25, 20, 180, 210, 260, 290, 330, 400, 470, 520, 900];
  describe.each([
    ['a phone', 350],
    ['a narrow window', 410],
    ['a tablet', 700],
    ['a wide window', null],
  ])('in %s', (_name, room) => {
    it.each(heights)('all go into the new drawing, at their own size, from y %i', (y) => {
      const pasted = [box('n1', -360, y), box('n2', -200, y + 30), pinned, free('n-free', y + 100)];
      const after = pasteAt(room, pasted);
      expect(held(after)).toEqual({
        new: ['n-free', 'n-line', 'n1', 'n2'],
        z: ['line', 'one', 'two'],
      });
      expect(sizeOf(after, 'n1')).toEqual([120, 60]);
      expect(sizeOf(after, 'n2')).toEqual([120, 60]);
      // The drawing already there, and the page drawn again in this window.
      const old = zoneOf({
        ...after,
        articles: { f: { blocks: after.articles!.f!.blocks.slice(2) } },
      });
      expect([old.width, old.height]).toEqual([drawing.width, drawing.height]);
      expect(sizeOf(after, 'one')).toEqual([120, 60]);
      const again = liftViewTabs([after], 't', { room, layouts: new Map() })[0]!;
      expect(held(again)).toEqual(held(after));
    });

    it.each(heights)('one alone goes in as well, from y %i', (y) => {
      const after = pasteAt(room, [box('n1', -360, y)]);
      expect(held(after)).toEqual({ new: ['n1'], z: ['line', 'one', 'two'] });
      expect(sizeOf(after, 'n1')).toEqual([120, 60]);
    });
  });
});
