import { describe, expect, it } from 'vitest';
import { LAYOUT_CATEGORIES } from './layout-categories';
import { layoutCatalogueFor, layoutsInCategory, pageLayoutById } from './layout-catalogue';
import { PAGE_LAYOUTS } from './page-layouts';
import { SLIDE_LAYOUTS } from './slide-layouts';
import { INTRO_SLIDE_LAYOUTS } from './slide-layouts-intro';
import { AGENDA_SLIDE_LAYOUTS } from './slide-layouts-agenda';
import { CONTENT_SLIDE_LAYOUTS } from './slide-layouts-explain';
import { HIGHLIGHTS_SLIDE_LAYOUTS } from './slide-layouts-highlights';
import { MEDIA_SLIDE_LAYOUTS } from './slide-layouts-media';
import { POSTER_SLIDE_LAYOUTS } from './slide-layouts-posters';
import { DATA_SLIDE_LAYOUTS } from './slide-layouts-data';
import { STEPS_SLIDE_LAYOUTS } from './slide-layouts-steps';
import { DESIGN_SLIDE_LAYOUTS } from './slide-layouts-design';

// docs/specs/007-editor/pages-mode.md "Layouts" and "Slide layouts" (Work Tracker 1728): both catalogues file their
// layouts under the same eleven categories, in one order; no layout is in both; every layout says when to use it.
describe('the layout catalogues', () => {
  it('use the eleven categories in order', () => {
    expect(LAYOUT_CATEGORIES.map((c) => c.label)).toEqual([
      'Intro',
      'Agenda',
      'Content',
      'Highlights',
      'Media',
      'Data',
      'Steps',
      'Time',
      'Design',
      'Detail',
      'Closing',
    ]);
    for (const kind of ['slide', 'infographic'] as const) {
      const { categories, layouts } = layoutCatalogueFor(kind);
      expect(categories).toBe(LAYOUT_CATEGORIES);
      const ids = new Set<string>(categories.map((c) => c.id));
      for (const l of layouts) expect(ids.has(l.category), `${l.id}: ${l.category}`).toBe(true);
    }
  });

  it('share no layout between slides and infographics', () => {
    const slideIds = new Set(SLIDE_LAYOUTS.map((l) => l.id as string));
    expect(PAGE_LAYOUTS.filter((l) => slideIds.has(l.id)).map((l) => l.id)).toEqual([]);
    // And no builder either: a slide layout is a slide's own, so rebuilding an infographic never moves a slide.
    const slideBuilds = new Set(SLIDE_LAYOUTS.map((l) => l.build));
    expect(PAGE_LAYOUTS.filter((l) => slideBuilds.has(l.build)).map((l) => l.id)).toEqual([]);
  });

  it('say when to use every layout, and name each id once', () => {
    for (const l of [...PAGE_LAYOUTS, ...SLIDE_LAYOUTS]) {
      expect(l.whenToUse.length, l.id).toBeGreaterThanOrEqual(30);
      expect(l.whenToUse, l.id).not.toMatch(/\u2014/);
      expect(pageLayoutById(l.id)).toBe(l);
    }
    const ids = [...PAGE_LAYOUTS, ...SLIDE_LAYOUTS].map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('open a deck with at least six Intro slides, each a different job', () => {
    const intro = SLIDE_LAYOUTS.filter((l) => l.category === 'intro');
    expect(intro.length).toBeGreaterThanOrEqual(6);
    expect(intro.map((l) => l.id)).toEqual(INTRO_SLIDE_LAYOUTS.map((l) => l.id));
    // Each says when not to use it, naming the layout to use instead.
    for (const l of intro) expect(l.whenToUse, l.id).toMatch(/\bNot\b/);
    // The Intro slides they replace are gone (documents that placed them keep their slides as they are).
    for (const gone of [
      'slide-title',
      'slide-section',
      'slide-keynote',
      'slide-title-image',
      'slide-speaker',
      'slide-question',
    ]) {
      expect(pageLayoutById(gone as never)).toBeUndefined();
    }
  });

  it('say what is coming with at least six Agenda slides, each a different job', () => {
    const agenda = SLIDE_LAYOUTS.filter((l) => l.category === 'agenda');
    expect(agenda.length).toBeGreaterThanOrEqual(6);
    expect(agenda.map((l) => l.id)).toEqual(AGENDA_SLIDE_LAYOUTS.map((l) => l.id));
    expect(new Set(agenda.map((l) => l.label)).size).toBe(agenda.length);
    // Each says when not to use it, naming the layout to use instead, and what to fill in.
    for (const l of agenda) {
      expect(l.whenToUse, l.id).toMatch(/\bNot\b/);
      expect(l.whenToUse, l.id).toMatch(/\bFill\b/);
    }
    // The Agenda slides they replace are gone (documents that placed them keep their slides as they are); Agenda and
    // Objectives keep their ids, rebuilt.
    for (const gone of ['slide-agenda-grid', 'slide-agenda-image']) {
      expect(pageLayoutById(gone as never)).toBeUndefined();
    }
  });

  it('explain with at least six Content slides, each a different job (Work Tracker 1730)', () => {
    const content = SLIDE_LAYOUTS.filter((l) => l.category === 'content');
    expect(content.length).toBeGreaterThanOrEqual(6);
    expect(content.map((l) => l.id)).toEqual(CONTENT_SLIDE_LAYOUTS.map((l) => l.id));
    expect(new Set(content.map((l) => l.label)).size).toBe(content.length);
    // Each says when not to use it and what to fill in.
    for (const l of content) {
      expect(l.whenToUse, l.id).toMatch(/\bNot\b/);
      expect(l.whenToUse, l.id).toMatch(/\bFill\b/);
    }
    // The Content slides they replace are gone (documents that placed them keep their slides as they are).
    for (const gone of [
      'slide-bullets',
      'slide-two-columns',
      'slide-image-text',
      'slide-three-points',
      'slide-four-ideas',
      'slide-title-only',
      'slide-sidebar-title',
    ]) {
      expect(pageLayoutById(gone as never)).toBeUndefined();
    }
  });
  it('make one thing land with at least six Highlights slides, each a different job (Work Tracker 1731)', () => {
    const highlights = SLIDE_LAYOUTS.filter((l) => l.category === 'highlights');
    expect(highlights.length).toBeGreaterThanOrEqual(6);
    expect(highlights.map((l) => l.id)).toEqual(HIGHLIGHTS_SLIDE_LAYOUTS.map((l) => l.id));
    expect(new Set(highlights.map((l) => l.label)).size).toBe(highlights.length);
    // Each says when to use it, when not to (naming the layout to use instead) and what to fill in.
    for (const l of highlights) {
      expect(l.whenToUse, l.id).toMatch(/\bNot\b/);
      expect(l.whenToUse, l.id).toMatch(/\bFill\b/);
    }
    // The Highlights slides they replace are gone (documents that placed them keep their slides as they are).
    for (const gone of [
      'slide-statement',
      'slide-takeaway',
      'slide-quote',
      'slide-testimonial',
      'slide-logos',
      'slide-big-number',
      'slide-stat-image',
    ]) {
      expect(pageLayoutById(gone as never)).toBeUndefined();
    }
  });
  // Work Tracker 1732: Media holds at least six picture-led slides, each a different job, none an infographic's.
  it('let a picture lead with at least six Media slides, each a different job, then the posters', () => {
    const media = SLIDE_LAYOUTS.filter((l) => l.category === 'media');
    expect(media.length).toBeGreaterThanOrEqual(12);
    // The photo slides, then the posters and social graphics (Work Tracker 1765), whose display type is the picture.
    expect(media.map((l) => l.id)).toEqual(
      [...MEDIA_SLIDE_LAYOUTS, ...POSTER_SLIDE_LAYOUTS].map((l) => l.id),
    );
    for (const l of media) {
      // Each says when not to use it, naming the layout to use instead, and what to fill in.
      expect(l.whenToUse, l.id).toMatch(/\bNot\b/);
      expect(l.whenToUse, l.id).toMatch(/\bFill\b/);
    }
    for (const l of MEDIA_SLIDE_LAYOUTS) {
      // And each photo slide is led by a picture.
      expect(
        l
          .build({ x: 0, y: 0, width: 1780, height: 1000, bleed: 60 })
          .some((el) => el.type === 'image'),
        l.id,
      ).toBe(true);
    }
    expect(new Set(media.map((l) => l.label)).size).toBe(media.length);
    // The Media slides they replace are gone (documents that placed them keep their slides as they are).
    for (const gone of [
      'slide-split-image-right',
      'slide-split-image-left',
      'slide-hero-image',
      'slide-full-image',
      'slide-image-band',
      'slide-image-side-card',
      'slide-quote-image',
      'slide-two-images',
      'slide-three-images',
      'slide-image-mosaic',
    ]) {
      expect(pageLayoutById(gone as never)).toBeUndefined();
    }
  });

  // Work Tracker 1733: Data holds at least six slides that show numbers, each a different job, its charts real chart
  // elements and every one naming its source.
  it('show numbers with at least six Data slides, each a different job', () => {
    const own = DATA_SLIDE_LAYOUTS.map((l) => l.id as string);
    const data = SLIDE_LAYOUTS.filter((l) => l.category === 'data' && own.includes(l.id));
    expect(data.length).toBeGreaterThanOrEqual(6);
    expect(data.map((l) => l.id)).toEqual(own);
    expect(new Set(data.map((l) => l.label)).size).toBe(data.length);
    const labels = SLIDE_LAYOUTS.map((l) => l.label);
    expect(new Set(labels).size, 'slide labels are unique').toBe(labels.length);
    for (const l of data) {
      expect(l.whenToUse, l.id).toMatch(/\bNot\b/);
      expect(l.whenToUse, l.id).toMatch(/\bFill\b/);
      const built = l.build({ x: 0, y: 0, width: 1780, height: 1000, bleed: 60 });
      // No picture frames: an agent can fill every part of a Data slide.
      expect(
        built.some((el) => el.type === 'image'),
        l.id,
      ).toBe(false);
      // A chart or a table names where its figures came from.
      const charted = built.some(
        (el) => el.type === 'table' || (el.type === 'shape' && el.shape.endsWith('-chart')),
      );
      if (charted) {
        expect(
          built.some((el) => el.type === 'text' && el.label?.startsWith('Source:')),
          l.id,
        ).toBe(true);
      }
    }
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
      expect(pageLayoutById(gone as never)).toBeUndefined();
    }
  });
  // Work Tracker 1734: Steps holds at least six slides that show how something is done, each a different job, none an
  // infographic's and none with a picture frame an agent cannot fill.
  it('show how something is done with at least six Steps slides, each a different job', () => {
    const steps = SLIDE_LAYOUTS.filter((l) => l.category === 'steps');
    expect(steps.length).toBeGreaterThanOrEqual(6);
    expect(steps.map((l) => l.id)).toEqual(STEPS_SLIDE_LAYOUTS.map((l) => l.id));
    expect(new Set(steps.map((l) => l.label)).size).toBe(steps.length);
    for (const l of steps) {
      expect(l.whenToUse, l.id).toMatch(/\bNot\b/);
      expect(l.whenToUse, l.id).toMatch(/\bFill\b/);
      const built = l.build({ x: 0, y: 0, width: 1780, height: 1000, bleed: 60 });
      expect(
        built.some((el) => el.type === 'image'),
        l.id,
      ).toBe(false);
    }
    for (const gone of ['slide-process', 'slide-process-flow', 'slide-funnel', 'slide-cycle']) {
      expect(pageLayoutById(gone as never)).toBeUndefined();
    }
  });
  // Work Tracker 1736: Design, empty for slides until now, holds at least six slides that show how ideas relate, each a
  // different framework, none an infographic's and none with a picture frame an agent cannot fill.
  it('show how ideas relate with at least six Design slides, each a different job', () => {
    const design = SLIDE_LAYOUTS.filter((l) => l.category === 'design');
    expect(design.length).toBeGreaterThanOrEqual(6);
    expect(design.map((l) => l.id)).toEqual(DESIGN_SLIDE_LAYOUTS.map((l) => l.id));
    expect(new Set(design.map((l) => l.label)).size).toBe(design.length);
    for (const l of design) {
      expect(l.whenToUse, l.id).toMatch(/\bNot\b/);
      expect(l.whenToUse, l.id).toMatch(/\bFill\b/);
      const built = l.build({ x: 0, y: 0, width: 1780, height: 1000, bleed: 60 });
      expect(
        built.some((el) => el.type === 'image'),
        l.id,
      ).toBe(false);
    }
  });
});

// Work Tracker 1767: an agent picks a category first, then reads that category's layouts alone.
describe('one category of a catalogue', () => {
  it('holds that category’s layouts of the kind, in the catalogue’s order, and together every layout', () => {
    for (const kind of ['slide', 'infographic'] as const) {
      const all = layoutCatalogueFor(kind).layouts;
      const joined = LAYOUT_CATEGORIES.flatMap((c) => {
        const one = layoutsInCategory(kind, c.id)!;
        expect(one.category).toBe(c);
        expect(one.layouts.every((l) => l.category === c.id)).toBe(true);
        return one.layouts.map((l) => l.id);
      });
      expect([...joined].sort()).toEqual(all.map((l) => l.id).sort());
    }
  });

  it('answers null for a category that is not one of the eleven', () => {
    expect(layoutsInCategory('slide', 'nonsense')).toBeNull();
    expect(layoutsInCategory('slide', 'Intro')).toBeNull();
  });
});
