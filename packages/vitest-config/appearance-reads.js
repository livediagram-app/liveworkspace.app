import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * Every call of an editor's appearance-resolving theme helpers made without the appearance
 * (Work Tracker 1942), under `dirs` of `root`, test files left out.
 *
 * `getTheme(id)` and `resolveTabBackdrop(tab)` default their appearance to the viewer's, read from
 * the Appearance store's module state. The editors build with the React Compiler, which memoises
 * what a component computes by the values it reads, and a module read is not one of them: a call
 * in a render path kept the old appearance's answer when a System appearance flipped at sunset.
 * So a render path names the appearance (`getTheme(id, appearance)`, `appearance` from
 * `useAppearance()`), and a call left with one argument is either an event-time read (a click,
 * a drop, an import: it runs once, in the appearance of that moment) or a value the same in both
 * halves (a theme's id or label). Each editor's guard lists those by file.
 *
 * Calls are found by scanning, with balanced brackets for the arguments; a declaration
 * (`function getTheme(`) and a comment line are not calls.
 *
 * @param {string} root
 * @param {readonly string[]} dirs
 * @param {readonly string[]} [names]
 * @returns {Record<string, number>} file (relative to root) → calls without the appearance
 */
export function appearanceLessThemeReads(root, dirs, names = ['getTheme', 'resolveTabBackdrop']) {
  /** @type {Record<string, number>} */
  const found = {};
  const call = new RegExp(`(?<![\\w.])(${names.join('|')})\\(`, 'g');
  for (const dir of dirs) {
    for (const path of sources(join(root, dir))) {
      const src = readFileSync(path, 'utf8');
      for (const m of src.matchAll(call)) {
        const lineStart = src.lastIndexOf('\n', m.index) + 1;
        const before = src.slice(lineStart, m.index);
        if (/^\s*\/\//.test(before) || /\bfunction\s+$/.test(before)) continue;
        if (argumentCount(src, m.index + m[0].length) >= 2) continue;
        const file = relative(root, path);
        found[file] = (found[file] ?? 0) + 1;
      }
    }
  }
  return found;
}

/** Top-level arguments of the call whose `(` ends just before `from`. */
export function argumentCount(src, from) {
  let depth = 1;
  let commas = 0;
  let sinceComma = '';
  let i = from;
  for (; i < src.length && depth > 0; i++) {
    const c = src[i];
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') depth--;
    if (depth === 1 && c === ',') {
      commas++;
      sinceComma = '';
    } else if (depth > 0) sinceComma += c;
  }
  const body = src.slice(from, i - 1).trim();
  if (body === '') return 0;
  // A trailing comma (Prettier's, after a wrapped argument) starts no argument.
  return sinceComma.trim() === '' ? commas : commas + 1;
}

/** @param {string} dir @returns {string[]} */
function sources(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'node_modules' ? [] : sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}
