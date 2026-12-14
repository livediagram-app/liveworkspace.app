import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import sitemap from '@/app/sitemap';
import { CAPTURES } from './captures';
import { CAPABILITIES, HELP, SAFEGUARDS } from './content';

// The Organisations page's claims (liveworkspace/docs/specs/010-site/site.md "Organisations"): each links to a help
// article that exists, at a section it has, so a claim whose article moves or loses its section fails here rather
// than sending a company to a page that no longer says it. And every capture it names is in public/, in both modes.

const HELP_APP = new URL('../../../help/app/', import.meta.url);

/** A help heading's anchor, the help site's own rule (liveworkspace/packages/help-site/src/lib/heading-id.ts). */
const slugOf = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

function article(path: string): string {
  const file = new URL(`${path.replace(/^\/help\//, '').replace(/\/$/, '')}/page.mdx`, HELP_APP);
  expect(existsSync(file), `${path} has no article`).toBe(true);
  return readFileSync(file, 'utf8');
}

const links = [
  ...Object.values(HELP),
  ...CAPABILITIES.flatMap((c) => [
    c.link.href,
    ...c.points.flatMap((p) => (p.href ? [p.href] : [])),
  ]),
  ...SAFEGUARDS.map((s) => s.href),
].filter((href) => href.startsWith('/help/'));

describe('the Organisations page’s claims', () => {
  it.each([...new Set(links)])('%s is a help article, at a section it has', (href) => {
    const [path, hash] = href.split('#') as [string, string | undefined];
    const mdx = article(path);
    if (!hash) return;
    const headings = [...mdx.matchAll(/^#{2,3} (.+)$/gm)].map((m) => slugOf(m[1]!));
    expect(headings).toContain(hash);
  });

  it('says nothing it doesn’t offer: no single sign-on, SCIM or prices in its words', () => {
    const words = JSON.stringify([CAPABILITIES, SAFEGUARDS]);
    expect(words).not.toMatch(/\b(SSO|SAML|SCIM|single sign-on)\b/i);
    expect(words).not.toMatch(/[£$€]\s?\d/);
  });

  it('keeps Billing for a build with Pro on', () => {
    expect(CAPABILITIES.filter((c) => c.pro).map((c) => c.key)).toEqual(['billing']);
  });

  it.each(Object.keys(CAPTURES))('has the %s capture in both modes', (name) => {
    for (const theme of ['light', 'dark'])
      expect(
        existsSync(
          new URL(`../../public/captures/organisations/${name}-${theme}.webp`, import.meta.url),
        ),
      ).toBe(true);
  });

  it('is in the sitemap', () => {
    expect(sitemap().map((entry) => entry.url)).toContain(
      'https://www.liveworkspace.app/organisations',
    );
  });
});
