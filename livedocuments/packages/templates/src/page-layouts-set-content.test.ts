import { describe, expect, it } from 'vitest';
import { shrinkTextToBox, type Element, type TextElement } from '@livedocuments/document';
import { pageLayoutById } from './layout-catalogue';
import { PAGE_LAYOUTS } from './page-layouts';
import { SLIDE_LAYOUTS } from './slide-layouts';

// docs/specs/007-editor/pages-mode.md "Layouts", Content (Work Tracker 1741): the everyday explaining page, at least six
// layouts, each a different job, none a slide's; each laid out for a tall page, a square and a landscape one.
const CONTENT = PAGE_LAYOUTS.filter((l) => l.category === 'content');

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
// The largest words (a figure such as an idea's number is not the title).
const biggest = (id: string) =>
  texts(pageLayoutById(id as never).build(BOXES.a4))
    .filter((t) => /[a-z]/i.test(t.label ?? ''))
    .reduce((a, b) => ((b.textScale ?? 0) > (a.textScale ?? 0) ? b : a)).label;
const accents = (els: Element[]) =>
  els.filter((el) => el.type === 'shape' && el.colorPreset === 'bold');
const overlap = (a: TextElement, b: TextElement) =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 2 &&
  Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 2;

describe('the Content infographic layouts', () => {
  it('explain in words with seven layouts, each a different job, none shared with slides', () => {
    expect(CONTENT.map((l) => l.id)).toEqual([
      'top-tips',
      'questions',
      'explain-myths-facts',
      'explain-glossary',
      'values',
      'key-ideas',
      'explainer',
    ]);
    expect(new Set(CONTENT.map((l) => l.label)).size).toBe(CONTENT.length);
    const slideBuilds = new Set(SLIDE_LAYOUTS.map((l) => l.build));
    for (const l of CONTENT) expect(slideBuilds.has(l.build), l.id).toBe(false);
  });

  it('say when to use each, when not to and what to fill in, in one tight line', () => {
    for (const l of CONTENT) {
      expect(l.whenToUse, l.id).toMatch(/\bNot\b/);
      expect(l.whenToUse, l.id).toMatch(/\bFill\b/);
      expect(l.whenToUse.length, l.id).toBeLessThanOrEqual(110);
    }
  });

  it('remove the layouts that scored under 8', () => {
    for (const gone of [
      'explain-key-concepts',
      'explain-cheat-sheet',
      'explain-fact-file',
      'explain-lesson-summary',
      'idea-board',
      'notice',
      'tip-of-the-day',
    ]) {
      expect(pageLayoutById(gone as never), gone).toBeUndefined();
    }
  });

  for (const [shape, box] of Object.entries(BOXES)) {
    it(`keeps every part inside the page on ${shape}, no words over others, every text fitting its box`, () => {
      for (const l of CONTENT) {
        const els = l.build(box);
        expect(texts(els).length, l.id).toBeGreaterThan(8);
        for (const el of els) {
          if (el.type === 'arrow') continue;
          expect(el.x, `${l.id} ${el.id}`).toBeGreaterThanOrEqual(box.x - 1);
          expect(el.y, `${l.id} ${el.id}`).toBeGreaterThanOrEqual(box.y - 1);
          expect(el.x + el.width, `${l.id} ${el.id}`).toBeLessThanOrEqual(box.x + box.width + 1);
          expect(el.y + el.height, `${l.id} ${el.id}`).toBeLessThanOrEqual(box.y + box.height + 1);
        }
        const ts = texts(els);
        for (const t of ts) expect(shrinkTextToBox(t), `${l.id} "${t.label}"`).toBe(t);
        for (let i = 0; i < ts.length; i += 1) {
          for (let j = i + 1; j < ts.length; j += 1) {
            // A header line's two kickers share its band, the right one set to the right.
            if (ts[i]!.textCase === 'upper' && ts[j]!.textCase === 'upper') continue;
            expect(overlap(ts[i]!, ts[j]!), `${l.id}: "${ts[i]!.label}" / "${ts[j]!.label}"`).toBe(
              false,
            );
          }
        }
      }
    });
  }

  it('lead each with its own one thing', () => {
    expect(biggest('top-tips')).toBe('Six tips for riding through winter');
    expect(biggest('questions')).toBe('Your new bin collections, answered');
    expect(biggest('explain-myths-facts')).toBe('Five sleep myths, and what is true');
    expect(biggest('explain-glossary')).toBe('Mortgage words, in plain English');
    expect(biggest('values')).toBe('Five things we hold to, every shift');
    expect(biggest('key-ideas')).toBe('Three habit ideas worth keeping');
    expect(biggest('explainer')).toBe('Why your bill changes on 1 April');
  });

  it('mark one thing in the accent: the top tip, the most asked, the term to learn first', () => {
    const at = (id: string) => accents(pageLayoutById(id as never).build(BOXES.a4));
    expect(at('top-tips')).toHaveLength(1);
    expect(at('questions')).toHaveLength(1);
    expect(at('explain-glossary')).toHaveLength(1);
    // Each fact's tick: one repeated mark.
    expect(at('explain-myths-facts')).toHaveLength(5);
    // Values, Key Ideas and the Explainer lead with type alone.
    for (const id of ['values', 'key-ideas', 'explainer']) expect(at(id), id).toHaveLength(0);
  });

  it('strike each myth through, beside its fact in bold', () => {
    const ts = texts(pageLayoutById('explain-myths-facts').build(BOXES.a4));
    expect(ts.filter((t) => t.textStrikethrough)).toHaveLength(5);
    expect(ts.find((t) => t.label?.startsWith('Alcohol'))?.textBold).toBe(true);
  });

  it('keep the same texts on every tall page, so words written for one fit another; a square drops at most a few', () => {
    const labels = (id: string, box: (typeof BOXES)[keyof typeof BOXES]) =>
      pageLayoutById(id as never)
        .build(box)
        .flatMap((el) => ('label' in el && el.label ? [el.label] : []));
    for (const l of CONTENT) {
      const a4 = labels(l.id, BOXES.a4);
      for (const box of [BOXES.letter, BOXES.post, BOXES.story])
        expect(labels(l.id, box), l.id).toEqual(a4);
      for (const box of [BOXES.square, BOXES.landscape]) {
        const some = labels(l.id, box);
        expect(a4, l.id).toEqual(expect.arrayContaining(some));
        // (A square Top Tips drops its three facts (a label and a value each) and each tip's why, eleven texts.)
        expect(some.length, l.id).toBeGreaterThanOrEqual(a4.length - 11);
      }
    }
  });
});
