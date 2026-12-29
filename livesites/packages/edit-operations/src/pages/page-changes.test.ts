import { describe, expect, it } from 'vitest';
import type { PageChange } from '@livesites/api-schema';
import {
  pagesOf,
  layOutPages,
  MAX_PAGES,
  startComponentEdit,
  type Element,
  type Page,
  type Tab,
} from '@livesites/design';
import { getBuiltInTheme } from '@livesites/design';
import { layoutCatalogueFor } from '@livesites/templates';
import { applyPageChanges, backgroundPatch } from './page-changes';
import { pageSummaries } from './summary';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';

// docs/specs/024-agents/pages-for-agents.md "Which tab", "Naming a page", "change_pages".

const counter = (prefix: string) => {
  let n = 0;
  return () => `${prefix}-${++n}`;
};
const ids = () => ({ page: counter('pg') });

const box = (id: string, x: number, y: number): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y,
  width: 40,
  height: 40,
});

const tabOf = (extra: Partial<Tab> = {}): Tab => ({
  id: 't',
  name: 'T',
  elements: [],
  opensIn: 'pages',
  ...extra,
});

const page = (id: string, extra: Partial<Page> = {}): Page => ({
  id,
  orientation: 'portrait',
  ...extra,
});

// A named desktop page: a page of a chosen kind, kept when another is added.
const mark = (id: string, extra: Partial<Page> = {}): Page =>
  page(id, { kind: 'wireframe', size: 'device', device: 'browser', name: 'Mark', ...extra });
// A desktop page asked for, as most of a site's pages are.
const desk = { op: 'add', kind: 'wireframe', device: 'browser' } as const;
// The first desktop layout, a site's landing page.
const landing = layoutCatalogueFor('wireframe', 'computer').layouts[0]!;

const onPage = (pages: Page[], index: number, id: string): Element => {
  const r = layOutPages(pages)[index]!.rect;
  return box(id, r.x + r.width / 2 - 20, r.y + r.height / 2 - 20);
};

const run = (tab: Tab, changes: PageChange[]) => {
  const out = applyPageChanges(tab, changes, ids());
  if ('refusal' in out) throw new Error(`${out.refusal.code}: ${out.refusal.message}`);
  return out;
};
const refusal = (tab: Tab, changes: PageChange[]) => {
  const out = applyPageChanges(tab, changes, ids());
  if (!('refusal' in out)) throw new Error('expected a refusal');
  return out.refusal;
};
const kinds = (tab: Tab) => pageSummaries(tab).map((p) => p.kind);

describe('fresh ids and the unexpected', () => {
  it('mints its own page ids when none are given', () => {
    const out = applyPageChanges(tabOf({ pages: [mark('p1')] }), [desk]);
    if ('refusal' in out) throw new Error('refused');
    expect(pagesOf(out.tab)[1]!.id).toMatch(/^page-/);
  });

  it('lets an error that is not a refusal through', () => {
    const hostile = {
      get op(): never {
        throw new TypeError('boom');
      },
    } as unknown as PageChange;
    expect(() => applyPageChanges(tabOf(), [hostile])).toThrow('boom');
  });
});

describe('which tab', () => {
  it('refuses a locked tab', () => {
    expect(refusal(tabOf({ locked: true }), [desk]).code).toBe('tab_locked');
  });
});

describe('adding', () => {
  it('turns the fresh tab’s empty first page into the page asked for', () => {
    const out = run(tabOf(), [desk]);
    expect(kinds(out.tab)).toEqual(['wireframe']);
    expect(out.lines).toEqual(['Added page 1 (wireframe, Browser): device browser.']);
  });

  it('turns a blank of the kind asked for (a Blank Desktop Page’s one empty browser) into the page asked for', () => {
    const blank = tabOf({
      pages: [page('p1', { kind: 'wireframe', size: 'device', device: 'browser' })],
    });
    const out = run(blank, [
      { ...desk, name: 'Cover', layout: landing.id },
      { ...desk, name: 'Problem' },
    ]);
    expect(pagesOf(out.tab).map((p) => [p.id, p.name])).toEqual([
      ['p1', 'Cover'],
      ['pg-1', 'Problem'],
    ]);
    // Of another device, named or holding anything, the one page stays and the new one follows it.
    const screen = page('p1', {
      kind: 'wireframe',
      size: 'device',
      device: 'iphone',
      name: 'Home',
    });
    expect(
      pagesOf(
        run(tabOf({ pages: [screen] }), [{ op: 'add', kind: 'wireframe', device: 'ipad' }]).tab,
      ),
    ).toHaveLength(2);
    const named = tabOf({ pages: [mark('p1', { name: 'Title' })] });
    expect(pagesOf(run(named, [desk]).tab)).toHaveLength(2);
  });

  it('takes an unnamed empty screen only for its own device', () => {
    // An unnamed, empty iPhone screen asked for an iPad: it stays and the iPad follows, rather than the add
    // saying "device ipad" over the iPhone it kept.
    const iphone = page('p1', { kind: 'wireframe', size: 'device', device: 'iphone' });
    const ipad = run(tabOf({ pages: [iphone] }), [
      { op: 'add', kind: 'wireframe', device: 'ipad' },
    ]);
    expect(pagesOf(ipad.tab).map((p) => p.device)).toEqual(['iphone', 'ipad']);
    expect(ipad.lines[0]).toContain('page 2');
    const same = run(tabOf({ pages: [iphone] }), [
      { op: 'add', kind: 'wireframe', device: 'iphone' },
    ]);
    expect(pagesOf(same.tab)).toHaveLength(1);
  });

  it('never takes a page the same call added as a blank', () => {
    const out = run(tabOf(), [desk, { ...desk, name: 'Two' }]);
    expect(pagesOf(out.tab).map((p) => p.name ?? null)).toEqual([null, 'Two']);
  });

  it('adds after the last page, with its fields, a layout and a place', () => {
    const tab = tabOf({ pages: [mark('p1'), mark('p2')] });
    const layout = landing;
    const out = run(tab, [
      {
        ...desk,
        name: 'Cover',
        background: { color: '#0f172a' },
        layout: layout.id,
        at: 1,
      },
    ]);
    const pages = pagesOf(out.tab);
    expect(pages.map((p) => p.id)).toEqual(['pg-1', 'p1', 'p2']);
    expect(pages[0]).toMatchObject({ kind: 'wireframe', name: 'Cover' });
    expect(out.tab.elements.length).toBeGreaterThan(0);
    expect(out.lines[0]).toBe(
      `Added page 1 (wireframe, Browser) from layout ${layout.label}: name "Cover", background #0f172a, device browser.`,
    );
  });

  it('adds screens of any device to a wireframe tab', () => {
    const desks = run(tabOf({ pages: [mark('p1')] }), [desk]);
    expect(kinds(desks.tab)).toEqual(['wireframe', 'wireframe']);
    const screen = page('w1', {
      kind: 'wireframe',
      size: 'device',
      device: 'iphone',
      name: 'Home',
    });
    const out = run(tabOf({ pages: [screen] }), [
      { op: 'add', kind: 'wireframe' },
      { op: 'add', kind: 'wireframe', device: 'ipad' },
    ]);
    expect(kinds(out.tab)).toEqual(['wireframe', 'wireframe', 'wireframe']);
    expect(out.lines[1]).toBe('Added page 3 (wireframe, iPad): device ipad.');
  });

  // docs/specs/007-editor/pages-mode.md "One kind a tab".
  it('one kind a tab: refuses a page of a kind other than the first page’s', () => {
    // A blank first page holding something has no kind yet: it takes no add.
    const blank = tabOf({
      pages: [page('p1')],
      elements: [onPage([page('p1')], 0, 'b')],
    });
    const r = refusal(blank, [desk]);
    expect(r).toMatchObject({ code: 'kind_not_offered', change: 0 });
    expect(r.message).toBe(
      'This tab holds blank pages: every page of a tab is one kind, and a site has one tab.',
    );
    // The fresh tab's unchosen, empty first page still takes a wireframe page.
    expect(kinds(run(tabOf(), [desk]).tab)).toEqual(['wireframe']);
  });

  it('refuses a size the kind lacks', () => {
    const r = refusal(tabOf({ pages: [page('p1')] }), [{ ...desk, size: 'a4' }]);
    expect(r).toMatchObject({ code: 'size_not_offered', change: 0 });
    expect(r.message).toContain('takes the sizes device');
  });

  it('refuses a layout of another kind', () => {
    const r = refusal(tabOf({ pages: [page('p1')] }), [{ ...desk, layout: 'title' }]);
    expect(r.code).toBe('layout_unknown');
    expect(r.message).toContain('No wireframe layout "title".');
    expect(r.message).toContain('A wireframe page takes the layouts');
  });

  // docs/specs/024-agents/pages-for-agents.md "A layout by its plain name".
  it('reads a layout by its plain name, and names the closest on a near miss', () => {
    const out = run(tabOf({ pages: [page('p1')] }), [{ ...desk, layout: 'pricing' }]);
    expect(out.lines[0]).toContain('from layout Pricing');
    expect(
      refusal(tabOf({ pages: [page('p1')] }), [{ ...desk, layout: 'pricng' }]).message,
    ).toContain('No wireframe layout "pricng". Closest: wf-pricing.');
    expect(
      refusal(tabOf({ pages: [page('p1')] }), [{ ...desk, layout: 'zzzzqqqq' }]).message,
    ).toContain('No wireframe layout "zzzzqqqq". A wireframe page takes the layouts');
  });

  it('refuses a layout on a blank page, which takes none', () => {
    const r = refusal(tabOf({ pages: [page('p1')] }), [{ op: 'layout', page: 1, layout: 'title' }]);
    expect(r.code).toBe('layout_unknown');
    expect(r.message).toBe('A blank page takes no layouts: add a wireframe page for one.');
  });

  it('refuses past the page limit', () => {
    const full = tabOf({
      pages: Array.from({ length: MAX_PAGES }, (_, i) => mark(`p${i}`)),
    });
    expect(refusal(full, [desk]).code).toBe('page_limit');
  });
});

describe('naming a page', () => {
  const tab = tabOf({ pages: [page('p1', { name: 'Cover Page' }), page('p2'), page('p3')] });

  it('by id, place, place as text, or name with case and spacing aside', () => {
    for (const ref of ['p2', 2, '2']) {
      const out = run(tab, [{ op: 'set', page: ref, name: 'X' }]);
      expect(pagesOf(out.tab)[1]!.name).toBe('X');
    }
    const out = run(tab, [{ op: 'set', page: 'cover-page', name: 'Front' }]);
    expect(pagesOf(out.tab)[0]!.name).toBe('Front');
  });

  it('reads places against the pages as earlier changes left them', () => {
    const out = run(tab, [
      { op: 'delete', page: 2 },
      { op: 'set', page: 2, name: 'Was third' },
    ]);
    expect(pagesOf(out.tab).find((p) => p.id === 'p3')!.name).toBe('Was third');
  });

  it('refuses an unknown page, listing the pages', () => {
    const r = refusal(tab, [{ op: 'set', page: 9, name: 'X' }]);
    expect(r.code).toBe('page_unknown');
    expect(r.message).toContain('1 Cover Page (blank), 2 (blank), 3 (blank)');
    expect(refusal(tab, [{ op: 'delete', page: 'nope' }]).code).toBe('page_unknown');
  });
});

describe('setting', () => {
  it('sets each field and says what it set', () => {
    const tab = tabOf({ pages: [page('p1')] });
    const out = run(tab, [
      {
        op: 'set',
        page: 1,
        name: '',
        orientation: 'landscape',
        background: { gradient: ['#000000', '#ffffff'], pattern: 'grid' },
        locked: true,
      },
    ]);
    expect(pagesOf(out.tab)[0]).toMatchObject({ orientation: 'landscape', locked: true });
    expect(out.lines[0]).toBe(
      'Set page 1: no name, landscape, background gradient #000000 → #ffffff, grid pattern, locked.',
    );
  });

  it('keeps a picture background through a pattern change, and a colour replaces it', () => {
    const picture = {
      kind: 'image' as const,
      imageId: 'img-1',
      overlay: { kind: 'dark' as const, strength: 0.6 },
    };
    const tab = tabOf({ pages: [page('p1', { background: { fill: picture } })] });
    expect(pageSummaries(tab)[0]!.background).toBe('image, dark 60%');
    const patterned = run(tab, [{ op: 'set', page: 1, background: { pattern: 'dots' } }]);
    expect(pagesOf(patterned.tab)[0]!.background).toEqual({
      fill: picture,
      pattern: 'dots',
    });
    const coloured = run(tab, [{ op: 'set', page: 1, background: { color: '#fef9c3' } }]);
    expect(pagesOf(coloured.tab)[0]!.background).toEqual({
      fill: { kind: 'solid', color: '#fef9c3' },
    });
  });

  it('unlocks before editing, and refuses an edit of a locked page', () => {
    const tab = tabOf({ pages: [page('p1', { locked: true })] });
    expect(refusal(tab, [{ op: 'set', page: 1, name: 'A' }]).code).toBe('page_locked');
    const out = run(tab, [{ op: 'set', page: 1, name: 'A', locked: false }]);
    expect(pagesOf(out.tab)[0]).toMatchObject({ name: 'A' });
    expect(pagesOf(out.tab)[0]!.locked).toBeUndefined();
  });

  it('refuses a turn of a browser page, whose device decides its shape, and takes a pattern on one', () => {
    const tab = tabOf({ pages: [mark('s'), mark('l', { name: 'Other' })] });
    expect(refusal(tab, [{ op: 'set', page: 1, orientation: 'landscape' }]).code).toBe(
      'no_orientation',
    );
    const patterned = run(tab, [{ op: 'set', page: 2, background: { pattern: 'dots' } }]);
    expect(pagesOf(patterned.tab)[1]!.background).toMatchObject({ pattern: 'dots' });
  });

  it('says the paper and no pattern in words', () => {
    const tab = tabOf({
      pages: [
        page('p1', { background: { fill: { kind: 'solid', color: '#000' }, pattern: 'dots' } }),
      ],
    });
    const out = run(tab, [{ op: 'set', page: 1, background: { paper: true, pattern: 'none' } }]);
    expect(out.lines[0]).toBe('Set page 1: background paper, no pattern.');
  });

  it('reads a background input as the patch it means', () => {
    expect(backgroundPatch({ paper: true })).toEqual({ fill: undefined });
    expect(backgroundPatch({ pattern: 'none' })).toEqual({ pattern: undefined });
    expect(backgroundPatch({ gradient: ['#000', '#fff'], angle: 90 })).toEqual({
      fill: { kind: 'gradient', from: '#000', to: '#fff', angle: 90 },
    });
  });
});

describe('laying out, moving, duplicating, deleting', () => {
  it('lays a page out in place of what was on it', () => {
    const pages = [mark('p1')];
    const tab = tabOf({ pages, elements: [onPage(pages, 0, 'old')] });
    const layout = landing;
    const out = run(tab, [{ op: 'layout', page: 1, layout: layout.id }]);
    expect(out.tab.elements.some((e) => e.id === 'old')).toBe(false);
    expect(out.lines[0]).toBe(`Laid out page 1 as ${layout.label} (replaced 1 element).`);
  });

  it('moves a page to a place', () => {
    const tab = tabOf({ pages: [page('p1'), page('p2'), page('p3')] });
    const out = run(tab, [{ op: 'move', page: 'p3', to: 1 }]);
    expect(pagesOf(out.tab).map((p) => p.id)).toEqual(['p3', 'p1', 'p2']);
    expect(out.lines[0]).toBe('Moved page p3 to 1.');
    expect(pagesOf(run(tab, [{ op: 'move', page: 1, to: 99 }]).tab).map((p) => p.id)).toEqual([
      'p2',
      'p3',
      'p1',
    ]);
  });

  it('duplicates a page', () => {
    const out = run(tabOf({ pages: [page('p1'), page('p2')] }), [{ op: 'duplicate', page: 1 }]);
    expect(out.lines).toEqual(['Duplicated page 1 as page 2.']);
    expect(pagesOf(out.tab)).toHaveLength(3);
  });

  it('deletes a page with what is on it', () => {
    const pages = [page('p1'), page('p2'), page('p3')];
    const tab = tabOf({ pages, elements: [onPage(pages, 1, 'x')] });
    const out = run(tab, [
      { op: 'delete', page: 2 },
      { op: 'delete', page: 'p3' },
    ]);
    expect(pagesOf(out.tab).map((p) => p.id)).toEqual(['p1']);
    expect(out.tab.elements).toEqual([]);
    expect(out.lines).toEqual([
      'Deleted page 2 and 1 element on it.',
      'Deleted page 2 and 0 elements on it.',
    ]);
    expect(refusal(tabOf({ pages: [page('p1')] }), [{ op: 'delete', page: 1 }]).code).toBe(
      'last_page',
    );
  });

  // The benchmark's I4: an agent replacing a starter page wrote [add, delete 1], and the add had taken that page.
  it('takes a delete of the blank an earlier add took as done, deleting nothing', () => {
    const fresh = run(tabOf(), [
      { ...desk, name: 'Home' },
      { op: 'delete', page: 1 },
    ]);
    expect(pagesOf(fresh.tab).map((p) => [p.kind, p.name])).toEqual([['wireframe', 'Home']]);
    expect(fresh.lines[1]).toBe(
      'Page 1 was the empty first page, which change 1 made the page it added; nothing deleted.',
    );
    // With a second page added, the first is kept too, by place or by the blank's id.
    for (const ref of [1, 'p1'] as const) {
      const deck = run(tabOf({ pages: [mark('p1', { name: undefined })] }), [
        { ...desk, name: 'Cover' },
        { ...desk, name: 'Problem' },
        { op: 'delete', page: ref },
      ]);
      expect(pagesOf(deck.tab).map((p) => p.name)).toEqual(['Cover', 'Problem']);
    }
    // A page the call appended is deleted as asked.
    const appended = run(tabOf({ pages: [mark('p1', { name: 'One' })] }), [
      { ...desk, name: 'Two' },
      { op: 'delete', page: 2 },
    ]);
    expect(pagesOf(appended.tab).map((p) => p.id)).toEqual(['p1']);
  });

  it('takes a delete of a page an earlier delete took, by its id or its name, as done', () => {
    const pages = [page('s1'), page('a1', { name: 'Chapter 1' })];
    const out = run(tabOf({ pages }), [
      { op: 'delete', page: 'a1' },
      { op: 'delete', page: 'a1' },
      { op: 'delete', page: 'Chapter 1' },
    ]);
    expect(pagesOf(out.tab).map((p) => p.id)).toEqual(['s1']);
    expect(out.lines).toEqual([
      'Deleted page 2 and 0 elements on it.',
      'Page a1 went with what an earlier delete in this change took.',
      'Page Chapter 1 went with what an earlier delete in this change took.',
    ]);
  });

  it('stops at the first refusal and writes nothing, naming the change', () => {
    const tab = tabOf({ pages: [page('p1')] });
    const r = refusal(tab, [desk, { op: 'delete', page: 7 }]);
    expect(r).toMatchObject({ code: 'page_unknown', change: 1 });
  });
});

describe('the answer', () => {
  it('lists each page with its rectangle and what is on it', () => {
    const pages = [
      page('p1', {
        name: 'One',
        background: { fill: { kind: 'solid', color: '#fff' }, pattern: 'dots' },
      }),
      mark('s', { name: undefined, locked: true }),
    ];
    const tab = tabOf({ pages, elements: [onPage(pages, 0, 'b')] });
    const [one, two] = pageSummaries(tab);
    expect(one).toMatchObject({
      place: 1,
      name: 'One',
      kind: null,
      size: 'a4',
      orientation: 'portrait',
      background: '#fff, dots pattern',
      elements: 1,
    });
    expect(one!.rect.width).toBe(794);
    expect(two).toMatchObject({
      kind: 'wireframe',
      orientation: null,
      locked: true,
      background: null,
    });
  });
});

describe('worst case', () => {
  it('applies 50 changes on a 100-page tab with 2,000 elements in budget', () => {
    const pages = Array.from({ length: MAX_PAGES - 1 }, (_, i) => page(`p${i}`));
    const elements = Array.from({ length: 2000 }, (_, i) =>
      onPage(pages, i % pages.length, `e${i}`),
    );
    const tab = tabOf({ pages, elements });
    const changes: PageChange[] = Array.from({ length: 50 }, (_, i) =>
      i % 2
        ? { op: 'move', page: (i % 90) + 1, to: 1 }
        : { op: 'set', page: (i % 90) + 1, name: `N${i}` },
    );
    const started = cpuNowMs();
    run(tab, changes);
    // Measured 29 to 57 ms on a loaded machine (load average 50); held at 2,000 ms for CI under load.
    expect(cpuNowMs() - started).toBeLessThan(cpuBudgetMs(2000));
  });
});

// docs/specs/007-editor/pages-mode.md "Layouts": a layout placed on a themed tab takes the theme where it sets no
// colour, as any element made on the tab does.
describe('a layout on a themed tab', () => {
  it('takes the tab’s theme', () => {
    const out = run(tabOf({ pages: [mark('p1')], theme: 'mocha' }), [
      { op: 'layout', page: 1, layout: 'wf-team' },
    ]);
    const circle = out.tab.elements.find((el) => el.type === 'shape' && el.shape === 'circle');
    expect(circle?.strokeColor).toBe(getBuiltInTheme('mocha').elementStroke);
  });
});

// docs/specs/024-agents/pages-for-agents.md "change_pages": apply_background_to_all, the
// Background tab's Apply to All.
describe('giving every page of a kind one background', () => {
  const sheet = (id: string, extra: Partial<Page> = {}) => mark(id, { name: undefined, ...extra });

  it('sets a page, then gives every other page of its kind its background, in one call', () => {
    const tab = tabOf({ pages: [sheet('s1'), sheet('s2'), page('i1'), sheet('s3')] });
    const out = run(tab, [
      { op: 'set', page: 1, background: { gradient: ['#1e1b4b', '#4c1d95'] } },
      { op: 'apply_background_to_all', page: 1 },
    ]);
    expect(out.lines[1]).toBe('Gave 2 other wireframe pages the background of page 1.');
    const bg = Object.fromEntries(pageSummaries(out.tab).map((p) => [p.id, p.background]));
    expect(bg.s2).toBe(bg.s1);
    expect(bg.s3).toBe(bg.s1);
    expect(bg.i1).toBeNull();
  });

  it('says how many locked pages kept their own', () => {
    const tab = tabOf({
      pages: [
        sheet('s1', { background: { fill: { kind: 'solid', color: '#0f172a' } } }),
        sheet('s2', { locked: true }),
        sheet('s3'),
      ],
    });
    expect(run(tab, [{ op: 'apply_background_to_all', page: 's1' }]).lines[0]).toBe(
      'Gave 1 other wireframe page the background of page 1; 1 locked kept their own.',
    );
  });

  it('is refused with no other page of the kind', () => {
    const tab = tabOf({ pages: [sheet('s1'), page('i1')] });
    expect(refusal(tab, [{ op: 'apply_background_to_all', page: 1 }])).toMatchObject({
      code: 'no_other_pages',
      change: 0,
    });
  });
});

// docs/specs/007-editor/wireframe-pages.md: an agent adds a wireframe page in its device and sets its
// frame look and system bars.
describe('wireframe pages', () => {
  it('adds a page in its device, saying the device, the frame look and the bars', () => {
    const home = page('p1', { kind: 'wireframe', size: 'device', device: 'iphone', name: 'Home' });
    const out = run(tabOf({ pages: [home] }), [
      { op: 'add', kind: 'wireframe', device: 'watch', frameLook: 'dark', systemBars: false },
    ]);
    const added = pagesOf(out.tab)[1]!;
    expect(added).toMatchObject({
      kind: 'wireframe',
      device: 'watch',
      frameLook: 'dark',
      systemBars: false,
    });
    expect(out.lines.join(' ')).toContain('device watch');
    expect(out.lines.join(' ')).toContain('frame dark');
    expect(out.lines.join(' ')).toContain('no system bars');
  });

  it('sets a wireframe page’s look and bars back on', () => {
    const tab = tabOf({
      pages: [
        page('w', { kind: 'wireframe', size: 'device', device: 'iphone', systemBars: false }),
      ],
    });
    const out = run(tab, [{ op: 'set', page: 1, frameLook: 'outline', systemBars: true }]);
    expect(pagesOf(out.tab)[0]).toMatchObject({ frameLook: 'outline' });
    expect(pagesOf(out.tab)[0]!.systemBars).toBeUndefined();
    expect(out.lines.join(' ')).toContain('frame outline');
    expect(out.lines.join(' ')).toContain('system bars');
    const barsOnly = run(tab, [{ op: 'set', page: 1, systemBars: true }]);
    expect(barsOnly.lines.join(' ')).not.toContain('frame');
    const lookOnly = run(tab, [{ op: 'set', page: 1, frameLook: 'light' }]);
    expect(lookOnly.lines.join(' ')).not.toContain('system bars');
  });

  it('refuses a device on a page added with no kind, since a device is a wireframe page’s alone', () => {
    const why = refusal(tabOf({ pages: [page('p1')] }), [
      { op: 'add', device: 'iphone' } as unknown as PageChange,
    ]);
    expect(why.code).toBe('not_a_wireframe');
  });

  it('refuses a frame look on a page that is not a wireframe', () => {
    expect(
      refusal(tabOf({ pages: [page('p1')] }), [{ op: 'set', page: 1, frameLook: 'dark' }]).code,
    ).toBe('not_a_wireframe');
  });

  it('refuses the bars on a page that is not a wireframe, rather than saying they were set', () => {
    const why = refusal(tabOf({ pages: [page('p1')] }), [
      { op: 'set', page: 1, systemBars: false },
    ]);
    expect(why.code).toBe('not_a_wireframe');
    expect(why.message).toMatch(/^A blank page has no device/);
    expect(
      refusal(tabOf({ pages: [page('p1')] }), [{ op: 'set', page: 1, frameLook: 'dark' }]).message,
    ).toMatch(/^A blank page has no device/);
  });

  it("names the page's size by its device", () => {
    const out = run(tabOf({ pages: [page('p1')] }), [
      { op: 'add', kind: 'wireframe', device: 'ipad', orientation: 'landscape' },
      { op: 'add', kind: 'wireframe', device: 'laptop' },
    ]);
    expect(out.lines[0]).toContain('(wireframe, iPad landscape)');
    expect(out.lines[1]).toContain('(wireframe, Laptop)');
  });
});

// pages-for-agents.md "tab_style": the editor's theme pick, in the light half.
describe('restyling the tab', () => {
  const ocean = getBuiltInTheme('ocean', 'light');
  const forest = getBuiltInTheme('forest', 'light');
  const themed = { ...box('themed', 0, 0), fillColor: ocean.elementFill } as Element;
  const chosen = { ...box('chosen', 50, 0), fillColor: '#123456' } as Element;

  it('moves a colour on the old theme, keeps a chosen one and sets the theme, finish and font', () => {
    const out = run(tabOf({ theme: 'ocean', elements: [themed, chosen] }), [
      { op: 'tab_style', theme: 'forest', finish: 'sketch', font: 'poppins' },
    ]);
    expect(out.tab).toMatchObject({ theme: 'forest', finish: 'sketch', font: 'poppins' });
    expect(out.tab.elements[0]).toMatchObject({ fillColor: forest.elementFill });
    expect(out.tab.elements[1]).toMatchObject({ fillColor: '#123456' });
    expect(out.lines).toEqual(['Restyled the tab: theme forest, finish sketch, font poppins.']);
  });

  it('keeps every element colour on a tab set to Keep as They Are', () => {
    const out = run(tabOf({ theme: 'ocean', keepElementColours: true, elements: [themed] }), [
      { op: 'tab_style', theme: 'forest' },
    ]);
    expect(out.tab.theme).toBe('forest');
    expect(out.tab.elements[0]).toBe(themed);
  });

  it('sets a finish alone without touching the colours', () => {
    const before = tabOf({ theme: 'ocean', elements: [themed] });
    const out = run(before, [{ op: 'tab_style', finish: 'marker' }]);
    expect(out.tab).toMatchObject({ theme: 'ocean', finish: 'marker' });
    expect(out.tab.elements).toBe(before.elements);
  });

  it('refuses a locked tab', () => {
    expect(refusal(tabOf({ locked: true }), [{ op: 'tab_style', theme: 'forest' }]).code).toBe(
      'tab_locked',
    );
  });
});

// docs/specs/009-elements/components.md "Editing the main": the page takes the session with it, parts drawn past the
// page included.
describe('deleting a page with a component being edited on it', () => {
  it('leaves none of its parts behind', () => {
    const pages = [mark('a'), mark('b')];
    const at = onPage(pages, 1, 'top') as { x: number; y: number };
    const instance = { ...box('top', at.x, at.y), shape: 'instance', componentId: 'c' } as Element;
    const main = {
      id: 'c',
      name: 'C',
      width: 40,
      height: 40,
      updatedAt: 1,
      elements: [box('in', 0, 0), box('far', 9000, 9000)],
    };
    const elements = startComponentEdit([instance, onPage(pages, 0, 'keep')], 'top', main, 'me');
    expect(elements).toHaveLength(4);
    const out = run(tabOf({ pages, elements }), [{ op: 'delete', page: 'b' }]);
    expect(out.tab.elements.map((e) => e.id)).toEqual(['keep']);
  });
});
