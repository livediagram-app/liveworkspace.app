import { describe, expect, it } from 'vitest';
import {
  nextSlideLayout,
  TITLE_AND_CONTENT_LAYOUT,
  TITLE_SLIDE_LAYOUTS,
} from './next-slide-layout';
import { PAGE_LAYOUTS } from './page-layouts';
import { SLIDE_LAYOUTS } from './slide-layouts';
import { AGENDA_SLIDE_LAYOUTS } from './slide-layouts-agenda';

// docs/specs/007-editor/pages-mode.md "A new slide's layout" (Work Tracker 1653).
describe('the layout a new slide takes', () => {
  it('is title and content after an Intro slide', () => {
    expect(TITLE_AND_CONTENT_LAYOUT).toBe('slide-bullets');
    for (const id of TITLE_SLIDE_LAYOUTS) expect(nextSlideLayout(id)).toBe('slide-bullets');
  });

  it('is title and content after an Agenda slide: a deck has one, and content follows it', () => {
    for (const { id } of AGENDA_SLIDE_LAYOUTS) {
      expect(TITLE_SLIDE_LAYOUTS.has(id), id).toBe(true);
      expect(nextSlideLayout(id)).toBe('slide-bullets');
    }
  });

  it("repeats a content slide's layout", () => {
    expect(nextSlideLayout('slide-two-columns')).toBe('slide-two-columns');
    expect(nextSlideLayout('slide-bullets')).toBe('slide-bullets');
  });

  it('is title and content after a slide whose layout is not known', () => {
    expect(nextSlideLayout(undefined)).toBe('slide-bullets');
    expect(nextSlideLayout('no-such-layout')).toBe('slide-bullets');
    // A slide placed before its layout left the catalogue (Work Tracker 1728) still adds a slide.
    for (const gone of [
      'slide-title',
      'slide-keynote',
      'slide-question',
      'slide-speaker',
      'slide-agenda-grid',
      'slide-agenda-image',
    ]) {
      expect(nextSlideLayout(gone)).toBe('slide-bullets');
    }
    // An infographic layout never lands on a slide: the two catalogues share no layout.
    expect(nextSlideLayout(PAGE_LAYOUTS[0]!.id)).toBe('slide-bullets');
  });

  it('names only real slide layouts as title slides', () => {
    const ids = new Set(SLIDE_LAYOUTS.map((l) => l.id as string));
    for (const id of TITLE_SLIDE_LAYOUTS) expect(ids.has(id)).toBe(true);
    expect(ids.has(TITLE_AND_CONTENT_LAYOUT)).toBe(true);
  });
});
