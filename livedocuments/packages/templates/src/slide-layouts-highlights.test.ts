import { describe, expect, it } from 'vitest';
import type { Element } from '@livedocuments/document';
import { headlineTextScale } from './page-layout-kit';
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

      it('sets every figure on one line: never larger than one line of it fits its box', () => {
        for (const el of [...texts(wide), ...texts(classic)]) {
          if (hasLetter(el.label) || !/\d/.test(el.label)) continue;
          expect(el.textScale!, el.label).toBeLessThanOrEqual(
            headlineTextScale(el.width, el.height, el.label),
          );
        }
      });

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
