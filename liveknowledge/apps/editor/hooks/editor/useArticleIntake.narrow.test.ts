// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  articlesOf,
  CONTINUOUS_PAGE_WIDTH,
  layOutPages,
  pagesOf,
  type ArticleBlock,
  type ArticleZoneBlock,
  type Element,
  type Tab,
} from '@liveknowledge/document';
import { liftViewTabs, lowerViewTabs } from '@/lib/page-surface/page-view-lens';
import type { PageViewState } from '@/lib/page-surface/page-view-store';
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
