// Videos and embeds on a published page (docs/specs/030-site/video-and-embeds.md): nothing asked of anyone before a
// press, each page's frames named from its own nodes, tidy when something has gone, and inside the budgets.
import { Script } from 'node:vm';
import { gzipSync } from 'node:zlib';
import { renderSitePage, type MediaState, type NodeProps, type Site } from '@livesites/design/site';
import { buildSection } from '@livesites/templates/site';
import { describe, expect, it } from 'vitest';
import { buildSite } from '../build';
import { byteLength } from '../hash';
import { bakeryInput } from '../testing/build-input';
import { bakerySite } from '../testing/fixture-site';
import type { BuildInput } from '../types';
import { impersonates, stillAddresses, videoFiles } from './media';
import { FRAME_RULES, MEDIA_JS } from './script';

const YT = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const FILE = 'https://cdn.example.com/tour.mp4';
const VTT = 'https://cdn.example.com/tour.vtt';
const WEB = 'https://tablebell.example.com/book';
const film: NodeProps = { media: 'video', video: { url: YT, title: 'The Bake' } };
const plan: NodeProps = {
  media: 'embed',
  embed: { kind: 'file', app: 'liveplanner', itemId: 'p1', code: 'SITECODE', title: 'Launch Plan' },
};
const booking: NodeProps = {
  media: 'embed',
  embed: { kind: 'web', url: WEB, title: 'Book a Table' },
};
const fileHref: MediaState['fileHref'] = (app, code) => ({
  frame: `https://www.${app}.app/embed?s=${code}&readonly=1`,
  open: `https://www.${app}.app/project/shared?s=${code}`,
});

/** The bakery with pictures put on its home page, and others on its second. */
function siteWith(home: NodeProps[], second: NodeProps[] = []): Site {
  const site = bakerySite();
  const add = (pageId: string, id: string, props: NodeProps[]) =>
    site.sections.push({
      id,
      pageId,
      kind: 'custom',
      root: {
        id: `${id}-root`,
        type: 'section',
        props: {},
        children: props.map((p, i) => ({ id: `${id}-${i}`, type: 'image' as const, props: p })),
      },
    });
  if (home.length) add(site.pages[0]!.id, 'media-home', home);
  if (second.length) add(site.pages[1]!.id, 'media-second', second);
  return site;
}
const build = (site: Site, media: MediaState = {}, assets: Partial<BuildInput['assets']> = {}) =>
  buildSite(
    bakeryInput(
      {
        render: (s, pageId, extras) => renderSitePage(s, pageId, extras),
        assets: { ...bakeryInput().assets, ...assets },
        media: { fileHref, ...media },
      },
      site,
    ),
  );
const home = (r: Awaited<ReturnType<typeof build>>) =>
  r.files.find((f) => f.path === 'index.html')!;

describe('a published page', () => {
  it('asks nothing of YouTube, Vimeo or a website as it loads', async () => {
    const r = await build(siteWith([film, booking]));
    const { body } = home(r);
    expect(body).not.toMatch(/<(iframe|video|embed|object)/);
    // Only links and data the script reads name them: no src, srcset, preload or stylesheet does.
    for (const m of body.matchAll(/ (src|srcset|imagesrcset|poster)="([^"]*)"/g))
      expect(m[2]).toMatch(/^\/_/);
    for (const m of body.matchAll(/<link [^>]*href="([^"]*)"/g))
      expect(m[1]).not.toMatch(/youtube|ytimg|vimeo|tablebell/);
    // A still that couldn't be copied is left out, and nothing stops.
    expect(body).not.toContain('ytimg');
    expect(r.problems.filter((p) => p.blocking)).toEqual([]);
  });

  it('serves the still as the site’s own', async () => {
    const poster = 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg';
    expect(stillAddresses(siteWith([film]))).toEqual([poster]);
    const r = await build(
      siteWith([film]),
      {},
      {
        images: {
          ...bakeryInput().assets.images,
          [poster]: {
            sha: 'f'.repeat(64),
            width: 480,
            height: 360,
            contentType: 'image/jpeg',
            bytes: 20_000,
          },
        },
      },
    );
    expect(home(r).body).toContain(`src="/_media/${'f'.repeat(64)}/480"`);
    expect(home(r).body).not.toContain('data-still');
    expect(r.problems.filter((p) => p.code === 'alt_missing')).toEqual([]);
  });

  it('names each page’s own frames, and the site’s in the manifest', async () => {
    const r = await build(siteWith([film], [booking, plan]));
    expect(home(r).frames).toEqual(['https://www.youtube-nocookie.com']);
    const second = r.files.find(
      (f) => f.path === `${bakerySite().pages[1]!.route.slice(1)}/index.html`,
    )!;
    expect(second.frames).toEqual(['https://tablebell.example.com', 'https://www.liveplanner.app']);
    expect(r.manifest.frames).toEqual([
      'https://tablebell.example.com',
      'https://www.liveplanner.app',
      'https://www.youtube-nocookie.com',
    ]);
    // Words that name an origin are not a frame.
    const words = await build(siteWith([]));
    expect(home(words).frames).toBeUndefined();
    expect(words.manifest.frames).toBeUndefined();
  });

  it('plays a file from the site’s own copy, its captions with it', async () => {
    const site = siteWith([{ media: 'video', video: { url: FILE, title: 'Tour', captions: VTT } }]);
    expect(videoFiles(site)).toEqual({ videos: [FILE], captions: [VTT] });
    const r = await build(
      site,
      {},
      {
        videos: { [FILE]: { sha: 'e'.repeat(64), contentType: 'video/mp4', bytes: 1_000 } },
        captions: { [VTT]: { sha: 'd'.repeat(64) } },
      },
    );
    expect(home(r).body).toContain(`href="/_media/${'e'.repeat(64)}"`);
    expect(home(r).body).toContain(`data-vtt="/_media/${'d'.repeat(64)}"`);
    expect(home(r).body).not.toContain('cdn.example.com');
    expect(home(r).frames).toBeUndefined();
    // With no copy, its message, and a warning.
    const none = await build(site);
    expect(home(none).body).toContain("This video isn't available");
    expect(home(none).body).not.toContain('cdn.example.com');
    expect(none.problems).toContainEqual(
      expect.objectContaining({ code: 'media_gone', blocking: false }),
    );
  });

  it('says a file has gone without saying which', async () => {
    const r = await build(siteWith([plan]), { gone: new Set(['file:liveplanner:SITECODE']) });
    expect(home(r).body).toContain("This isn't available any more");
    expect(home(r).body).not.toMatch(/Launch Plan|SITECODE|liveplanner/);
    expect(home(r).frames).toBeUndefined();
    expect(r.problems).toContainEqual(
      expect.objectContaining({ code: 'media_gone', blocking: false }),
    );
  });

  it('gives a website that refuses a link card', async () => {
    const r = await build(siteWith([booking]), { refuses: new Set([WEB]) });
    expect(home(r).body).toContain('ls-lc');
    expect(home(r).frames).toBeUndefined();
    expect(r.problems).toContainEqual(expect.objectContaining({ code: 'embed_refuses' }));
  });

  it('stops for a website that looks like another company’s, or the site itself', async () => {
    const as = (url: string): NodeProps => ({
      media: 'embed',
      embed: { kind: 'web', url, title: 'x' },
    });
    for (const url of [
      'https://secure-paypa1.example.com/',
      'https://harbour-and-hearth.livesites.app/',
    ]) {
      const r = await build(siteWith([as(url)]));
      expect(r.problems, url).toContainEqual(
        expect.objectContaining({ code: 'embed_unsafe', blocking: true }),
      );
    }
    expect(impersonates('https://www.paypal.com/')).toBeNull();
    expect(impersonates('https://paypal-login.example.com/')).toBe('paypal');
    expect(impersonates(WEB)).toBeNull();
  });

  it('asks for a title', async () => {
    const r = await build(siteWith([{ media: 'video', video: { url: YT } }]));
    expect(r.problems).toContainEqual(
      expect.objectContaining({ code: 'embed_untitled', blocking: false }),
    );
  });
});

describe('the script', () => {
  it('goes only to a page with something to open, small', async () => {
    const r = await build(siteWith([film]));
    const script = r.files.find((f) => f.path.startsWith('_assets/media.'))!;
    expect(home(r).body).toContain(`<script src="/${script.path}" defer>`);
    expect(byteLength(script.body)).toBeLessThan(9_000);
    expect(gzipSync(script.body).length).toBeLessThan(3_584);
    const without = await build(siteWith([]));
    expect(without.files.some((f) => f.path.startsWith('_assets/media.'))).toBe(false);
  });

  it('parses, and gives no frame the page or a pop-up it needn’t have', () => {
    expect(() => new Script(MEDIA_JS)).not.toThrow();
    for (const [kind, { sandbox }] of Object.entries(FRAME_RULES)) {
      expect(sandbox, kind).not.toContain('allow-top-navigation');
      expect(sandbox.includes('allow-popups'), kind).toBe(kind === 'file');
    }
    expect(MEDIA_JS).not.toMatch(/innerHTML|insertAdjacentHTML|document\.write|eval\(/);
  });
});

describe('the budgets', () => {
  it('hold for a page of every Media layout, before a press', async () => {
    for (const id of [
      'video.playlist',
      'video.tall',
      'video.episodes',
      'embed.tabs',
      'embed.shelf',
    ]) {
      const site = siteWith([]);
      site.sections.push({ ...buildSection(id), pageId: site.pages[0]!.id });
      const r = await build(site);
      const html = home(r).body;
      const css = [...html.matchAll(/rel="stylesheet" href="\/([^"]+)"/g)]
        .map((m) => r.files.find((f) => f.path === m[1])!.body)
        .join('\n');
      expect(byteLength(html) + byteLength(css), id).toBeLessThan(60_000);
      expect(r.manifest.pages[0]!.vitals.ratings, id).toEqual({
        lcp: 'good',
        cls: 'good',
        inp: 'good',
      });
    }
  });
});
