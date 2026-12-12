import { describe, expect, it } from 'vitest';
import {
  NEW_SLIDE_ROTATION,
  nextSlideLayout,
  TITLE_AND_CONTENT_LAYOUT,
  TITLE_SLIDE_LAYOUTS,
} from './next-slide-layout';
import { PAGE_LAYOUTS } from './page-layouts';
import { SLIDE_LAYOUTS } from './slide-layouts';
import { MEDIA_SLIDE_LAYOUTS } from './slide-layouts-media';
import { DATA_SLIDE_LAYOUTS } from './slide-layouts-data';
import { AGENDA_SLIDE_LAYOUTS } from './slide-layouts-agenda';
import { INTRO_SLIDE_LAYOUTS } from './slide-layouts-intro';
import { CONTENT_SLIDE_LAYOUTS } from './slide-layouts-explain';

const CONTENT = new Set<string>(CONTENT_SLIDE_LAYOUTS.map((l) => l.id));

// Add Slide `count` times in a row after the deck `start`, each new slide going last.
function addInARow(start: (string | undefined)[], count: number): string[] {
  const deck = [...start];
  for (let i = 0; i < count; i += 1) deck.push(nextSlideLayout(deck));
  return deck.slice(start.length) as string[];
}

// docs/specs/007-editor/pages-mode.md "A new slide's layout" (Work Tracker 1653, 1751).
describe('the layout a new slide takes', () => {
  it('is a general Content or Highlights layout, from the rotation, all in the catalogue', () => {
    const byId = new Map(SLIDE_LAYOUTS.map((l) => [l.id as string, l]));
    expect(NEW_SLIDE_ROTATION[0]).toBe(TITLE_AND_CONTENT_LAYOUT);
    expect(new Set(NEW_SLIDE_ROTATION).size).toBe(NEW_SLIDE_ROTATION.length);
    for (const id of NEW_SLIDE_ROTATION) {
      expect(['content', 'highlights'], id).toContain(byId.get(id)?.category);
    }
    // Layouts that need very particular content are never a plain new slide's start.
    for (const odd of [
      'slide-pull-quote',
      'slide-hero-number',
      'slide-customer-story',
      'slide-walkthrough',
    ]) {
      expect(NEW_SLIDE_ROTATION).not.toContain(odd);
    }
  });

  it('starts a new deck on Key Points, after its cover', () => {
    expect(TITLE_AND_CONTENT_LAYOUT).toBe('slide-key-points');
    expect(nextSlideLayout(['slide-cover'])).toBe('slide-key-points');
    expect(nextSlideLayout([])).toBe('slide-key-points');
  });

  it('gives five slides added in a row five different layouts, Content and Highlights both', () => {
    const five = addInARow(['slide-cover'], 5);
    expect(five).toEqual([
      'slide-key-points',
      'slide-three-ideas',
      'slide-key-takeaway',
      'slide-tips',
      'slide-statement-support',
    ]);
    expect(new Set(five).size).toBe(5);
  });

  it('goes through the whole rotation before repeating, and never repeats the slide before', () => {
    const many = addInARow(['slide-cover'], NEW_SLIDE_ROTATION.length * 3);
    expect(many.slice(0, NEW_SLIDE_ROTATION.length)).toEqual([...NEW_SLIDE_ROTATION]);
    expect(many.slice(NEW_SLIDE_ROTATION.length, 2 * NEW_SLIDE_ROTATION.length)).toEqual([
      ...NEW_SLIDE_ROTATION,
    ]);
    for (let i = 1; i < many.length; i += 1) expect(many[i]).not.toBe(many[i - 1]);
  });

  it('is the same for the same deck: no flicker on a re-render or undo', () => {
    const deck = ['slide-cover', 'slide-tips', 'slide-key-points', 'slide-three-ideas'];
    const first = nextSlideLayout(deck);
    for (let i = 0; i < 5; i += 1) expect(nextSlideLayout([...deck])).toBe(first);
    expect(first).toBe('slide-key-takeaway');
  });

  it('picks the layout used longest ago once every one is used', () => {
    const deck = [...NEW_SLIDE_ROTATION].reverse() as string[];
    // Key Points was used first of all (it is last reversed: the slide before), so the longest ago is The Change.
    expect(nextSlideLayout(deck)).toBe(NEW_SLIDE_ROTATION.at(-1));
    expect(nextSlideLayout([...deck, 'slide-change'])).toBe('slide-key-idea');
  });

  it('never matches the slide after it, where it is inserted between two', () => {
    expect(nextSlideLayout(['slide-cover'], 'slide-key-points')).toBe('slide-three-ideas');
    expect(nextSlideLayout(['slide-key-points'], 'slide-three-ideas')).toBe('slide-key-takeaway');
    // Inserted above the first slide: nothing before it, not the slide after.
    expect(nextSlideLayout([], 'slide-key-points')).toBe('slide-three-ideas');
  });

  it('starts on a Content layout after an Intro or Agenda slide, the one used longest ago', () => {
    for (const { id } of [...INTRO_SLIDE_LAYOUTS, ...AGENDA_SLIDE_LAYOUTS]) {
      expect(TITLE_SLIDE_LAYOUTS.has(id), id).toBe(true);
      expect(nextSlideLayout([id])).toBe('slide-key-points');
    }
    // Two slides used, then a section: the next Content layout, never a Highlights one.
    const pick = nextSlideLayout([
      'slide-cover',
      'slide-key-points',
      'slide-three-ideas',
      'slide-section-opener',
    ]);
    expect(pick).toBe('slide-tips');
    expect(CONTENT.has(pick)).toBe(true);
    // Every Content entry used, after a section: still Content, never Key Takeaway or The Change.
    const used = [...NEW_SLIDE_ROTATION] as string[];
    expect(CONTENT.has(nextSlideLayout([...used, 'slide-section-opener']))).toBe(true);
  });

  it('does not repeat a Media or Data slide: those are not uses, the rotation goes on', () => {
    for (const { id } of [...MEDIA_SLIDE_LAYOUTS, ...DATA_SLIDE_LAYOUTS]) {
      expect(nextSlideLayout([id])).toBe('slide-key-points');
      expect(nextSlideLayout(['slide-key-points', id])).toBe('slide-three-ideas');
    }
  });

  it('is Key Points after a slide whose layout is not known', () => {
    expect(nextSlideLayout([undefined])).toBe('slide-key-points');
    expect(nextSlideLayout(['no-such-layout'])).toBe('slide-key-points');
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
      expect(nextSlideLayout([gone])).toBe('slide-key-points');
    }
    // Nor one placed from a Media layout since removed (Work Tracker 1732).
    for (const gone of [
      'slide-hero-image',
      'slide-full-image',
      'slide-two-images',
      'slide-quote-image',
    ]) {
      expect(nextSlideLayout([gone])).toBe(TITLE_AND_CONTENT_LAYOUT);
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
      expect(nextSlideLayout([gone])).toBe(TITLE_AND_CONTENT_LAYOUT);
    }
    // Nor one placed from a Steps layout since removed (Work Tracker 1734).
    for (const gone of ['slide-process', 'slide-process-flow', 'slide-funnel', 'slide-cycle']) {
      expect(nextSlideLayout([gone])).toBe(TITLE_AND_CONTENT_LAYOUT);
    }
    // An infographic layout never lands on a slide: the two catalogues share no layout.
    expect(nextSlideLayout([PAGE_LAYOUTS[0]!.id])).toBe('slide-key-points');
    // A removed layout between used ones is skipped, and the rotation goes on.
    expect(nextSlideLayout(['slide-key-points', 'slide-bullets', undefined])).toBe(
      'slide-three-ideas',
    );
  });

  it('names only real slide layouts as title slides', () => {
    const ids = new Set(SLIDE_LAYOUTS.map((l) => l.id as string));
    for (const id of TITLE_SLIDE_LAYOUTS) expect(ids.has(id)).toBe(true);
    expect(ids.has(TITLE_AND_CONTENT_LAYOUT)).toBe(true);
  });
});
