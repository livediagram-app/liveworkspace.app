// Self-hosted faces (docs/specs/040-publishing/publishing.md "Fonts"): the `@font-face` rules for the files the api
// fetched at publish, served from the site's own address with `font-display: swap`. Pure.

import type { FontFile } from './types';

/** The address a font file is served at on every published site. */
export function fontPath(sha: string): string {
  return `/_fonts/${sha}.woff2`;
}

function quoteFamily(family: string): string {
  return `'${family.replace(/['\\]/g, '')}'`;
}

/** One `@font-face` per file, in the order given (the api sorts them). */
export function fontFaceCss(files: readonly FontFile[]): string {
  return files
    .map((f) =>
      [
        '@font-face{',
        `font-family:${quoteFamily(f.family)};`,
        `font-style:${f.style};`,
        `font-weight:${f.weight};`,
        'font-display:swap;',
        `src:url(${fontPath(f.sha)}) format('woff2');`,
        f.unicodeRange ? `unicode-range:${f.unicodeRange};` : '',
        '}',
      ].join(''),
    )
    .join('');
}

/** The file to preload: the heading face at the heading's weight (else its nearest), in the subset that holds basic
 *  Latin (`U+0000-00FF`; Google lists Latin Extended first), or null when there is no file for the family. */
export function preloadFont(
  files: readonly FontFile[],
  headingFamily: string | null,
  weight = 400,
): FontFile | null {
  if (!headingFamily) return null;
  const family = files.filter((f) => f.family === headingFamily && f.style === 'normal');
  if (family.length === 0) return null;
  // Nearest weight first, then the basic Latin subset; a stable sort keeps the api's order after that.
  const latin = (f: FontFile) => (/U\+0000-00FF/i.test(f.unicodeRange ?? '') ? 0 : 1);
  const byWeight = [...family].sort(
    (a, b) => Math.abs(a.weight - weight) - Math.abs(b.weight - weight) || latin(a) - latin(b),
  );
  return byWeight[0] ?? null;
}
