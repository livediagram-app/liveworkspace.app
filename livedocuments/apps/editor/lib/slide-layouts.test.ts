import { describe, expect, it } from 'vitest';
import {
  layOutPages,
  newSlidePage,
  pageMargin,
  SLIDE_PAGE_SIZE_IDS,
  type Element,
} from '@livedocuments/document';
import {
  layoutCatalogueFor,
  PAGE_LAYOUT_CATEGORIES,
  PAGE_LAYOUTS,
  pageLayoutById,
  SLIDE_LAYOUT_CATEGORIES,
  SLIDE_LAYOUTS,
} from '@livedocuments/templates';
import { buildPageLayout } from '@livedocuments/templates';
import { isIconId } from '@liveworkspace/icons/search';

// docs/specs/007-editor/pages-mode.md "Slide layouts": a slide page's own catalogue, every
// layout fitting a 16:9 and a 4:3 slide inside its margins, save a full-bleed picture or panel,
// which runs to the slide's own edges and no further.
describe('slide layouts', () => {
  it('are the eighty-four of the spec, each unique, filed under the eleven categories', () => {
    expect(SLIDE_LAYOUTS).toHaveLength(84);
    // Work Tracker 1765 added seven posters and social graphics to Media, after its seven photo slides.
    expect(SLIDE_LAYOUTS.filter((l) => l.category === 'media')).toHaveLength(14);
    // Work Tracker 1738 rebuilt the Closing slides: seven in place of ten.
    expect(SLIDE_LAYOUTS.filter((l) => l.category === 'closing').length).toBeGreaterThanOrEqual(6);
    expect(new Set(SLIDE_LAYOUTS.map((l) => l.id)).size).toBe(SLIDE_LAYOUTS.length);
    expect(SLIDE_LAYOUT_CATEGORIES.map((c) => c.label)).toEqual([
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
    // Work Tracker 1728 rebuilt the Intro: seven openers, each a different job.
    expect(SLIDE_LAYOUTS.filter((l) => l.category === 'intro').length).toBeGreaterThanOrEqual(6);
    // Work Tracker 1733 rebuilt the Data slides: seven, each a different job, beside Highlights' figures.
    expect(SLIDE_LAYOUTS.filter((l) => l.category === 'data').length).toBeGreaterThanOrEqual(6);
    // Work Tracker 1734 rebuilt the Steps slides: seven in place of four.
    expect(SLIDE_LAYOUTS.filter((l) => l.category === 'steps').length).toBeGreaterThanOrEqual(6);
    // Work Tracker 1735 rebuilt the Time slides: seven in place of five.
    expect(SLIDE_LAYOUTS.filter((l) => l.category === 'time').length).toBeGreaterThanOrEqual(6);
    // Work Tracker 1736 gave Design its first slides: seven frameworks and diagrams.
    expect(SLIDE_LAYOUTS.filter((l) => l.category === 'design').length).toBeGreaterThanOrEqual(6);
    // Work Tracker 1737 rebuilt the Detail slides: seven in place of three.
    expect(SLIDE_LAYOUTS.filter((l) => l.category === 'detail').length).toBeGreaterThanOrEqual(6);
  });

  it('share no layout and no build with the infographics', () => {
    for (const l of SLIDE_LAYOUTS) {
      expect(
        PAGE_LAYOUTS.some((p) => p.id === l.id || p.build === l.build),
        l.id,
      ).toBe(false);
    }
  });

  it('are what a slide page offers; every other kind gets the infographic layouts', () => {
    expect(layoutCatalogueFor('slide')).toEqual({
      categories: SLIDE_LAYOUT_CATEGORIES,
      layouts: SLIDE_LAYOUTS,
    });
    expect(layoutCatalogueFor('infographic')).toEqual({
      categories: PAGE_LAYOUT_CATEGORIES,
      layouts: PAGE_LAYOUTS,
    });
    expect(layoutCatalogueFor('article').layouts).toBe(PAGE_LAYOUTS);
  });

  it('are found by id, a slide-only one too', () => {
    expect(pageLayoutById('slide-key-points').label).toBe('Key Points');
    expect(pageLayoutById('slide-pull-quote').label).toBe('Quote');
    expect(pageLayoutById('quote').label).toBe('Quote');
  });

  // A full bleed: a square-cornered picture or panel, the only things that may pass the margins.
  const bleeds = (el: Element) =>
    (el.type === 'image' || (el.type === 'shape' && el.shape === 'square')) &&
    el.borderRadius === 'none';
  const boxes = (els: Element[]) =>
    els.flatMap((el) =>
      el.type === 'arrow'
        ? []
        : [{ x: el.x, y: el.y, r: el.x + el.width, b: el.y + el.height, bleed: bleeds(el) }],
    );
  for (const size of SLIDE_PAGE_SIZE_IDS) {
    const [page] = layOutPages([newSlidePage('s', size)]);
    const m = pageMargin(page!);
    const box = {
      x: page!.rect.x + m,
      y: page!.rect.y + m,
      width: page!.rect.width - 2 * m,
      height: page!.rect.height - 2 * m,
    };
    for (const layout of SLIDE_LAYOUTS) {
      it(`${layout.id} fits a ${size} slide`, () => {
        const els = buildPageLayout(layout.id, page!);
        // Two at least: Statement is its words alone, with no accent bar (Work Tracker 1481).
        expect(els.length).toBeGreaterThanOrEqual(2);
        expect(new Set(els.map((e) => e.id)).size).toBe(els.length);
        // Every icon is one the catalogue draws.
        for (const el of els) {
          if (el.type === 'shape' && el.shape === 'icon')
            expect(isIconId(el.iconId!), el.iconId).toBe(true);
        }
        // No two text boxes overlap: each line has its own room.
        const texts = els.filter((e) => e.type === 'text');
        for (let a = 0; a < texts.length; a += 1) {
          for (let c = a + 1; c < texts.length; c += 1) {
            const p = texts[a]!;
            const q = texts[c]!;
            const overlap =
              Math.min(p.x + p.width, q.x + q.width) - Math.max(p.x, q.x) > 1 &&
              Math.min(p.y + p.height, q.y + q.height) - Math.max(p.y, q.y) > 1;
            expect(overlap, `${p.label} / ${q.label}`).toBe(false);
          }
        }
        // A full bleed meets the slide's edge: it never stops in the margin short of it.
        for (const b of boxes(els).filter((x) => x.bleed)) {
          const edges = [
            b.x - page!.rect.x,
            b.y - page!.rect.y,
            page!.rect.x + page!.rect.width - b.r,
            page!.rect.y + page!.rect.height - b.b,
          ];
          for (const e of edges) expect(e <= 1 || e >= m - 1, `edge ${e}`).toBe(true);
        }
        for (const b of boxes(els)) {
          const reach = b.bleed ? m : 0;
          expect(b.x).toBeGreaterThanOrEqual(box.x - reach - 1);
          expect(b.y).toBeGreaterThanOrEqual(box.y - reach - 1);
          expect(b.r).toBeLessThanOrEqual(box.x + box.width + reach + 1);
          expect(b.b).toBeLessThanOrEqual(box.y + box.height + reach + 1);
          expect(b.r - b.x).toBeGreaterThan(0);
          expect(b.b - b.y).toBeGreaterThan(0);
        }
      });
    }
  }
});

// docs/specs/009-elements/comparison-tables.md "Templates": the slide built on the table.
describe('the feature matrix slide', () => {
  const [page] = layOutPages([newSlidePage('s', SLIDE_PAGE_SIZE_IDS[0])]);
  const build = (id: string) => buildPageLayout(id as never, page!);
  it('Feature Matrix is one table of ticks and crosses, its middle plan highlighted', () => {
    const tables = build('slide-feature-matrix').filter((e) => e.type === 'table');
    expect(tables).toHaveLength(1);
    const t = tables[0] as Extract<Element, { type: 'table' }>;
    expect(t.highlightColumn).toBe(2);
    expect(t.headerRow).toBe(true);
    const flat = t.cells.flat();
    expect(flat).toContain('✓');
    expect(flat).toContain('✗');
  });
});
