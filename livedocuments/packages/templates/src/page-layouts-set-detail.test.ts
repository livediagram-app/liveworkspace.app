import { describe, expect, it } from 'vitest';
import {
  shrinkTextToBox,
  type Element,
  type ShapeElement,
  type TableElement,
  type TextElement,
} from '@livedocuments/document';
import { pageLayoutById } from './layout-catalogue';
import { PAGE_LAYOUTS } from './page-layouts';
import { MATRIX } from './page-layouts-set-detail-2';
import { VERSUS } from './page-layouts-set-detail-3';
import { wordsFit } from './page-layouts-set-time-2';
import { ON_ACCENT } from './slide-layout-kit';
import { SLIDE_LAYOUTS } from './slide-layouts';

// docs/specs/007-editor/pages-mode.md "Detail infographics" (Work Tracker 1748): the pages read up close, at least six
// layouts, each a different job, none a slide's; each laid out for a tall page, a square and a landscape one.
const DETAIL = PAGE_LAYOUTS.filter((l) => l.category === 'detail');
const IDS = [
  'pricing-tiers',
  'feature-matrix',
  'versus',
  'swot',
  'persona',
  'spec-sheet',
  'pros-cons',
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
const overlap = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 2 &&
  Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 2;
// Each layout built once per page: a build is pure, and balancing its words is the slow part of the suite.
const built = new Map<string, Element[]>();
const build = (id: string, box: (typeof BOXES)[keyof typeof BOXES] = BOXES.a4) => {
  const key = `${id} ${JSON.stringify(box)}`;
  if (!built.has(key)) built.set(key, pageLayoutById(id as never).build(box));
  return structuredClone(built.get(key)!);
};
const accents = (els: Element[]) =>
  els.filter((el): el is ShapeElement => el.type === 'shape' && el.colorPreset === 'bold');

describe('the Detail infographic layouts', () => {
  it('lay out detail with seven layouts, each a different job, none shared with slides', () => {
    expect(DETAIL.map((l) => l.id)).toEqual(IDS);
    expect(new Set(DETAIL.map((l) => l.label)).size).toBe(DETAIL.length);
    const slideBuilds = new Set(SLIDE_LAYOUTS.map((l) => l.build));
    for (const l of DETAIL) expect(slideBuilds.has(l.build), l.id).toBe(false);
  });

  it('say when to use each, when not to and what to fill in, in one tight line', () => {
    for (const l of DETAIL) {
      expect(l.whenToUse, l.id).toMatch(/\bNot\b/);
      expect(l.whenToUse, l.id).toMatch(/\bFill\b/);
      expect(l.whenToUse.length, l.id).toBeLessThanOrEqual(105);
    }
  });

  for (const [shape, box] of Object.entries(BOXES)) {
    it(`keeps every part inside the page on ${shape}, no words over others, every text fitting its box`, () => {
      for (const id of IDS) {
        const els = build(id, box);
        expect(texts(els).length, id).toBeGreaterThan(3);
        for (const el of els) {
          if (el.type === 'arrow') continue;
          expect(el.x, `${id} ${el.id}`).toBeGreaterThanOrEqual(box.x - 1);
          expect(el.y, `${id} ${el.id}`).toBeGreaterThanOrEqual(box.y - 1);
          expect(el.x + el.width, `${id} ${el.id}`).toBeLessThanOrEqual(box.x + box.width + 1);
          expect(el.y + el.height, `${id} ${el.id}`).toBeLessThanOrEqual(box.y + box.height + 1);
        }
        const ts = texts(els);
        for (const t of ts) {
          expect(shrinkTextToBox(t), `${id} "${t.label}"`).toBe(t);
          expect(wordsFit(t), `${id} "${t.label}"`).toBe(true);
        }
        // Words never run over a picture, a table or one another.
        const blocks = els.filter((el) => el.type === 'image' || el.type === 'table');
        for (let i = 0; i < ts.length; i += 1) {
          for (const b of blocks)
            expect(overlap(ts[i]!, b as never), `${id}: "${ts[i]!.label}"`).toBe(false);
          for (let j = i + 1; j < ts.length; j += 1) {
            // A header line's two kickers share its band.
            if (ts[i]!.textCase === 'upper' && ts[j]!.textCase === 'upper') continue;
            expect(overlap(ts[i]!, ts[j]!), `${id}: "${ts[i]!.label}" / "${ts[j]!.label}"`).toBe(
              false,
            );
          }
        }
      }
    });
  }

  it('mark the one thing in the accent: the plan most pick, our pick, the winning points, the quadrant, the quote, the figure, the call', () => {
    for (const box of [BOXES.a4, BOXES.square, BOXES.landscape]) {
      expect(accents(build('pricing-tiers', box)), 'pricing').toHaveLength(1);
      expect(accents(build('feature-matrix', box)).map((el) => el.label)).toEqual(['OUR PICK']);
      // One dot for each point, on the winning side.
      expect(accents(build('versus', box))).toHaveLength(VERSUS.points.length);
      expect(accents(build('swot', box)), 'swot').toHaveLength(1);
      expect(accents(build('persona', box)), 'persona').toHaveLength(1);
      expect(accents(build('spec-sheet', box)).map((el) => el.label)).toEqual(['RANGE']);
      expect(accents(build('pros-cons', box)).map((el) => el.label)).toEqual([
        'OUR CALL: YES, FOR SIX MONTHS',
      ]);
    }
  });

  it('set the words on the accent in near white, so they read on a dark page too', () => {
    const near = (id: string) =>
      texts(build(id))
        .filter((t) => t.textColor === ON_ACCENT)
        .map((t) => t.label);
    expect(near('pricing-tiers')).toEqual(expect.arrayContaining(['Resident', '£240']));
    expect(near('swot')).toEqual(expect.arrayContaining(['O', 'Opportunities']));
    // No other text carries a colour of its own: the theme inks it, light or dark.
    for (const id of IDS) {
      for (const t of texts(build(id))) {
        if (t.textColor) expect(t.textColor, `${id} "${t.label}"`).toBe(ON_ACCENT);
      }
    }
  });

  it('builds the feature grid as one real table, the pick washed, the price row last', () => {
    for (const box of [BOXES.a4, BOXES.square, BOXES.landscape]) {
      const tables = build('feature-matrix', box).filter(
        (el): el is TableElement => el.type === 'table',
      );
      expect(tables).toHaveLength(1);
      expect(tables[0]!.cells).toEqual(MATRIX.rows.map((r) => [...r]));
      expect(tables[0]!.highlightColumn).toBe(MATRIX.pick);
    }
  });

  it('draws each winning point’s dot on its side of the spine', () => {
    const els = build('versus');
    const dots = accents(els);
    const mid = BOXES.a4.x + BOXES.a4.width / 2;
    VERSUS.points.forEach(([, , , winner], i) => {
      expect(dots[i]!.x < mid, `point ${i}`).toBe(winner === 0);
    });
  });

  it('keep the same texts on every tall page, so words written for one fit another; a square drops at most the lead (SWOT also its Helpful and Harmful and the third point in each quadrant)', () => {
    const labels = (id: string, box: (typeof BOXES)[keyof typeof BOXES]) =>
      build(id, box).flatMap((el) => ('label' in el && el.label ? [el.label] : []));
    for (const id of IDS) {
      const a4 = labels(id, BOXES.a4);
      for (const box of [BOXES.letter, BOXES.post, BOXES.story])
        expect(labels(id, box), id).toEqual(a4);
      for (const box of [BOXES.square, BOXES.landscape]) {
        const some = labels(id, box);
        expect(a4, id).toEqual(expect.arrayContaining(some));
        const dropped = id === 'swot' && box === BOXES.square ? 3 + 4 : 1;
        expect(some.length, id).toBeGreaterThanOrEqual(a4.length - dropped);
      }
    }
  });
});
