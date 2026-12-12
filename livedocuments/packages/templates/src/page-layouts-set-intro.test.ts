import { describe, expect, it } from 'vitest';
import type { Element } from '@livedocuments/document';
import { pageLayoutById } from './layout-catalogue';
import { PAGE_LAYOUTS } from './page-layouts';
import { SLIDE_LAYOUTS } from './slide-layouts';

// docs/specs/007-editor/pages-mode.md "Layouts", Intro (Work Tracker 1739): the pages that open a document, at least six,
// each a different job, none a slide's; each laid out for a tall page, a square and a landscape one.
const INTRO = PAGE_LAYOUTS.filter((l) => l.category === 'intro');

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

const texts = (els: Element[]) =>
  els.filter((el): el is Extract<Element, { type: 'text' }> => el.type === 'text');

describe('the Intro infographic layouts', () => {
  it('open a document with at least six layouts, each a different job, none shared with slides', () => {
    expect(INTRO.map((l) => l.id)).toEqual([
      'title',
      'section-divider',
      'report-cover',
      'magazine-cover',
      'proposal-cover',
      'question-cover',
      'foreword',
      'programme-cover',
      'carousel-cover',
    ]);
    expect(new Set(INTRO.map((l) => l.label)).size).toBe(INTRO.length);
    const slideBuilds = new Set(SLIDE_LAYOUTS.map((l) => l.build));
    for (const l of INTRO) expect(slideBuilds.has(l.build), l.id).toBe(false);
  });

  it('say when to use each new or rebuilt layout, when not to and what to fill in', () => {
    for (const id of [
      'title',
      'section-divider',
      'question-cover',
      'foreword',
      'programme-cover',
    ]) {
      const { whenToUse } = pageLayoutById(id as never);
      expect(whenToUse, id).toMatch(/\bNot\b/);
      expect(whenToUse, id).toMatch(/\bFill\b/);
    }
  });

  it('remove the covers that scored under 8 (a page placed from one keeps its elements)', () => {
    for (const gone of ['book-cover', 'case-study-cover', 'newsletter-front']) {
      expect(pageLayoutById(gone as never), gone).toBeUndefined();
    }
  });

  for (const [shape, box] of Object.entries(BOXES)) {
    it(`keeps every part of each inside the page on ${shape}, its words apart`, () => {
      for (const l of INTRO) {
        const els = l.build(box);
        expect(texts(els).length, l.id).toBeGreaterThan(3);
        const b = box.bleed;
        for (const el of els) {
          if (el.type === 'arrow') continue;
          // Inside the box, or for a full-bleed picture, to the page's own edge and no further.
          expect(el.x, `${l.id} ${el.id}`).toBeGreaterThanOrEqual(box.x - b - 1);
          expect(el.y, `${l.id} ${el.id}`).toBeGreaterThanOrEqual(box.y - b - 1);
          expect(el.x + el.width, `${l.id} ${el.id}`).toBeLessThanOrEqual(
            box.x + box.width + b + 1,
          );
          expect(el.y + el.height, `${l.id} ${el.id}`).toBeLessThanOrEqual(
            box.y + box.height + b + 1,
          );
        }
      }
    });
  }

  it('give the new layouts their own arrangement on a tall, square and landscape page', () => {
    for (const id of [
      'title',
      'section-divider',
      'question-cover',
      'foreword',
      'programme-cover',
    ]) {
      const at = (box: (typeof BOXES)[keyof typeof BOXES]) => {
        const lead = texts(pageLayoutById(id as never).build(box)).reduce((x, y) =>
          (y.textScale ?? 0) > (x.textScale ?? 0) ? y : x,
        );
        return lead.width / box.width;
      };
      // The words take a narrower share of a landscape page than of a tall one, where something sits beside them.
      expect(at(BOXES.landscape), id).toBeLessThan(at(BOXES.a4) * 0.75);
    }
  });

  it('mark the current part on the Section Divider and list every part with its page', () => {
    const els = pageLayoutById('section-divider').build(BOXES.a4);
    const labels = texts(els).map((t) => t.label);
    expect(labels).toEqual(expect.arrayContaining(['02', 'Your first month', 'p. 3', 'p. 21']));
    // One accent dot marks the part this page opens, and its name is bold.
    expect(els.filter((el) => el.type === 'shape' && el.colorPreset === 'bold')).toHaveLength(1);
    const names = texts(els).filter((t) => t.label === 'Your first month');
    expect(names.some((t) => t.textBold)).toBe(true);
  });

  it('lead the Big Question with the question, the Foreword with its line and the Programme with its name', () => {
    const biggest = (id: string) =>
      texts(pageLayoutById(id as never).build(BOXES.a4)).reduce((a, b) =>
        (b.textScale ?? 0) > (a.textScale ?? 0) ? b : a,
      ).label;
    expect(biggest('question-cover')).toMatch(/\?$/);
    expect(biggest('foreword')).toBe('This was the year our members took the lead.');
    expect(biggest('programme-cover')).toBe('Build what lasts');
    expect(biggest('title')).toBe('Your first ninety days as a manager');
  });
});
