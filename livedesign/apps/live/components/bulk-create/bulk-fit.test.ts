// A Bulk Create row's words fitted to their box (docs/specs/007-editor/bulk-create.md "Values into fields").
import { describe, expect, it } from 'vitest';
import type { Element, TextElement } from '@livedesign/design';
import { fitBulkText, hugBulkText } from './bulk-fit';

// A fake measure: 10 px a character on one line, 20 px tall.
const measure = (el: TextElement) => () => ({ width: (el.label ?? '').length * 10, height: 20 });
const page = { x: 0, y: 0, width: 600, height: 800 };
const hug = (label: string, extra: Partial<TextElement> = {}): TextElement => ({
  id: 't',
  type: 'text',
  x: 100,
  y: 100,
  width: 100,
  height: 24,
  label,
  sizing: 'fit',
  ...extra,
});

describe('hugBulkText', () => {
  it('sizes a fitting box to its words, keeping the edge its alignment holds', () => {
    const words = 'Jane Doe Smith';
    expect(hugBulkText(hug(words), measure(hug(words)))).toMatchObject({ x: 100, width: 148 });
    expect(hugBulkText(hug(words, { textAlignX: 'right' }), measure(hug(words)))).toMatchObject({
      x: 52,
    });
    expect(hugBulkText(hug(words, { textAlignX: 'center' }), measure(hug(words)))).toMatchObject({
      x: 76,
    });
  });

  it('leaves a box with no words as it is', () => {
    const el = hug('');
    expect(hugBulkText(el, measure(el))).toBe(el);
  });
});

describe('fitBulkText', () => {
  it('flags a hugging box that runs past its page or grows taller than the template', () => {
    expect(fitBulkText(hug('Ana'), hug('x'), page, measure).overflows).toBe(false);
    expect(fitBulkText(hug('A'.repeat(60)), hug('x'), page, measure).overflows).toBe(true);
    const tall = (_el: TextElement) => () => ({ width: 50, height: 90 });
    expect(fitBulkText(hug('Ana'), hug('x'), page, tall).overflows).toBe(true);
  });

  it('judges a fixed box by the page lint rule, and leaves an arrow alone', () => {
    const fixed = { id: 'f', type: 'text', x: 0, y: 0, width: 200, height: 40 } as Element;
    expect(fitBulkText({ ...fixed, label: 'Jane' }, fixed, page, measure).overflows).toBe(false);
    expect(
      fitBulkText(
        { ...fixed, label: 'A name long enough to need three or four lines here' },
        fixed,
        page,
        measure,
      ).overflows,
    ).toBe(true);
    const arrow = { id: 'a', type: 'arrow' } as unknown as Element;
    expect(fitBulkText(arrow, arrow, page, measure)).toEqual({ el: arrow, overflows: false });
  });
});
