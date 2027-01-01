// Links' share pictures on a published page (docs/specs/030-site/section-library.md "A link's share picture";
// 040-publishing/blueprints/site-build.md "Pictures"), at each shape one comes in.
import { describe, expect, it } from 'vitest';
import { insertSection, renderSitePage, type NodeProps, type Site } from '@livesites/design/site';
import { blankSite, buildSection } from '@livesites/templates/site';
import { buildSite } from './build';
import { sizesWithin } from './pictures';
import { bakeryInput } from './testing/build-input';
import type { ImageAsset } from './types';

const SHAPES = {
  wide: [1200, 630],
  square: [800, 800],
  tall: [600, 1200],
  tiny: [120, 120],
} as const;
const src = (n: string) => `https://tool.example/${n}.png`;
const images: Record<string, ImageAsset> = Object.fromEntries(
  Object.entries(SHAPES).map(([n, [width, height]], i) => [
    src(n),
    { sha: String(i).repeat(64), width, height, contentType: 'image/png', bytes: 9000 },
  ]),
);
const LAYOUTS = ['grid', 'index', 'feature', 'carousel', 'cases', 'showcase'];

async function published(
  variant: string,
  names: string[],
  image: (n: string) => object = () => ({}),
) {
  const site = blankSite('Studio');
  const section = buildSection(
    variant,
    {
      items: names.map((n) => ({
        title: `Title ${n}`,
        text: 'A line.',
        image: { src: src(n), alt: n, ...image(n) },
        link: { kind: 'url', url: `https://tool.example/${n}` },
      })),
      look: { pictures: { show: 'whole' } },
    },
    { sample: false },
  );
  return page(insertSection(site, site.pages[0]!.id, section));
}
async function page(site: Site) {
  const out = await buildSite({
    ...bakeryInput({}, site),
    assets: { images, fonts: [] },
    render: (s, id, o) => renderSitePage(s, id, o),
  });
  return { ...out, html: out.files.find((f) => f.path === 'index.html')!.body };
}
const img = (html: string, alt: string) => new RegExp(`<img[^>]*alt="${alt}"[^>]*>`).exec(html)![0];

describe('a published share picture', () => {
  it.each(LAYOUTS)('reserves its space and is never wider than it is, in %s', async (layout) => {
    const { html, problems } = await published(`work.${layout}`, Object.keys(SHAPES));
    expect(problems.filter((p) => p.blocking)).toEqual([]);
    for (const [n, [w, h]] of Object.entries(SHAPES))
      expect(img(html, n)).toContain(`width="${w}" height="${h}"`);
    const sizes = /sizes="([^"]*)"/.exec(img(html, 'tiny'))![1]!;
    expect(sizes.match(/, 120px\)/g)).toHaveLength(3);
    expect(img(html, 'wide')).not.toContain('1200px)');
    expect(html).not.toMatch(/data-share|data-of/);
  });

  it('loads the first at once and the rest as they near', async () => {
    const { html } = await published('work.showcase', ['wide', 'square', 'tall']);
    expect(img(html, 'wide')).toContain('loading="eager"');
    expect(img(html, 'square')).toContain('loading="lazy"');
    expect(img(html, 'tall')).toContain('loading="lazy"');
  });

  it.each(LAYOUTS)('is left out with its frame when it can’t be fetched, in %s', async (layout) => {
    const { html, problems } = await published(`work.${layout}`, ['wide', 'lost', 'square']);
    expect(html.match(/<figure/g)).toHaveLength(2);
    expect(html.match(/<\/figure>/g)).toHaveLength(2);
    expect(html).toContain('Title lost');
    expect(html).not.toContain(src('lost'));
    expect(problems.find((p) => p.code === 'picture_missing')).toMatchObject({
      blocking: false,
      nodeId: expect.any(String),
    });
  });

  it('still stops the publish when the picture was given a choice of its own', async () => {
    const { problems } = await published('work.grid', ['lost'], () => ({ show: 'fill' }));
    expect(problems.find((p) => p.code === 'picture_missing')).toMatchObject({ blocking: true });
  });

  it('tells a tablet the width Feature and Swipe Row lay out there', async () => {
    const sizesOf = async (v: string) =>
      /1023px\) (\d+)vw/.exec(
        img((await published(v, ['wide', 'square', 'tall'])).html, 'wide'),
      )![1];
    expect(await sizesOf('work.feature')).toBe('100');
    expect(await sizesOf('work.carousel')).toBe('50');
  });
});

describe('a link card', () => {
  const card = (poster: string | undefined, props: NodeProps = {}, own?: true) => {
    const site = blankSite('Studio');
    const section = buildSection(
      'work.grid',
      {
        items: [
          {
            title: 'Tool',
            image: {
              ...props,
              media: 'embed',
              embed: {
                kind: 'card',
                url: 'https://tool.example/',
                title: 'Card',
                ...(poster ? { poster } : {}),
                ...(own ? { own } : {}),
              },
            },
          },
        ],
      },
      { sample: false },
    );
    return page(insertSection(site, site.pages[0]!.id, section));
  };
  const css = (files: readonly { path: string; body: string }[]) =>
    files
      .filter((f) => f.path.endsWith('.css'))
      .map((f) => f.body)
      .join('\n');

  it('shows the website’s picture whole, in the share frame', async () => {
    const { html, files } = await card(src('tiny'));
    expect(html).toMatch(/class="ls-i\w+ ls-lc-pic"/);
    expect(css(files)).toMatch(/--ls-fit:scale-down/);
    expect(html).toContain('120px)');
  });

  it('is words alone when the picture can’t be fetched', async () => {
    const { html } = await card(src('lost'));
    expect(html).not.toContain('ls-lc-pic');
    expect(html).toMatch(/class="ls-lc [^>]*><span class="ls-lc-words"/);
  });

  it('leaves a picture the person chose filling its place', async () => {
    const { html, files } = await card(undefined, { src: src('square') }, true);
    expect(html).toContain('class="ls-lc-pic"');
    expect(css(files)).not.toContain('scale-down');
  });
});

describe('sizesWithin', () => {
  it('bounds every width of a small picture, and leaves a large one’s alone', () => {
    const given = '(max-width: 639px) 100vw, (max-width: 1023px) 50vw, min(50vw, 640px)';
    expect(sizesWithin(given, 120)).toBe(
      '(max-width: 639px) min(100vw, 120px), (max-width: 1023px) min(50vw, 120px), min(min(50vw, 640px), 120px)',
    );
    expect(sizesWithin(given, 1200)).toBe(given);
  });
});
