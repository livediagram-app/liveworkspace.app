import { describe, expect, it } from 'vitest';
import {
  nextSlideLayout,
  TITLE_AND_CONTENT_LAYOUT,
  TITLE_SLIDE_LAYOUTS,
} from './next-slide-layout';
import { PAGE_LAYOUTS } from './page-layouts';
import { SLIDE_LAYOUTS } from './slide-layouts';
import { MEDIA_SLIDE_LAYOUTS } from './slide-layouts-media';
import { DATA_SLIDE_LAYOUTS } from './slide-layouts-data';
import { AGENDA_SLIDE_LAYOUTS } from './slide-layouts-agenda';

// docs/specs/007-editor/pages-mode.md "A new slide's layout" (Work Tracker 1653).
describe('the layout a new slide takes', () => {
  it('is title and content after an Intro slide', () => {
    expect(TITLE_AND_CONTENT_LAYOUT).toBe('slide-key-points');
    for (const id of TITLE_SLIDE_LAYOUTS) expect(nextSlideLayout(id)).toBe('slide-key-points');
  });

  it('is title and content after an Agenda slide: a deck has one, and content follows it', () => {
    for (const { id } of AGENDA_SLIDE_LAYOUTS) {
      expect(TITLE_SLIDE_LAYOUTS.has(id), id).toBe(true);
      expect(nextSlideLayout(id)).toBe('slide-key-points');
    }
  });

  it("repeats a content slide's layout", () => {
    expect(nextSlideLayout('slide-three-ideas')).toBe('slide-three-ideas');
    expect(nextSlideLayout('slide-key-points')).toBe('slide-key-points');
  });

  it("repeats a Media slide's layout: one photo slide leads to the next", () => {
    for (const { id } of MEDIA_SLIDE_LAYOUTS) expect(nextSlideLayout(id)).toBe(id);
  });

  it("repeats a Data slide's layout: one chart slide leads to the next (Work Tracker 1733)", () => {
    for (const { id } of DATA_SLIDE_LAYOUTS) expect(nextSlideLayout(id)).toBe(id);
  });

  it('is title and content after a slide whose layout is not known', () => {
    expect(nextSlideLayout(undefined)).toBe('slide-key-points');
    expect(nextSlideLayout('no-such-layout')).toBe('slide-key-points');
    // A slide placed before its layout left the catalogue (Work Tracker 1728, 1729, 1730) still adds a slide.
    for (const gone of [
      'slide-title',
      'slide-keynote',
      'slide-question',
      'slide-speaker',
      // The Agenda slides that left it (Work Tracker 1729).
      'slide-agenda-grid',
      'slide-agenda-image',
      // The Content slides that left it (Work Tracker 1730).
      'slide-bullets',
      'slide-two-columns',
      'slide-image-text',
      'slide-three-points',
      'slide-four-ideas',
      'slide-title-only',
      'slide-sidebar-title',
    ]) {
      expect(nextSlideLayout(gone)).toBe('slide-key-points');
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
    // Nor one placed from a Data layout since removed (Work Tracker 1733).
    for (const gone of [
      'slide-three-stats',
      'slide-key-stats',
      'slide-chart-story',
      'slide-big-chart',
      'slide-chart-insights',
      'slide-goals',
      'slide-kpi-dashboard',
      'slide-market-share',
    ]) {
      expect(nextSlideLayout(gone)).toBe(TITLE_AND_CONTENT_LAYOUT);
    }
    // Nor one placed from a Steps layout since removed (Work Tracker 1734).
    for (const gone of ['slide-process', 'slide-process-flow', 'slide-funnel', 'slide-cycle']) {
      expect(nextSlideLayout(gone)).toBe(TITLE_AND_CONTENT_LAYOUT);
    }
    // An infographic layout never lands on a slide: the two catalogues share no layout.
    expect(nextSlideLayout(PAGE_LAYOUTS[0]!.id)).toBe('slide-key-points');
  });

  it('names only real slide layouts as title slides', () => {
    const ids = new Set(SLIDE_LAYOUTS.map((l) => l.id as string));
    for (const id of TITLE_SLIDE_LAYOUTS) expect(ids.has(id)).toBe(true);
    expect(ids.has(TITLE_AND_CONTENT_LAYOUT)).toBe(true);
  });
});
