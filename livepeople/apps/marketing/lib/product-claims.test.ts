import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// What the pages may never say (livepeople/docs/specs/019-marketing/marketing-site.md "Never claimed"), read from the
// source of every page, so a claim that isn't so fails here before anyone reads it.

const ROOT = fileURLToPath(new URL('..', import.meta.url));

function files(dir: string): string[] {
  return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? files(`${dir}/${e.name}`)
      : /\.tsx?$/.test(e.name) && !e.name.includes('.test.')
        ? [`${dir}/${e.name}`]
        : [],
  );
}

const SOURCES = ['app', 'components', 'lib', 'site'].flatMap(files).map((file) => ({
  file,
  text: readFileSync(join(ROOT, file), 'utf8').replace(/\s+/g, ' '),
}));

const saying = (pattern: RegExp) =>
  SOURCES.flatMap(({ file, text }) => [...text.matchAll(pattern)].map((m) => `${file}: ${m[0]}`));

describe('claims', () => {
  it('reads the pages it checks', () => {
    expect(SOURCES.length).toBeGreaterThan(50);
  });

  it.each([
    [
      'it works without an account',
      /no (?:sign-?up|account needed)|without (?:an account|signing in)|as a guest/gi,
    ],
    [
      'the person is told, or takes part',
      /(?:they|the person) (?:are|is|get|gets) (?:told|notified|invited)|shared meetings?\b/gi,
    ],
    [
      'a public or embedded person',
      /embed (?:a|any|your) person|publish (?:a|your) person|anyone with the link/gi,
    ],
    [
      'AI reads files or judges anyone',
      /AI (?:reads|summari[sz]es|scores|rates|writes) (?:your|their|the)/gi,
    ],
    ['an importer', /import (?:from|your) (?:Google|Fellow|Lattice|15Five)/gi],
    ['a plan without limits', /unlimited/gi],
  ])('never say %s', (_claim, pattern) => {
    expect(saying(pattern)).toEqual([]);
  });

  it('never call the reader the manager, or the other person the user', () => {
    expect(saying(/\bthe manager\b|\bthe user\b/gi)).toEqual([]);
  });

  it('hold no em dash', () => {
    expect(saying(/.{0,20}\u2014.{0,20}/g)).toEqual([]);
  });

  it('say on both legal pages who is responsible, that nobody is told, and how to export and delete', () => {
    for (const page of ['app/privacy/page.tsx', 'app/terms/page.tsx']) {
      const text = SOURCES.find((s) => s.file === page)!.text;
      for (const must of [/responsible/, /doesn’t tell/, /\blaw\b/, /export/i, /delet/, /[Ss]har/])
        expect(text, page).toMatch(must);
    }
  });
});
