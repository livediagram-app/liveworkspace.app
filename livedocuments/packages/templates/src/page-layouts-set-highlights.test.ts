import { describe, expect, it } from 'vitest';
import {
  LABEL_FONT_PX,
  shrinkTextToBox,
  type Element,
  type ShapeElement,
  type TextElement,
} from '@livedocuments/document';
import { pageLayoutById } from './layout-catalogue';
import { kit } from './page-layout-kit';
import { figure, largest } from './page-layouts-set-highlights';
import { PAGE_LAYOUTS } from './page-layouts';
import { SLIDE_LAYOUTS } from './slide-layouts';

// docs/specs/007-editor/pages-mode.md "Layouts", Highlights (Work Tracker 1742): the page that makes one thing stand out, at least six
// layouts, each a different job, none a slide's; each laid out for a tall page, a square and a landscape one.
const HIGHLIGHTS = PAGE_LAYOUTS.filter((l) => l.category === 'highlights');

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
const accents = (els: Element[]) =>
  els.filter((el) => el.type === 'shape' && el.colorPreset === 'bold');
const overlap = (a: TextElement, b: TextElement) =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 2 &&
  Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 2;

describe('the Highlights infographic layouts', () => {
  it('make one thing stand out with seven layouts, each a different job, none shared with slides', () => {
    expect(HIGHLIGHTS.map((l) => l.id)).toEqual([
      'quote',
      'did-you-know',
      'testimonials',
      'key-takeaway',
      'announcement',
      'trusted-by',
      'employee-spotlight',
    ]);
    expect(new Set(HIGHLIGHTS.map((l) => l.label)).size).toBe(HIGHLIGHTS.length);
    const slideBuilds = new Set(SLIDE_LAYOUTS.map((l) => l.build));
    for (const l of HIGHLIGHTS) expect(slideBuilds.has(l.build), l.id).toBe(false);
  });

  it('say when to use each, when not to and what to fill in, in one tight line', () => {
    for (const l of HIGHLIGHTS) {
      expect(l.whenToUse, l.id).toMatch(/\bNot\b/);
      expect(l.whenToUse, l.id).toMatch(/\bFill\b/);
      expect(l.whenToUse.length, l.id).toBeLessThanOrEqual(100);
    }
  });

  it('remove the layouts that scored under 8', () => {
    for (const gone of [
      'save-the-date',
      'motivational',
      'shout-outs',
      'milestone',
      'countdown',
      'product-spotlight',
      'welcome',
    ]) {
      expect(pageLayoutById(gone as never), gone).toBeUndefined();
    }
  });

  for (const [shape, box] of Object.entries(BOXES)) {
    it(`keeps every part inside the page on ${shape}, no words over others, every text fitting its box`, () => {
      for (const l of HIGHLIGHTS) {
        const els = l.build(box);
        expect(texts(els).length, l.id).toBeGreaterThan(4);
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

  it('lead each with its own one thing, set larger than anything else on the page', () => {
    const lead = (id: string, box = BOXES.a4) =>
      // The quote mark is an ornament on its disc, not the page's words.
      texts(pageLayoutById(id as never).build(box))
        .filter((t) => t.label !== '“')
        .reduce((a, b) => ((b.textScale ?? 0) > (a.textScale ?? 0) ? b : a)).label;
    for (const box of [BOXES.a4, BOXES.square, BOXES.landscape]) {
      expect(lead('quote', box)).toMatch(/^You don’t need special skills/);
      expect(lead('did-you-know', box)).toBe('5,500');
      expect(lead('key-takeaway', box)).toMatch(/^Pupils who eat breakfast/);
      expect(lead('announcement', box)).toBe('Now open on Sundays');
      expect(lead('trusted-by', box)).toBe('12,400');
      expect(lead('employee-spotlight', box)).toBe('Joy Adeyemi');
    }
    expect(lead('testimonials')).toBe('What parents say about Little Oak');
  });

  it('mark one thing in the accent: a quote disc or a pill naming what the page is', () => {
    for (const box of Object.values(BOXES)) {
      for (const l of HIGHLIGHTS) expect(accents(l.build(box)), l.id).toHaveLength(1);
    }
    const pill = (id: string) =>
      accents(pageLayoutById(id as never).build(BOXES.a4))[0] as { label?: string };
    expect(pill('did-you-know').label).toBe('Did you know?');
    expect(pill('key-takeaway').label).toBe('Key takeaway');
    expect(pill('announcement').label).toBe('New');
    expect(pill('trusted-by').label).toBe('4.8 out of 5');
    expect(pill('employee-spotlight').label).toBe('Colleague of the month');
    // The quote mark fills its disc: a text of its own, centred on it, larger than a shape's label can be.
    for (const id of ['quote', 'testimonials']) {
      for (const box of Object.values(BOXES)) {
        const els = pageLayoutById(id as never).build(box);
        const disc = accents(els)[0] as ShapeElement;
        const mark = texts(els).find((t) => t.label === '“')!;
        expect(mark.x + mark.width / 2, id).toBeCloseTo(disc.x + disc.width / 2, 0);
        expect(mark.textScale! * LABEL_FONT_PX.lg, id).toBeGreaterThan(disc.width * 0.9);
      }
    }
  });

  it('set the one thing as large as the room allows, smaller rather than off the page', () => {
    // The largest size that fits, stepping down; at the floor when nothing fits.
    expect(largest(10, 5, () => true)).toBe(10);
    expect(largest(10, 5, (at) => at < 8)).toBeCloseTo(7.7, 1);
    expect(largest(10, 5, () => false)).toBe(5);
    // A figure is held to one line of its width: a longer one is set smaller.
    const k = kit(BOXES.a4);
    const short = figure(k, 0, 0, 400, '48%', 20);
    const long = figure(k, 0, 0, 400, '£12,400,000', 20);
    expect(long.textScale!).toBeLessThan(short.textScale!);
    // On every page the quote ends above the lead and the signature under it.
    for (const box of [BOXES.a4, BOXES.letter, BOXES.post, BOXES.story]) {
      const ts = texts(pageLayoutById('quote').build(box));
      const quote = ts.find((t) => t.label?.startsWith('You don’t'))!;
      const lead = ts.find((t) => t.label?.startsWith('Why Margaret'))!;
      expect(quote.y + quote.height).toBeLessThan(lead.y);
    }
  });

  it('keep the same texts on every tall page, so words written for one fit another; a square drops at most a few', () => {
    const labels = (id: string, box: (typeof BOXES)[keyof typeof BOXES]) =>
      pageLayoutById(id as never)
        .build(box)
        .flatMap((el) => ('label' in el && el.label ? [el.label] : []));
    for (const l of HIGHLIGHTS) {
      const a4 = labels(l.id, BOXES.a4);
      for (const box of [BOXES.letter, BOXES.post, BOXES.story])
        expect(labels(l.id, box), l.id).toEqual(a4);
      for (const box of [BOXES.square, BOXES.landscape]) {
        const some = labels(l.id, box);
        expect(a4, l.id).toEqual(expect.arrayContaining(some));
        // (A square drops at most its lead and three facts (a label and a value each), or the line under each of
        // three things: seven texts.)
        expect(some.length, l.id).toBeGreaterThanOrEqual(a4.length - 7);
      }
    }
  });
});
