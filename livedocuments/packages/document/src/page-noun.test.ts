import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  isPageLayoutRef,
  pageLimitWords,
  pageNoun,
  pageNounPlural,
  pagePlaceName,
  pagesWithLayout,
} from './page-noun';
import { pageLabel, pagesOf, type Page } from './page';
import { pageDuplicated } from './pages-edits';

// docs/specs/007-editor/pages-mode.md "Words for a page" (Work Tracker 1654) and "A new slide's layout" (1653).
describe('the kind word', () => {
  it('says Slide in a deck, Card on a stack, Page on an infographic or an article', () => {
    expect(pageNoun('slide')).toBe('Slide');
    expect(pageNoun('flashcard')).toBe('Card');
    expect(pageNoun('article')).toBe('Page');
    expect(pageNoun('infographic')).toBe('Page');
    expect(pageNoun(undefined)).toBe('Page');
  });

  it('says the many in that word, and the page limit in it (Work Tracker 1660)', () => {
    expect(pageNounPlural('slide')).toBe('Slides');
    expect(pageNounPlural('flashcard')).toBe('Cards');
    expect(pageNounPlural('article')).toBe('Pages');
    expect(pageNounPlural(undefined)).toBe('Pages');
    expect(pageLimitWords('slide')).toBe('A tab holds up to 100 slides');
    expect(pageLimitWords('flashcard')).toBe('A tab holds up to 100 cards');
    expect(pageLimitWords('infographic')).toBe('A tab holds up to 100 pages');
  });

  it('names a page by its place in that word', () => {
    expect(pagePlaceName({ kind: 'slide' }, 1)).toBe('Slide 2');
    expect(pagePlaceName({ kind: 'flashcard' }, 0)).toBe('Card 1');
    expect(pagePlaceName({}, 2)).toBe('Page 3');
  });

  it("puts it in a page's label where the label names its place", () => {
    const slide = { orientation: 'landscape', size: 'slide', kind: 'slide' } as const;
    expect(pageLabel(slide, 1, 3)).toBe('Slide 2 · Slide (16:9)');
    expect(pageLabel({ orientation: 'portrait' }, 1, 3)).toBe('Page 2 · A4 · Portrait');
  });
});

describe("a slide's remembered layout", () => {
  const read = (page: Record<string, unknown>) =>
    pagesOf({ elements: [], pages: [{ id: 'p', orientation: 'landscape', ...page }] } as never)[0]!;

  it('is kept on a slide page and dropped on any other kind, or when malformed', () => {
    expect(read({ kind: 'slide', layout: 'slide-key-points' }).layout).toBe('slide-key-points');
    expect(read({ kind: 'infographic', layout: 'slide-key-points' }).layout).toBeUndefined();
    expect(read({ kind: 'article', flow: 'f', layout: 'slide-key-points' }).layout).toBeUndefined();
    expect(
      read({ kind: 'flashcard', flow: 'f', layout: 'slide-key-points' }).layout,
    ).toBeUndefined();
    expect(read({ kind: 'slide', layout: 'Slide Bullets' }).layout).toBeUndefined();
    expect(read({ kind: 'slide', layout: 42 }).layout).toBeUndefined();
  });

  it('reads a reference of 1 to 64 lowercase letters, digits and hyphens', () => {
    expect(isPageLayoutRef('slide-three-ideas')).toBe(true);
    expect(isPageLayoutRef('a1')).toBe(true);
    expect(isPageLayoutRef('')).toBe(false);
    expect(isPageLayoutRef('x'.repeat(65))).toBe(false);
    expect(isPageLayoutRef('slide_title')).toBe(false);
    expect(isPageLayoutRef('Slide')).toBe(false);
    expect(isPageLayoutRef(null)).toBe(false);
  });

  it('refuses a huge reference at once', () => {
    const huge = 'a'.repeat(50_000);
    let ok = true;
    const spent = cpuMsOf(() => {
      ok = isPageLayoutRef(huge);
    });
    expect(ok).toBe(false);
    expect(spent).toBeLessThan(cpuBudgetMs(5));
  });

  it('is set on a slide alone, the same pages when nothing changes', () => {
    const pages: Page[] = [
      { id: 's', orientation: 'landscape', size: 'slide', kind: 'slide' },
      { id: 'i', orientation: 'portrait', kind: 'infographic' },
    ];
    const set = pagesWithLayout(pages, 's', 'slide-key-takeaway');
    expect(set[0]!.layout).toBe('slide-key-takeaway');
    expect(pagesWithLayout(set, 's', 'slide-key-takeaway')).toBe(set);
    expect(pagesWithLayout(pages, 'i', 'slide-key-takeaway')).toBe(pages);
    expect(pagesWithLayout(pages, 'missing', 'slide-key-takeaway')).toBe(pages);
    expect(pagesWithLayout(pages, 's', 'Not A Ref')).toBe(pages);
  });

  it('goes with a duplicate', () => {
    const tab = {
      elements: [],
      pages: [
        {
          id: 's',
          orientation: 'landscape',
          size: 'slide',
          kind: 'slide',
          layout: 'slide-pull-quote',
        },
      ],
    } as never;
    const out = pageDuplicated(tab, 's', 'copy', 'f');
    expect('tab' in out && pagesOf(out.tab)[1]!.layout).toBe('slide-pull-quote');
  });
});
