// @vitest-environment jsdom
// What is read back from words typed on the page (docs/specs/004-interface-design/site-editor.md "The frame"). The
// shapes are the ones browsers leave while typing and pasting; each expected text is what Chromium's `innerText`
// gives for it with no capitals in the style.
import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { keepsLines, readWords, tidyWords } from './typed-words';

function el(html: string, style = ''): HTMLElement {
  const p = document.createElement('p');
  p.setAttribute('style', style);
  p.innerHTML = html;
  document.body.replaceChildren(p);
  return p;
}
const read = (html: string, lines = true) => tidyWords(readWords(el(html), lines));

describe('readWords', () => {
  it('gives the words in their own capitals, whatever the style shows', () => {
    const words = el('r1 away, Straße', 'text-transform:uppercase');
    expect(readWords(words, true)).toBe('r1 away, Straße');
  });

  it.each([
    ['plain new lines', 'one\ntwo\n\nthree', 'one\ntwo\n\nthree'],
    ['<br>s', 'one<br>two<br><br>three', 'one\ntwo\n\nthree'],
    ['a <div> a line', 'one<div>two</div><div>three</div>', 'one\ntwo\nthree'],
    ['a blank line in a <div>', 'one<div><br></div><div>two</div>', 'one\n\ntwo'],
    ['a <div> in a <div>', '<div>one<div>two</div></div>three', 'one\ntwo\nthree'],
    ['<p>s, a blank line apart', '<p>one</p><p>two</p>', 'one\n\ntwo'],
    ['a <p> beside a <div>', '<p>one</p><div>two</div>', 'one\n\ntwo'],
    ['spaces alone between blocks', '<div>one</div> <div>two</div>', 'one\ntwo'],
    ['an empty <div>', 'one<div></div>two', 'one\ntwo'],
    ['the line break a browser adds at the end', 'one\ntwo\n<br>', 'one\ntwo'],
    ['three or more line breaks', 'one\n\n\n\ntwo', 'one\n\ntwo'],
  ])('keeps the lines of %s', (_name, html, text) => {
    expect(read(html)).toBe(text);
  });

  it('joins words drawn in parts, and passes over a picture', () => {
    expect(read('<span>Fresh</span> <span>bread\ndaily</span>')).toBe('Fresh bread\ndaily');
    expect(read('<img alt="Logo">Write to <span>a@<wbr>b.com</span>')).toBe('Write to a@b.com');
  });

  it('draws runs of spaces as one and none at a line’s ends, and keeps non-breaking ones', () => {
    expect(read(' one  two \t three \n four ')).toBe('one two three\nfour');
    expect(read('one\u00a0\u00a0two')).toBe('one\u00a0\u00a0two');
  });

  it('reads a new line as a space where the style draws it as one, and still keeps a <br>', () => {
    expect(read('Shop\nnow', false)).toBe('Shop now');
    expect(read('Shop<br>now', false)).toBe('Shop\nnow');
  });

  it('keeps emoji, accents and right-to-left words whole', () => {
    const words = 'Café \u{1F469}\u200d\u{1F373} İzmir\nשלום עולם\nمرحبا';
    expect(read(words)).toBe(words);
  });

  it('reads very long words in time that grows with their length alone', () => {
    const spaces = el(`a${' '.repeat(400_000)}b${'\n'.repeat(400_000)}c`);
    const lines = el('<div>one two</div><div><br></div>'.repeat(5_000));
    const ms = cpuLeastMsOf(() => {
      tidyWords(readWords(spaces, true));
      tidyWords(readWords(lines, true));
    }, 3);
    expect(ms).toBeLessThan(cpuBudgetMs(400));
  });
});

describe('keepsLines', () => {
  it('follows the element’s own white-space', () => {
    expect(keepsLines(el('a', 'white-space:pre-line'))).toBe(true);
    expect(keepsLines(el('a', 'white-space:normal'))).toBe(false);
    expect(keepsLines(el('a', 'white-space:nowrap'))).toBe(false);
  });
});
