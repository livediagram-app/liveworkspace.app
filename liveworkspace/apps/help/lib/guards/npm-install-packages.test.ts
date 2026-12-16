import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Every `npm install` the help centre gives names a package that is on npm. The CLI is one package, `liveworkspace`,
// which installs every app's command (liveworkspace/docs/specs/023-cli/cli.md); `@liveknowledge/cli`, `@liveplanner/cli`
// and the like were never published, and a help page that told people to install one left them with a 404.
// `@livediagram/cli` is the older package the CLI pages tell people to remove, so it exists, and is named only to
// be uninstalled.

const APP = fileURLToPath(new URL('../../app/', import.meta.url));
const PUBLISHED = new Set(['liveworkspace']);
const LEGACY_REMOVE_ONLY = new Set(['@livediagram/cli']);

function mdxUnder(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith('.mdx'))
    .map((e) => join(e.parentPath, e.name));
}

/** The package names after each `npm i`, `npm install` or `npm add` (and its flags) in the text, version tags dropped. */
export function installedPackages(text: string): string[] {
  const found: string[] = [];
  for (const line of text.split('\n')) {
    const words = line.split(/[\s`]+/);
    for (let i = 0; i < words.length - 2; i += 1) {
      if (words[i] !== 'npm' || !['i', 'install', 'add'].includes(words[i + 1]!)) continue;
      for (const word of words.slice(i + 2)) {
        if (word.startsWith('-')) continue;
        if (!/^@?[a-z][\w./@-]*$/i.test(word)) break;
        found.push(word.replace(/(?<=.)@[^@/]*$/, ''));
        break;
      }
    }
  }
  return found;
}

describe('npm install lines in the help centre', () => {
  const pages = mdxUnder(APP).map((path) => ({ path, text: readFileSync(path, 'utf8') }));

  it('reads the install lines (guard against a parser gone blind)', () => {
    const all = pages.flatMap((p) => installedPackages(p.text));
    expect(all.length).toBeGreaterThan(3);
    expect(new Set(all)).toEqual(PUBLISHED);
  });

  it('parses flags, version tags and scoped names', () => {
    expect(installedPackages('npm install -g @liveknowledge/cli')).toEqual(['@liveknowledge/cli']);
    expect(installedPackages('Run `npm i -g liveworkspace@latest`.')).toEqual(['liveworkspace']);
    expect(installedPackages('npm install lodash left-pad')).toEqual(['lodash']);
    expect(installedPackages('npm uninstall -g @livediagram/cli')).toEqual([]);
  });

  it('names only a package that exists on npm', () => {
    const bad = pages.flatMap((p) =>
      installedPackages(p.text)
        .filter((name) => !PUBLISHED.has(name) && !LEGACY_REMOVE_ONLY.has(name))
        .map((name) => `${p.path.slice(APP.length)}: ${name}`),
    );
    expect(bad).toEqual([]);
    // The older package is named to remove, never to install.
    expect(
      pages.flatMap((p) => installedPackages(p.text)).filter((n) => LEGACY_REMOVE_ONLY.has(n)),
    ).toEqual([]);
  });
});
