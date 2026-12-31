// Background pictures and videos on a published page (docs/specs/040-publishing/publishing.md "Pictures", "Videos"):
// the picture is the hero's preloaded, sized picture; the video plays the site's own copy, and one the build has no
// copy of publishes as its poster.
import { renderSitePage, type Site } from '@livesites/design/site';
import { describe, expect, it } from 'vitest';
import { buildSite } from './build';
import { pictureAddresses } from './pictures';
import { bakeryInput } from './testing/build-input';
import { HERO_SRC, bakerySite } from './testing/fixture-site';
import { rewriteVideos, videoAddresses } from './videos';

const VIDEO = 'https://cdn.example.com/oven.mp4';

/** The bakery with its hero drawn over its picture, and a video when asked. */
function backdropSite(video: boolean): Site {
  const site = bakerySite();
  const hero = site.sections.find((s) => s.id === 'hero')!;
  hero.root = {
    ...hero.root,
    props: {
      ...hero.root.props,
      bgMedia: video ? 'video' : 'picture',
      bgSrc: HERO_SRC,
      bgOverlay: { token: 'text' },
      bgOverlayOpacity: 60,
      ...(video ? { bgVideo: VIDEO } : {}),
    },
    // Its own picture node goes, so the background is the page's first picture.
    children: (hero.root.children ?? []).filter((c) => c.type !== 'image'),
  };
  return site;
}

const input = (site: Site, videos = {}) =>
  bakeryInput(
    {
      render: (s, pageId) => renderSitePage(s, pageId),
      assets: { ...bakeryInput().assets, videos },
    },
    site,
  );

describe('a background picture on a published page', () => {
  it('is fetched with the site, and only while it is shown', () => {
    expect(pictureAddresses(backdropSite(false))).toContain(HERO_SRC);
    const off = backdropSite(false);
    const hero = off.sections.find((s) => s.id === 'hero')!;
    hero.root.props = {
      ...hero.root.props,
      bgMedia: undefined,
      bgSrc: '/api/images/kept?d=site-1',
    };
    expect(pictureAddresses(off)).not.toContain('/api/images/kept?d=site-1');
  });

  it('is the hero: sized, in widths, eager and preloaded, with no description asked of it', async () => {
    const { files, problems } = await buildSite(input(backdropSite(false)));
    const home = files.find((f) => f.path === 'index.html')!.body;
    const bg = /<div class="ls-bg"[^>]*><img [^>]*>/.exec(home)?.[0] ?? '';
    expect(bg).toContain(`src="/_media/${'a'.repeat(64)}/1080"`);
    expect(bg).toContain('srcset=');
    expect(bg).toContain('sizes="100vw"');
    expect(bg).toContain('width="2400" height="1600"');
    expect(bg).toContain('loading="eager"');
    expect(bg).toContain('fetchpriority="high"');
    expect(home).toContain('rel="preload" as="image"');
    expect(problems.filter((p) => p.code === 'alt_missing')).toEqual([]);
  });
});

describe('a background video on a published page', () => {
  it('names its link for the api to fetch', () => {
    expect(videoAddresses(backdropSite(true))).toEqual([VIDEO]);
    expect(videoAddresses(backdropSite(false))).toEqual([]);
  });

  it("plays the site's own copy, only where it may", async () => {
    const { files, problems } = await buildSite(
      input(backdropSite(true), {
        [VIDEO]: { sha: 'e'.repeat(64), contentType: 'video/mp4', bytes: 4_000_000 },
      }),
    );
    const home = files.find((f) => f.path === 'index.html')!.body;
    expect(home).toContain(
      `<video autoplay muted loop playsinline disablepictureinpicture disableremoteplayback tabindex="-1" aria-hidden="true"><source src="/_media/${'e'.repeat(64)}" type="video/mp4" media="(min-width: 640px) and (prefers-reduced-motion: no-preference)"></video>`,
    );
    expect(home).not.toContain('cdn.example.com');
    expect(problems.filter((p) => p.code === 'video_missing')).toEqual([]);
  });

  it('publishes as its poster when the build has no copy, and says so', async () => {
    const { files, problems } = await buildSite(input(backdropSite(true)));
    const home = files.find((f) => f.path === 'index.html')!.body;
    expect(home).not.toContain('<video');
    expect(home).toMatch(/<div class="ls-bg"[^>]*><img /);
    const warning = problems.find((p) => p.code === 'video_missing');
    expect(warning).toMatchObject({ route: '/', blocking: false });
    expect(warning?.message).toContain('couldn’t be fetched, so its picture shows instead');
  });

  it('leaves other HTML as it was', () => {
    const html = '<div><video><source src="x.mp4"></video><p>after</p></div>';
    expect(rewriteVideos(html, {})).toEqual({
      html: '<div><p>after</p></div>',
      missing: ['x.mp4'],
    });
    expect(rewriteVideos('<p>none</p>', {}).html).toBe('<p>none</p>');
  });
});
