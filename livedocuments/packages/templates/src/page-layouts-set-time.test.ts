import { describe, expect, it } from 'vitest';
import {
  shrinkTextToBox,
  type Element,
  type ShapeElement,
  type TextElement,
} from '@livedocuments/document';
import { pageLayoutById } from './layout-catalogue';
import { kit } from './page-layout-kit';
import { dateTile } from './page-layout-tall-kit';
import { PAGE_LAYOUTS } from './page-layouts';
import { HISTORY, spread, wordsFit } from './page-layouts-set-time-2';
import { ON_ACCENT } from './slide-layout-kit';
import { SLIDE_LAYOUTS } from './slide-layouts';

// docs/specs/007-editor/pages-mode.md "Time infographics" (Work Tracker 1746): the pages that show when things happen,
// at least six layouts, each a different job, none a slide's; each laid out for a tall page, a square and a landscape one.
const TIME = PAGE_LAYOUTS.filter((l) => l.category === 'time');
const IDS = [
  'timeline',
  'roadmap',
  'project-plan',
  'days-to-go',
  'key-dates',
  'month-calendar',
  'phases',
];

// Content boxes (the page less its margins) of the shapes an infographic page offers: A4, Letter, a 4:5 post, a story,
// a square and A4 turned landscape.
const BOXES = {
  a4: { x: 56, y: 56, width: 682, height: 1011, bleed: 56 },
  letter: { x: 57, y: 57, width: 702, height: 942, bleed: 57 },
  post: { x: 76, y: 76, width: 929, height: 1199, bleed: 76 },
  story: { x: 76, y: 76, width: 929, height: 1769, bleed: 76 },
  square: { x: 76, y: 76, width: 929, height: 929, bleed: 76 },
  landscape: { x: 56, y: 56, width: 1011, height: 682, bleed: 56 },
};

const texts = (els: Element[]) => els.filter((el): el is TextElement => el.type === 'text');
const overlap = (a: TextElement, b: TextElement) =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 2 &&
  Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 2;
const build = (id: string, box: (typeof BOXES)[keyof typeof BOXES] = BOXES.a4) =>
  pageLayoutById(id as never).build(box);
const accents = (els: Element[]) =>
  els.filter((el): el is ShapeElement => el.type === 'shape' && el.colorPreset === 'bold');

describe('the Time infographic layouts', () => {
  it('show when with seven layouts, each a different job, none shared with slides', () => {
    expect(TIME.map((l) => l.id)).toEqual(IDS);
    expect(new Set(TIME.map((l) => l.label)).size).toBe(TIME.length);
    const slideBuilds = new Set(SLIDE_LAYOUTS.map((l) => l.build));
    for (const l of TIME) expect(slideBuilds.has(l.build), l.id).toBe(false);
  });

  it('say when to use each, when not to and what to fill in, in one tight line', () => {
    for (const l of TIME) {
      expect(l.whenToUse, l.id).toMatch(/\bNot\b/);
      expect(l.whenToUse, l.id).toMatch(/\bFill\b/);
      expect(l.whenToUse.length, l.id).toBeLessThanOrEqual(100);
    }
  });

  for (const [shape, box] of Object.entries(BOXES)) {
    it(`keeps every part inside the page on ${shape}, no words over others, every text fitting its box`, () => {
      for (const id of IDS) {
        const els = build(id, box);
        expect(texts(els).length, id).toBeGreaterThan(5);
        for (const el of els) {
          if (el.type === 'arrow') continue;
          expect(el.x, `${id} ${el.id}`).toBeGreaterThanOrEqual(box.x - 1);
          expect(el.y, `${id} ${el.id}`).toBeGreaterThanOrEqual(box.y - 1);
          expect(el.x + el.width, `${id} ${el.id}`).toBeLessThanOrEqual(box.x + box.width + 1);
          expect(el.y + el.height, `${id} ${el.id}`).toBeLessThanOrEqual(box.y + box.height + 1);
        }
        const ts = texts(els);
        for (const t of ts) expect(shrinkTextToBox(t), `${id} "${t.label}"`).toBe(t);
        for (let i = 0; i < ts.length; i += 1) {
          for (let j = i + 1; j < ts.length; j += 1) {
            // A header line's two kickers share its band; a date tile's words sit inside its tile.
            if (ts[i]!.textCase === 'upper' && ts[j]!.textCase === 'upper') continue;
            if (ts[i]!.textAlignX === 'center' && ts[j]!.textAlignX === 'center') continue;
            expect(overlap(ts[i]!, ts[j]!), `${id}: "${ts[i]!.label}" / "${ts[j]!.label}"`).toBe(
              false,
            );
          }
        }
      }
    });
  }

  it('mark the one thing in the accent: the latest year, Now, the late work, the next gate, the next date, the big day, the current phase', () => {
    for (const box of [BOXES.a4, BOXES.square, BOXES.landscape]) {
      expect(accents(build('timeline', box)), 'timeline').toHaveLength(1);
      expect(accents(build('roadmap', box)).map((el) => el.label)).toEqual(['NOW']);
      // The late workstream's pill, and the opening's diamond.
      const plan = build('project-plan', box);
      expect(accents(plan).map((el) => el.label || el.shape)).toEqual(['1 week late', 'diamond']);
      expect(accents(build('days-to-go', box)).map((el) => el.label)).toEqual(['1 May']);
      expect(accents(build('key-dates', box))).toHaveLength(1);
      expect(accents(build('month-calendar', box))).toHaveLength(1);
      expect(accents(build('phases', box))).toHaveLength(1);
    }
  });

  it('set the words on the accent in near white, so they read on a dark page too', () => {
    const near = (id: string) =>
      texts(build(id))
        .filter((t) => t.textColor === ON_ACCENT)
        .map((t) => t.label);
    expect(near('key-dates')).toEqual(['WED', '10', 'FEB']);
    expect(near('month-calendar')).toEqual(['19']);
    expect(near('phases')).toEqual(['Phase 3', 'Build']);
    // No other text carries a colour of its own: the theme inks it, light or dark.
    for (const id of IDS) {
      for (const t of texts(build(id))) {
        if (t.textColor) expect(t.textColor, `${id} "${t.label}"`).toBe(ON_ACCENT);
      }
    }
  });

  it('draws today and the opening on the plan, and today’s pill under the rows', () => {
    for (const box of [BOXES.a4, BOXES.square, BOXES.landscape]) {
      const els = build('project-plan', box);
      const bars = els.filter((el) => el.type === 'shape' && el.shape === 'progress-bar');
      expect(bars.map((b) => (b as ShapeElement).progress)).toEqual([100, 45, 60, 50, 10]);
      expect(els.find((el) => el.type === 'shape' && el.label === 'TODAY')).toBeDefined();
    }
  });

  it('builds its date tile solid in the accent or tinted', () => {
    const k = kit(BOXES.a4);
    const [solid, ...words] = dateTile(k, 0, 0, 80, ['SAT', '21', 'JUNE']);
    expect(solid).toMatchObject({ colorPreset: 'bold' });
    expect(words.map((w) => (w as TextElement).textColor)).toEqual([
      ON_ACCENT,
      ON_ACCENT,
      ON_ACCENT,
    ]);
    const [tint, ...inked] = dateTile(k, 0, 0, 80, ['MON', '4', 'JAN'], 'tint');
    expect(tint).toMatchObject({ colorPreset: 'soft' });
    expect(inked.map((w) => (w as TextElement).textColor)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('spreads rows over the room left, never closer than their least gap', () => {
    expect(spread(103, 70, 3, 4)).toBe(14);
    expect(spread(100, 120, 3, 4)).toBe(4);
    expect(spread(100, 70, 0, 4)).toBe(4);
  });

  it('sets a phase’s name no larger than its longest word fits its block', () => {
    const k = kit(BOXES.square);
    const name = (w: number) =>
      k.text(0, 0, w, 60, 'Consultation', { textSize: 'lg', textScale: 2, textBold: true });
    expect(wordsFit(name(600))).toBe(true);
    expect(wordsFit(name(100))).toBe(false);
    for (const box of Object.values(BOXES)) {
      for (const t of texts(build('phases', box)))
        expect(wordsFit(t), `${box.width}x${box.height} ${t.label}`).toBe(true);
    }
  });

  it('keep the same texts on every tall page, so words written for one fit another; a square drops at most a few', () => {
    const labels = (id: string, box: (typeof BOXES)[keyof typeof BOXES]) =>
      build(id, box).flatMap((el) => ('label' in el && el.label ? [el.label] : []));
    for (const id of IDS) {
      const a4 = labels(id, BOXES.a4);
      for (const box of [BOXES.letter, BOXES.post, BOXES.story])
        expect(labels(id, box), id).toEqual(a4);
      for (const box of [BOXES.square, BOXES.landscape]) {
        // A landscape Timeline adds the one figure its left column sums the story up with.
        const some = labels(id, box).filter((l) => !HISTORY.figure.includes(l as never));
        expect(a4, id).toEqual(expect.arrayContaining(some));
        expect(some.length, id).toBeGreaterThanOrEqual(a4.length - 7);
      }
    }
  });
});
