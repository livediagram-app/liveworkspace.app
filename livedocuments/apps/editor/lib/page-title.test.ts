import { describe, expect, it } from 'vitest';
import type { Element } from '@livedocuments/document';
import { SLIDE_LAYOUTS } from '@livedocuments/templates';
import { hasLetter, PAGE_TITLE_MAX, pageTitleOf } from './page-title';

const text = (id: string, label: string, y: number, extra: Partial<Element> = {}): Element =>
  ({ id, type: 'text', x: 0, y, width: 200, height: 40, label, ...extra }) as Element;

describe('pageTitleOf: the name Contents gives an unnamed page', () => {
  it('takes the biggest words on the page', () => {
    expect(
      pageTitleOf([
        text('body', 'Some body copy', 0, { textSize: 'sm' }),
        text('title', 'Quarterly Review', 200, { textSize: 48 }),
      ]),
    ).toBe('Quarterly Review');
  });

  it('reads a scaled text at the size it draws', () => {
    expect(
      pageTitleOf([
        text('a', 'Medium', 0, { textSize: 'md' }),
        text('b', 'Scaled up', 100, { textSize: 'md', textScale: 3 }),
      ]),
    ).toBe('Scaled up');
  });

  it('takes the topmost where sizes tie, then the leftmost', () => {
    expect(pageTitleOf([text('low', 'Lower', 100), text('high', 'Higher', 10)])).toBe('Higher');
    expect(pageTitleOf([text('r', 'Right', 10, { x: 50 }), text('l', 'Left', 10, { x: 5 })])).toBe(
      'Left',
    );
  });

  it("takes a text's first line with words, its spaces tidied", () => {
    expect(pageTitleOf([text('t', '\n   Launch   Plan  \nsecond line', 0)])).toBe('Launch Plan');
  });

  // Work Tracker 1660: words name a page, never a bare number.
  it('passes over a bigger text with no letter in it while the page has words', () => {
    expect(
      pageTitleOf([
        text('num', '01', 0, { textSize: 96 }),
        text('title', 'Market Research', 100, { textSize: 48 }),
        text('figure', '86%', 300, { textSize: 120 }),
      ]),
    ).toBe('Market Research');
    // The words come after the figure in the list: still the words.
    expect(
      pageTitleOf([
        text('title', 'Revenue', 100, { textSize: 'sm' }),
        text('num', '£4.20', 0, { textSize: 96 }),
      ]),
    ).toBe('Revenue');
  });

  it('takes the biggest figure when the page holds no words', () => {
    expect(
      pageTitleOf([
        text('a', '12', 0, { textSize: 'sm' }),
        text('b', '2026', 50, { textSize: 96 }),
      ]),
    ).toBe('2026');
  });

  it('names a Section Opener slide by its section title, not its number', () => {
    const section = SLIDE_LAYOUTS.find((l) => l.label === 'Section Opener')!;
    const els = section.build({ x: 0, y: 0, width: 1920, height: 1080 });
    expect(els.some((el) => el.type === 'text' && el.label === '02')).toBe(true);
    expect(pageTitleOf(els)).toBe('Win the first week');
  });

  it('reads a letter in any script as words', () => {
    expect(hasLetter('Q3')).toBe(true);
    expect(hasLetter('Été')).toBe(true);
    expect(hasLetter('日本')).toBe(true);
    expect(hasLetter('01')).toBe(false);
    expect(hasLetter('— 86% · 4.2 —')).toBe(false);
  });

  it('cuts a long title short', () => {
    const title = pageTitleOf([text('t', 'x'.repeat(200), 0)]);
    expect(title).toHaveLength(PAGE_TITLE_MAX);
    expect(title?.endsWith('…')).toBe(true);
  });

  it('has none without words: no text, an empty one, only shapes', () => {
    expect(pageTitleOf([])).toBeUndefined();
    expect(pageTitleOf([text('t', '   \n ', 0), text('u', '', 0)])).toBeUndefined();
    expect(
      pageTitleOf([
        { id: 's', type: 'shape', x: 0, y: 0, width: 9, height: 9, label: 'Box' } as Element,
      ]),
    ).toBeUndefined();
  });

  it('reads a thousand texts in a few ms of CPU', () => {
    const many = Array.from({ length: 1000 }, (_, i) => text(`t${i}`, `Line ${i}`, i));
    const start = process.cpuUsage();
    expect(pageTitleOf(many)).toBe('Line 0');
    const { user, system } = process.cpuUsage(start);
    expect((user + system) / 1000).toBeLessThan(16);
  });
});

it('cuts a long title before an emoji it cannot hold whole', () => {
  const words = 'x'.repeat(PAGE_TITLE_MAX - 2);
  expect(pageTitleOf([text('t', `${words}🚀 and on`, 0)])).toBe(`${words}…`);
});
