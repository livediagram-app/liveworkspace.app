import { describe, expect, it } from 'vitest';
import {
  LABEL_FONT_PX,
  LABEL_LINE_HEIGHT,
  shrinkTextToBox,
  textLinesAt,
  type Element,
  type TextElement,
} from '@livedocuments/document';
import { figureBoxWidth, figureTextScale } from './page-layout-kit';
import { HIGHLIGHTS_SLIDE_LAYOUTS } from './slide-layouts-highlights';

// docs/specs/007-editor/pages-mode.md "Slide layouts", Highlights (Work Tracker 1731).
const WIDE = { x: 0, y: 0, width: 1780, height: 1000 };
const CLASSIC = { x: 0, y: 0, width: 1330, height: 1000 };

type Texted = Element & { label: string; width: number; height: number; textScale?: number };
const texts = (els: Element[]) =>
  els.filter((e): e is Texted => e.type === 'text' && typeof (e as Texted).label === 'string');
const hasLetter = (s: string) => /\p{L}{3,}/u.test(s);

describe('the Highlights slides', () => {
  for (const layout of HIGHLIGHTS_SLIDE_LAYOUTS) {
    describe(layout.id, () => {
      const wide = layout.build(WIDE);
      const classic = layout.build(CLASSIC);

      it('builds the same parts on a 16:9 and a 4:3 slide, inside the content box', () => {
        expect(classic.map((e) => e.type)).toEqual(wide.map((e) => e.type));
        for (const [els, box] of [
          [wide, WIDE],
          [classic, CLASSIC],
        ] as const) {
          for (const el of els as (Element & {
            x: number;
            y: number;
            width: number;
            height: number;
          })[]) {
            expect(el.x, el.id).toBeGreaterThanOrEqual(box.x);
            expect(el.y, el.id).toBeGreaterThanOrEqual(box.y);
            expect(el.x + el.width, el.id).toBeLessThanOrEqual(box.x + box.width + 1);
            expect(el.y + el.height, el.id).toBeLessThanOrEqual(box.y + box.height + 1);
          }
        }
      });

      it('carries the accent on shapes alone, never on words', () => {
        for (const el of wide) {
          if ((el as { colorPreset?: string }).colorPreset === 'bold')
            expect(el.type).toBe('shape');
          if (el.type === 'text') expect((el as { textColor?: string }).textColor).toBeUndefined();
        }
      });

      it('sets every figure on one line, in a box one line tall, so a longer one written in shrinks', () => {
        for (const el of [...texts(wide), ...texts(classic)]) {
          if (hasLetter(el.label) || !/\d/.test(el.label)) continue;
          expect(el.textScale!, el.label).toBeLessThanOrEqual(figureTextScale(el.width, el.label));
          const line = LABEL_FONT_PX.lg * el.textScale! * LABEL_LINE_HEIGHT;
          expect(el.height, el.label).toBeGreaterThanOrEqual(line);
          expect(el.height, el.label).toBeLessThan(line * 2);
        }
      });

      // The Change's figures sit in boxes as wide as their own words, with a unit just after: one word there is
      // refitted to the box's width (layout-text.ts), and two are more than the box can take.
      it.skipIf(layout.id === 'slide-change')(
        'shrinks a figure of two words written in to one line: its box holds one',
        () => {
          for (const el of texts(classic) as (Texted & TextElement)[]) {
            if (hasLetter(el.label) || !/\d/.test(el.label)) continue;
            const longer = shrinkTextToBox({ ...el, label: `${el.label} 2` });
            expect(longer.textScale!, el.label).toBeLessThan(el.textScale!);
            expect(textLinesAt(longer, longer.textScale!), el.label).toBe(1);
          }
        },
      );

      it('sets its words a step smaller on the narrower slide', () => {
        const largest = (els: Element[]) =>
          Math.max(
            ...texts(els)
              .filter((t) => hasLetter(t.label))
              .map((t) => t.textScale ?? 1),
          );
        expect(largest(classic)).toBeLessThan(largest(wide));
      });
    });
  }
});

// The real 4:3 case (Work Tracker 1731): Big Number's £4.2m lost its m on a Classic slide at a headline's glyph width.
describe('a figure on a 4:3 slide', () => {
  const box = { x: 0, y: 0, width: 1240, height: 910 };
  const els = (id: string) => HIGHLIGHTS_SLIDE_LAYOUTS.find((l) => l.id === id)!.build(box);

  it('keeps room for a bold figure’s widest glyphs and the canvas’s inner padding', () => {
    const fig = texts(els('slide-hero-number')).find((t) => t.label === '£4.2m')!;
    const px = LABEL_FONT_PX.lg * fig.textScale!;
    // At 0.72 of its size a character, and 8 px either side, £4.2m fits its box.
    expect(5 * 0.72 * px + 16).toBeLessThanOrEqual(fig.width);
  });

  it('sets The Change’s unit just after its figure, on its baseline', () => {
    const t = texts(els('slide-change')) as (Texted & TextElement)[];
    for (const [value, unit] of [
      ['9', 'days'],
      ['2', 'days'],
    ] as const) {
      const fig = t.find((x) => x.label === value)!;
      const after = t.find((x) => x.label === unit && x.x >= fig.x)!;
      const px = LABEL_FONT_PX.lg * fig.textScale!;
      expect(Math.abs(after.x - (fig.x + figureBoxWidth(px, value)))).toBeLessThan(2);
      expect(after.y + after.height).toBeLessThanOrEqual(fig.y + fig.height);
    }
  });
});
