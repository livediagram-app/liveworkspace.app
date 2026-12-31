// What a built page carries of one of our own files (docs/specs/030-site/video-and-embeds.md "What the page carries of a
// file"): nothing. In every layout, however it loads and opens, no file of the build holds its name, its tab's or its
// picture, so none is left when it stops being shared.
import { renderSitePage, type NodeProps, type Site, type SiteNode } from '@livesites/design/site';
import { buildSection } from '@livesites/templates/site';
import { describe, expect, it } from 'vitest';
import { buildSite } from '../build';
import { bakeryInput } from '../testing/build-input';
import { bakerySite } from '../testing/fixture-site';
import { stillAddresses } from './media';

const POSTER = 'data:image/webp;base64,U2VjcmV0UGljdHVyZQ==';
const secret = {
  kind: 'file',
  app: 'liveplanner',
  itemId: 'item-secret',
  code: 'SITECODE',
  name: 'Zebra Merger',
  poster: POSTER,
  tab: { id: 't1', name: 'Redundancies' },
} as const;
const LAYOUTS = ['wide', 'beside', 'window', 'panel', 'tabs', 'cover', 'shelf', 'column'].map(
  (id) => `embed.${id}`,
);
const LOOKS = [
  {},
  { load: 'press' },
  { load: 'near' },
  { large: true },
  { load: 'press', large: true },
  { load: 'near', large: true },
  { bar: false },
] as const;

/** Every picture in a tree waiting for an embed given this one. */
const fill = (n: SiteNode, embed: NodeProps['embed']): SiteNode => ({
  ...n,
  ...(n.type === 'image' && n.props.media === 'embed' ? { props: { ...n.props, embed } } : {}),
  ...(n.children ? { children: n.children.map((c) => fill(c, embed)) } : {}),
});
function siteOf(layout: string, embed: NodeProps['embed']): Site {
  const site = bakerySite();
  const section = buildSection(layout);
  // First on the page, where its picture would be the one the page preloads.
  const at = site.sections.findIndex((s) => s.pageId === site.pages[0]!.id);
  site.sections.splice(at, 0, {
    ...section,
    pageId: site.pages[0]!.id,
    root: fill(section.root, embed),
  });
  return site;
}
const build = (site: Site) =>
  buildSite(
    bakeryInput(
      {
        render: (s, pageId, extras) => renderSitePage(s, pageId, extras),
        // As a publish would hold it, had the picture been copied.
        assets: {
          ...bakeryInput().assets,
          images: {
            ...bakeryInput().assets.images,
            [POSTER]: {
              sha: 'f'.repeat(64),
              width: 480,
              height: 300,
              contentType: 'image/webp',
              bytes: 9,
            },
          },
        },
        media: {
          fileHref: (app, code) => ({
            frame: `https://www.${app}.app/embed?s=${code}&readonly=1`,
            open: `https://www.${app}.app/project/shared?s=${code}`,
          }),
        },
      },
      site,
    ),
  );
const home = (r: Awaited<ReturnType<typeof build>>) =>
  r.files.find((f) => f.path === 'index.html')!.body as string;

describe('a built page with one of our own files', () => {
  it.each(LAYOUTS)('%s holds no name, tab or picture of it', async (layout) => {
    for (const look of LOOKS) {
      const site = siteOf(layout, { ...secret, ...look });
      expect(stillAddresses(site)).toEqual([]);
      const r = await build(site);
      const html = home(r);
      expect(html, layout).toContain('data-ask="/_file/SITECODE?tab=t1"');
      expect(html).toContain('src="/_file/SITECODE/still?tab=t1"');
      for (const f of r.files)
        expect(String(f.body), `${layout} ${f.path}`).not.toMatch(
          /Zebra|Merger|Redundancies|item-secret|U2VjcmV0|f{64}/,
        );
      expect(r.manifest.images).not.toContain('f'.repeat(64));
      expect(r.problems.filter((p) => p.blocking || p.code === 'alt_missing')).toEqual([]);
    }
  });

  it('calls it a plan from liveplanner, or what its owner typed', async () => {
    expect(home(await build(siteOf('embed.wide', secret)))).toContain(
      '<b><span data-file>A plan from liveplanner</span></b>',
    );
    expect(home(await build(siteOf('embed.column', secret)))).toContain(
      'Open <span data-file>a plan from liveplanner</span> in its own tab',
    );
    const typed = home(await build(siteOf('embed.wide', { ...secret, title: 'What We Do Next' })));
    expect(typed).toContain('<b>What We Do Next</b>');
    // Theirs, so nothing is put over it.
    expect(typed).not.toMatch(/data-file|data-unnamed/);
  });

  it('asks for the first picture on the page at once, and any other as it nears', async () => {
    const imgs = [
      ...home(await build(siteOf('embed.shelf', secret))).matchAll(/<img [^>]*_file[^>]*>/g),
    ];
    expect(imgs.length).toBeGreaterThan(1);
    expect(imgs[0]![0]).toMatch(/loading="eager".*fetchpriority="high"/);
    for (const [img] of imgs.slice(1)) expect(img).toContain('loading="lazy"');
    for (const [img] of imgs) expect(img).not.toMatch(/data-still|data-of/);
  });

  it('keeps an owner’s own picture, which is theirs', async () => {
    const site = siteOf('embed.wide', { ...secret, own: true });
    const html = home(await build(site));
    expect(html).toContain('data-ask=');
    expect(html).not.toContain('/still');
  });
});
