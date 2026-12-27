import { describe, expect, it } from 'vitest';
import type { Element, Tab } from '@livedocuments/document';
import { textFits } from './checks/text-overflow';
import { drawnPx, FIT_MIN_PX, fitDraftedTexts, fitElement } from './fit-texts';

// docs/specs/007-editor/describe-a-document.md "Checked before they show": a text too long for its box is set smaller,
// to FIT_MIN_PX at least, then cut at a word; text printed over other text is set smaller; the rest is answered.
const text = (id: string, label: string, extra: Record<string, unknown> = {}): Element =>
  ({
    id,
    type: 'text',
    x: 0,
    y: 0,
    width: 400,
    height: 60,
    textSize: 40,
    label,
    ...extra,
  }) as unknown as Element;

const tab = (elements: Element[]): Tab => ({ id: 't', name: 'T', elements });
const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');
const labelOf = (el: Element) => (el as unknown as { label: string }).label;
const sizeOf = (el: Element) => (el as unknown as { textSize: unknown }).textSize;

describe('fitElement', () => {
  it('leaves a text that fits alone, and one set to scale', () => {
    const short = text('a', 'Hello') as never;
    expect(fitElement(short)).toBe(short);
    const scaled = text('a', words(80), { textSize: 'scale' }) as never;
    expect(fitElement(scaled)).toBe(scaled);
  });

  it('sets a text a little too long smaller until it fits', () => {
    const fitted = fitElement(text('a', words(8)) as never);
    expect(sizeOf(fitted as Element)).toBeLessThan(40);
    expect(labelOf(fitted as Element)).toBe(words(8));
  });

  it('cuts a text still too long at the smallest size, at a word, with an ellipsis', () => {
    const fitted = fitElement(text('a', words(200)) as never) as Element;
    expect(drawnPx(fitted)).toBeGreaterThanOrEqual(FIT_MIN_PX);
    expect(labelOf(fitted).endsWith('…')).toBe(true);
    expect(labelOf(fitted).length).toBeLessThan(words(200).length);
  });

  it('keeps the line breaks of a list it cuts, so its points do not run into one paragraph', () => {
    const list = Array.from({ length: 12 }, (_, i) => `• Point ${i} of the list`).join('\n');
    const fitted = labelOf(fitElement(text('a', list, { height: 90 }) as never) as Element);
    expect(fitted.endsWith('…')).toBe(true);
    expect(list.startsWith(fitted.slice(0, -1))).toBe(true);
    expect(fitted.split('\n').length).toBeGreaterThan(1);
  });

  it('steps a preset down by its px, and a shape label too', () => {
    const fitted = fitElement(text('a', words(10), { textSize: 'lg' }) as never) as Element;
    expect(typeof sizeOf(fitted)).toBe('number');
    const shape = {
      ...(text('s', words(30)) as object),
      type: 'shape',
      shape: 'square',
      textSize: 'md',
    } as unknown as Element;
    expect(labelOf(fitElement(shape as never) as Element)).not.toBe(words(30));
  });

  it('keeps a text whose one word cannot fit even cut', () => {
    const one = text('a', 'x'.repeat(200), { width: 40 }) as never;
    expect(labelOf(fitElement(one) as Element)).toBe('x'.repeat(200));
  });
});

describe('fitDraftedTexts', () => {
  it('fits only the texts named, and answers nothing once they fit', () => {
    const out = fitDraftedTexts(
      tab([text('a', words(200)), text('b', words(200), { x: 5000, y: 5000 })]),
      ['a'],
    );
    expect(labelOf(out.tab.elements[0]!).endsWith('…')).toBe(true);
    expect(labelOf(out.tab.elements[1]!)).toBe(words(200));
    expect(out.findings.map((f) => f.message)).toEqual([]);
  });

  it('sets smaller a new text printed over another, and answers what is left', () => {
    const a = text('a', 'Overlapping heading', { height: 400 });
    const b = text('b', 'Overlapping heading', { height: 400 });
    const out = fitDraftedTexts(tab([a, b]), ['a', 'b']);
    expect(Number(sizeOf(out.tab.elements[0]!))).toBeLessThan(40);
    expect(out.findings.length).toBeGreaterThan(0);
    expect(out.findings[0]!.code).toBe('text-overflow');
  });

  it('leaves an element named that has no words, and stops once the texts over each other are at the smallest', () => {
    const a = text('a', 'Overlapping heading', { height: 400, textSize: FIT_MIN_PX });
    const b = text('b', 'Overlapping heading', { height: 400, textSize: FIT_MIN_PX });
    const blank = text('c', '   ', { x: 5000 });
    const picture = {
      id: 'd',
      type: 'image',
      label: 'Caption',
      x: 6000,
      y: 0,
      width: 10,
      height: 10,
    } as unknown as Element;
    const out = fitDraftedTexts(tab([a, b, blank, picture]), ['a', 'b', 'c', 'd']);
    expect(sizeOf(out.tab.elements[0]!)).toBe(FIT_MIN_PX);
    expect(out.tab.elements[2]).toBe(blank);
    expect(out.tab.elements[3]).toBe(picture);
    expect(out.findings.length).toBeGreaterThan(0);
  });
});

describe('textFits', () => {
  it('counts a text set to scale as fitting, however long', () => {
    expect(textFits(text('a', words(500), { textSize: 'scale' }) as never)).toBe(true);
  });
});
