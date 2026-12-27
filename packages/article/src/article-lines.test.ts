import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  drawnWidth,
  estimatedWidth,
  partsOf,
  readsRightToLeft,
  segmentsOf,
  styledText,
  withTabsOpen,
  wrapEstimated,
  wrapMeasured,
  type ArticleTextMeasure,
  type Style,
} from './article-lines';

// livedocuments/docs/specs/007-editor/flashcards.md "Long stacks stay quick": in a browser an unmounted card's lines break where its
// editor would break them. A stand-in measure: a glyph is 10 px in a 400 face, 12 in a 700, 11 in an italic.
const measure: ArticleTextMeasure = (text, font) =>
  text.length * (font.includes('700') ? 12 : font.startsWith('italic') ? 11 : 10);
const fontOf = (s: Style) => `${s.i ? 'italic ' : ''}${s.b ? '700' : '400'} 16px Inter`;
const set = { fontOf, px: 16, tracking: 0 };
const plain = (text: string): Style[] => Array.from(text, () => ({ b: false, i: false }));
const wrap = (text: string, width: number, styles = plain(text), s = set) =>
  wrapMeasured(text, styles, width, s, measure);

describe('wrapMeasured', () => {
  it('fits words while their measured widths do, a space between', () => {
    // "one two" is 70 px: it fits 70, not 69.
    expect(wrap('one two three', 70)).toEqual(['one two', 'three']);
    expect(wrap('one two three', 69)).toEqual(['one', 'two', 'three']);
  });

  it('measures a bold or italic stretch in its own face', () => {
    const text = 'aa bb cc';
    const styles = plain(text);
    styles[3] = styles[4] = { b: true, i: false };
    // "aa bb" is 20 + 10 + 24 = 54 px.
    expect(wrap(text, 54, styles)).toEqual(['aa bb', 'cc']);
    // "bb cc" is 24 + 10 + 20 = 54 too, so at 53 each word has a line.
    expect(wrap(text, 53, styles)).toEqual(['aa', 'bb', 'cc']);
    // An italic "aa" is 22: "aa bb" is 56.
    styles[0] = styles[1] = { b: false, i: true };
    expect(wrap(text, 55, styles)).toEqual(['aa', 'bb cc']);
    expect(wrap(text, 56, styles)).toEqual(['aa bb', 'cc']);
  });

  it('breaks after a hyphen inside a word, not one starting or ending it, or on its own', () => {
    expect(wrap('a well-known word', 70)).toEqual(['a well-', 'known', 'word']);
    expect(wrap('page 10-12 next', 80)).toEqual(['page 10-', '12 next']);
    expect(wrap('ab -cd', 45)).toEqual(['ab', '-cd']);
    expect(wrap('pre- and', 40)).toEqual(['pre-', 'and']);
    expect(wrap('so - then', 40)).toEqual(['so -', 'then']);
    expect(wrap('well-known', 200)).toEqual(['well-known']);
  });

  it('breaks a word wider than the line at the last character that fits', () => {
    expect(wrap('abcdefghij', 40)).toEqual(['abcd', 'efgh', 'ij']);
    expect(wrap('go abcdefghij', 40)).toEqual(['go', 'abcd', 'efgh', 'ij']);
    expect(wrap('abcdefghij x', 40)).toEqual(['abcd', 'efgh', 'ij x']);
  });

  it('keeps a line a character wide however narrow, and every paragraph', () => {
    expect(wrap('ab', 5)).toEqual(['a', 'b']);
    expect(wrap('a\n\nb', 100)).toEqual(['a', '', 'b']);
    expect(wrap('', 100)).toEqual(['']);
    // The spaces opening a line, and those inside it, stay as typed (white-space: pre-wrap); the closing ones go.
    expect(wrap('  a   b ', 100)).toEqual(['  a   b']);
    expect(wrap('  a   b ', 60)).toEqual(['  a', 'b']);
    expect(wrap('   ', 100)).toEqual(['']);
    // A character past the styles given is plain.
    expect(wrap('ab cd', 50, [])).toEqual(['ab cd']);
  });

  it('fits a line whole (Blink, Gecko) or word by word (WebKit), as the browser does', () => {
    // A kerned pair: a space before "w" is 4 px narrower when measured with it, as a whole line is.
    const kerned = (t: string) => t.length * 10 - 4 * (t.split(' w').length - 1);
    const whole: ArticleTextMeasure = (t) => kerned(t);
    const byWord: ArticleTextMeasure = Object.assign((t: string) => kerned(t), {
      wordByWord: true,
    });
    // "ab wx" is 50 px by its words, 46 whole.
    expect(wrapMeasured('ab wx', plain('ab wx'), 47, set, whole)).toEqual(['ab wx']);
    expect(wrapMeasured('ab wx', plain('ab wx'), 47, set, byWord)).toEqual(['ab', 'wx']);
    expect(wrapMeasured('ab wx', plain('ab wx'), 50, set, byWord)).toEqual(['ab wx']);
    // A hyphen's part joins the line with no space between, either way.
    expect(wrapMeasured('a well-known', plain('a well-known'), 70, set, byWord)).toEqual([
      'a well-',
      'known',
    ]);
  });

  it('counts letter spacing on every character', () => {
    // -0.0625 em at 16 px takes 1 px a character: "one two" is 70 - 7.
    expect(wrap('one two x', 63, undefined, { ...set, tracking: -0.0625 })).toEqual([
      'one two',
      'x',
    ]);
  });

  it('finishes a 50,000-character paragraph quickly', () => {
    const long = 'word '.repeat(10_000);
    let out: string[] = [];
    const cpu = cpuMsOf(() => {
      out = wrap(long, 300);
    });
    expect(out.length).toBeGreaterThan(1000);
    expect(cpu).toBeLessThan(cpuBudgetMs(200));
    // A 50,000-character word with no space breaks in linear time too.
    expect(cpuMsOf(() => wrap('x'.repeat(50_000), 300))).toBeLessThan(cpuBudgetMs(400));
  });

  it('breaks after a dash inside words, and between the characters of a script with no spaces', () => {
    expect(wrap('now\u2014then', 40)).toEqual(['now\u2014', 'then']);
    expect(wrap('1990\u20132020', 50)).toEqual(['1990\u2013', '2020']);
    // Chinese fills the line its Latin word starts, rather than starting the next.
    expect(wrap('Go 你好世界', 50)).toEqual(['Go 你好', '世界']);
    // A full stop never starts a line, an opening bracket never ends one.
    expect(wrap('你好世界。', 40)).toEqual(['你好世', '界。']);
    expect(wrap('你好「世界', 30)).toEqual(['你好', '「世界']);
  });

  it('never cuts an emoji or a letter from its accent', () => {
    // Each emoji is two UTF-16 units, 20 px here: a line of 50 px holds two whole ones.
    expect(wrap('😀😀😀', 50)).toEqual(['😀😀', '😀']);
    expect(wrap('👩‍🚀👩‍🚀', 70)).toEqual(['👩‍🚀', '👩‍🚀']);
    expect(wrap('e\u0301e\u0301e\u0301', 30)).toEqual(['e\u0301', 'e\u0301', 'e\u0301']);
    // One wider than the line alone is drawn whole.
    expect(wrap('😀', 5)).toEqual(['😀']);
  });
});

describe('wrapEstimated', () => {
  it('counts an ideograph and an emoji as a full em, a mark on a letter as nothing', () => {
    expect(estimatedWidth('ab', 100, false)).toBeCloseTo(104);
    expect(estimatedWidth('你好', 100, false)).toBeCloseTo(200);
    expect(estimatedWidth('e\u0301', 100, false)).toBeCloseTo(52);
    expect(estimatedWidth('😀', 100, true)).toBeCloseTo(106);
    expect(wrapEstimated('你好世界你好', 64, 16, false)).toEqual(['你好世界', '你好']);
    expect(wrapEstimated('  if (x) {', 1000, 16, false)).toEqual(['  if (x) {']);
  });
});

describe('a block’s words', () => {
  it('styles each UTF-16 unit by its run, so an emoji before a bold word leaves the bold where it is', () => {
    const { text, styles } = styledText([{ text: '😀 ' }, { text: 'bold', b: true }], false, false);
    expect(styles).toHaveLength(text.length);
    const cut = segmentsOf(text, styles, text, 0);
    expect(cut.segments).toEqual([
      { text: '😀 ', b: false, i: false },
      { text: 'bold', b: true, i: false },
    ]);
    expect(cut).toMatchObject({ start: 0, end: 7 });
  });

  it('carries every format, a link underlined, and a footnote as its number', () => {
    const notes: [string, number][] = [];
    const { text, styles } = styledText(
      [
        { text: 'a', u: true, s: true, color: '#ff0000' },
        { text: 'b', href: 'https://example.com', hl: '#ffff00' },
        { text: 'c', code: true },
        { text: '2', sup: true },
        { text: '3', sub: true },
        { text: '**', fn: 'Note' },
      ],
      true,
      false,
      (note, at) => notes.push([note, at]),
    );
    expect(text).toBe('abc2312');
    expect(notes).toEqual([
      ['Note', 5],
      ['Note', 6],
    ]);
    expect(styles.map((x) => ({ ...x }))).toEqual([
      { b: true, i: false, u: true, s: true, color: '#ff0000' },
      { b: true, i: false, u: true, link: true, hl: '#ffff00' },
      { b: true, i: false, code: true },
      { b: true, i: false, rise: 'sup' },
      { b: true, i: false, rise: 'sub' },
      { b: false, i: false, link: true, rise: 'ref' },
      { b: false, i: false, link: true, rise: 'ref' },
    ]);
    // Without a numberer a reference is left out.
    expect(styledText([{ text: '*', fn: 'Note' }], false, false).text).toBe('');
  });

  it('cuts a line it cannot find from where it was, and a character past the styles as plain', () => {
    expect(segmentsOf('ab', [], 'zz', 1)).toEqual({
      segments: [{ text: 'zz', b: false, i: false }],
      start: 1,
      end: 3,
    });
    expect(segmentsOf('ab', [], '', 1)).toEqual({ segments: [], start: 1, end: 1 });
  });

  it('reads right to left by its first letter', () => {
    expect(readsRightToLeft('12. שלום world')).toBe(true);
    expect(readsRightToLeft('مرحبا')).toBe(true);
    expect(readsRightToLeft('Hello שלום')).toBe(false);
    expect(readsRightToLeft('123')).toBe(false);
  });

  it('opens a tab to the next eighth column', () => {
    expect(withTabsOpen('\tif\n  a\tb')).toBe('        if\n  a     b');
    expect(withTabsOpen('plain')).toBe('plain');
  });

  it('groups placed lines by the page they are on', () => {
    expect(partsOf([{ at: 0 }, { at: 0 }, { at: 1 }])).toEqual([
      [{ at: 0 }, { at: 0 }],
      [{ at: 1 }],
    ]);
    expect(partsOf([])).toEqual([]);
  });
});

describe('drawnWidth', () => {
  it('takes each letter at its own width, so what sits behind the words follows them', () => {
    expect(drawnWidth('ill', 100, false)).toBeLessThan(drawnWidth('mmm', 100, false) / 2);
    expect(drawnWidth('mm', 100, true)).toBeCloseTo(drawnWidth('mm', 100, false) * 1.06);
    expect(drawnWidth('你好', 100, false)).toBeCloseTo(200);
  });
});
