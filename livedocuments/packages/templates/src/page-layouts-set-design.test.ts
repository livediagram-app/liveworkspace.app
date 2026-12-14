import { describe, expect, it } from 'vitest';
import {
  shrinkTextToBox,
  textWordsWidth,
  type Element,
  type ShapeElement,
  type TextElement,
} from '@livedocuments/document';
import { pageLayoutById } from './layout-catalogue';
import { kit } from './page-layout-kit';
import { PILLARS } from './page-layouts-set-design-4';
import { PAGE_LAYOUTS } from './page-layouts';
import {
  balancedWidth,
  bestWidth,
  endsAlone,
  partPanel,
  strandedScore,
  SWEET,
  WRAP_SLACK,
  wordsFitSafely,
} from './page-layouts-set-design-2';
import { ON_ACCENT } from './slide-layout-kit';
import { SLIDE_LAYOUTS } from './slide-layouts';

// docs/specs/007-editor/pages-mode.md "Design infographics" (Work Tracker 1747): the pages that show how ideas relate,
// at least six layouts, each a different job, none a slide's; each laid out for a tall page, a square and a landscape one.
const DESIGN = PAGE_LAYOUTS.filter((l) => l.category === 'design');
const IDS = ['effort-impact', 'venn', 'spectrum', 'org-chart', 'hub-spokes', 'pillars', 'pyramid'];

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
// Each layout built once per page: a build is pure, and balancing its words is the slow part of the suite.
const built = new Map<string, Element[]>();
const build = (id: string, box: (typeof BOXES)[keyof typeof BOXES] = BOXES.a4) => {
  const key = `${id} ${JSON.stringify(box)}`;
  if (!built.has(key)) built.set(key, pageLayoutById(id as never).build(box));
  return structuredClone(built.get(key)!);
};
const shapes = (els: Element[]) => els.filter((el): el is ShapeElement => el.type === 'shape');
const accents = (els: Element[]) => shapes(els).filter((el) => el.colorPreset === 'bold');
const label = (els: Element[], l: string) =>
  els.find((el) => 'label' in el && el.label === l) as TextElement;

describe('the Design infographic layouts', () => {
  it('show how ideas relate with seven layouts, each a different job, none shared with slides', () => {
    expect(DESIGN.map((l) => l.id)).toEqual(IDS);
    expect(new Set(DESIGN.map((l) => l.label)).size).toBe(DESIGN.length);
    const slideBuilds = new Set(SLIDE_LAYOUTS.map((l) => l.build));
    for (const l of DESIGN) expect(slideBuilds.has(l.build), l.id).toBe(false);
  });

  it('say when to use each, when not to and what to fill in, in one tight line', () => {
    for (const l of DESIGN) {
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

  it('mark the one part each is about in the accent', () => {
    for (const box of [BOXES.a4, BOXES.square, BOXES.landscape]) {
      // Pillars' roof is a pediment and a band, one shape to the eye.
      const want: Record<string, number> = { pillars: 2 };
      for (const id of IDS) expect(accents(build(id, box)), id).toHaveLength(want[id] ?? 1);
    }
    expect(accents(build('venn')).map((el) => el.label)).toEqual(['YOUR NEXT JOB']);
  });

  it('set the words on the accent in near white, and no other text in a colour of its own', () => {
    for (const id of IDS) {
      for (const box of [BOXES.a4, BOXES.square, BOXES.landscape]) {
        const els = build(id, box);
        const [accent] = accents(els).filter((el) => el.shape !== 'triangle');
        const inside = (t: TextElement) =>
          !!accent &&
          t.x >= accent.x - 1 &&
          t.x + t.width <= accent.x + accent.width + 1 &&
          t.y >= accent.y - 1 &&
          t.y + t.height <= accent.y + accent.height + 1;
        for (const t of texts(els)) {
          expect(t.textColor, `${id} "${t.label}"`).toBe(inside(t) ? ON_ACCENT : undefined);
        }
      }
    }
  });

  it('draws a part solid in the accent, tinted or outlined', () => {
    const k = kit(BOXES.a4);
    expect(partPanel(k, 'accent', 0, 0, 100, 100)).toMatchObject({ colorPreset: 'bold' });
    expect(partPanel(k, 'tint', 0, 0, 100, 100)).toMatchObject({ colorPreset: 'soft' });
    expect(partPanel(k, 'outline', 0, 0, 100, 100).colorPreset).toBeUndefined();
  });

  it('keeps Quick Wins at the top left, its two ideas inside it', () => {
    for (const box of [BOXES.a4, BOXES.square, BOXES.landscape]) {
      const els = build('effort-impact', box);
      const [wins] = accents(els);
      const panels = shapes(els).filter((s) => s.shape === 'square' && s.height > 100);
      expect(Math.min(...panels.map((p) => p.x))).toBe(wins!.x);
      expect(Math.min(...panels.map((p) => p.y))).toBe(wins!.y);
      for (const idea of ['Text reminders for collections', 'An online rota sign-up']) {
        const t = label(els, idea);
        expect(t.y + t.height).toBeLessThanOrEqual(wins!.y + wins!.height);
      }
    }
  });

  it('crosses Sweet Spot’s three circles with the pill where all three meet', () => {
    for (const box of [BOXES.a4, BOXES.square, BOXES.landscape]) {
      const els = build('venn', box);
      const circles = shapes(els).filter((s) => s.shape === 'circle');
      expect(circles).toHaveLength(3);
      const [pill] = accents(els);
      const mid = { x: pill!.x + pill!.width / 2, y: pill!.y + pill!.height / 2 };
      for (const c of circles) {
        const r = c.width / 2;
        expect(Math.hypot(mid.x - (c.x + r), mid.y - (c.y + r))).toBeLessThan(r);
      }
    }
  });

  it('keeps each Sweet Spot quality’s words inside its own circle, clear of the other two', () => {
    for (const box of [BOXES.a4, BOXES.square, BOXES.landscape]) {
      const els = build('venn', box);
      const circles = shapes(els).filter((s) => s.shape === 'circle');
      SWEET.circles.flat().forEach((words, n) => {
        const t = label(els, words);
        const i = Math.floor(n / 2);
        const ink = Math.min(t.width, textWordsWidth(t));
        for (const px of [t.x + (t.width - ink) / 2, t.x + (t.width + ink) / 2]) {
          for (const py of [t.y, t.y + t.height]) {
            circles.forEach((c, j) => {
              const r = c.width / 2;
              const d = Math.hypot(px - (c.x + r), py - (c.y + r));
              expect(
                j === i ? d < r : d > r,
                `${box.width}x${box.height} "${words}" / circle ${j}`,
              ).toBe(true);
            });
          }
        }
      });
    }
  });

  it('runs the Spectrum down the page on every shape, ours marked', () => {
    for (const box of [BOXES.a4, BOXES.square, BOXES.landscape]) {
      const d = shapes(build('spectrum', box)).filter((s) => s.shape === 'circle');
      expect(d).toHaveLength(5);
      const mids = d.map((c) => c.x + c.width / 2);
      expect(Math.max(...mids) - Math.min(...mids)).toBeLessThanOrEqual(1);
    }
    expect(label(build('spectrum'), 'WE SIT HERE')).toBeDefined();
  });

  it('joins the Org Chart’s lead to its three teams, whose cards share one height', () => {
    for (const box of [BOXES.a4, BOXES.square, BOXES.landscape]) {
      const els = build('org-chart', box);
      const cards = shapes(els).filter((s) => s.colorPreset === 'soft');
      expect(cards).toHaveLength(3);
      expect(new Set(cards.map((c) => c.height)).size).toBe(1);
      expect(label(els, 'Hannah Brooks')).toBeDefined();
    }
  });

  it('rings the hub with six spokes, three either side', () => {
    for (const box of [BOXES.a4, BOXES.square, BOXES.landscape]) {
      const els = build('hub-spokes', box);
      const [hub] = accents(els);
      const rings = shapes(els).filter((s) => s.shape === 'circle' && s !== hub);
      expect(rings).toHaveLength(6);
      const cx = hub!.x + hub!.width / 2;
      expect(rings.filter((r) => r.x + r.width / 2 < cx)).toHaveLength(3);
      expect(els.filter((el) => el.type === 'arrow')).toHaveLength(6);
    }
  });

  it('stands three pillars between the roof and the foundation', () => {
    for (const box of [BOXES.a4, BOXES.square, BOXES.landscape]) {
      const els = build('pillars', box);
      const pillars = shapes(els).filter((s) => s.colorPreset === 'soft');
      expect(pillars).toHaveLength(3);
      const roof = accents(els).find((s) => s.shape === 'square')!;
      for (const p of pillars) expect(p.y).toBeGreaterThanOrEqual(roof.y + roof.height);
      expect(label(els, PILLARS.aim[1])).toBeDefined();
    }
  });

  it('steps the Pyramid wider to its base, every tier’s name at one size', () => {
    for (const box of Object.values(BOXES)) {
      const els = build('pyramid', box);
      const tiers = shapes(els)
        .filter((s) => s.shape === 'square' && s.height > 2)
        .sort((a, b) => a.y - b.y);
      expect(tiers).toHaveLength(5);
      for (let i = 1; i < 5; i += 1) expect(tiers[i]!.width).toBeGreaterThan(tiers[i - 1]!.width);
      const names = ['Impact', 'Meaning', 'Clarity', 'Dependability', 'Safety'].map((n) =>
        label(els, n),
      );
      expect(new Set(names.map((n) => n.textScale)).size).toBe(1);
    }
  });

  it('keeps every word whole on its line, with room to spare', () => {
    for (const id of IDS) {
      for (const box of Object.values(BOXES)) {
        for (const t of texts(build(id, box)).filter((t) => t.textBold && !t.textCase))
          expect(wordsFitSafely(t), `${id} ${box.width}x${box.height} "${t.label}"`).toBe(true);
      }
    }
    // Every layout on every page, each text measured: slower than one build.
  }, 30_000);

  it('never end a title, the Pillars aim or a Sweet Spot caption on a word alone on its last line, as it is drawn', () => {
    const alone: string[] = [];
    for (const id of IDS) {
      for (const box of Object.values(BOXES)) {
        const k = kit(box);
        const drawn = texts(build(id, box));
        const heads = drawn.filter(
          (t) =>
            t.y < box.y + k.u * 40 && t.textBold && !t.textCase && t.label!.split(' ').length > 2,
        );
        const captions = SWEET.circles.flat() as string[];
        const aim = drawn.filter((t) => t.label === PILLARS.aim[1] || captions.includes(t.label!));
        for (const t of [...heads.slice(0, 1), ...aim]) {
          for (const f of WRAP_SLACK)
            if (endsAlone(t, t.width * f))
              alone.push(`${id} ${box.width}x${box.height} at ${f}: "${t.label}"`);
        }
      }
    }
    expect(alone).toEqual([]);
    // Every layout on every page, each text balanced in two wraps: slower than one build.
  }, 30_000);

  it('keep the same texts on every tall page, so words written for one fit another; a square drops at most a few', () => {
    const labels = (id: string, box: (typeof BOXES)[keyof typeof BOXES]) =>
      build(id, box).flatMap((el) => ('label' in el && el.label ? [el.label] : []));
    for (const id of IDS) {
      const a4 = labels(id, BOXES.a4);
      for (const box of [BOXES.letter, BOXES.post, BOXES.story])
        expect(labels(id, box), id).toEqual(a4);
      for (const box of [BOXES.square, BOXES.landscape]) {
        const some = labels(id, box);
        expect(a4, id).toEqual(expect.arrayContaining(some));
        expect(some.length, id).toBeGreaterThanOrEqual(a4.length - 8);
      }
    }
    // Builds every layout on six pages: slower than one build.
  }, 30_000);

  it('fall back to the width that strands a word in the fewest wraps, never the full width for being first', () => {
    // The lowest score wins, the widest of equals; a width the score rules out is never picked.
    expect(bestWidth([300, 280, 260, 240], (w) => ({ 300: 12, 280: 1, 260: 1, 240: 0 })[w])).toBe(
      240,
    );
    expect(bestWidth([300, 280, 260], (w) => (w === 300 ? 10 : 2))).toBe(280);
    expect(bestWidth([300, 280], (w) => (w === 300 ? 3 : undefined))).toBe(300);
    expect(bestWidth([300, 280], () => undefined)).toBeUndefined();
    const k = kit(BOXES.a4);
    const props = { textSize: 'lg' as const, textScale: 0.64 };
    // A text that strands nothing scores 0; one left alone as drawn scores at least 10.
    const whole = k.text(0, 0, 400, 1, 'Drop-offs in the foyer', props);
    expect(strandedScore(k, whole, 400)).toBe(0);
    const tight = k.text(0, 0, 60, 1, 'Drop-offs in the foyer', props);
    expect(strandedScore(k, tight, 60)).toBeGreaterThanOrEqual(10);
    // A one- or two-word text is never narrowed.
    expect(balancedWidth(k, 120, 'Food bank', props)).toBe(120);
  });
});
