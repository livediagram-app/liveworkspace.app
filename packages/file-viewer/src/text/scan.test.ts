import {
  cpuBudgetMs,
  cpuInputGrowthRatio,
  cpuMsOf,
  cpuRatioCeiling,
} from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import { COMMENT, KEY, NUMBER, STRING, WORD, languageOf, scanCode } from './scan';

const SAID: Record<number, string> = {
  [COMMENT]: 'comment',
  [STRING]: 'string',
  [NUMBER]: 'number',
  [WORD]: 'word',
  [KEY]: 'key',
};
// The coloured stretches, as `colour text`.
const colours = (name: string, text: string) => {
  const found = scanCode(text, languageOf(name)!);
  const out: string[] = [];
  let before = 0;
  for (let i = 0; i < found.length; i += 3) {
    expect(found[i]).toBeGreaterThanOrEqual(before);
    before = found[i + 1]!;
    out.push(`${SAID[found[i + 2]!]} ${text.slice(found[i], found[i + 1])}`);
  }
  return out;
};

describe('code’s colours', () => {
  it('colours JSON: keys, strings, numbers, the three words', () => {
    expect(colours('a.json', '{ "id": "A1", "damp" : -21.4, "ok": false, "n": null }')).toEqual([
      'key "id"',
      'string "A1"',
      'key "damp"',
      'number 21.4',
      'key "ok"',
      'word false',
      'key "n"',
      'word null',
    ]);
  });

  it('colours a script: comments, words, strings over lines', () => {
    expect(
      colours('a.ts', 'const a = `x\n${b}`; // one\n/* two\n */ return "q\\"r" + 0x1f'),
    ).toEqual([
      'word const',
      'string `x\n${b}`',
      'comment // one',
      'comment /* two\n */',
      'word return',
      'string "q\\"r"',
      'number 0x1f',
    ]);
  });

  it('ends a string left open at its line’s end', () => {
    expect(colours('a.js', "it's\nconst x")).toEqual(["string 's", 'word const']);
  });

  it('colours Python, SQL, YAML, TOML, CSS and a shell', () => {
    expect(colours('a.py', 'def f(): # hi\n  """a\nb"""')).toEqual([
      'word def',
      'comment # hi',
      'string """a\nb"""',
    ]);
    expect(colours('a.sql', "select 1 FROM t -- all\nwhere a = 'b'")).toEqual([
      'word select',
      'number 1',
      'word FROM',
      'comment -- all',
      'word where',
      "string 'b'",
    ]);
    expect(colours('a.yml', 'site-name: Mill # x\nok: true\nurl: http://a#b')).toEqual([
      'key site-name',
      'comment # x',
      'key ok',
      'word true',
      'key url',
      'key http',
    ]);
    expect(colours('a.toml', 'a.b = 3')).toEqual(['key a.b', 'number 3']);
    expect(colours('a.css', '.a { font-size: 12px } /* x */')).toEqual([
      'key font-size',
      'number 12px',
      'comment /* x */',
    ]);
    expect(colours('a.sh', 'if x; then # y')).toEqual(['word if', 'word then', 'comment # y']);
  });

  it('colours markup: tags, attributes, values, comments', () => {
    expect(colours('a.html', '<!-- x --><a href="/b">hi < there</a>')).toEqual([
      'comment <!-- x -->',
      'word <a',
      'key href',
      'string "/b"',
      'word >',
      'word </a',
      'word >',
    ]);
    expect(colours('a.xml', "<a b='c")).toEqual(['word <a', 'key b', "string 'c"]);
  });

  it('leaves plain text plain, and a language it does not know nearly so', () => {
    expect(languageOf('notes.txt')).toBeNull();
    expect(languageOf('sheet.csv')).toBeNull();
    expect(colours('a.diff', 'x "y" 3')).toEqual(['string "y"', 'number 3']);
  });

  it('reads 1 MB within a moment, whatever is in it', () => {
    const n = 1024 * 1024;
    for (const [name, piece] of [
      ['a.ts', '"'],
      ['a.ts', '/*'],
      ['a.ts', '`\\'],
      ['a.ts', 'a '],
      ['a.html', '<'],
      ['a.html', '<a b="'],
      ['a.html', '<!--'],
      ['a.yml', 'a     '],
      ['a.json', '"a"   '],
      ['a.py', "'''"],
      ['a.lua', '--[['],
      ['a.js', '\\'],
    ] as const) {
      const text = piece.repeat(n / piece.length);
      const language = languageOf(name)!;
      expect(
        cpuMsOf(() => scanCode(text, language)),
        `${name} ${piece}`,
      ).toBeLessThan(cpuBudgetMs(600));
    }
  });

  it('takes time in step with the text’s length', () => {
    const language = languageOf('a.yml')!;
    const of = (n: number) => 'a '.repeat(8) + ' '.repeat(n) + 'b'.repeat(n);
    const ratio = cpuInputGrowthRatio(
      (text: string) => scanCode(text, language),
      of(5e4),
      of(2e5),
      {
        scale: 4,
        ceiling: cpuRatioCeiling(8),
      },
    );
    expect(ratio).toBeLessThan(cpuRatioCeiling(8));
  });
});
