import { describe, expect, it } from 'vitest';
import { shrinkTextToBox, type Element, type TextElement } from '@livedocuments/document';
import { pageLayoutById } from './layout-catalogue';
import { kit } from './page-layout-kit';
import { settle } from './page-layouts-set-steps';
import { PAGE_LAYOUTS } from './page-layouts';
import { SLIDE_LAYOUTS } from './slide-layouts';

// docs/specs/007-editor/pages-mode.md "Layouts", Steps (Work Tracker 1745): how something is done, at least six layouts,
// each a different job, none a slide's; each laid out for a tall page, a square and a landscape one.
const STEPS = PAGE_LAYOUTS.filter((l) => l.category === 'steps');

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
const labels = (els: Element[]) =>
  els.flatMap((el) => ('label' in el && el.label ? [el.label] : []));

describe('the Steps infographic layouts', () => {
  it('show how something is done with seven layouts, each a different job, none shared with slides', () => {
    expect(STEPS.map((l) => l.id)).toEqual([
      'process',
      'how-to',
      'checklist',
      'cycle',
      'funnel',
      'decision-flow',
      'staircase',
    ]);
    expect(new Set(STEPS.map((l) => l.label)).size).toBe(STEPS.length);
    const slideBuilds = new Set(SLIDE_LAYOUTS.map((l) => l.build));
    for (const l of STEPS) expect(slideBuilds.has(l.build), l.id).toBe(false);
  });

  it('say when to use each, when not to and what to fill in, in one tight line', () => {
    for (const l of STEPS) {
      expect(l.whenToUse, l.id).toMatch(/\bNot\b/);
      expect(l.whenToUse, l.id).toMatch(/\bFill\b/);
      expect(l.whenToUse.length, l.id).toBeLessThanOrEqual(100);
    }
  });

  it('remove the layouts that scored under 8 and whose jobs went', () => {
    for (const gone of ['customer-journey', 'explain-how-it-works']) {
      expect(pageLayoutById(gone as never), gone).toBeUndefined();
    }
    // Project Plan stays, filed under Time.
    expect(pageLayoutById('project-plan').category).toBe('time');
  });

  for (const [shape, box] of Object.entries(BOXES)) {
    it(`keeps every part inside the page's margins on ${shape}, no words over others, every text fitting its box`, () => {
      for (const l of STEPS) {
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

  it('mark one thing in the accent: the outcome, the tip, the most forgotten, the start, the drop, the answer, the goal', () => {
    for (const box of Object.values(BOXES)) {
      for (const l of STEPS) expect(accents(l.build(box)), l.id).toHaveLength(1);
    }
    const accent = (id: string) =>
      accents(pageLayoutById(id as never).build(BOXES.a4))[0] as { label?: string };
    expect(accent('process').label).toBe('5');
    expect(accent('how-to').label).toBe('Tip');
    expect(accent('checklist').label).toBe('Most forgotten');
    expect(accent('cycle').label).toBe('1');
    expect(accent('funnel').label).toBe('Biggest drop');
    expect(accent('staircase').label).toBe('Our goal for 2027');
    // The answer's card is the accent; its words are set over it in near white.
    const flow = pageLayoutById('decision-flow').build(BOXES.a4);
    const card = accents(flow)[0] as TextElement;
    const blue = texts(flow).find((t) => t.label === 'Blue bin')!;
    expect(blue.textColor).toBe('#fbfcfd');
    expect(blue.y).toBeGreaterThanOrEqual(card.y);
  });

  it('join the decision flow with pinned arrows: Yes down the questions, each No to its own outcome', () => {
    for (const box of [BOXES.a4, BOXES.square, BOXES.landscape]) {
      const els = pageLayoutById('decision-flow').build(box);
      const arrows = els.filter((el) => el.type === 'arrow') as { label?: string }[];
      expect(arrows.filter((a) => a.label === 'Yes')).toHaveLength(3);
      expect(arrows.filter((a) => a.label === 'No')).toHaveLength(3);
    }
  });

  it('give every photo frame a normal photo’s shape, with nothing set over it', () => {
    for (const box of Object.values(BOXES)) {
      const els = pageLayoutById('how-to').build(box);
      const frames = els.filter((el) => el.type === 'image');
      expect(frames).toHaveLength(6);
      for (const f of frames) {
        const ratio = f.width / f.height;
        expect(ratio).toBeGreaterThanOrEqual(1.15);
        expect(ratio).toBeLessThanOrEqual(1.75);
        for (const t of texts(els)) {
          const over =
            Math.min(f.x + f.width, t.x + t.width) > Math.max(f.x, t.x) &&
            Math.min(f.y + f.height, t.y + t.height) > Math.max(f.y, t.y);
          expect(over, t.label).toBe(false);
        }
      }
    }
  });

  it('settle uneven rows at the largest type that ends each row in its room, down to a floor', () => {
    const k = kit(BOXES.a4);
    const row = (units: number, end: number): readonly [Element[], number] => [
      [k.text(0, 0, 100, units * 10, 'x')],
      end,
    ];
    // Fits at once: the type asked for.
    expect((settle(k, 4, (s) => [row(s, 100)])[0] as TextElement).height).toBe(40);
    // Never fits: the floor (70%).
    expect((settle(k, 4, (s) => [row(s, 0)])[0] as TextElement).height).toBe(28);
  });

  it('keep the same texts on every tall page, so words written for one fit another; a square or landscape page drops a few', () => {
    for (const l of STEPS) {
      const a4 = labels(l.build(BOXES.a4));
      for (const box of [BOXES.letter, BOXES.post, BOXES.story])
        expect(labels(l.build(box)), l.id).toEqual(a4);
      for (const box of [BOXES.square, BOXES.landscape]) {
        const some = labels(l.build(box));
        expect(a4, l.id).toEqual(expect.arrayContaining(some));
        // (A square drops at most its lead and the facts at the foot: three labels and three values.)
        expect(some.length, l.id).toBeGreaterThanOrEqual(a4.length - 7);
      }
    }
  });
});
