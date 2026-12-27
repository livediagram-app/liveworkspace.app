import { describe, expect, it } from 'vitest';
import { fitWords } from './fit-words';
import type { FitText } from './text-fit';

const text = (label: string, extra: Partial<FitText> = {}) =>
  ({
    type: 'text',
    x: 0,
    y: 0,
    width: 200,
    height: 40,
    label,
    textSize: 'md',
    ...extra,
  }) as FitText & {
    height: number;
  };
// Every glyph half an em wide.
const face = {
  measure: (s: string, font: string) => s.length * 0.5 * Number(/(\d+(?:\.\d+)?)px/.exec(font)![1]),
  family: () => undefined,
};

describe('fitWords', () => {
  it('leaves type that fits as it is, the same object', () => {
    const el = text('Short');
    expect(fitWords(el)).toBe(el);
    expect(fitWords(el, { face })).toBe(el);
  });

  it('steps down until the widest word fits across', () => {
    const el = text('Internationalisation', { textScale: 2, height: 400 });
    const scale = fitWords(el, { face }).textScale!;
    // 20 glyphs at half an em across 200 px: 20 px type at most.
    expect(scale * 16).toBeLessThanOrEqual(20);
    expect(scale * 16).toBeGreaterThan(18);
  });

  it('steps down until the lines fit down the box', () => {
    const el = text('one two three four five six seven eight nine', { textScale: 1.5, height: 50 });
    const scale = fitWords(el, { face }).textScale!;
    expect(scale).toBeLessThan(1.5);
    expect(scale).toBeGreaterThanOrEqual(0.9);
  });

  it('never goes below its floor', () => {
    const el = text('x'.repeat(400), { textScale: 2 });
    expect(fitWords(el).textScale).toBe(1.2);
    expect(fitWords(el, { floor: 0.4 }).textScale).toBe(0.8);
  });

  it('counts capitals and tracking as they are set', () => {
    const el = text('milestones', { width: 88 });
    expect(fitWords({ ...el, textCase: 'upper' }).textScale ?? 1).toBeLessThan(
      fitWords(el).textScale ?? 1,
    );
    expect(fitWords({ ...el, letterSpacing: 0.2 }).textScale ?? 1).toBeLessThan(1);
  });
});
