import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contrastRatio } from '@liveworkspace/brand/colour';
import { describe, expect, it } from 'vitest';
import { buttonClassName, type ButtonVariant } from './Button';

// The keyboard focus ring in dark mode (liveworkspace/docs/specs/022-interface-design/focus-ring.md): every shared
// control's ring reaches 3:1 against the page, a card and a dialog, in every app's brand colour. Both sides are read
// from the stylesheets the apps paint with, so a new brand ramp, or a new app, is measured as it lands.

const SRC = fileURLToPath(new URL('.', import.meta.url));
const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const SHARED = 'packages/tailwind-config/theme.css';
const SITE = 'liveworkspace/apps/site/app/app-colours.css';

type Tokens = Record<string, string>;

/** Every dark rule of a stylesheet that declares a brand ramp: its selector and its brand and slate colours. */
function darkRamps(file: string): { name: string; tokens: Tokens }[] {
  const css = readFileSync(join(REPO, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .map(([, selector, body]) => ({
      name: `${file} ${selector!.trim().replace(/\s+/g, ' ')}`,
      tokens: Object.fromEntries<string>(
        [...body!.matchAll(/--color-((?:brand|slate)-\d+):\s*([^;]+);/g)].map((m) => [
          m[1]!,
          m[2]!,
        ]),
      ),
    }))
    .filter(({ name, tokens }) => name.includes(' .dark') && tokens['brand-500']);
}

const shared = darkRamps(SHARED);
const sharedBlock = (selector: string) =>
  shared.find(({ name }) => name === `${SHARED} ${selector}`)!.tokens;
// A product's palette declares its brand ramp alone: the surfaces are the shared theme's, Midnight's in Midnight.
const surfacesOf = (name: string) =>
  sharedBlock(
    name.includes("[data-palette='midnight']") ? ".dark[data-palette='midnight']" : '.dark',
  );

const products = readdirSync(REPO)
  .map((product) => `${product}/packages/tailwind-config/theme.css`)
  .filter((file) => existsSync(join(REPO, file)));
const RAMPS = [...shared, ...products.flatMap(darkRamps), ...darkRamps(SITE)];

// The page is slate-950 or slate-900, a card slate-900 or slate-800, a dialog and a toast slate-900.
const GROUNDS = ['slate-950', 'slate-900', 'slate-800'];
// Tailwind's own slate-400, which Steel leaves as it is (Midnight sets its own).
const SLATE_400 = '#90a1b9';

/** The ring a class string draws in dark mode: its dark colour, else the one both modes share. */
function darkRing(classes: string): string | null {
  const last = (re: RegExp) => [...classes.matchAll(re)].at(-1)?.[1] ?? null;
  return (
    last(/(?<![\w:-])dark:focus-visible:outline-((?:brand|slate)-\d+)(?![\w/-])/g) ??
    last(/(?<![\w:-])focus-visible:outline-((?:brand|slate)-\d+)(?![\w/-])/g)
  );
}

/** Where a ring falls under 3:1, each with its ratio. */
function faint(ring: string): string[] {
  return RAMPS.flatMap(({ name, tokens }) => {
    const ground = surfacesOf(name);
    const colour = tokens[ring] ?? ground[ring] ?? (ring === 'slate-400' ? SLATE_400 : '');
    return GROUNDS.map((g) => ({ g, ratio: contrastRatio(colour, ground[g]!) }))
      .filter(({ ratio }) => !(ratio >= 3))
      .map(({ g, ratio }) => `${name}: ${ring} on ${g} is ${ratio.toFixed(2)}:1`);
  });
}

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.tsx?$/.test(entry.name) && !entry.name.includes('.test.') ? [path] : [];
  });
}

describe('the focus ring in dark mode', () => {
  it('measures every app’s ramps, and the site’s own copies', () => {
    expect(products.length).toBeGreaterThanOrEqual(6);
    for (const file of [SHARED, ...products])
      expect(RAMPS.filter(({ name }) => name.startsWith(file)).length, file).toBe(3);
    expect(RAMPS.filter(({ name }) => name.startsWith(SITE)).length).toBeGreaterThanOrEqual(7);
  });

  it.each<ButtonVariant>(['primary', 'secondary', 'ghost', 'solid'])(
    'reaches 3:1 around a %s button',
    (variant) => {
      const ring = darkRing(buttonClassName({ variant }));
      expect(ring).not.toBeNull();
      expect(faint(ring!)).toEqual([]);
    },
  );

  it('reaches 3:1 around every shared control that sets a brand ring', () => {
    const offenders: string[] = [];
    let measured = 0;
    for (const path of sources(SRC)) {
      // A class string is one line.
      for (const line of readFileSync(path, 'utf8').split('\n')) {
        if (!/focus-visible:outline-brand-\d/.test(line)) continue;
        measured += 1;
        const [worst] = faint(darkRing(line)!);
        if (worst) offenders.push(`${relative(SRC, path)}: ${worst}`);
      }
    }
    expect(measured).toBeGreaterThan(20);
    expect(offenders).toEqual([]);
  });

  it('keeps light mode’s ring on a main button, and would fail the ring it had in both', () => {
    expect(buttonClassName().split(' ')).toContain('focus-visible:outline-brand-700');
    expect(faint('brand-700').length).toBeGreaterThan(RAMPS.length);
  });
});
