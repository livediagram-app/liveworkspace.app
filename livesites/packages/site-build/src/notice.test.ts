// A notice a rule has up (docs/specs/040-publishing/timed-changes.md "What a rule may change"): on every page, first,
// with its rules in the site's sheet; and a build with none is the build it always was.
import { describe, expect, it } from 'vitest';
import { renderSitePage } from '@livesites/design/site';
import { buildSite } from './build';
import { previewPage } from './preview';
import { bakerySite, CARD_SRC, HERO_SRC } from './testing/fixture-site';
import type { BuildInput } from './types';

const image = (sha: string) => ({
  sha,
  width: 1200,
  height: 800,
  contentType: 'image/jpeg',
  bytes: 1000,
});
const input = (): BuildInput => ({
  site: bakerySite(),
  siteId: 's',
  builtAt: '2026-12-17T09:00:00.000Z',
  origin: 'https://www.livesites.app/live/x',
  free: true,
  badge: true,
  assets: { images: { [HERO_SRC]: image('a'), [CARD_SRC]: image('b') }, fonts: [] },
  render: (s, id, extras) => renderSitePage(s, id, extras),
});
const notice = {
  words: 'We’re closed for Christmas.',
  link: { words: 'Order Online', to: { kind: 'page', pageId: 'menu' } as const },
};

describe('a notice in a build', () => {
  it('is the first thing in every page and the 404, before the header', async () => {
    const { files, problems } = await buildSite({ ...input(), notice });
    const pages = files.filter((f) => f.path.endsWith('.html'));
    expect(pages.length).toBeGreaterThan(3);
    for (const page of pages) {
      const at = page.body.indexOf('<aside class="ls-topbar"');
      expect(at, page.path).toBeGreaterThan(0);
      expect(at, page.path).toBeLessThan(page.body.indexOf('<header'));
      expect(page.body).toContain('href="/menu">Order Online</a>');
      expect(page.body).not.toMatch(/ style="/);
    }
    expect(files.find((f) => f.path.startsWith('_assets/site.'))!.body).toContain('.ls-topbar{');
    expect(problems.filter((p) => p.blocking)).toEqual([]);
  });

  it('leaves a build with none byte for byte as it was', async () => {
    const plain = await buildSite(input());
    expect(await buildSite({ ...input(), notice: null })).toEqual(plain);
    expect(plain.files.some((f) => f.body.includes('ls-topbar'))).toBe(false);
  });

  it('shows in Preview, outlined where asked', () => {
    const { html } = previewPage(bakerySite(), 'home', {
      pageHref: (r) => `/p${r}`,
      notice,
      marks: { nodes: ['cta1'], notice: true },
    });
    expect(html).toContain('href="/p/menu">Order Online</a>');
    expect(html).toContain('[data-node="cta1"],.ls-topbar{outline');
  });
});
