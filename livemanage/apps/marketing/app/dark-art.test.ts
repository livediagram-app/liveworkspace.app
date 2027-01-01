import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// The art is the app's own screens, so it follows the page into dark: every light surface and ink it names has a dark
// one beside it in the same class list. What sits on a colour that is the same in both (gold, a banner) is exempt.

const DIRS = ['../components/scene/', '../components/feature-art/', '../components/landing/'];

const sources = DIRS.flatMap((dir) => {
  const at = fileURLToPath(new URL(dir, import.meta.url));
  return readdirSync(at)
    .filter((f) => f.endsWith('.tsx'))
    .map((f) => ({ file: f, text: readFileSync(`${at}${f}`, 'utf8') }));
});

const strings = sources.flatMap(({ file, text }) =>
  [...text.matchAll(/(["'`])((?:(?!\1)[^\\]|\\.)*?)\1/gs)].map((m) => ({ file, classes: m[2]! })),
);

describe('the art in dark', () => {
  it('reads the scenes it checks', () => {
    expect(sources.length).toBeGreaterThan(10);
  });

  it.each([
    ['a white surface', /(?<![\w:-])bg-white(?![\w/])/, /dark:bg-/],
    ['a slate surface', /(?<![\w:-])bg-slate-(?:50|100|200)\b/, /dark:bg-/],
    ['slate ink', /(?<![\w:-])text-slate-(?:600|700|800|900)\b/, /dark:text-/],
    ['a slate edge', /(?<![\w:-])border-slate-(?:200|300|400)\b/, /dark:border-/],
  ])('gives %s its dark half', (_name, light, dark) => {
    const bare = strings.filter(
      ({ classes }) =>
        light.test(classes) &&
        !dark.test(classes) &&
        !/rounded-full (?:\$\{|ring-2|bg-white ring)/.test(classes) &&
        classes !== 'bg-white',
    );
    expect(bare).toEqual([]);
  });
});
