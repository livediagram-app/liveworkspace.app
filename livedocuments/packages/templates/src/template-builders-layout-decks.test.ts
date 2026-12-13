import { describe, expect, it } from 'vitest';
import {
  layOutPages,
  newSlidePage,
  pageAt,
  shrinkTextToBox,
  slideBuildOrders,
  type Element,
  type ElementBuild,
  type ShapeElement,
} from '@livedocuments/document';
import { buildPageLayout } from './page-layout-build';
import { pageLayoutById } from './layout-catalogue';
import {
  BUILD_FOOT,
  BUILD_TOP,
  buildLayoutDeck,
  LAYOUT_DECKS,
  layoutDeckPages,
  samplePortrait,
  type LayoutDeckKind,
} from './template-builders-layout-decks';

// docs/specs/008-canvas/canvas-and-palette.md "Templates on pages".
const kinds = Object.keys(LAYOUT_DECKS) as LayoutDeckKind[];
const [page] = layOutPages([newSlidePage('s', 'slide')]);

describe('the slide deck templates built from layouts', () => {
  for (const kind of kinds) {
    it(`${kind}: every slide's text matches its layout, one for one`, () => {
      for (const slide of LAYOUT_DECKS[kind].slides) {
        const written = buildPageLayout(slide.layout, page!).filter(
          (e) =>
            typeof (e as { label?: string }).label === 'string' && (e as { label: string }).label,
        );
        expect(slide.labels, `${kind} ${slide.name}`).toHaveLength(written.length);
      }
    });

    it(`${kind}: opens and closes on its animated background, the rest still`, () => {
      const pages = layoutDeckPages(kind);
      expect(pages.every((p) => p.kind === 'slide')).toBe(true);
      const motion = pages.map((p) =>
        p.background?.fill?.kind === 'gradient' ? p.background.fill.motion : undefined,
      );
      expect(motion[0]).toBe(LAYOUT_DECKS[kind].motion);
      expect(motion[motion.length - 1]).toBe(LAYOUT_DECKS[kind].motion);
      expect(motion.slice(1, -1).every((m) => m === undefined)).toBe(true);
    });

    it(`${kind}: writes its own text, none of the layouts' samples, and no element notes`, () => {
      const els = buildLayoutDeck(kind);
      const labels = els.map((e) => (e as { label?: string }).label).filter(Boolean);
      for (const sample of [
        'Alex Morgan',
        'The next ten years',
        'Three reasons it works',
        'Maya Okafor',
        'Onboarding that sells itself',
      ]) {
        expect(labels).not.toContain(sample);
      }
      const notes = els.filter((e) => (e as { note?: string }).note);
      expect(notes).toHaveLength(0);
    });
  }

  // Work Tracker 1728: Team Welcome's manager slide ships a sample portrait, never an empty frame, in its own colours.
  it('draws Team Welcome’s manager as a sample portrait inside the frame the layout leaves', () => {
    const pages = layOutPages(layoutDeckPages('team-welcome'));
    const manager = pages[LAYOUT_DECKS['team-welcome'].slides.findIndex((s) => s.portrait)]!;
    const on = buildLayoutDeck('team-welcome').filter(
      (e) => pageAt(pages, centre(e))?.id === manager.id,
    );
    expect(on.some((e) => e.type === 'image')).toBe(false);
    const frame = buildPageLayout('slide-speaker-intro', manager).find((e) => e.type === 'image')!;
    const drawn = samplePortrait(frame);
    expect(drawn).toHaveLength(3);
    for (const e of drawn) {
      const b = e as { x: number; y: number; width: number; height: number; fillColor?: string };
      expect(b.fillColor).toBeTruthy();
      expect(b.x).toBeGreaterThanOrEqual(frame.x - 1);
      expect(b.y).toBeGreaterThanOrEqual(frame.y - 1);
      expect(b.x + b.width).toBeLessThanOrEqual(frame.x + frame.width + 1);
      expect(b.y + b.height).toBeLessThanOrEqual(frame.y + frame.height + 1);
      const shown = on.find((o) => o.type === 'shape' && (o as typeof b).fillColor === b.fillColor);
      expect(shown, 'kept its own colours').toBeTruthy();
    }
  });

  // Work Tracker 1738: Team Welcome's Who To Ask slide (Team) draws its four round frames as round portraits, the
  // figure inside the disc.
  it('draws a round frame as a round portrait, its figure inside the disc', () => {
    const pages = layOutPages(layoutDeckPages('team-welcome'));
    const at = LAYOUT_DECKS['team-welcome'].slides.findIndex((s) => s.layout === 'slide-the-team');
    expect(LAYOUT_DECKS['team-welcome'].slides[at]!.portrait).toBe(true);
    const frames = buildPageLayout('slide-the-team', pages[at]!).filter((e) => e.type === 'image');
    expect(frames).toHaveLength(4);
    for (const frame of frames) {
      const [backdrop, ...figure] = samplePortrait(frame) as ShapeElement[];
      expect(backdrop!.shape).toBe('circle');
      const r = frame.width / 2;
      const cx = frame.x + r;
      const cy = frame.y + r;
      for (const part of figure) {
        // Every corner of the figure's parts lies inside the disc.
        for (const [x, y] of [
          [part.x, part.y + part.height],
          [part.x + part.width, part.y + part.height],
        ] as const) {
          expect(Math.hypot(x - cx, y - cy)).toBeLessThanOrEqual(r + 1);
        }
      }
    }
  });

  // docs/specs/008-canvas/blueprints/template-content.md "Builds".
  it('builds its points one column at a time, the heading and the source there from the start', () => {
    let built = 0;
    for (const kind of kinds) {
      const pages = layOutPages(layoutDeckPages(kind));
      const els = buildLayoutDeck(kind);
      // An arrow follows its ends: never a build of its own.
      expect(els.filter((e) => e.type === 'arrow' && 'build' in e)).toEqual([]);
      LAYOUT_DECKS[kind].slides.forEach((slide, i) => {
        const page = pages[i]!;
        const on = els.filter((e) => pageAt(pages, centre(e)) === page);
        if (!slide.build) {
          expect(slideBuildOrders(on), `${kind} ${slide.name}`).toEqual([]);
          return;
        }
        built += 1;
        expect(slideBuildOrders(on), `${kind} ${slide.name}`).toEqual(
          Array.from({ length: slide.build }, (_, n) => n + 1),
        );
        for (const e of on) {
          const y = (centre(e).y - page.rect.y) / page.rect.height;
          const inBand = y >= BUILD_TOP && y <= BUILD_FOOT;
          // A rail across the steps (wider than a column and a half) is there from the start (Work Tracker 1734).
          const spans = 'width' in e && e.width > (page.rect.width / slide.build) * 1.5;
          expect(buildOf(e) !== undefined, `${kind} ${slide.name} ${e.label}`).toBe(
            inBand && !spans,
          );
          if (buildOf(e)) expect(buildOf(e)!.effect).toBe('rise');
        }
        // The slide's heading is never built.
        const heading = on.find((e) => e.label === slide.labels[0]);
        expect(heading && buildOf(heading), `${kind} ${slide.name}`).toBeUndefined();
      });
    }
    // Builds go column by column, so a slide of rows (Objectives, Work Tracker 1729; the Goal Scorecard, Work Tracker
    // 1733) shows its points at once, and so does a loop (Class Lesson's water cycle on a Cycle, Work Tracker 1734).
    expect(built).toBeGreaterThanOrEqual(4);
  });

  // Work Tracker 1733: the Data slides' words fit their boxes as the deck writes them (Quarterly Review's chart figure
  // "102" was clipped, and a ring's own percentage sat on the figure written over it, "45 45%").
  it('writes its Data slides so every text fits its box and no ring repeats a figure', () => {
    for (const kind of kinds) {
      LAYOUT_DECKS[kind].slides.forEach((slide) => {
        if (pageLayoutById(slide.layout)?.category !== 'data') return;
        const on = slideElements(kind, slide.name);
        expect(on.some((e) => e.type === 'shape' && e.shape === 'progress-ring')).toBe(false);
        for (const e of on) {
          if (e.type === 'text') expect(shrinkTextToBox(e), `${slide.name}: ${e.label}`).toBe(e);
        }
      });
    }
  });

  it('charts its own figures, and fills each bar to the figure written beside it', () => {
    const quarter = slideElements('quarterly-review', 'The Quarter');
    const chart = quarter.find((e) => e.type === 'shape' && e.shape === 'bar-chart');
    expect(chart?.type === 'shape' && chart.pieSlices?.map((s) => s.value)).toEqual([
      1840, 2010, 2260, 2390, 2650, 2980,
    ]);
    // +62% from April to September, as the slide says.
    expect(Math.round((2980 / 1840 - 1) * 100)).toBe(62);
    const revenue = slideElements('board-update', 'Revenue');
    const line = revenue.find((e) => e.type === 'shape' && e.shape === 'line-chart');
    expect(line?.type === 'shape' && line.lineSeries?.map((s) => s.name)).toEqual([
      'Actual, £k',
      'Plan, £k',
    ]);
    expect(line?.type === 'shape' && line.chartLegend).toBe(true);
    // Each goal's bar is filled to its share of the target, as written beside it (Work Tracker 1733).
    const bars = slideElements('board-update', 'Against the Plan').filter(
      (e) => e.type === 'shape' && e.shape === 'progress-bar',
    );
    expect(bars.map((r) => (r.type === 'shape' ? r.progress : null))).toEqual([63, 80, 74, 75]);
    const goals = slideElements('quarterly-review', 'Goals').filter(
      (e) => e.type === 'shape' && e.shape === 'progress-bar',
    );
    expect(goals.map((r) => (r.type === 'shape' ? r.progress : null))).toEqual([72, 90, 88, 45]);
    // The goal behind is on the row whose pill is solid: the last.
    for (const kind of ['quarterly-review', 'board-update'] as const) {
      const name = kind === 'board-update' ? 'Against the Plan' : 'Goals';
      const pills = slideElements(kind, name).filter(
        (e) => e.type === 'shape' && (e.label === 'On track' || e.label === 'Behind'),
      );
      expect(pills.map((e) => e.label).at(-1)).toBe('Behind');
      expect(pills.filter((e) => e.label === 'Behind')).toHaveLength(1);
    }
    // The highlighted month keeps the theme's colour; the rest take the context slate.
    expect(bars.length + goals.length).toBe(8);
    expect(
      quarter
        .flatMap((e) => (e.type === 'shape' && e.pieSlices ? e.pieSlices : []))
        .filter((s) => s.color === undefined)
        .map((s) => s.label),
    ).toEqual(['Sep']);
  });
});

function buildOf(e: Element): ElementBuild | undefined {
  return 'build' in e ? e.build : undefined;
}

function centre(e: Element): { x: number; y: number } {
  if (e.type === 'arrow') return { x: Number.NaN, y: Number.NaN };
  return { x: e.x + e.width / 2, y: e.y + e.height / 2 };
}

function slideElements(kind: LayoutDeckKind, name: string): Element[] {
  const pages = layOutPages(layoutDeckPages(kind));
  const i = LAYOUT_DECKS[kind].slides.findIndex((s) => s.name === name);
  return buildLayoutDeck(kind).filter((e) => pageAt(pages, centre(e)) === pages[i]);
}

describe('accent shapes in the decks (Work Tracker 1729)', () => {
  it('leaves an accent shape and what is on it to the theme: the Objectives ticks stay near white', () => {
    // Re-inking a deck's pages measured the tick on an accent disc against a default fill and greyed it. A box the
    // theme fills is a surface of unknown tone, left as it is with what sits on it.
    let ticks = 0;
    for (const kind of kinds) {
      for (const el of buildLayoutDeck(kind)) {
        if (el.type !== 'shape') continue;
        if (el.shape === 'icon' && el.iconId === 'check' && el.strokeColor === '#fbfcfd')
          ticks += 1;
        if (el.colorPreset === 'bold') {
          expect(el.fillColor, `${kind} ${el.label}`).toBeUndefined();
          expect(el.textColor, `${kind} ${el.label}`).toBeUndefined();
        }
      }
    }
    // Three Objectives slides (Team Welcome, Workshop Kickoff, Class Lesson), three ticks each.
    expect(ticks).toBe(9);
  });
});
