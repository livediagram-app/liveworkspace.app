import { describe, expect, it, vi } from 'vitest';
import { elementsOnPage, layOutPages, pagesOf, type Tab } from '@livedocuments/document';
import { pageEdits } from './page-edits';
import { newSlideLayoutFor, slidesAround, withNewSlideLayout } from './new-slide-layout';
import { layoutPlacedTab } from './page-layout-place';
import { nextSlideLayout } from '@livedocuments/templates/page-layout-build';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// docs/specs/007-editor/pages-mode.md "A new slide's layout" (Work Tracker 1653, 1751): Add Slide never makes an empty
// slide asking for a layout. Each new slide takes the rotation's Content or Highlights layout used longest ago, never
// its neighbours' (after a title or section slide, a Content one); Add Blank Slide stays empty; articles and
// infographics are made as before.
function harness(tab: Tab, currentPage: () => string | null = () => null) {
  let tabs = [tab];
  const onGoTo = vi.fn();
  const onLayoutPlaced = vi.fn();
  const commitTabs = vi.fn((map: (ts: Tab[]) => Tab[]) => {
    tabs = map(tabs);
  });
  const edits = () =>
    pageEdits({
      tabId: tab.id,
      tab: tabs[0]!,
      current: pagesOf(tabs[0]),
      elements: tabs[0]!.elements,
      commitTabs,
      onGoTo,
      onLayoutPlaced,
      currentPage,
    });
  return { edits, tab: () => tabs[0]!, commitTabs, onGoTo, onLayoutPlaced };
}

const deck = (layouts: (string | undefined)[]): Tab =>
  ({
    id: 't',
    name: 'T',
    elements: [],
    pages: layouts.map((layout, i) => ({
      id: `s${i + 1}`,
      orientation: 'landscape',
      size: 'slide',
      kind: 'slide',
      ...(layout ? { layout } : {}),
    })),
  }) as unknown as Tab;

// The builders, with `layout` as the pick: to lay a slide out in a given layout.
const builtAs = async (layout: string) => ({
  ...(await newSlideLayoutFor({ before: [], after: undefined })),
  layout: layout as never,
});

const onNew = (tab: Tab, id: string) => elementsOnPage(tab.elements, layOutPages(pagesOf(tab)), id);
const added = (before: Tab, after: Tab) =>
  pagesOf(after).find((p) => !pagesOf(before).some((q) => q.id === p.id))!;

describe('a new slide’s layout', () => {
  it('lays a slide added after a Cover out in title and content, in one edit', async () => {
    const start = deck(['slide-cover']);
    const h = harness(start);
    h.edits().addPageLike!('s1');
    await vi.waitFor(() => expect(h.commitTabs).toHaveBeenCalledTimes(1));
    const made = added(start, h.tab());
    expect(made).toMatchObject({ kind: 'slide', layout: 'slide-key-points' });
    expect(onNew(h.tab(), made.id).length).toBeGreaterThan(0);
    expect(h.onGoTo).toHaveBeenLastCalledWith(made.id);
    expect(h.onLayoutPlaced).toHaveBeenCalled();
  });

  it('lays one out after a Section Opener the same way', async () => {
    const start = deck(['slide-section-opener']);
    const h = harness(start);
    h.edits().addPageLike!('s1');
    await vi.waitFor(() => expect(h.commitTabs).toHaveBeenCalled());
    expect(added(start, h.tab()).layout).toBe('slide-key-points');
  });

  it('lays out Key Points after an Agenda slide: a deck has one running order, then its content', async () => {
    const start = deck(['slide-agenda']);
    const h = harness(start);
    h.edits().addPageLike!('s1');
    await vi.waitFor(() => expect(h.commitTabs).toHaveBeenCalled());
    expect(added(start, h.tab()).layout).toBe('slide-key-points');
  });

  // Work Tracker 1728: a deck made before the Intro slides were rebuilt names a layout the catalogue no longer has.
  it('adds a slide after one whose layout has left the catalogue, keeping that slide as it was', async () => {
    const start = deck(['slide-keynote', 'slide-speaker']);
    const h = harness(start);
    h.edits().addPageLike!('s2');
    await vi.waitFor(() => expect(h.commitTabs).toHaveBeenCalled());
    const made = added(start, h.tab());
    expect(made.layout).toBe('slide-key-points');
    expect(onNew(h.tab(), made.id).length).toBeGreaterThan(0);
    expect(pagesOf(h.tab()).find((p) => p.id === 's2')).toMatchObject({ layout: 'slide-speaker' });
  });

  // Work Tracker 1732: a slide placed from a Media layout since removed (Hero Picture) keeps its picture and words as
  // they are, and Add Slide after it starts on title and content.
  it('keeps a slide placed from a removed Media layout as it was, and adds title and content after it', async () => {
    const [laid] = layOutPages([
      { id: 's1', orientation: 'landscape', size: 'slide', kind: 'slide' },
    ] as never);
    const { x, y, width, height } = laid!.rect;
    const start = {
      ...deck(['slide-hero-image']),
      elements: [
        { id: 'pic', type: 'image', x, y, width, height, imageId: 'img-1', borderRadius: 'none' },
        {
          id: 'words',
          type: 'text',
          x: x + 40,
          y: y + 80,
          width: 400,
          height: 120,
          label: 'A new way to work together',
        },
      ],
    } as unknown as Tab;
    const h = harness(start);
    h.edits().addPageLike!('s1');
    await vi.waitFor(() => expect(h.commitTabs).toHaveBeenCalled());
    const made = added(start, h.tab());
    // Title and content: what follows a slide whose layout is not known.
    expect(made.layout).toBe(nextSlideLayout([]));
    expect(pagesOf(h.tab()).find((p) => p.id === 's1')).toMatchObject({
      layout: 'slide-hero-image',
    });
    expect(onNew(h.tab(), 's1')).toEqual(start.elements);
  });

  // Work Tracker 1733: a slide placed from a Data layout since removed (Goals Progress) keeps its chart, ring and words as
  // they are, and Add Slide after it starts on title and content.
  it('keeps a slide placed from a removed Data layout as it was, and adds title and content after it', async () => {
    const [laid] = layOutPages([
      { id: 's1', orientation: 'landscape', size: 'slide', kind: 'slide' },
    ] as never);
    const { x, y } = laid!.rect;
    const start = {
      ...deck(['slide-goals']),
      elements: [
        {
          id: 'ring',
          type: 'shape',
          shape: 'progress-ring',
          x,
          y,
          width: 300,
          height: 300,
          progress: 45,
        },
        {
          id: 'chart',
          type: 'shape',
          shape: 'bar-chart',
          x: x + 400,
          y,
          width: 600,
          height: 400,
          pieSlices: [{ label: 'Q1', value: 4 }],
        },
        { id: 'words', type: 'text', x, y: y + 320, width: 300, height: 60, label: 'Revenue' },
      ],
    } as unknown as Tab;
    const h = harness(start);
    h.edits().addPageLike!('s1');
    await vi.waitFor(() => expect(h.commitTabs).toHaveBeenCalled());
    const made = added(start, h.tab());
    expect(made.layout).toBe(nextSlideLayout([]));
    expect(pagesOf(h.tab()).find((p) => p.id === 's1')).toMatchObject({ layout: 'slide-goals' });
    expect(onNew(h.tab(), 's1')).toEqual(start.elements);
  });

  // Work Tracker 1734: a slide placed from a Steps layout since removed (Process Flow) keeps its pills, arrows and words
  // as they are, and Add Slide after it starts on title and content.
  it('keeps a slide placed from a removed Steps layout as it was, and adds title and content after it', async () => {
    const [laid] = layOutPages([
      { id: 's1', orientation: 'landscape', size: 'slide', kind: 'slide' },
    ] as never);
    const { x, y } = laid!.rect;
    const pill = (id: string, at: number) => ({
      id,
      type: 'shape',
      shape: 'stadium',
      x: x + at,
      y,
      width: 200,
      height: 80,
      label: '',
    });
    const start = {
      ...deck(['slide-process-flow']),
      elements: [
        pill('a', 0),
        pill('b', 300),
        {
          id: 'join',
          type: 'arrow',
          from: { kind: 'pinned', elementId: 'a', anchor: 'e' },
          to: { kind: 'pinned', elementId: 'b', anchor: 'w' },
        },
        { id: 'words', type: 'text', x, y: y + 100, width: 200, height: 60, label: 'Discover' },
      ],
    } as unknown as Tab;
    const h = harness(start);
    h.edits().addPageLike!('s1');
    await vi.waitFor(() => expect(h.commitTabs).toHaveBeenCalled());
    const made = added(start, h.tab());
    expect(made.layout).toBe(nextSlideLayout([]));
    expect(pagesOf(h.tab()).find((p) => p.id === 's1')).toMatchObject({
      layout: 'slide-process-flow',
    });
    // Every element it had is still there, unchanged, its arrow still pinned to the two pills.
    for (const el of start.elements) expect(h.tab().elements).toContainEqual(el);
  });

  // Work Tracker 1730: a deck made from the old Content slides keeps them, and the next slide is Key Points.
  it('adds Key Points after a slide from a Content layout that has left the catalogue', async () => {
    const start = deck(['slide-bullets', 'slide-four-ideas']);
    const h = harness(start);
    h.edits().addPageLike!('s2');
    await vi.waitFor(() => expect(h.commitTabs).toHaveBeenCalled());
    const made = added(start, h.tab());
    expect(made.layout).toBe('slide-key-points');
    expect(onNew(h.tab(), made.id).length).toBeGreaterThan(0);
    expect(pagesOf(h.tab()).find((p) => p.id === 's2')).toMatchObject({
      layout: 'slide-four-ideas',
    });
  });

  it('lays the next rotation layout after a content slide, freshly built, never its content', async () => {
    const built = await builtAs('slide-key-points');
    const withContent = withNewSlideLayout(deck(['slide-key-points']), 's1', built);
    const h = harness(withContent);
    h.edits().addPageLike!('s1');
    await vi.waitFor(() => expect(h.commitTabs).toHaveBeenCalled());
    const made = added(withContent, h.tab());
    expect(made.layout).toBe('slide-three-ideas');
    const fresh = onNew(h.tab(), made.id);
    const first = onNew(withContent, 's1');
    expect(fresh.length).toBeGreaterThan(0);
    expect(fresh.every((e) => !first.some((f) => f.id === e.id))).toBe(true);
  });

  it('takes the slide here, not the last, as the slide it follows', async () => {
    const start = deck(['slide-key-takeaway', 'slide-cover']);
    const h = harness(start, () => 's1');
    h.edits().addPageLike!('s2', 's1');
    await vi.waitFor(() => expect(h.commitTabs).toHaveBeenCalled());
    const pages = pagesOf(h.tab());
    expect(pages.map((p) => p.id)).toEqual(['s1', pages[1]!.id, 's2']);
    // After Key Takeaway and before the Cover: the rotation's first unused, Key Points.
    expect(pages[1]!.layout).toBe('slide-key-points');
  });

  it('lays out title and content after a slide whose layout is not known', async () => {
    const start = deck([undefined]);
    const h = harness(start);
    h.edits().addPageLike!('s1');
    await vi.waitFor(() => expect(h.commitTabs).toHaveBeenCalled());
    expect(added(start, h.tab()).layout).toBe('slide-key-points');
  });

  it('lays out title and content after a slide placed from a removed Highlights layout, which keeps its own', async () => {
    // Statement left the catalogue (Work Tracker 1731): a slide placed from it keeps its stored layout and elements.
    const placed = withNewSlideLayout(
      deck(['slide-key-takeaway']),
      's1',
      await builtAs('slide-key-takeaway'),
    );
    const start = {
      ...placed,
      pages: pagesOf(placed).map((p) => ({ ...p, layout: 'slide-statement' })),
    } as Tab;
    expect(onNew(start, 's1').length).toBeGreaterThan(0);
    const h = harness(start);
    h.edits().addPageLike!('s1');
    await vi.waitFor(() => expect(h.commitTabs).toHaveBeenCalled());
    expect(pagesOf(h.tab())[0]!.layout).toBe('slide-statement');
    expect(onNew(h.tab(), 's1')).toEqual(onNew(start, 's1'));
    expect(added(start, h.tab()).layout).toBe('slide-key-points');
  });

  it('adds a blank slide at once for Add Blank Slide', () => {
    const start = deck(['slide-cover']);
    const h = harness(start);
    h.edits().addPageLike!('s1', 's1', { blank: true });
    expect(h.commitTabs).toHaveBeenCalledTimes(1);
    const made = added(start, h.tab());
    expect(made.layout).toBeUndefined();
    expect(onNew(h.tab(), made.id)).toHaveLength(0);
    expect(h.onLayoutPlaced).not.toHaveBeenCalled();
  });

  it('inserts a slide below with a layout, by the row’s own slide', async () => {
    const start = deck(['slide-cover', 'slide-key-takeaway']);
    const h = harness(start);
    h.edits().insertPageLike!('s1', 'below');
    await vi.waitFor(() => expect(h.commitTabs).toHaveBeenCalled());
    const pages = pagesOf(h.tab());
    expect(pages[1]!.layout).toBe('slide-key-points');
    expect(pages[2]!.id).toBe('s2');
  });

  it('inserts a slide above with a layout unlike the slides either side of it', async () => {
    const start = deck(['slide-key-points', 'slide-three-ideas']);
    const h = harness(start);
    h.edits().insertPageLike!('s2', 'above');
    await vi.waitFor(() => expect(h.commitTabs).toHaveBeenCalled());
    const pages = pagesOf(h.tab());
    expect(pages.map((p) => p.layout)).toEqual([
      'slide-key-points',
      'slide-key-takeaway',
      'slide-three-ideas',
    ]);
  });

  it('gives five slides added in a row five different layouts, each unlike the one before', async () => {
    const start = deck(['slide-cover']);
    const h = harness(start);
    for (let i = 1; i <= 5; i += 1) {
      h.edits().addPageLike!(pagesOf(h.tab()).at(-1)!.id);
      await vi.waitFor(() => expect(h.commitTabs).toHaveBeenCalledTimes(i));
    }
    const layouts = pagesOf(h.tab()).map((p) => p.layout);
    expect(layouts).toEqual([
      'slide-cover',
      'slide-key-points',
      'slide-three-ideas',
      'slide-key-takeaway',
      'slide-tips',
      'slide-statement-support',
    ]);
    for (const p of pagesOf(h.tab()).slice(1))
      expect(onNew(h.tab(), p.id).length).toBeGreaterThan(0);
  });

  it('reads the deck around where a slide lands', () => {
    const pages = pagesOf(deck(['slide-cover', undefined, 'slide-tips']));
    expect(slidesAround(pages, 0)).toEqual({ before: [], after: 'slide-cover' });
    expect(slidesAround(pages, 2)).toEqual({
      before: ['slide-cover', undefined],
      after: 'slide-tips',
    });
    expect(slidesAround(pages, 3)).toEqual({
      before: ['slide-cover', undefined, 'slide-tips'],
      after: undefined,
    });
  });

  it('adds an infographic page and an article at once, empty, as before', () => {
    const infographic = harness({
      id: 't',
      name: 'T',
      elements: [],
      pages: [{ id: 'p1', orientation: 'portrait', kind: 'infographic' }],
    } as unknown as Tab);
    infographic.edits().addPageLike!('p1');
    expect(infographic.commitTabs).toHaveBeenCalledTimes(1);
    expect(pagesOf(infographic.tab())).toHaveLength(2);
    expect(infographic.tab().elements).toHaveLength(0);
    const article = harness({
      id: 't',
      name: 'T',
      elements: [],
      pages: [{ id: 'a1', orientation: 'portrait', kind: 'article', flow: 'f1' }],
      articles: {},
    } as unknown as Tab);
    article.edits().addPageLike!('a1');
    expect(article.commitTabs).toHaveBeenCalledTimes(1);
    expect(pagesOf(article.tab()).every((p) => p.layout === undefined)).toBe(true);
  });

  it('adds nothing when editing went while the builders loaded', async () => {
    const start = deck(['slide-cover']);
    let locked = false;
    const commitTabs = vi.fn();
    pageEdits({
      tabId: 't',
      tab: start,
      current: pagesOf(start),
      elements: [],
      commitTabs,
      onGoTo: vi.fn(),
      onLayoutPlaced: vi.fn(),
      mayEdit: () => !locked,
    }).addPageLike!('s1');
    locked = true;
    await newSlideLayoutFor({ before: [], after: undefined });
    await new Promise((r) => setTimeout(r, 0));
    expect(commitTabs).not.toHaveBeenCalled();
  });

  it('leaves the tab as it was when the new slide is gone', async () => {
    const built = await newSlideLayoutFor(slidesAround([], 0));
    const tab = deck(['slide-cover']);
    expect(withNewSlideLayout(tab, 'missing', built)).toBe(tab);
    expect(layoutPlacedTab(tab, 'missing', built.layout, built.build)).toBeNull();
  });
});
