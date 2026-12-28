// @vitest-environment jsdom
// How pasted HTML is read into the writing: code's lines, Word's lists, to-dos and Google Docs' empty paragraphs.
import { describe, expect, it } from 'vitest';
import { cpuInputGrowthRatio, cpuRatioCeiling } from '@liveworkspace/vitest-config/cpu-time';
import { isBlankLine, pastedCodeText, pastedTodo, wordListItem } from './article-paste-rules';

const el = (html: string): Element => {
  const holder = document.createElement('div');
  holder.innerHTML = html;
  return holder.firstElementChild!;
};

describe('pastedCodeText', () => {
  it.each([
    ['its own line breaks', '<pre>one\n  two\n</pre>', 'one\n  two\n'],
    ['breaks', '<pre>one<br>two<br><br>four</pre>', 'one\ntwo\n\nfour'],
    [
      'an element a line',
      '<pre><code>\n<div>one</div>\n<div><br></div>\n<div>two</div></code></pre>',
      'one\n\ntwo',
    ],
    ['a list of lines', '<pre><ol><li>a</li><li>b</li></ol></pre>', 'a\nb'],
    [
      'spans drawn as lines, each closed with a break',
      '<pre><span style="display:block"><i>x</i><br></span><span style="display:block">y<br></span></pre>',
      'x\ny',
    ],
    ['nothing', '<pre></pre>', ''],
  ])('keeps the lines of code written with %s', (_how, html, text) => {
    expect(pastedCodeText(el(html))).toBe(text);
  });

  it('reads long code in time that grows with its lines', () => {
    const code = (n: number) => el(`<pre>${'<div>const x = 1;</div>'.repeat(n)}</pre>`);
    const ceiling = cpuRatioCeiling(8);
    const options = { scale: 4, ceiling };
    expect(cpuInputGrowthRatio(pastedCodeText, code(4_000), code(16_000), options)).toBeLessThan(
      ceiling,
    );
  });
});

describe('wordListItem', () => {
  const word = (list: string, marker: string) =>
    wordListItem(
      el(`<p style='${list}'><span style='mso-list:Ignore'>${marker}<b>&nbsp;</b></span>Item</p>`),
    );
  it('reads the level and whether the marker numbers it', () => {
    expect(word('mso-list:l0 level3 lfo1', '1.')).toEqual({ list: 'numbered', level: 2 });
    for (const m of ['b)', 'iv.', '(a)', '1.1', '1.2.', '7'])
      expect(word('mso-list:l0 level1 lfo1', m)?.list, m).toBe('numbered');
    for (const m of ['·', 'o', '§', '-', '()', '.'])
      expect(word('mso-list:l0 level1 lfo1', m)?.list, m).toBe('bullet');
  });
  it('is null for a paragraph in no list', () => {
    expect(word('mso-list:none', '')).toBeNull();
  });
});

describe('pastedTodo', () => {
  it('finds the checkbox in the item, its paragraph or its label, and never a nested item its own', () => {
    expect(pastedTodo(el('<li><input type="checkbox" checked> a</li>'))).toEqual({ checked: true });
    expect(pastedTodo(el('<li><p><input type="checkbox"> a</p></li>'))).toEqual({ checked: false });
    expect(pastedTodo(el('<li role="checkbox" aria-checked="true">a</li>'))).toEqual({
      checked: true,
    });
    expect(pastedTodo(el('<li>a<ul><li><input type="checkbox"></li></ul></li>'))).toBeNull();
  });
});

describe('isBlankLine', () => {
  const br = (html: string) => isBlankLine(el(`<div>${html}</div>`).querySelector('br')!);
  it('is a break between two blocks, however many together', () => {
    expect(br('<p>a</p><br><p>b</p>')).toBe(true);
    expect(br('<p>a</p>\n<br><br><ul><li>b</li></ul>')).toBe(true);
  });
  it('is not a break in a line, at an end, or in a list item', () => {
    expect(br('a<br>b')).toBe(false);
    expect(br('<p>a</p><br>b')).toBe(false);
    expect(br('<p>a</p><br>')).toBe(false);
    expect(isBlankLine(el('<li><p>a</p><br><p>b</p></li>').querySelector('br')!)).toBe(false);
  });
});
