import { describe, expect, it } from 'vitest';
import {
  deckFollowingPages,
  deckWithCopiedPageSlides,
  deckWithPageSlideDetails,
  GoneSlides,
  GONE_SLIDES_MAX,
  deckPagesKey,
  pageSlideIdFor,
} from './slide-deck-pages';
import type { Deck, Slide } from './slide-deck';
import { LEGACY_NOTE_CARD_ID, slideNoteCards } from './slide-notes';
import type { Page } from './page';
import type { Tab } from './index';

// docs/specs/007-editor/pages-mode.md "Slides": slide pages are in the deck, in page order.

const slidePage = (id: string): Page => ({ id, orientation: 'landscape', kind: 'slide' });
const infoPage = (id: string): Page => ({
  id,
  orientation: 'portrait',
  kind: 'infographic',
});
const deckTab = (id: string, pages: Page[] | undefined): Tab => ({
  id,
  name: id,
  elements: [],
  ...(pages ? { pages } : {}),
});
const pageSlide = (tabId: string, pageId: string, extra: Partial<Slide> = {}): Slide => ({
  id: `s-${tabId}-${pageId}`,
  tabId,
  elementIds: [],
  pageId,
  ...extra,
});
const elementSlide = (id: string, tabId: string): Slide => ({ id, tabId, elementIds: ['e'] });
const pagesOf = (deck: Deck) => deck.slides.map((s) => s.pageId ?? s.id);

describe('deckFollowingPages', () => {
  it('puts every slide page of a new deck in, in page order, and nothing else', () => {
    const tab = deckTab('t', [slidePage('a'), infoPage('i'), slidePage('b'), slidePage('c')]);
    const deck = deckFollowingPages({ slides: [] }, [tab]);
    expect(pagesOf(deck)).toEqual(['a', 'b', 'c']);
    expect(deck.slides[0]).toEqual({
      id: pageSlideIdFor('t', 'a'),
      tabId: 't',
      elementIds: [],
      pageId: 'a',
    });
  });

  it('follows a reorder of the pages in the slots the page slides hold, other slides staying put', () => {
    const before: Deck = {
      slides: [
        pageSlide('t', 'a', { notes: 'Open strong' }),
        elementSlide('x', 'other'),
        pageSlide('t', 'b'),
        pageSlide('t', 'c', { hidden: true }),
      ],
    };
    const tab = deckTab('t', [slidePage('c'), slidePage('a'), slidePage('b')]);
    const after = deckFollowingPages(before, [tab]);
    expect(pagesOf(after)).toEqual(['c', 'x', 'a', 'b']);
    // Each slide moves whole: its notes and hidden flag go with it.
    expect(after.slides[0]).toBe(before.slides[3]);
    expect(after.slides[2]).toBe(before.slides[0]);
  });

  it("adds a new slide page's slide in the tab's run", () => {
    const before: Deck = { slides: [pageSlide('t', 'a'), elementSlide('x', 'other')] };
    const tab = deckTab('t', [slidePage('a'), slidePage('new')]);
    expect(pagesOf(deckFollowingPages(before, [tab]))).toEqual(['a', 'new', 'x']);
  });

  // pages-mode.md "Where a new page goes": a slide added after the one someone is on takes that place in the deck too.
  it('puts a slide added between two slides between their slides', () => {
    const before: Deck = { slides: [pageSlide('t', 'a'), pageSlide('t', 'b')] };
    const tab = deckTab('t', [slidePage('a'), slidePage('new'), slidePage('b')]);
    expect(pagesOf(deckFollowingPages(before, [tab]))).toEqual(['a', 'new', 'b']);
  });

  it('orders a page slide of an infographic page with the rest, but never adds one', () => {
    const before: Deck = { slides: [pageSlide('t', 'b'), pageSlide('t', 'i')] };
    const tab = deckTab('t', [infoPage('i'), slidePage('b'), infoPage('j')]);
    expect(pagesOf(deckFollowingPages(before, [tab]))).toEqual(['i', 'b']);
  });

  it('keeps a duplicated slide beside its page, and drops a slide of a deleted page', () => {
    const copy = pageSlide('t', 'a', { id: 'copy' });
    const before: Deck = {
      slides: [pageSlide('t', 'b'), pageSlide('t', 'gone'), pageSlide('t', 'a'), copy],
    };
    const tab = deckTab('t', [slidePage('a'), slidePage('b')]);
    const after = deckFollowingPages(before, [tab]);
    expect(after.slides.map((s) => s.id)).toEqual(['s-t-a', 'copy', 's-t-b']);
  });

  // A deleted page leaves the deck with it, whatever kind it was and however its slide got there; nothing else does.
  it("drops every slide of a deleted page, and keeps other slides, other tabs' and a loading tab's", () => {
    const before: Deck = {
      slides: [
        pageSlide('t', 'i'),
        elementSlide('el', 't'),
        pageSlide('t', 'a'),
        pageSlide('t', 'a', { id: 'copy', hidden: true }),
        pageSlide('u', 'x'),
        pageSlide('t', 'b'),
        pageSlide('loading', 'z'),
      ],
    };
    const after = deckFollowingPages(before, [
      deckTab('t', [slidePage('b')]),
      deckTab('u', [slidePage('x')]),
      deckTab('loading', undefined),
    ]);
    expect(after.slides.map((s) => s.id)).toEqual(['el', 's-u-x', 's-t-b', 's-loading-z']);
  });

  it('keeps the same deck when no page has gone and none is new', () => {
    const before: Deck = { slides: [pageSlide('t', 'a'), elementSlide('el', 't')] };
    expect(deckFollowingPages(before, [deckTab('t', [slidePage('a')])])).toBe(before);
  });

  it('leaves alone a tab not yet loaded, and a deck already in step', () => {
    const before: Deck = { slides: [pageSlide('t', 'b'), pageSlide('t', 'a')] };
    const pages = [slidePage('a'), slidePage('b')];
    expect(deckFollowingPages(before, [deckTab('t', undefined)])).toBe(before);
    const inStep: Deck = { slides: [pageSlide('t', 'a'), pageSlide('t', 'b')] };
    expect(deckFollowingPages(inStep, [deckTab('t', pages)])).toBe(inStep);
  });

  it('follows each tab on its own', () => {
    const before: Deck = {
      slides: [pageSlide('t', 'b'), pageSlide('u', 'y'), pageSlide('t', 'a'), pageSlide('u', 'x')],
    };
    const after = deckFollowingPages(before, [
      deckTab('t', [slidePage('a'), slidePage('b')]),
      deckTab('u', [slidePage('x'), slidePage('y')]),
    ]);
    expect(after.slides.map((s) => `${s.tabId}${s.pageId}`)).toEqual(['ta', 'ux', 'tb', 'uy']);
  });
});

describe('deckPagesKey', () => {
  it('changes with the pages and their kinds, not with anything else', () => {
    const one = deckPagesKey([deckTab('t', [slidePage('a'), infoPage('b')])]);
    expect(deckPagesKey([deckTab('t', [slidePage('a'), infoPage('b')])])).toBe(one);
    expect(deckPagesKey([deckTab('t', [infoPage('b'), slidePage('a')])])).not.toBe(one);
    expect(deckPagesKey([deckTab('t', [slidePage('a'), slidePage('b')])])).not.toBe(one);
    // A tab not loaded yet counts, so its deletion is followed.
    const unloaded = { id: 'u', name: 'U', elements: [] } as unknown as Tab;
    expect(deckPagesKey([deckTab('t', [slidePage('a'), infoPage('b')]), unloaded])).not.toBe(one);
  });
});

// A deleted page's slides are remembered for the session, so the page coming back (an undo, a peer's) brings them
// back as they were: hidden, copied, added for a page that is not a slide page.
describe('GoneSlides', () => {
  const tabWith = (pages: Page[]) => deckTab('t', pages);

  it("brings a deleted page's slides back as they were when the page returns", () => {
    const gone = new GoneSlides();
    const start: Deck = {
      slides: [
        pageSlide('t', 'a', { hidden: true }),
        pageSlide('t', 'a', { id: 'copy' }),
        pageSlide('t', 'i'),
        pageSlide('t', 'b'),
      ],
    };
    const pages = [slidePage('a'), infoPage('i'), slidePage('b')];
    const deleted = deckFollowingPages(start, [tabWith([slidePage('b')])], gone);
    expect(deleted.slides.map((s) => s.id)).toEqual(['s-t-b']);
    const undone = deckFollowingPages(deleted, [tabWith(pages)], gone);
    expect(undone.slides).toEqual(start.slides);
  });

  it('hands back the same slides when an update runs twice over the same deck', () => {
    const gone = new GoneSlides();
    const start: Deck = { slides: [pageSlide('t', 'i'), pageSlide('t', 'b')] };
    const deleted = deckFollowingPages(start, [tabWith([slidePage('b')])], gone);
    const back = [infoPage('i'), slidePage('b')];
    const once = deckFollowingPages(deleted, [tabWith(back)], gone);
    const twice = deckFollowingPages(deleted, [tabWith(back)], gone);
    expect(twice.slides).toEqual(once.slides);
    expect(once.slides.map((s) => s.id)).toEqual(['s-t-i', 's-t-b']);
  });

  it('leaves a slide deleted by hand after it came back deleted', () => {
    const gone = new GoneSlides();
    const start: Deck = { slides: [pageSlide('t', 'i'), pageSlide('t', 'b')] };
    const pages = [infoPage('i'), slidePage('b')];
    const deleted = deckFollowingPages(start, [tabWith([slidePage('b')])], gone);
    const back = deckFollowingPages(deleted, [tabWith(pages)], gone);
    // The person deletes the infographic page's slide by hand; a later change to the pages keeps it gone.
    const byHand: Deck = { slides: back.slides.filter((s) => s.id !== 's-t-i') };
    const later = deckFollowingPages(byHand, [tabWith([...pages, slidePage('c')])], gone);
    expect(later.slides.map((s) => s.pageId)).toEqual(['b', 'c']);
  });

  // docs/specs/012-collaboration/presentation-mode.md "A deleted tab's slides go with it".
  it("takes a deleted tab's slides out, page slides and stored ones, and brings them back with the tab", () => {
    const gone = new GoneSlides();
    const other: Slide = { id: 'other', tabId: 'u', elementIds: ['e'] };
    const picked: Slide = { id: 'picked', tabId: 't', elementIds: ['x'], notes: 'Say this' };
    const start: Deck = { slides: [pageSlide('t', 'a', { hidden: true }), other, picked] };
    const u = deckTab('u', [infoPage('q')]);
    const deleted = deckFollowingPages(start, [u], gone, new Set(['t']));
    expect(deleted.slides).toEqual([other]);
    const back = () => deckFollowingPages(deleted, [u, tabWith([slidePage('a')])], gone, new Set());
    const once = back();
    expect(once.slides).toEqual([other, start.slides[0], picked]);
    // An update may run twice over the same deck.
    expect(back().slides).toEqual(once.slides);
  });

  it('brings them back before the returned tab has loaded', () => {
    const gone = new GoneSlides();
    const start: Deck = { slides: [pageSlide('t', 'a', { notes: 'Say this' })] };
    const unloaded = { id: 't', name: 'T', elements: [] } as unknown as Tab;
    const deleted = deckFollowingPages(start, [], gone, new Set(['t']));
    expect(deleted.slides).toEqual([]);
    expect(deckFollowingPages(deleted, [unloaded], gone, new Set()).slides).toEqual(start.slides);
  });

  it('keeps the slides of a tab merely missing from the list', () => {
    const start: Deck = { slides: [pageSlide('t', 'a')] };
    expect(deckFollowingPages(start, [], new GoneSlides(), new Set())).toBe(start);
  });

  it(`forgets the oldest past ${GONE_SLIDES_MAX} slides`, () => {
    const gone = new GoneSlides();
    for (let i = 0; i <= GONE_SLIDES_MAX; i++) gone.remember(pageSlide('t', `p${i}`), `p${i}`);
    expect(gone.take('t', 'p0', [], [])).toEqual([]);
    expect(gone.take('t', `p${GONE_SLIDES_MAX}`, [], [])).toHaveLength(1);
  });
});

describe('deckWithPageSlideDetails (docs/specs/020-import-export/office-import.md "One undo step")', () => {
  it('puts notes and hidden flags on the pages\u2019 own slides, adding them, and the follow pass keeps them', () => {
    const existing: Slide = {
      id: pageSlideIdFor('t', 'p1'),
      tabId: 't',
      elementIds: [],
      pageId: 'p1',
    };
    const other: Slide = { id: 'other', tabId: 'u', elementIds: ['e'] };
    const deck: Deck = { slides: [other, existing] };
    const next = deckWithPageSlideDetails(deck, 't', [
      { pageId: 'p2', notes: 'Second', hidden: true },
      { pageId: 'p1', notes: 'First' },
      { pageId: 'p3' },
    ]);
    expect(next.slides).toEqual([
      other,
      { ...existing, notes: 'First' },
      {
        id: pageSlideIdFor('t', 'p2'),
        tabId: 't',
        elementIds: [],
        pageId: 'p2',
        notes: 'Second',
        hidden: true,
      },
      { id: pageSlideIdFor('t', 'p3'), tabId: 't', elementIds: [], pageId: 'p3' },
    ]);
    const followed = deckFollowingPages(next, [
      deckTab('t', [slidePage('p1'), slidePage('p2'), slidePage('p3')]),
    ]);
    expect(followed.slides.find((s) => s.pageId === 'p2')).toMatchObject({
      notes: 'Second',
      hidden: true,
    });
    expect(followed.slides.filter((s) => s.tabId === 't')).toHaveLength(3);
  });

  it('brings imported notes in as one note card, in place of the slide’s own cards', () => {
    const existing: Slide = {
      id: pageSlideIdFor('t', 'p1'),
      tabId: 't',
      elementIds: [],
      pageId: 'p1',
      noteCards: [{ id: 'c1', text: 'Old card' }],
      notes: 'Old card',
    };
    const next = deckWithPageSlideDetails({ slides: [existing] }, 't', [
      { pageId: 'p1', notes: 'Line one\nLine two' },
    ]);
    expect(next.slides[0]).not.toHaveProperty('noteCards');
    expect(slideNoteCards(next.slides[0]!)).toEqual([
      { id: LEGACY_NOTE_CARD_ID, text: 'Line one\nLine two' },
    ]);
    // A detail with no notes leaves the cards alone.
    const hiddenOnly = deckWithPageSlideDetails({ slides: [existing] }, 't', [
      { pageId: 'p1', hidden: true },
    ]);
    expect(hiddenOnly.slides[0]).toEqual({ ...existing, hidden: true });
  });

  it('is the same deck when nothing is given', () => {
    const deck: Deck = { slides: [] };
    expect(deckWithPageSlideDetails(deck, 't', [])).toBe(deck);
  });
});

// docs/specs/007-editor/pages-mode.md "A copy keeps its slide's notes".
describe('deckWithCopiedPageSlides', () => {
  const said = pageSlide('t', 'a', {
    noteCards: [{ id: 'c1', text: 'Open strong' }],
    notes: 'Open strong',
    hidden: true,
  });

  it("gives a duplicated slide its source's notes and hidden flag, in page order", () => {
    const deck: Deck = { slides: [said, pageSlide('t', 'b')] };
    const next = deckWithCopiedPageSlides(deck, [
      { from: { tabId: 't', pageId: 'a' }, to: { tabId: 't', pageId: 'a2' } },
    ]);
    const tab = deckTab('t', [slidePage('a'), slidePage('a2'), slidePage('b')]);
    const followed = deckFollowingPages(next, [tab]);
    expect(pagesOf(followed)).toEqual(['a', 'a2', 'b']);
    expect(followed.slides[1]).toEqual({ ...said, id: pageSlideIdFor('t', 'a2'), pageId: 'a2' });
  });

  it("carries a duplicated tab's slides, a page added by hand among them, and only once", () => {
    const deck: Deck = { slides: [said, pageSlide('t', 'info', { notes: 'The figures' })] };
    const copies = ['a', 'info', 'plain'].map((pageId) => ({
      from: { tabId: 't', pageId },
      to: { tabId: 'u', pageId },
    }));
    const next = deckWithCopiedPageSlides(deck, copies);
    const followed = deckFollowingPages(next, [deckTab('u', [slidePage('a'), infoPage('info')])]);
    expect(followed.slides.filter((s) => s.tabId === 'u')).toMatchObject([
      { pageId: 'a', hidden: true, notes: 'Open strong' },
      { pageId: 'info', notes: 'The figures' },
    ]);
    expect(deckWithCopiedPageSlides(next, copies)).toBe(next);
  });
});
