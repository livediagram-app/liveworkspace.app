import { describe, expect, it } from 'vitest';
import {
  createShape,
  DRAFT_FLOW,
  DRAFT_TOUCH_MS,
  draftOf,
  holdsDraft,
  layOutPages,
  pagesOf,
  savedArticleOf,
  withDraftDiscarded,
  withDraftMade,
  withDraftSaved,
  type ArticleBlock,
  type ArticleFlow,
  type Tab,
} from '@liveknowledge/document';
import { liftTabs, lowerPage, lowerTabs, pageEditLens, pageReadLens } from './lens';

// docs/specs/030-knowledgebase/blueprints/editing.md "The choice": the editor works on a page through a lens.

const para = (id: string, text: string): ArticleBlock => ({
  id,
  type: 'paragraph',
  runs: text ? [{ text }] : [],
});
const flowOf = (...blocks: ArticleBlock[]): ArticleFlow => ({ blocks });
const textOf = (flow: ArticleFlow | undefined) =>
  flow?.blocks.map((b) => (b as { runs: { text: string }[] }).runs[0]?.text ?? '');

const page = (text = 'Saved', height = 400): Tab => ({
  id: 't1',
  name: 'Onboarding',
  elements: [],
  pages: [
    {
      id: 'p1',
      orientation: 'portrait',
      kind: 'article',
      flow: 'art-1',
      size: 'fit',
      fit: { width: 856, height },
    },
  ],
  articles: { 'art-1': flowOf(para('a', text)) },
});

const writer = (by = 'Priya', at = 1000) => ({ by, now: () => at });
// What a typing commit does through the lens: writes the saved flow's key.
const typed = (tab: Tab, text: string): Tab => ({
  ...tab,
  articles: { ...tab.articles, 'art-1': flowOf(para('a', text)) },
});
const laidOut = (tab: Tab, height: number): Tab => ({
  ...tab,
  pages: tab.pages!.map((p) => ({ ...p, fit: { ...p.fit!, height } })),
});

describe('the edit lens', () => {
  it('is the page itself while it has no draft, so entering edit mode changes nothing', () => {
    const tab = page();
    expect(pageEditLens(tab)).toBe(tab);
  });

  it("shows the draft under the saved flow's id, as tall as the draft, with no draft key", () => {
    const tab = withDraftMade(page(), flowOf(para('a', 'Draft')), 'Priya', 1, 900);
    const lens = pageEditLens(tab);
    expect(textOf(lens.articles!['art-1'])).toEqual(['Draft']);
    expect(lens.articles![DRAFT_FLOW]).toBeUndefined();
    expect(lens.draft).toBeUndefined();
    expect(lens.pages![0]!.fit!.height).toBe(900);
    expect(pageEditLens(tab)).toBe(lens);
  });

  it('hides half a draft', () => {
    const half = { ...page(), draft: { by: 'P', at: 1, base: {} } } as Tab;
    expect(holdsDraft(pageEditLens(half))).toBe(false);
  });
});

describe('the read lens', () => {
  it('is the saved page, locked for someone who could edit it', () => {
    const tab = withDraftMade(page(), flowOf(para('a', 'Draft')), 'Priya', 1);
    const lens = pageReadLens(tab, true);
    expect(textOf(lens.articles!['art-1'])).toEqual(['Saved']);
    expect(holdsDraft(lens)).toBe(false);
    expect(lens.locked).toBe(true);
    expect(pageReadLens(tab, true)).toBe(lens);
    expect(pageReadLens(tab, false).locked).toBeUndefined();
    const plain = page();
    expect(pageReadLens(plain, false)).toBe(plain);
  });
});

describe('lowering a change', () => {
  it('makes the draft on the first change and keeps the saved writing', () => {
    const real = page();
    const lifted = pageEditLens(real);
    const out = lowerPage(real, lifted, typed(lifted, 'Hello'), writer());
    expect(textOf(savedArticleOf(out))).toEqual(['Saved']);
    const draft = draftOf(out)!;
    expect(textOf(draft.flow)).toEqual(['Hello']);
    expect(draft.record.by).toBe('Priya');
    expect(draft.record.at).toBe(1000);
  });

  it('writes an existing draft, touching its record at most once a minute', () => {
    const real = withDraftMade(page(), flowOf(para('a', 'One')), 'Priya', 1000);
    const lifted = pageEditLens(real);
    const soon = lowerPage(real, lifted, typed(lifted, 'Two'), writer('Priya', 1000 + 5));
    expect(textOf(draftOf(soon)!.flow)).toEqual(['Two']);
    expect(soon.draft).toBe(real.draft);
    const later = lowerPage(
      real,
      lifted,
      typed(lifted, 'Two'),
      writer('Sam', 1000 + DRAFT_TOUCH_MS),
    );
    expect(draftOf(later)!.record.by).toBe('Sam');
    expect(textOf(savedArticleOf(later))).toEqual(['Saved']);
  });

  it("gives the draft its layout's height and keeps the saved page's", () => {
    const real = withDraftMade(page('Saved', 400), flowOf(para('a', 'Long')), 'Priya', 1000);
    const lifted = pageEditLens(real);
    const out = lowerPage(real, lifted, laidOut(lifted, 1200), writer());
    expect(out.pages![0]!.fit!.height).toBe(400);
    expect(draftOf(out)!.record.height).toBe(1200);
  });

  it("lets the saved page's own height settle with no draft", () => {
    const real = page('Saved', 400);
    const out = lowerPage(real, real, laidOut(real, 500), writer());
    expect(out.pages![0]!.fit!.height).toBe(500);
    expect(holdsDraft(out)).toBe(false);
  });

  // Keys typed are laid out at once and written when they pause: the height they ask for is never the saved page's.
  it("keeps the saved page's height from writing typed and not yet written, which the draft then takes", () => {
    const real = page('Saved', 400);
    expect(lowerPage(real, real, laidOut(real, 568), writer(), true)).toBe(real);
    // What else the layout settled stands (a margin note's marker beside its moved words).
    const el = createShape('square', 0, 0);
    const marked = { ...real, elements: [el] };
    const moved = { ...laidOut(marked, 568), elements: [{ ...el, y: 168 }] };
    const out = lowerPage(marked, marked, moved, writer(), true);
    expect(out.elements).toBe(moved.elements);
    expect(out.pages).toBe(real.pages);
    expect(holdsDraft(out)).toBe(false);
    const noted = { ...marked, elements: moved.elements };
    expect(lowerPage(marked, marked, noted, writer(), true)).toBe(noted);
    // Written, the draft is as tall as it; thrown away, the page is as it was saved.
    const drafted = lowerPage(real, real, typed(real, 'Longer'), writer());
    const lifted = pageEditLens(drafted);
    const grown = lowerPage(drafted, lifted, laidOut(lifted, 568), writer(), true);
    expect(draftOf(grown)!.record.height).toBe(568);
    expect(withDraftDiscarded(grown).pages![0]!.fit!.height).toBe(400);
  });

  it('keeps everything else the change made, and the real tab when it made nothing', () => {
    const real = withDraftMade(page(), flowOf(para('a', 'One')), 'Priya', 1000);
    const lifted = pageEditLens(real);
    expect(lowerPage(real, lifted, lifted, writer())).toBe(real);
    const renamed = lowerPage(real, lifted, { ...lifted, name: 'New' }, writer());
    expect(renamed.name).toBe('New');
    expect(textOf(draftOf(renamed)!.flow)).toEqual(['One']);
    const empty = { id: 'e', name: '', elements: [] } as Tab;
    const changed = { ...empty, name: 'x' };
    expect(lowerPage(empty, empty, changed, writer())).toBe(changed);
  });

  it('saves what was typed through the lens', () => {
    const real = page();
    const lifted = pageEditLens(real);
    const drafted = lowerPage(real, lifted, typed(lifted, 'Published'), writer());
    expect(textOf(savedArticleOf(withDraftSaved(drafted)))).toEqual(['Published']);
  });
});

describe('lifting and lowering the tabs', () => {
  it('lifts the page being edited only, and answers the same array when nothing changes', () => {
    const other = { ...page(), id: 't2' };
    const real = withDraftMade(page(), flowOf(para('a', 'D')), 'P', 1);
    const ts = [real, other];
    const lifted = liftTabs(ts, 't1');
    expect(lifted[1]).toBe(other);
    expect(textOf(lifted[0]!.articles!['art-1'])).toEqual(['D']);
    expect(liftTabs(ts, 'gone')).toBe(ts);
    expect(liftTabs([page()], 't1')).toEqual([page()]);
    expect(lowerTabs(ts, lifted, lifted, 't1', writer())).toBe(ts);
    expect(lowerTabs(ts, lifted, lifted.slice(), 't1', writer())).toBe(ts);
  });

  it('lowers the edited page and passes the others through as mapped', () => {
    const other = { ...page(), id: 't2' };
    const ts = [page(), other];
    const lifted = liftTabs(ts, 't1');
    const mapped = lifted.map((t) => (t.id === 't1' ? typed(t, 'New') : { ...t, name: 'Renamed' }));
    const out = lowerTabs(ts, lifted, mapped, 't1', writer());
    expect(textOf(draftOf(out[0]!)!.flow)).toEqual(['New']);
    expect(out[1]!.name).toBe('Renamed');
    // A tab the map added comes through as it is.
    const added = lowerTabs(ts, lifted, [...lifted, { ...page(), id: 't3' }], 't1', writer());
    expect(added).toHaveLength(3);
  });
});

describe('elements added while editing', () => {
  const el = (id: string, type = 'shape') =>
    ({ id, type, shape: 'square', x: 0, y: 0, width: 10, height: 10 }) as Tab['elements'][number];
  const add = (real: Tab, ...els: Tab['elements']) => {
    const lifted = pageEditLens(real);
    return lowerPage(real, lifted, { ...lifted, elements: [...lifted.elements, ...els] }, writer());
  };

  it('make a draft that names them, so Cancel leaves the page as it was', () => {
    const real = { ...page(), elements: [el('was')] };
    const once = add(real, el('a'));
    expect(draftOf(once)!.record.made).toEqual(['a']);
    expect(textOf(draftOf(once)!.flow)).toEqual(['Saved']);
    const twice = add(once, el('b'), el('note', 'article-note'));
    expect(draftOf(twice)!.record.made).toEqual(['a', 'b']);
    // Added with words, in one change, as a paste does.
    const lifted = pageEditLens(real);
    const both = lowerPage(
      real,
      lifted,
      typed({ ...lifted, elements: [el('was'), el('c')] }, 'New'),
      writer(),
    );
    expect(draftOf(both)!.record.made).toEqual(['c']);
    expect(withDraftDiscarded(both)).toEqual(real);
  });

  it('are not the ones moved or changed', () => {
    const real = { ...page(), elements: [el('one'), el('two')] };
    const lifted = pageEditLens(real);
    for (const elements of [
      [{ ...el('one'), x: 9 }, el('two')],
      [el('two'), el('one')],
    ] as Tab['elements'][])
      expect(holdsDraft(lowerPage(real, lifted, { ...lifted, elements }, writer()))).toBe(false);
  });

  it('stand beside the ones taken off, which Cancel puts back where they were', () => {
    const real = { ...page(), elements: [el('one'), el('note', 'article-note'), el('two')] };
    const having = (from: Tab, ...elements: Tab['elements']) =>
      lowerPage(from, pageEditLens(from), { ...pageEditLens(from), elements }, writer());
    const note = el('note', 'article-note');
    // Deleted, with no word changed.
    const deleted = having(real, el('one'), note);
    expect(draftOf(deleted)!.record.taken).toEqual([{ element: el('two'), after: 'one' }]);
    expect(withDraftDiscarded(deleted).elements.map((e) => e.id)).toEqual(['one', 'two', 'note']);
    // Cut, pasted under a new id, then the other deleted from over the copy.
    const pasted = having(having(real, note, el('two')), note, el('copy'), el('two'));
    const both = having(pasted, note, el('copy'));
    expect(draftOf(both)!.record).toMatchObject({
      made: ['copy'],
      taken: [
        { element: { id: 'two' }, after: null },
        { element: { id: 'one' }, after: null },
      ],
    });
    expect(withDraftDiscarded(both).elements.map((e) => e.id)).toEqual(['one', 'two', 'note']);
    // The copy taken off again leaves nothing to put back, and an Undo of the delete nothing at all.
    expect(draftOf(having(pasted, note, el('two')))!.record.taken).toHaveLength(1);
    const undone = having(deleted, el('one'), note, el('two'));
    expect(draftOf(undone)!.record).not.toHaveProperty('taken');
    expect(withDraftDiscarded(undone)).toEqual(real);
  });

  it('come back where the saved page has them when the drawing had moved before it was cut', () => {
    const zoneAt = (y: number) =>
      ({
        id: 'z',
        type: 'zone',
        zone: 'drawing',
        width: 300,
        height: 100,
        at: { page: 'p1', x: 48, y },
      }) as ArticleBlock;
    const bare = page('Saved', 900);
    const { x, y } = layOutPages(pagesOf(bare))[0]!.rect;
    const at = (id: string, top: number) => ({ ...el(id), x: x + 60, y: y + top });
    const real: Tab = {
      ...bare,
      elements: [at('under', 700), at('in', 120), at('over', 800)],
      articles: { 'art-1': flowOf(para('a', 'Saved'), zoneAt(100)) },
    };
    const step = (from: Tab, elements: Tab['elements'], ...blocks: ArticleBlock[]) => {
      const lens = pageEditLens(from);
      const articles = { ...lens.articles, 'art-1': flowOf(...blocks) };
      return lowerPage(from, lens, { ...lens, elements, articles }, writer());
    };
    // Lines typed above push the drawing down; the cut takes its block, then its shapes come off.
    const moved = step(
      real,
      [at('under', 700), at('in', 320), at('over', 800)],
      para('a', 'Saved'),
      para('b', 'New'),
      zoneAt(300),
    );
    const words = [para('a', 'Saved'), para('b', 'New')];
    const cut = step(moved, pageEditLens(moved).elements, ...words);
    const off = step(cut, [at('under', 700), at('over', 800)], ...words);
    for (const tab of [cut, off]) {
      expect(draftOf(tab)!.record.taken).toEqual([{ element: at('in', 120), after: 'under' }]);
      expect(withDraftDiscarded(tab)).toEqual(real);
    }
    // Deleted after it, one that stood over the drawing finds its place too.
    const both = step(off, [at('under', 700)], ...words);
    expect(withDraftDiscarded(both)).toEqual(real);
    // Undone, the drawing is the page's own again.
    const back = step(off, pageEditLens(moved).elements, ...words, zoneAt(300));
    expect(draftOf(back)!.record).not.toHaveProperty('taken');
    expect(withDraftDiscarded(back)).toEqual(real);
  });

  it('are kept as made on a page whose writing is gone', () => {
    const real = { ...page(), articles: {} };
    expect(holdsDraft(add(real, el('a')))).toBe(false);
  });
});
