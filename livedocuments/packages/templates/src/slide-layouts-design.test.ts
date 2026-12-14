import { describe, expect, it } from 'vitest';
import {
  growTextToLabel,
  shrinkTextToColumn,
  textWordsWidth,
  type Element,
  type ShapeElement,
} from '@livedocuments/document';
import { DESIGN_SLIDE_LAYOUTS } from './slide-layouts-design';
import { SLIDE_LAYOUTS } from './slide-layouts';
import { PAGE_LAYOUTS } from './page-layouts';

// docs/specs/007-editor/pages-mode.md "Slide layouts", Design (Work Tracker 1736): every part inside the slide's box on a
// 16:9 and a 4:3 slide, every text in a column wider than its words, the accent on the one part each diagram is about,
// and every link the canvas's own line pinned to the shapes it joins.
const WIDE = { x: 76, y: 76, width: 1768, height: 928, bleed: 76 };
const CLASSIC = { x: 76, y: 76, width: 1288, height: 928, bleed: 76 };

const build = (id: string, box = WIDE) => DESIGN_SLIDE_LAYOUTS.find((l) => l.id === id)!.build(box);
const shapes = (els: Element[]) => els.filter((el): el is ShapeElement => el.type === 'shape');
const texts = (els: Element[]) =>
  els.filter((el): el is Extract<Element, { type: 'text' }> => el.type === 'text');
const arrows = (els: Element[]) =>
  els.filter((el): el is Extract<Element, { type: 'arrow' }> => el.type === 'arrow');
const solid = (els: Element[]) => shapes(els).filter((s) => s.colorPreset === 'bold');
const ON_ACCENT = '#fbfcfd';

describe('each Design slide', () => {
  for (const layout of DESIGN_SLIDE_LAYOUTS) {
    for (const [name, box] of [
      ['16:9', WIDE],
      ['4:3', CLASSIC],
    ] as const) {
      // Typed longer words wrap or shrink in the text's own column, never widen it across its neighbours (canvas "Text
      // sized to its words"), so each box is wider than its sample's one line.
      it(`${layout.id} on a ${name} slide keeps every text's column when longer words are typed`, () => {
        const grows = texts(layout.build(box))
          .filter(
            (t) =>
              growTextToLabel(t, { ...t, label: `${t.label} and a good many more words` }).width !==
              t.width,
          )
          .map((t) => `${t.label} (${Math.round(t.width)} wide, words ${textWordsWidth(t)})`);
        expect(grows.join(' | ')).toBe('');
      });
      it(`${layout.id} on a ${name} slide fits each sample at the layout's size`, () => {
        const shrinks = texts(layout.build(box))
          .filter((t) => shrinkTextToColumn(t).textScale !== t.textScale)
          .map((t) => `${t.label} (${t.textScale} to ${shrinkTextToColumn(t).textScale})`);
        expect(shrinks.join(' | ')).toBe('');
      });
      it(`${layout.id} on a ${name} slide keeps every part inside its box, no two texts overlapping`, () => {
        const els = layout.build(box);
        for (const el of els) {
          if (!('width' in el)) continue;
          expect(el.x, el.id).toBeGreaterThanOrEqual(box.x - 1);
          expect(el.y, el.id).toBeGreaterThanOrEqual(box.y - 1);
          expect(el.x + el.width, el.id).toBeLessThanOrEqual(box.x + box.width + 1);
          expect(el.y + el.height, el.id).toBeLessThanOrEqual(box.y + box.height + 1);
        }
        const t = texts(els);
        for (let i = 0; i < t.length; i += 1) {
          for (let j = i + 1; j < t.length; j += 1) {
            const a = t[i]!;
            const b = t[j]!;
            const apart =
              a.x + a.width <= b.x + 1 ||
              b.x + b.width <= a.x + 1 ||
              a.y + a.height <= b.y + 1 ||
              b.y + b.height <= a.y + 1;
            expect(apart, `${a.label} / ${b.label}`).toBe(true);
          }
        }
      });
      it(`${layout.id} on a ${name} slide pins every link to shapes on the slide`, () => {
        const els = layout.build(box);
        const ids = new Set(els.map((el) => el.id));
        for (const a of arrows(els)) {
          expect(a.arrowEnds).toBe('none');
          // Formula's operators are strokes drawn loose (both ends free); every other line is a link, pinned at both ends.
          if (layout.id === 'slide-formula' && a.from.kind === 'free' && a.to.kind === 'free')
            continue;
          for (const end of [a.from, a.to]) {
            expect(end.kind).toBe('pinned');
            if (end.kind === 'pinned') expect(ids.has(end.elementId)).toBe(true);
          }
        }
      });
    }

    it(`${layout.id}: draws no picture, leads with one accent part and is filed under Design with when to use it`, () => {
      const els = layout.build(WIDE);
      expect(els.some((el) => el.type === 'image')).toBe(false);
      expect(solid(els).length).toBeGreaterThanOrEqual(1);
      expect(layout.category).toBe('design');
      expect(layout.whenToUse).toMatch(/\bNot\b/);
      expect(layout.whenToUse).toMatch(/\bFill\b/);
    });
  }

  it('sets Quick Wins solid in the accent, its words in near white, and Money Pits quieter', () => {
    for (const box of [WIDE, CLASSIC]) {
      const els = build('slide-priority-matrix', box);
      const quadrant = solid(els)[0]!;
      expect(solid(els)).toHaveLength(1);
      const on = texts(els).filter((t) => t.textColor === ON_ACCENT);
      expect(on.map((t) => t.label)).toEqual([
        'QUICK WINS',
        'Do these first',
        'Photo sync',
        'PDF templates',
      ]);
      for (const t of on) {
        expect(t.x).toBeGreaterThanOrEqual(quadrant.x);
        expect(t.y + t.height).toBeLessThanOrEqual(quadrant.y + quadrant.height);
      }
      expect(texts(els).find((t) => t.label === 'Desktop app')!.opacity).toBeLessThan(1);
    }
  });

  it('meets the three circles in an accent pill at their middle', () => {
    for (const box of [WIDE, CLASSIC]) {
      const els = build('slide-sweet-spot', box);
      const circles = shapes(els).filter((s) => s.shape === 'circle');
      expect(circles).toHaveLength(3);
      expect(circles.every((c) => c.colorPreset === 'soft')).toBe(true);
      const pill = solid(els)[0]!;
      expect(pill.label).toBe('FIELDWORK');
      const mid = { x: pill.x + pill.width / 2, y: pill.y + pill.height / 2 };
      for (const c of circles) {
        const d = Math.hypot(c.x + c.width / 2 - mid.x, c.y + c.height / 2 - mid.y);
        expect(d).toBeLessThan(c.width / 2);
      }
    }
  });

  it('pins five spokes from the hub to a ring each', () => {
    const els = build('slide-hub-spokes');
    const hub = solid(els)[0]!;
    const links = arrows(els);
    expect(links).toHaveLength(5);
    for (const a of links) {
      expect(a.from.kind === 'pinned' && a.from.elementId).toBe(hub.id);
    }
    expect(new Set(links.map((a) => a.from.kind === 'pinned' && a.from.anchor)).size).toBe(5);
  });

  it('marks our stop alone in the accent, its name in full ink, the others quieter', () => {
    for (const box of [WIDE, CLASSIC]) {
      const els = build('slide-spectrum-scale', box);
      const marks = solid(els);
      expect(marks.map((s) => s.label)).toEqual(['', 'WE SIT HERE']);
      const [disc, pill] = marks as [ShapeElement, ShapeElement];
      expect(Math.abs(disc.x + disc.width / 2 - (pill.x + pill.width / 2))).toBeLessThanOrEqual(1);
      expect(texts(els).find((t) => t.label === 'Fieldwork')!.opacity).toBeUndefined();
      expect(texts(els).find((t) => t.label === 'Paper')!.opacity).toBeLessThan(1);
    }
  });

  it('sets the aim on the accent roof, over three pillars and a foundation', () => {
    const els = build('slide-pillars');
    const roof = solid(els)[0]!;
    const aim = texts(els).find((t) => t.textColor === ON_ACCENT)!;
    expect(aim.label).toBe('Every inspection filed before the inspector leaves site');
    expect(aim.y).toBeGreaterThanOrEqual(roof.y);
    // The largest type on the slide, so the aim is its title slot, not a pillar's name.
    for (const t of texts(els))
      if (t !== aim) expect(t.textScale ?? 0).toBeLessThan(aim.textScale!);
    const under = shapes(els).filter(
      (s) => s.shape === 'square' && s.borderRadius === 'lg' && s.y > roof.y + roof.height,
    );
    // Three pillars on cards, then the foundation, outlined, across them all.
    expect(under.map((s) => s.fillColor === 'transparent')).toEqual([false, false, false, true]);
    expect(under[3]!.width).toBe(roof.width);
  });

  it('adds three terms up to a result in the accent, its word in near white', () => {
    for (const box of [WIDE, CLASSIC]) {
      const els = build('slide-formula', box);
      // The operators are drawn (two plus signs of two crossed strokes, an equals of two level), never text a slot would
      // offer, and all of one weight.
      const strokes = arrows(els).filter((a) => a.from.kind === 'free');
      expect(strokes).toHaveLength(6);
      expect(new Set(strokes.map((a) => a.strokeWidth)).size).toBe(1);
      expect(
        strokes.filter(
          (a) => a.from.kind === 'free' && a.to.kind === 'free' && a.from.x === a.to.x,
        ),
      ).toHaveLength(2);
      expect(texts(els).some((t) => /^[+=]$/.test(t.label ?? ''))).toBe(false);
      const result = solid(els)[0]!;
      const on = texts(els).filter((t) => t.textColor === ON_ACCENT);
      expect(on.map((t) => t.label)).toEqual(['Done on site']);
      expect(on[0]!.x).toBeGreaterThan(result.x);
      // The terms' words sit to their cards' foot, so a row of them lines up.
      for (const word of ['Offline', 'Photos', 'Sign-off', 'Done on site']) {
        expect(texts(els).find((t) => t.label === word)!.textAlignY).toBe('bottom');
      }
    }
  });

  it('joins the lead to each team by a pinned line', () => {
    const els = build('slide-structure');
    const lead = solid(els)[0]!;
    const links = arrows(els);
    expect(links).toHaveLength(3);
    for (const a of links) {
      expect(a.from.kind === 'pinned' && a.from.anchor).toBe('s');
      expect(a.from.kind === 'pinned' && a.from.elementId).toBe(lead.id);
    }
  });

  it('is the whole Design category, at least six jobs, with ids and builds of its own', () => {
    const design = SLIDE_LAYOUTS.filter((l) => l.category === 'design');
    expect(design.map((l) => l.id)).toEqual(DESIGN_SLIDE_LAYOUTS.map((l) => l.id));
    expect(design.length).toBeGreaterThanOrEqual(6);
    expect(new Set(SLIDE_LAYOUTS.map((l) => l.label)).size).toBe(SLIDE_LAYOUTS.length);
    const infographic = new Set(PAGE_LAYOUTS.map((l) => l.id as string));
    for (const l of design) expect(infographic.has(l.id)).toBe(false);
  });
});
