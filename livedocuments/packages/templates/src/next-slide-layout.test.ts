import { describe, expect, it } from 'vitest';
import {
  nextSlideLayout,
  TITLE_AND_CONTENT_LAYOUT,
  TITLE_SLIDE_LAYOUTS,
} from './next-slide-layout';
import { PAGE_LAYOUTS } from './page-layouts';
import { SLIDE_LAYOUTS } from './slide-layouts';
import { MEDIA_SLIDE_LAYOUTS } from './slide-layouts-media';

// docs/specs/007-editor/pages-mode.md "A new slide's layout" (Work Tracker 1653).
describe('the layout a new slide takes', () => {
  it('is title and content after an Intro slide', () => {
    expect(TITLE_AND_CONTENT_LAYOUT).toBe('slide-bullets');
    for (const id of TITLE_SLIDE_LAYOUTS) expect(nextSlideLayout(id)).toBe('slide-bullets');
  });

  it("repeats a content slide's layout", () => {
    expect(nextSlideLayout('slide-two-columns')).toBe('slide-two-columns');
    expect(nextSlideLayout('slide-bullets')).toBe('slide-bullets');
    expect(nextSlideLayout('slide-agenda')).toBe('slide-agenda');
  });

  it("repeats a Media slide's layout: one photo slide leads to the next", () => {
    for (const { id } of MEDIA_SLIDE_LAYOUTS) expect(nextSlideLayout(id)).toBe(id);
  });

  it('is title and content after a slide whose layout is not known', () => {
    expect(nextSlideLayout(undefined)).toBe('slide-bullets');
    expect(nextSlideLayout('no-such-layout')).toBe('slide-bullets');
    // A slide placed before its layout left the catalogue (Work Tracker 1728) still adds a slide.
    for (const gone of ['slide-title', 'slide-keynote', 'slide-question', 'slide-speaker']) {
      expect(nextSlideLayout(gone)).toBe('slide-bullets');
    }
    // Nor one placed from a Media layout since removed (Work Tracker 1732).
    for (const gone of [
      'slide-hero-image',
      'slide-full-image',
      'slide-two-images',
      'slide-quote-image',
    ]) {
      expect(nextSlideLayout(gone)).toBe(TITLE_AND_CONTENT_LAYOUT);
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
