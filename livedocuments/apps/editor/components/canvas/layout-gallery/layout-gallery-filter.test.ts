// docs/specs/007-editor/pages-mode.md "The layout gallery": what it shows for each category and search, and the
// category it opens on.
import { describe, expect, it } from 'vitest';
import {
  PAGE_LAYOUT_CATEGORIES,
  PAGE_LAYOUTS,
  SLIDE_LAYOUT_CATEGORIES,
  SLIDE_LAYOUTS,
  type PageLayoutId,
} from '@livedocuments/templates';
import {
  categoryCounts,
  gallerySections,
  matchesQuery,
  startingCategory,
  surprisePick,
  tileStep,
  type GalleryLayout,
} from './layout-gallery-filter';

const layout = (id: string, category: string, label = id, description = ''): GalleryLayout => ({
  id: id as PageLayoutId,
  category,
  label,
  description,
});
const cats = [
  { id: 'a', label: 'Openers' },
  { id: 'b', label: 'Pictures' },
  { id: 'c', label: 'Empty' },
];
const all = [
  layout('one', 'a', 'Title Slide', 'A large title'),
  layout('two', 'b', 'Text and Picture', 'Words on the left, a picture on the right'),
  layout('three', 'b', 'Hero Picture', 'A picture filling the slide'),
];

describe('gallerySections', () => {
  it('shows the chosen category as one unnamed run', () => {
    expect(gallerySections(all, cats, 'b', '')).toEqual([
      { id: null, label: null, layouts: [all[1], all[2]] },
    ]);
  });

  it('shows nothing for a category with no layouts', () => {
    expect(gallerySections(all, cats, 'c', '')).toEqual([]);
  });

  it('searches every category at once, whichever is chosen, every word matching name, description or category', () => {
    const ids = (q: string, chosen = 'a') =>
      gallerySections(all, cats, chosen, q).flatMap((s) => s.layouts.map((l) => l.id));
    expect(ids('picture')).toEqual(['two', 'three']);
    expect(ids('picture', 'b')).toEqual(['two', 'three']);
    expect(ids('LEFT picture')).toEqual(['two']);
    expect(ids('openers', 'b')).toEqual(['one']);
    expect(ids('nothing like it')).toEqual([]);
  });

  it('groups a search’s matches by category, in the catalogue’s order, an empty one left out', () => {
    const sections = gallerySections(all, cats, 'b', 'a');
    expect(sections.map((s) => [s.id, s.label, s.layouts.map((l) => l.id)])).toEqual([
      ['a', 'Openers', ['one']],
      ['b', 'Pictures', ['two', 'three']],
    ]);
  });

  it('takes spaces alone as nothing typed', () => {
    expect(gallerySections(all, cats, 'a', '   ')).toEqual([
      { id: null, label: null, layouts: [all[0]] },
    ]);
  });
});

describe('matchesQuery', () => {
  it('matches anything while nothing is typed', () => {
    expect(matchesQuery(all[0]!, 'Openers', '   ')).toBe(true);
  });
});

describe('categoryCounts', () => {
  it('counts each category, leaving out an empty one, with no All', () => {
    expect(categoryCounts(all, cats)).toEqual([
      { id: 'a', label: 'Openers', count: 1 },
      { id: 'b', label: 'Pictures', count: 2 },
    ]);
  });

  it('covers every slide layout across the slide categories', () => {
    const counts = categoryCounts(SLIDE_LAYOUTS, SLIDE_LAYOUT_CATEGORIES);
    expect(counts.some((c) => c.id === 'all')).toBe(false);
    expect(counts.reduce((n, c) => n + c.count, 0)).toBe(SLIDE_LAYOUTS.length);
  });
});

describe('startingCategory', () => {
  const every = SLIDE_LAYOUT_CATEGORIES.map((c) => c.id);

  it('opens a one-page tab on Intro', () => {
    expect(startingCategory(0, 1, every)).toBe('intro');
  });

  it('opens a two-page tab on Intro, then Closing', () => {
    expect(startingCategory(0, 2, every)).toBe('intro');
    expect(startingCategory(1, 2, every)).toBe('closing');
  });

  it('opens a three-page tab on Intro, Agenda, then Closing', () => {
    expect([0, 1, 2].map((at) => startingCategory(at, 3, every))).toEqual([
      'intro',
      'agenda',
      'closing',
    ]);
  });

  it('opens every other middle page on Content', () => {
    expect([0, 1, 2, 3, 4, 5].map((at) => startingCategory(at, 6, every))).toEqual([
      'intro',
      'agenda',
      'content',
      'content',
      'content',
      'closing',
    ]);
  });

  it('holds for the infographic catalogue too, which offers every category', () => {
    const offered = categoryCounts(PAGE_LAYOUTS, PAGE_LAYOUT_CATEGORIES).map((c) => c.id);
    expect([0, 1, 2, 3].map((at) => startingCategory(at, 4, offered))).toEqual([
      'intro',
      'agenda',
      'content',
      'closing',
    ]);
  });

  it('falls to Content, then the first category offered, when its own is not offered', () => {
    expect(startingCategory(0, 3, ['agenda', 'content'])).toBe('content');
    expect(startingCategory(2, 3, ['media', 'data'])).toBe('media');
    expect(startingCategory(0, 1, [])).toBe('intro');
  });
});

describe('surprisePick', () => {
  it('picks by the random number across what is shown', () => {
    expect(surprisePick(all, null, 0)).toBe('one');
    expect(surprisePick(all, null, 0.99)).toBe('three');
  });

  it('never lands on the last pick while there is another', () => {
    for (const r of [0, 0.4, 0.99])
      expect(surprisePick(all, 'one' as PageLayoutId, r)).not.toBe('one');
  });

  it('lands on the only layout shown, and on nothing when none is', () => {
    expect(surprisePick([all[0]!], 'one' as PageLayoutId, 0.5)).toBe('one');
    expect(surprisePick([], null, 0.5)).toBeNull();
  });
});

describe('the arrow keys over the tiles', () => {
  // Two sections, three across: 0 1 2 / 3, then 4 5 6 / 7 8.
  const step = (key: string, at: number) => tileStep(key, at, [4, 5], 3);

  it('keeps to the column from one section to the next', () => {
    expect(step('ArrowDown', 3)).toBe(4);
    expect(step('ArrowUp', 4)).toBe(3);
    expect(step('ArrowDown', 1)).toBe(3);
    expect(step('ArrowUp', 6)).toBe(3);
    expect(step('ArrowDown', 6)).toBe(8);
  });

  it('stays put below the last row and leaves at the top and the left', () => {
    expect(step('ArrowDown', 7)).toBeNull();
    expect(step('ArrowRight', 8)).toBeNull();
    expect(step('ArrowUp', 2)).toBe('edge');
    expect(step('ArrowLeft', 4)).toBe('edge');
    expect(step('ArrowLeft', 5)).toBe(4);
    expect(step('Tab', 5)).toBeNull();
  });
});
