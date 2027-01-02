import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { comparisonSlugs } from '@liveworkspace/comparisons';
import { COMPARISONS } from '@/lib/alternatives';
import { LANDING_SECTION_IDS } from '@/lib/landing-content';
import sitemap from './sitemap';

const ORIGIN = 'https://www.livemanage.app';
const urls = sitemap().map((e) => e.url);

/** Every page.tsx under app/, as its address, with a [slug] left as it is. */
function pages(dir: string, at = ''): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? pages(`${dir}/${e.name}`, `${at}/${e.name}`)
      : e.name === 'page.tsx'
        ? [at]
        : [],
  );
}

describe('sitemap', () => {
  it('lists every page but the /security stub, so a new one can’t be forgotten', () => {
    const own = pages(fileURLToPath(new URL('.', import.meta.url)));
    expect(own.length).toBeGreaterThan(8);
    const expected = own.filter((p) => p !== '/security' && !p.includes('['));
    for (const page of expected) expect(urls).toContain(`${ORIGIN}${page}`);
  });

  it('lists a page for each feature and each comparison', () => {
    for (const id of LANDING_SECTION_IDS) expect(urls).toContain(`${ORIGIN}/features/${id}`);
    for (const slug of comparisonSlugs(COMPARISONS))
      expect(urls).toContain(`${ORIGIN}/alternatives/${slug}`);
  });

  it('lists nothing twice and nothing private', () => {
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls.filter((u) => /\/(person|new|explorer|security|telemetry)/.test(u))).toEqual([]);
  });
});
