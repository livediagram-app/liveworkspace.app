import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { beforeAll, describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  BREAKPOINTS,
  defaultSiteTheme,
  setConceptDrawer,
  SITE_FOOTER,
  SITE_HEADER,
  type Breakpoint,
  type Site,
} from '@livesites/design/site';
import { drawConcept } from '@livesites/design/concept-draw';
import {
  PICTURE_HEIGHT_MAX,
  prepareSitePicture,
  readFont,
  type PictureAsked,
  type PictureGiven,
} from '@livesites/design/site-picture';
import {
  buildSiteFromTemplate,
  buildSection,
  SECTION_VARIANTS,
  SITE_TEMPLATES,
} from '@livesites/templates/site';

// Every section the library has, and whole template pages, as pictures (docs/specs/030-site/site-picture.md): nothing
// is left out, whatever the section.
const require = createRequire(import.meta.url);
const face = readFont(
  new Uint8Array(
    readFileSync(require.resolve('@liveworkspace/render-png/fonts/Inter-Regular.ttf')),
  ),
)!;
beforeAll(() => setConceptDrawer(drawConcept));

const siteOf = (variant: (typeof SECTION_VARIANTS)[number]): Site => ({
  v: 1,
  settings: { name: 'Fieldwork', language: 'en-GB' },
  theme: defaultSiteTheme(),
  pages: [{ id: 'p1', route: '/', title: 'Home' }],
  sections: [
    {
      ...buildSection(variant.id),
      pageId:
        variant.kind === 'header' ? SITE_HEADER : variant.kind === 'footer' ? SITE_FOOTER : 'p1',
    },
  ],
});
const draw = (
  site: Site,
  asked: Partial<PictureAsked> = {},
  pictures: ReadonlyMap<string, PictureGiven> = new Map(),
) =>
  prepareSitePicture(site, { pageId: site.pages[0]!.id, ...asked })!.draw({
    faces: [face],
    pictures,
  });
const template = (id: string) => buildSiteFromTemplate(SITE_TEMPLATES.find((t) => t.id === id)!);
const shapes = (svg: string) => (svg.match(/<(?:path|rect|circle|image|polygon)\b/g) ?? []).length;

describe('every layout in the Section Library', () => {
  it.each(SECTION_VARIANTS.map((v) => [v.id, v] as const))('%s is drawn at every width', (_, v) => {
    for (const breakpoint of BREAKPOINTS) {
      const { svg, notDrawn, shown, pageHeight } = draw(siteOf(v), { breakpoint });
      expect(notDrawn).toEqual([]);
      expect(shown.map((s) => s.kind)).toEqual([v.kind]);
      expect(pageHeight).toBeGreaterThan(20);
      expect(shapes(svg)).toBeGreaterThan(1);
      // Plain SVG: nothing a reader of one might drop, run or load.
      expect(svg).not.toMatch(
        /foreignObject|<script|<style|<text|https?:\/\/(?!www\.w3\.org)|NaN|undefined/,
      );
    }
  });
});

describe('a page', () => {
  it('is drawn with its header, its own sections and the footer, in order', () => {
    const site = template('bakery');
    const page = site.pages.find((p) => p.route === '/visit')!;
    const { shown, below } = draw(site, { pageId: page.id });
    const own = site.sections.filter((s) => s.pageId === page.id).map((s) => s.id);
    const ids = [...shown, ...below].map((s) => s.id);
    expect(ids.slice(1, -1)).toEqual(own);
    expect([...shown, ...below][0]!.kind).toBe('header');
    expect([...shown, ...below].at(-1)!.kind).toBe('footer');
  });

  it('stops at the most a picture shows and names what is below', () => {
    const site = template('bakery');
    for (const breakpoint of BREAKPOINTS) {
      const { height, pageHeight, below, svg } = draw(site, { breakpoint });
      expect(height).toBe(PICTURE_HEIGHT_MAX[breakpoint]);
      expect(pageHeight).toBeGreaterThan(height);
      expect(below.at(-1)!.kind).toBe('footer');
      expect(svg).toContain(`height="${height}"`);
    }
  });

  it('draws one section alone, whole', () => {
    const site = template('bakery');
    const hero = site.sections.find((s) => s.kind === 'hero')!;
    const { shown, below, height, pageHeight } = draw(site, { sectionId: hero.id });
    expect([shown.map((s) => s.id), below]).toEqual([[hero.id], []]);
    expect(height).toBe(pageHeight);
    expect(prepareSitePicture(site, { pageId: site.pages[0]!.id, sectionId: 'gone' })).toBeNull();
  });

  it('is drawn in its own colours, dark when its theme is always dark', () => {
    const site = template('bakery');
    const ground = (s: Site) => /<rect [^>]*fill="(#[0-9a-f]{6})"/.exec(draw(s).svg)![1];
    expect(ground(site)).toBe(site.theme.palette.background);
    const dark = { ...site, theme: { ...site.theme, darkMode: 'always' as const } };
    expect(ground(dark)).not.toBe(site.theme.palette.background);
    // Following the visitor's system, it is drawn light.
    expect(ground({ ...site, theme: { ...site.theme, darkMode: 'system' } })).toBe(ground(site));
  });

  it('names the faces it needs, each with the weights it uses', () => {
    const site = template('bakery');
    const { fonts } = prepareSitePicture(site, { pageId: site.pages[0]!.id })!;
    expect(fonts.map((f) => f.id).sort()).toEqual(['fraunces', 'inter']);
    expect(fonts.find((f) => f.id === 'inter')!.weights).toEqual(
      expect.arrayContaining([400, 600]),
    );
  });

  it('takes little time to draw', () => {
    const site = template('bakery');
    draw(site);
    expect(cpuMsOf(() => draw(site))).toBeLessThan(cpuBudgetMs(400));
  });
});

describe('a picture on the page', () => {
  const withPicture = (src: string, alt = 'A loaf'): Site => {
    const site = template('bakery');
    const hero = site.sections.find((s) => s.kind === 'hero')!;
    const put = (n: typeof hero.root): typeof hero.root => ({
      ...n,
      ...(n.type === 'image' ? { props: { ...n.props, src, alt } } : {}),
      ...(n.children ? { children: n.children.map(put) } : {}),
    });
    return { ...site, sections: [{ ...hero, root: put(hero.root) }] };
  };
  const SRC = '/api/images/abc';
  const at = (bp: Breakpoint, given: PictureGiven) =>
    draw(withPicture(SRC), { breakpoint: bp }, new Map([[SRC, given]]));

  it('is cropped to its frame as the page crops it, never squashed', () => {
    const { svg, notDrawn } = at('desktop', {
      href: 'data:image/png;base64,AA',
      width: 1000,
      height: 500,
    });
    const [, x, w, h] = /<image x="([^"]+)" y="[^"]+" width="([^"]+)" height="([^"]+)"/
      .exec(svg)!
      .map(Number);
    expect(w! / h!).toBeCloseTo(2, 1);
    expect(notDrawn).toEqual([]);
    const frame =
      /<clipPath id="[^"]+"><rect x="([^"]+)" y="[^"]+" width="([^"]+)" height="([^"]+)"/
        .exec(svg)!
        .map(Number);
    // As tall as its frame, wider than it, and centred over it.
    expect(h).toBeCloseTo(frame[3]!, 0);
    expect(x! + w! / 2).toBeCloseTo(frame[1]! + frame[2]! / 2, 0);
  });

  it('is a labelled block saying why when it can’t be drawn', () => {
    const { svg, notDrawn } = at('phone', { missing: 'it is too large to draw here' });
    expect(notDrawn).toEqual(['"A loaf": it is too large to draw here']);
    // In colours of its own, so it reads on a section whose words and ground are both light.
    expect(svg).toMatch(/fill="#f4f4f5" stroke="#3f3f46"[^>]*stroke-dasharray="8 6"/);
    expect(svg).not.toContain('<image');
  });
});
