import { describe, expect, it } from 'vitest';
import {
  growTextToLabel,
  shrinkTextToColumn,
  textWordsWidth,
  type Element,
  type ShapeElement,
} from '@livedocuments/document';
import { FUNNEL_TAPER, STEPS_SLIDE_LAYOUTS } from './slide-layouts-steps';

// docs/specs/007-editor/pages-mode.md "Slide layouts", Steps (Work Tracker 1734): every part inside the slide's box on
// a 16:9 and a 4:3 slide, connectors pinned to the shapes they join, and no shape sized to a sample figure.
const WIDE = { x: 76, y: 76, width: 1768, height: 928, bleed: 76 };
const CLASSIC = { x: 76, y: 76, width: 1288, height: 928, bleed: 76 };

const build = (id: string, box = WIDE) => STEPS_SLIDE_LAYOUTS.find((l) => l.id === id)!.build(box);
const shapes = (els: Element[]) => els.filter((el): el is ShapeElement => el.type === 'shape');
const arrows = (els: Element[]) => els.filter((el) => el.type === 'arrow');
const texts = (els: Element[]) =>
  els.filter((el): el is Extract<Element, { type: 'text' }> => el.type === 'text');

describe('each Steps slide', () => {
  for (const layout of STEPS_SLIDE_LAYOUTS) {
    for (const [name, box] of [
      ['16:9', WIDE],
      ['4:3', CLASSIC],
    ] as const) {
      // Typed longer words wrap or shrink in the text's own column, never widen it across its neighbours: a box
      // sized to its sample's one line would grow (canvas "Text sized to its words"), so each is wider than that.
      it(`${layout.id} on a ${name} slide keeps every text's column when longer words are typed`, () => {
        const grows = texts(layout.build(box))
          .filter(
            (t) =>
              growTextToLabel(t, { ...t, label: `${t.label} and a good many more words` }).width !==
              t.width,
          )
          .map((t) => `${t.label} (${Math.round(t.width)} wide, words ${textWordsWidth(t)})`);
        expect(grows).toEqual([]);
      });
      // A row's names stay one size: each sample, and a two-word name typed over a bold name (not a figure or a
      // step number), fits its box at the layout's size, wrapping to a second line rather than shrinking.
      it(`${layout.id} on a ${name} slide fits its samples and two-word names at full size`, () => {
        const shrinks = texts(layout.build(box)).flatMap((t) =>
          [
            t.label ?? '',
            ...(t.textBold && !/^(\d|Under )/.test(t.label ?? '')
              ? ['Medication review', 'Discharge letter', 'Ward pharmacist']
              : []),
          ]
            .filter((label) => shrinkTextToColumn({ ...t, label }).textScale !== t.textScale)
            .map((label) => `${label} in ${t.label ?? ''}`),
        );
        expect(shrinks).toEqual([]);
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
    }

    it(`${layout.id}: draws no picture and pins every arrow to two of its shapes`, () => {
      const els = layout.build(WIDE);
      expect(els.some((el) => el.type === 'image')).toBe(false);
      const ids = new Set(els.map((el) => el.id));
      for (const a of arrows(els)) {
        if (a.type !== 'arrow') continue;
        for (const end of [a.from, a.to]) {
          expect('elementId' in end && ids.has(end.elementId), a.id).toBe(true);
        }
      }
    });
  }

  it('numbers Four Steps on accent discs along one rail, a tinted time pill under each', () => {
    const els = build('slide-four-steps');
    const discs = shapes(els).filter((s) => s.shape === 'circle' && s.colorPreset === 'bold');
    expect(discs.map((d) => d.label)).toEqual(['01', '02', '03', '04']);
    expect(new Set(discs.map((d) => d.y)).size).toBe(1);
    const pills = shapes(els).filter((s) => s.colorPreset === 'soft');
    expect(pills.map((p) => p.label)).toEqual(['45 MIN', '10 MIN', '2 HOURS', '5 MIN']);
  });

  it('tapers the funnel by a fixed step and marks only the worst drop in the accent', () => {
    for (const box of [WIDE, CLASSIC]) {
      const els = build('slide-funnel-stages', box);
      const bands = shapes(els).filter((s) => s.shape === 'square' && s.borderRadius === 'lg');
      expect(bands).toHaveLength(4);
      const widest = bands[0]!.width;
      bands.forEach((b, i) =>
        expect(Math.abs(b.width - widest * (1 - i * FUNNEL_TAPER))).toBeLessThanOrEqual(1),
      );
      const accent = shapes(els).filter((s) => s.colorPreset === 'bold');
      expect(accent.map((s) => s.label)).toEqual(['▼ 39% GO ON']);
    }
  });

  it('sets the cycle’s four discs on its ring, clockwise from the top', () => {
    const els = build('slide-cycle-ring');
    const ring = shapes(els).find((s) => s.shape === 'circle' && s.fillColor === 'transparent')!;
    const r = ring.width / 2;
    const cx = ring.x + r;
    const cy = ring.y + r;
    const discs = shapes(els).filter((s) => s.shape === 'circle' && s.colorPreset === 'bold');
    expect(discs.map((d) => d.label)).toEqual(['1', '2', '3', '4']);
    for (const d of discs) {
      const dist = Math.hypot(d.x + d.width / 2 - cx, d.y + d.height / 2 - cy);
      expect(Math.abs(dist - r)).toBeLessThanOrEqual(2);
    }
    expect(discs[0]!.y).toBeLessThan(discs[1]!.y);
    expect(discs[1]!.x).toBeGreaterThan(discs[3]!.x);
  });

  it('joins the decision flow’s questions to their outcomes, a Yes and a No from each question', () => {
    const els = build('slide-decision-flow');
    expect(arrows(els)).toHaveLength(4);
    const labels = shapes(els).map((s) => s.label);
    expect(labels.filter((l) => l === 'YES')).toHaveLength(2);
    expect(labels.filter((l) => l === 'NO')).toHaveLength(2);
    const outcomes = shapes(els).filter(
      (s) => s.fillColor === 'transparent' && s.shape === 'square',
    );
    expect(outcomes.filter((s) => s.label === '')).toHaveLength(3);
  });

  it('ticks the done checks in the accent and gives each open one an outline and a solid due pill', () => {
    const els = build('slide-checklist');
    expect(shapes(els).filter((s) => s.shape === 'icon' && s.iconId === 'check')).toHaveLength(5);
    expect(
      shapes(els).filter((s) => s.shape === 'circle' && s.fillColor === 'transparent'),
    ).toHaveLength(2);
    const due = shapes(els).filter((s) => s.colorPreset === 'bold' && s.label?.startsWith('DUE'));
    expect(due.map((d) => d.label)).toEqual(['DUE 9 JULY', 'DUE 11 JULY']);
    // The open checks are in full ink and bold; the done ones in the quieter ink.
    const open = texts(els).filter((t) => t.label === 'Data protection sign-off')[0]!;
    expect(open.textBold).toBe(true);
    expect(open.opacity).toBeUndefined();
    expect(texts(els).find((t) => t.label === 'Sites imported')!.opacity).toBeLessThan(1);
  });

  it('steps Who Does What down one lane a card, each arrow leaving a card’s middle left of the next card', () => {
    for (const box of [WIDE, CLASSIC]) {
      const els = build('slide-who-does-what', box);
      const cards = shapes(els).filter((s) => s.shape === 'square' && s.borderRadius === 'lg');
      expect(cards).toHaveLength(4);
      for (let i = 1; i < cards.length; i += 1) {
        expect(cards[i]!.y).toBeGreaterThan(cards[i - 1]!.y + cards[i - 1]!.height);
        expect(cards[i]!.x).toBeGreaterThan(cards[i - 1]!.x + cards[i - 1]!.width / 2);
      }
      // Unbroken where they cross the lane hairlines: none routes behind a shape it passes.
      expect(arrows(els).map((a) => a.type === 'arrow' && a.routeBehind)).toEqual([
        false,
        false,
        false,
      ]);
    }
  });
});
