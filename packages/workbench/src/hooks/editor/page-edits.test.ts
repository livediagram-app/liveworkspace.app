// @vitest-environment jsdom

// The page edits every paged editor shares (each paged editor's docs/specs/007-editor/pages-mode.md), over a stand-in
// page model: each edit's checks, its one commit and where the view goes. livedesign's and livedocuments'
// page-edits*.test.ts drive them through their real page models (Work Tracker 1590).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyCardDismissed, dismissEmptyCard } from '../../components/canvas/empty-card-dismissed';
import { sharedPageEdits, type PageEdit, type PageEditsModel } from './page-edits';

type El = { id: string; on: string; ink?: string };
type P = {
  id: string;
  locked?: boolean;
  name?: string;
  orientation?: 'portrait' | 'landscape';
  size?: 'a4' | 'a3' | 'fit' | 'slide';
  background?: { fill?: string; pattern?: string };
  // Pages of one unit share it (an article's); a page with no turn (a slide).
  unit?: string;
  fixed?: boolean;
};
type T = { id: string; locked?: boolean; elements: El[]; pages: P[]; layers?: string[] };
type Memory = Map<string, string>;

const withPage = (tab: T, pageId: string, change: (p: P) => P): PageEdit<T> =>
  tab.pages.some((p) => p.id === pageId)
    ? { tab: { ...tab, pages: tab.pages.map((p) => (p.id === pageId ? change(p) : p)) } }
    : { refused: 'missing' };
const unitsOf = (pages: readonly P[]) => {
  const units: { key: string; pageIds: string[] }[] = [];
  for (const p of pages) {
    const key = p.unit ?? p.id;
    const unit = units.find((u) => u.key === key);
    if (unit) unit.pageIds.push(p.id);
    else units.push({ key, pageIds: [p.id] });
  }
  return units;
};
const reink = (els: El[], pageId: string, fill: string | undefined) =>
  els.map((el) => (el.on === pageId && fill === 'dark' ? { ...el, ink: 'light' } : el));

const calls = {
  track: vi.fn(),
  reshape: vi.fn(),
  remember: vi.fn(),
  setPreview: vi.fn(),
  clearPreview: vi.fn(),
  counts: vi.fn(),
};
let previewTab: string | undefined;

const MODEL: PageEditsModel<T, P, P & { x: number }, Memory> = {
  pagesOf: (tab) => tab.pages,
  layOutPages: (pages) => pages.map((p, i) => ({ ...p, x: i * 100 })),
  pageUnits: unitsOf,
  lockRefuses: (pages, pageId, shared) => {
    const page = pages.find((p) => p.id === pageId);
    if (!page) return false;
    if (!shared || !page.unit) return page.locked === true;
    return pages.some((p) => p.unit === page.unit && p.locked === true);
  },
  pageLockSet: (tab, pageId, locked) => withPage(tab, pageId, (p) => ({ ...p, locked })),
  pageTurned: (tab, pageId, orientation) => withPage(tab, pageId, (p) => ({ ...p, orientation })),
  pageResized: (tab, pageId, size) => withPage(tab, pageId, (p) => ({ ...p, size })),
  pageRenamed: (tab, pageId, name) => withPage(tab, pageId, (p) => ({ ...p, name })),
  pageBackgroundSet: (tab, pageId, patch, memory) => {
    const out = withPage(tab, pageId, (p) => ({ ...p, background: { ...p.background, ...patch } }));
    if (!('tab' in out) || patch.fill !== 'dark') return out;
    return {
      tab: { ...out.tab, elements: reink(out.tab.elements, pageId, 'dark') },
      memory: new Map([...memory, [pageId, 'dark']]),
    };
  },
  pageMovedTo: (tab, pageId, unitIndex) => {
    const page = tab.pages.find((p) => p.id === pageId)!;
    const rest = tab.pages.filter((p) => p !== page);
    return {
      tab: { ...tab, pages: [...rest.slice(0, unitIndex), page, ...rest.slice(unitIndex)] },
    };
  },
  pageRemoved: (tab, pageId) => ({
    tab: {
      ...tab,
      pages: tab.pages.filter((p) => p.id !== pageId),
      elements: tab.elements.filter((el) => el.on !== pageId),
    },
  }),
  emptied: (tab) => ({ ...tab, elements: [], pages: [] }),
  pageHasOrientation: (page) => page.fixed !== true,
  sizeOffered: (page, size) => (page.fixed ? size === 'slide' : size !== 'slide'),
  kindOf: (page) => (page.fixed ? 'slide' : 'page'),
  nameMax: 8,
  withBackgroundPatch: (page, patch) => ({ ...page.background, ...patch }),
  sameFill: (a, b) => a === b,
  pagesSharing: (pages, pageId) => {
    const unit = pages.find((p) => p.id === pageId)?.unit;
    return unit ? pages.filter((p) => p.unit === unit).map((p) => p.id) : [pageId];
  },
  withPageInkFor: (shown, pageId, background) => {
    const elements = reink(shown.elements, pageId, background?.fill);
    return elements.some((el, i) => el !== shown.elements[i]) ? { ...shown, elements } : shown;
  },
  inkMemory: () => new Map(),
  rememberInk: calls.remember,
  localPreviewTab: () => previewTab,
  setLocalPreview: calls.setPreview,
  clearLocalPreview: calls.clearPreview,
  contentCounts: (elements, laidOut) => {
    calls.counts();
    return (pageId) =>
      laidOut.some((p) => p.id === pageId) ? elements.filter((el) => el.on === pageId).length : 0;
  },
  startClosedKey: (tabId) => `${tabId}:pages`,
  track: calls.track,
  refusesBackground: (page, patch) =>
    page.fixed && 'pattern' in patch ? '[page] pattern refused: a slide' : null,
  beforeReshape: calls.reshape,
};
// An editor with no rules of its own about paint or reshaping.
const PLAIN: typeof MODEL = { ...MODEL, refusesBackground: undefined, beforeReshape: undefined };

const tabOf = (pages: P[], extra: Partial<T> = {}): T => ({
  id: 't',
  elements: [
    { id: 'e1', on: 'p1' },
    { id: 'e2', on: 'p1' },
    { id: 'e3', on: 'p2' },
  ],
  pages,
  ...extra,
});

function setUp(
  pages: P[],
  opts: { model?: typeof MODEL; tab?: Partial<T>; mayEdit?: () => boolean; others?: T[] } = {},
) {
  const tab = tabOf(pages, opts.tab);
  let tabs: T[] = [tab, ...(opts.others ?? [])];
  const commitTabs = vi.fn((map: (ts: T[]) => T[]) => {
    tabs = map(tabs);
  });
  const onGoTo = vi.fn();
  const out = sharedPageEdits(opts.model ?? MODEL, {
    tabId: 't',
    tab,
    current: tab.pages,
    elements: tab.elements,
    layers: tab.layers,
    commitTabs,
    onGoTo,
    mayEdit: opts.mayEdit ?? (() => true),
  });
  return { ...out, commitTabs, onGoTo, tab: () => tabs[0]!, tabs: () => tabs };
}

afterEach(() => {
  vi.clearAllMocks();
  previewTab = undefined;
  localStorage.clear();
});

describe('the commit', () => {
  it("edits only this tab, and nothing once the person may no longer edit or the tab's locked", () => {
    const other: T = tabOf([{ id: 'x' }], { id: 'other' });
    const s = setUp([{ id: 'p1' }, { id: 'p2' }], { others: [other] });
    s.edits.rename('p1', 'Cover');
    expect(s.tab().pages[0]!.name).toBe('Cover');
    expect(s.tabs()[1]).toBe(other);
    expect(s.base.takesEdits()).toBe(true);

    let may = true;
    const gone = setUp([{ id: 'p1' }], { mayEdit: () => may });
    may = false;
    gone.edits.rename('p1', 'Late');
    expect(gone.commitTabs).not.toHaveBeenCalled();
    expect(gone.base.takesEdits()).toBe(false);

    const locked = setUp([{ id: 'p1' }], { tab: { locked: true } });
    expect(locked.base.takesEdits()).toBe(false);
    locked.edits.rename('p1', 'Locked');
    expect(locked.tab().pages[0]!.name).toBeUndefined();
  });

  it('leaves the tab as it was when the edit is refused or changes nothing', () => {
    const s = setUp([{ id: 'p1' }]);
    const before = s.tab();
    expect(s.base.edited(before, { refused: 'no' })).toBeNull();
    expect(s.base.edited(before, { tab: before })).toBeNull();
    s.base.commitTab(() => null);
    expect(s.tab()).toBe(before);
    expect(s.base.page('p1')).toBe(before.pages[0]);
    expect(s.base.unitIndexOf('p1')).toBe(0);
    expect(s.base.laidOut).toEqual([{ id: 'p1', x: 0 }]);
  });
});

describe('locking a page', () => {
  it('locks and unlocks a page, tracked before it changes', () => {
    const s = setUp([{ id: 'p1' }, { id: 'p2', locked: true }]);
    expect(s.edits.isLocked('p2')).toBe(true);
    s.edits.setLocked('p1', true);
    expect(s.tab().pages[0]!.locked).toBe(true);
    s.edits.setLocked('p2', false);
    expect(calls.track.mock.calls).toEqual([
      ['Tab', 'Changed', 'PageLocked'],
      ['Tab', 'Changed', 'PageUnlocked'],
    ]);
  });

  it('does nothing for a page gone, or a lock already as asked', () => {
    const s = setUp([{ id: 'p1', locked: true }]);
    s.edits.setLocked('gone', true);
    s.edits.setLocked('p1', true);
    expect(s.commitTabs).not.toHaveBeenCalled();
    expect(calls.track).not.toHaveBeenCalled();
  });

  it("refuses a unit's shared edits when any of its pages is locked, but not a page's own name", () => {
    const s = setUp([
      { id: 'a1', unit: 'a' },
      { id: 'a2', unit: 'a', locked: true },
    ]);
    expect(s.base.refusedLocked('a1', 'size')).toBe(true);
    expect(s.base.refusedLocked('a1', 'name', false)).toBe(false);
    s.edits.rename('a1', 'Intro');
    expect(s.tab().pages[0]!.name).toBe('Intro');
  });
});

describe('turning and resizing a page', () => {
  it('turns a page and frames it again in its new shape', () => {
    const s = setUp([{ id: 'p1', orientation: 'portrait' }]);
    s.edits.setOrientation('p1', 'landscape');
    expect(s.tab().pages[0]!.orientation).toBe('landscape');
    expect(calls.reshape).toHaveBeenCalledWith(expect.objectContaining({ id: 'p1' }));
    expect(s.onGoTo).toHaveBeenCalledWith('p1');
    expect(calls.track).toHaveBeenCalledWith('Tab', 'Changed', 'PageLandscape');
    const plain = setUp([{ id: 'p1', orientation: 'landscape' }], { model: PLAIN });
    plain.edits.setOrientation('p1', 'portrait');
    expect(calls.track).toHaveBeenLastCalledWith('Tab', 'Changed', 'PagePortrait');
  });

  it('refuses a turn on a locked page, a page gone, the same turn, or a page without one', () => {
    const s = setUp([
      { id: 'p1', locked: true },
      { id: 'p2', orientation: 'portrait' },
      { id: 'p3', fixed: true },
    ]);
    s.edits.setOrientation('p1', 'landscape');
    s.edits.setOrientation('gone', 'landscape');
    s.edits.setOrientation('p2', 'portrait');
    s.edits.setOrientation('p3', 'portrait');
    expect(s.commitTabs).not.toHaveBeenCalled();
    expect(s.onGoTo).not.toHaveBeenCalled();
  });

  it('resizes a page to a size its kind offers, and frames it again', () => {
    const s = setUp([{ id: 'p1' }]);
    s.edits.setSize('p1', 'a3');
    expect(s.tab().pages[0]!.size).toBe('a3');
    expect(calls.reshape).toHaveBeenCalledOnce();
    expect(s.onGoTo).toHaveBeenCalledWith('p1');
    expect(calls.track).toHaveBeenCalledWith('Tab', 'Changed', 'PageSize');
    setUp([{ id: 'p1' }], { model: PLAIN }).edits.setSize('p1', 'a3');
    expect(calls.reshape).toHaveBeenCalledOnce();
  });

  it('refuses a size on a locked page, a page gone, the same size, one not offered, or Fit to Content', () => {
    const s = setUp([{ id: 'p1', locked: true }, { id: 'p2' }, { id: 'p3', fixed: true }]);
    s.edits.setSize('p1', 'a3');
    s.edits.setSize('gone', 'a3');
    // A page with no size is A4.
    s.edits.setSize('p2', 'a4');
    s.edits.setSize('p2', 'slide');
    s.edits.setSize('p3', 'a3');
    s.edits.setSize('p2', 'fit');
    expect(s.commitTabs).not.toHaveBeenCalled();
  });
});

describe('naming a page', () => {
  it('trims and caps the name, never between the halves of an emoji, and clears it when empty', () => {
    const s = setUp([{ id: 'p1', name: 'Old' }]);
    s.edits.rename('p1', '  Chapter 12  ');
    expect(s.tab().pages[0]!.name).toBe('Chapter ');
    setUp([{ id: 'p1' }]).edits.rename('p1', 'Seven 🙂');
    expect(calls.track).toHaveBeenCalledTimes(2);
    const emoji = setUp([{ id: 'p1' }]);
    emoji.edits.rename('p1', 'Sevennn🙂');
    expect(emoji.tab().pages[0]!.name).toBe('Sevennn');
    const cleared = setUp([{ id: 'p1', name: 'Old' }]);
    cleared.edits.rename('p1', '   ');
    expect(cleared.tab().pages[0]!.name).toBe('');
  });

  it('writes nothing for the same name or a locked page', () => {
    const s = setUp([{ id: 'p1', name: 'Same' }, { id: 'p2' }, { id: 'p3', locked: true }]);
    s.edits.rename('p1', ' Same ');
    s.edits.rename('p2', '');
    s.edits.rename('p3', 'Nope');
    expect(s.commitTabs).not.toHaveBeenCalled();
  });
});

describe('painting a page', () => {
  it('sets a fill, re-inking what is on the page and remembering what it replaced', () => {
    const s = setUp([{ id: 'p1' }, { id: 'p2' }]);
    s.edits.setBackground('p1', { fill: 'dark' });
    expect(s.tab().pages[0]!.background).toEqual({ fill: 'dark' });
    expect(s.tab().elements.filter((el) => el.ink === 'light')).toHaveLength(2);
    expect(calls.remember).toHaveBeenCalledWith('t', new Map([['p1', 'dark']]));
    expect(calls.track).toHaveBeenCalledWith('Tab', 'Changed', 'PageBackground');
  });

  it('sets a pattern with nothing to re-ink', () => {
    const s = setUp([{ id: 'p1' }]);
    s.edits.setBackground('p1', { pattern: 'dots' });
    expect(s.tab().pages[0]!.background).toEqual({ pattern: 'dots' });
    expect(calls.remember).not.toHaveBeenCalled();
    expect(calls.track).toHaveBeenCalledWith('Tab', 'Changed', 'PagePattern');
  });

  it("refuses a locked page, a page gone, the editor's own refusal, and what the page already wears", () => {
    const s = setUp([
      { id: 'p1', locked: true },
      { id: 'p2', fixed: true },
      { id: 'p3', background: { fill: 'red', pattern: 'dots' } },
    ]);
    s.edits.setBackground('p1', { fill: 'dark' });
    s.edits.setBackground('gone', { fill: 'dark' });
    s.edits.setBackground('p2', { pattern: 'dots' });
    s.edits.setBackground('p3', { fill: 'red' });
    expect(s.commitTabs).not.toHaveBeenCalled();
    // Without a rule of its own, the editor lets the pattern on.
    const plain = setUp([{ id: 'p2', fixed: true }], { model: PLAIN });
    plain.edits.setBackground('p2', { pattern: 'dots' });
    expect(plain.tab().pages[0]!.background).toEqual({ pattern: 'dots' });
  });

  it('writes nothing when the page went before the commit', () => {
    const s = setUp([{ id: 'p1' }]);
    s.base.commitTab((t) => ({ ...t, pages: [] }));
    s.edits.setBackground('p1', { fill: 'dark' });
    expect(s.tab().pages).toEqual([]);
  });
});

describe('previewing a fill', () => {
  it('draws every page of the unit re-inked, writing nothing', () => {
    const s = setUp([
      { id: 'p1', unit: 'a' },
      { id: 'p2', unit: 'a' },
    ]);
    s.edits.previewInk({ pageId: 'p2', patch: { fill: 'dark' } });
    const [tabId, shown, base] = calls.setPreview.mock.calls[0]! as [string, El[], El[]];
    expect(tabId).toBe('t');
    expect(shown.every((el) => el.ink === 'light')).toBe(true);
    expect(base).toBe(s.tab().elements);
    expect(s.commitTabs).not.toHaveBeenCalled();
  });

  it("puts this tab's preview back when there is nothing to draw", () => {
    const s = setUp([{ id: 'p1' }, { id: 'p3' }]);
    previewTab = 't';
    s.edits.previewInk(null);
    s.edits.previewInk({ pageId: 'gone', patch: { fill: 'dark' } });
    s.edits.previewInk({ pageId: 'p1', patch: { pattern: 'dots' } });
    // Nothing on the page to re-ink.
    s.edits.previewInk({ pageId: 'p3', patch: { fill: 'dark' } });
    expect(calls.clearPreview).toHaveBeenCalledTimes(4);
    // Another tab's preview is left alone.
    previewTab = 'other';
    s.edits.previewInk(null);
    s.edits.previewInk({ pageId: 'p3', patch: { fill: 'dark' } });
    expect(calls.clearPreview).toHaveBeenCalledTimes(4);
    expect(calls.setPreview).not.toHaveBeenCalled();
  });
});

describe('moving a page', () => {
  it("moves a page's unit along the row, and says whether it can", () => {
    const s = setUp([{ id: 'p1' }, { id: 'p2' }, { id: 'p3' }]);
    expect(s.edits.canMove('p1', -1)).toBe(false);
    expect(s.edits.canMove('p3', 1)).toBe(false);
    expect(s.edits.canMove('gone', 1)).toBe(false);
    expect(s.edits.canMove('p2', 1)).toBe(true);
    s.edits.movePage('p1', -1);
    expect(s.commitTabs).not.toHaveBeenCalled();
    s.edits.movePage('p1', 1);
    expect(s.tab().pages.map((p) => p.id)).toEqual(['p2', 'p1', 'p3']);
    expect(calls.track).toHaveBeenCalledWith('Tab', 'Changed', 'PageMoved');
  });

  it('moves nothing to where it already is, or for a page gone', () => {
    const s = setUp([{ id: 'p1' }, { id: 'p2' }]);
    s.edits.movePageTo('p1', 0);
    s.edits.movePageTo('gone', 1);
    expect(s.commitTabs).not.toHaveBeenCalled();
  });
});

describe('deleting a page', () => {
  it('deletes a page, the view gliding to the one after it, or the one before when the last goes', () => {
    const s = setUp([{ id: 'p1' }, { id: 'p2' }, { id: 'p3' }]);
    s.edits.removePage!('p2');
    expect(s.onGoTo).toHaveBeenCalledWith('p3');
    expect(s.tab().pages.map((p) => p.id)).toEqual(['p1', 'p3']);
    expect(s.tab().elements.map((el) => el.id)).toEqual(['e1', 'e2']);
    const first = setUp([{ id: 'p1' }, { id: 'p2' }]);
    first.edits.removePage!('p1');
    expect(first.onGoTo).toHaveBeenCalledWith('p2');
    const last = setUp([{ id: 'p1' }, { id: 'p2' }]);
    last.edits.removePage!('p2');
    expect(last.onGoTo).toHaveBeenCalledWith('p1');
    expect(calls.track).toHaveBeenCalledWith('Tab', 'Changed', 'PageRemoved');
  });

  it('lands on the first page of the unit after, else the last page of the unit before', () => {
    const s = setUp([{ id: 'p0' }, { id: 'a1', unit: 'a' }, { id: 'a2', unit: 'a' }, { id: 'p3' }]);
    s.edits.removePage!('p0');
    expect(s.onGoTo).toHaveBeenCalledWith('a1');
    const end = setUp([{ id: 'a1', unit: 'a' }, { id: 'a2', unit: 'a' }, { id: 'p3' }]);
    end.edits.removePage!('p3');
    expect(end.onGoTo).toHaveBeenCalledWith('a2');
  });

  it('goes nowhere when the unit after has no page to land on', () => {
    const model: typeof MODEL = {
      ...MODEL,
      pageUnits: (pages) => [...unitsOf(pages), { pageIds: [] }],
    };
    const s = setUp([{ id: 'p1' }], { model });
    s.edits.removePage!('p1');
    expect(s.onGoTo).not.toHaveBeenCalled();
    expect(s.tab().pages).toEqual([]);
  });

  it('empties the tab with its last page, bringing its start back', () => {
    dismissEmptyCard('t:pages');
    const s = setUp([{ id: 'p1' }]);
    s.edits.removePage!('p1');
    expect(s.tab()).toMatchObject({ pages: [], elements: [] });
    expect(emptyCardDismissed('t:pages')).toBe(false);
  });

  it('reads the last page again at commit time', () => {
    // A peer added a page since: only this one goes.
    const added = setUp([{ id: 'p1' }]);
    added.base.commitTab((t) => ({ ...t, pages: [...t.pages, { id: 'p9' }] }));
    added.edits.removePage!('p1');
    expect(added.tab().pages.map((p) => p.id)).toEqual(['p9']);
    // A peer locked it, or deleted it.
    const locked = setUp([{ id: 'p1' }]);
    locked.base.commitTab((t) => ({ ...t, pages: [{ id: 'p1', locked: true }] }));
    locked.edits.removePage!('p1');
    expect(locked.tab().pages).toHaveLength(1);
    const gone = setUp([{ id: 'p1' }]);
    gone.base.commitTab((t) => ({ ...t, pages: [{ id: 'p2' }] }));
    gone.edits.removePage!('p1');
    expect(gone.tab().pages.map((p) => p.id)).toEqual(['p2']);
  });

  it('deletes nothing locked or gone', () => {
    const s = setUp([{ id: 'p1', locked: true }, { id: 'p2' }]);
    s.edits.removePage!('p1');
    s.edits.removePage!('gone');
    expect(s.commitTabs).not.toHaveBeenCalled();
    expect(calls.track).not.toHaveBeenCalled();
  });
});

describe('counting what is on a page', () => {
  it('counts every page on the first ask, once for the set of edits', () => {
    const s = setUp([{ id: 'p1' }, { id: 'p2' }]);
    expect(calls.counts).not.toHaveBeenCalled();
    expect(s.edits.contentCount('p1')).toBe(2);
    expect(s.edits.contentCount('p2')).toBe(1);
    expect(s.edits.contentCount('gone')).toBe(0);
    expect(calls.counts).toHaveBeenCalledOnce();
  });
});
