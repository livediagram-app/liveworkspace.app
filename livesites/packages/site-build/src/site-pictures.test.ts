// The favicon and social pictures in a build (docs/specs/040-publishing/publishing.md "SEO and social"): their
// addresses on a free address and a custom domain, which picture a page is shared with, and what only warns.
import { setFavicon, setPageSocialPicture, setSocialPicture } from '@livesites/design/site';
import { describe, expect, it } from 'vitest';
import { buildSite } from './build';
import { pictureAddresses } from './pictures';
import { bakeryInput } from './testing/build-input';
import { CARD_SRC, bakerySite } from './testing/fixture-site';
import type { BuildInput } from './types';

const A = 'a'.repeat(64);
const B = 'b'.repeat(64);
const FREE = 'https://www.livesites.app/live/harbour';

async function pageOf(over: Partial<BuildInput>, site = bakerySite(), path = 'menu/index.html') {
  const out = await buildSite(bakeryInput(over, site));
  return { ...out, html: out.files.find((f) => f.path === path)!.body };
}

describe("a site's favicon", () => {
  it('is its own picture, cut square by the host, at a root path the free address puts its name before', async () => {
    const { html, files, manifest } = await pageOf(
      { origin: FREE },
      setFavicon(bakerySite(), CARD_SRC),
    );
    expect(html).toContain(`<link rel="icon" href="/_media/${B}/icon" type="image/png">`);
    expect(html).toContain(`<link rel="apple-touch-icon" href="/_media/${B}/icon">`);
    expect(files.some((f) => f.path === 'favicon.svg')).toBe(false);
    expect(manifest.images).toContain(B);
  });

  it('is the initial with none, which no phone is offered', async () => {
    const { html } = await pageOf({});
    expect(html).toContain('<link rel="icon" href="/favicon.svg" type="image/svg+xml">');
    expect(html).not.toContain('apple-touch-icon');
  });

  it('counts as used when only the settings name it', () => {
    const only = setFavicon(bakerySite(), '/api/images/only?d=site-1');
    expect(pictureAddresses(only)).toContain('/api/images/only?d=site-1');
  });
});

describe("a page's social picture", () => {
  it('is absolute on a free address and on a custom domain, in the shape it is shown', async () => {
    for (const origin of [FREE, 'https://www.example.com']) {
      const { html } = await pageOf({ origin });
      for (const tag of ['property="og:image"', 'name="twitter:image"'])
        expect(html).toContain(`<meta ${tag} content="${origin}/_media/${A}/card">`);
      expect(html).toContain('<meta property="og:image:width" content="1200">');
      expect(html).toContain('<meta property="og:image:height" content="630">');
    }
  });

  it("is the page's own, then the site's, then none", async () => {
    const own = setPageSocialPicture(bakerySite(), 'menu', CARD_SRC);
    expect((await pageOf({}, own)).html).toContain(`/_media/${B}/card`);
    expect((await pageOf({}, own, 'index.html')).html).toContain(`/_media/${A}/card`);
    const none = await pageOf({}, setSocialPicture(bakerySite(), null));
    expect(none.html).not.toContain('og:image');
    expect(none.html).toContain('<meta name="twitter:card" content="summary">');
  });
});

describe('what only warns', () => {
  it('publishes without a picture that could not be fetched, the next one standing in', async () => {
    let site = setFavicon(bakerySite(), '/api/images/gone?d=site-1');
    site = setPageSocialPicture(site, 'menu', '/api/images/gone?d=site-1');
    const { html, problems } = await pageOf({}, site);
    expect(html).toContain('href="/favicon.svg"');
    expect(html).toContain(`/_media/${A}/card`);
    expect(problems.filter((p) => p.code === 'picture_missing')).toEqual([
      {
        code: 'picture_missing',
        route: null,
        message: 'The favicon couldn’t be fetched, so the site’s initial is used. Choose it again.',
        blocking: false,
      },
      {
        code: 'picture_missing',
        route: '/menu',
        message:
          'The social picture of /menu couldn’t be fetched, so its links use the site’s. Choose it again.',
        blocking: false,
      },
    ]);
  });

  it('names one smaller than it is shown, with both sizes', async () => {
    const input = bakeryInput({}, setFavicon(bakerySite(), CARD_SRC));
    input.assets.images[CARD_SRC]!.width = 48;
    input.assets.images[CARD_SRC]!.height = 48;
    const { problems } = await buildSite(input);
    expect(problems.find((p) => p.code === 'picture_small')).toEqual({
      code: 'picture_small',
      route: null,
      message: 'The favicon is 48 by 48. It needs 180 by 180 or more, or it blurs.',
      blocking: false,
    });
  });
});
