// A site's picture as an assistant gets it (docs/specs/030-site/site-picture.md): read_site's own answer, rasterised
// by the real renderer, measured for how much of it is not the page's ground. Work Tracker 2126: it was a blank page,
// since the canvas renderer has no elements to draw in a site made of sections.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { inflateSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bytesToBase64 } from '@livesites/api-schema';
import { createPngRenderer } from '@liveworkspace/render-png';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { SITE_TEMPLATES, buildSiteFromTemplate } from '@livesites/templates/site';
import type { Breakpoint, Site } from '@livesites/design/site';
import { prepareSitePicture, readFont } from '@livesites/design/site-picture';

const require = createRequire(import.meta.url);
const font = (name: string) => readFile(require.resolve(`@liveworkspace/render-png/fonts/${name}`));
const renderer = createPngRenderer({
  wasm: () => readFile(require.resolve('@resvg/resvg-wasm/index_bg.wasm')),
  font: () => font('Inter-Regular.ttf'),
  bold: () => font('Inter-Bold.otf'),
});
vi.mock('@liveworkspace/mcp-kit/render', () => ({
  svgToPngBase64: async (svg: string) =>
    bytesToBase64((await renderer.renderPng(svg, 1, 2048)).png),
}));
const { readSiteItem } = await import('./read-site');

/** A PNG's bytes, with its size. */
function pngOf(base64: string) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  return { bytes, view, width: view.getUint32(16), height: view.getUint32(20) };
}

/** The share of a PNG's pixels in neither of its two commonest colours: what is left once a board and a page on it are
 *  taken away, which is all a blank picture holds. */
function inkOf(base64: string): number {
  const { bytes, view, width, height } = pngOf(base64);
  const parts: number[] = [];
  for (let at = 8; at < bytes.length; at += 12 + view.getUint32(at))
    // 'IDAT'
    if (view.getUint32(at + 4) === 0x49444154)
      for (const b of bytes.subarray(at + 8, at + 8 + view.getUint32(at))) parts.push(b);
  const raw = new Uint8Array(inflateSync(Uint8Array.from(parts)));
  const row = width * 4;
  let above = new Uint8Array(row);
  const colours = new Map<number, number>();
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)]!;
    const line = raw.slice(y * (row + 1) + 1, (y + 1) * (row + 1));
    for (let i = 0; i < row; i++) {
      const a = i >= 4 ? line[i - 4]! : 0;
      const b = above[i]!;
      const c = i >= 4 ? above[i - 4]! : 0;
      const p = a + b - c;
      const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
      const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      line[i] = line[i]! + [0, a, b, (a + b) >> 1, paeth][filter]!;
    }
    for (let i = 0; i < row; i += 4) {
      const colour = (line[i]! << 16) | (line[i + 1]! << 8) | line[i + 2]!;
      colours.set(colour, (colours.get(colour) ?? 0) + 1);
    }
    above = line;
  }
  const [board = 0, page = 0] = [...colours.values()].sort((a, b) => b - a);
  return 1 - (board + page) / (width * height);
}

const site = buildSiteFromTemplate(SITE_TEMPLATES.find((t) => t.id === 'bakery')!);
const asked: URL[] = [];

/** The api, its picture drawn by the code its own route runs (apps/api/src/site-picture.ts). */
function api(given: Site, refuse?: Response): Env {
  const tab = { id: 't1', name: 'Site', rev: 3, elements: [], site: given };
  return {
    API: {
      fetch: async (request: Request) => {
        const url = new URL(request.url);
        asked.push(url);
        if (url.pathname.endsWith('/publish')) return Response.json({}, { status: 503 });
        if (url.pathname.endsWith('/render.svg')) {
          if (refuse) return refuse.clone();
          const q = url.searchParams;
          const face = readFont(new Uint8Array(await font('Inter-Regular.ttf')))!;
          const drawn = prepareSitePicture(given, {
            pageId: q.get('page') ?? given.pages[0]!.id,
            ...(q.has('section') ? { sectionId: q.get('section')! } : {}),
            breakpoint: (q.get('breakpoint') ?? 'desktop') as Breakpoint,
          })!.draw({ faces: [face], pictures: new Map() });
          const { svg, ...facts } = drawn;
          return new Response(svg, {
            headers: { 'X-Site-Picture': encodeURIComponent(JSON.stringify(facts)) },
          });
        }
        if (/\/tabs\/[^/]+$/.test(url.pathname)) return Response.json({ tab });
        return Response.json({
          site: { id: 'd1', name: 'Bread', tabs: [{ id: 't1', name: 'Site' }] },
        });
      },
    },
  } as unknown as Env;
}

const read = async (args: object, env = api(site)) => {
  const { content } = await readSiteItem(env, 'tok', { siteId: 'd1', image: true, ...args });
  const image = content.find((c) => c.type === 'image');
  const words = content.flatMap((c) => (c.type === 'text' ? [c.text] : []));
  return { image: image?.type === 'image' ? image.data : null, words };
};
const lastDrawn = () => asked.findLast((u) => u.pathname.endsWith('/render.svg'))!.searchParams;

beforeEach(() => {
  asked.length = 0;
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => vi.restoreAllMocks());

describe('read_site image: true on a site made of sections', () => {
  it('is never a blank page', async () => {
    const { image } = await read({});
    expect(inkOf(image!)).toBeGreaterThan(0.05);
  });

  it('gives no picture, and says so, for a tab with nothing on it', async () => {
    // A site created by name alone: one tab, no site yet, no elements.
    const env = api(undefined as unknown as Site);
    const { image, words } = await read({}, env);
    expect(image).toBeNull();
    expect(words).toContain('No picture: this tab has no site yet.');
    expect(asked.some((u) => u.pathname.endsWith('/render.svg'))).toBe(false);
  });

  it('draws the page `page` or `ref` names, the home page without either', async () => {
    const menu = site.pages.find((p) => p.route === '/menu')!;
    await read({});
    // No page named: the api draws the home page.
    expect(lastDrawn().get('page')).toBeNull();
    for (const args of [
      { page: 2 },
      { page: '/menu' },
      { page: 'menu' },
      { ref: menu.id },
      { ref: '/menu' },
    ]) {
      const { image } = await read(args);
      expect(lastDrawn().get('page')).toBe(menu.id);
      expect(inkOf(image!)).toBeGreaterThan(0.03);
    }
    expect((await read({ page: 1 })).image).not.toBe((await read({ page: 2 })).image);
  });

  it('draws one section alone for a section’s ref, the header’s and the footer’s too', async () => {
    const hero = site.sections.find((s) => s.kind === 'hero')!;
    const { image } = await read({ ref: hero.id });
    expect(lastDrawn().get('section')).toBe(hero.id);
    expect(inkOf(image!)).toBeGreaterThan(0.05);
    await read({ ref: 'footer' });
    expect(lastDrawn().get('section')).toBe(site.sections.find((s) => s.kind === 'footer')!.id);
  });

  it('draws at the breakpoint asked for', async () => {
    const at = async (breakpoint?: Breakpoint) => {
      const { image } = await read(breakpoint ? { breakpoint } : {});
      const { width, height } = pngOf(image!);
      return width / height;
    };
    const [desktop, tablet, phone] = [await at(), await at('tablet'), await at('phone')];
    expect(desktop).toBeGreaterThan(tablet);
    expect(tablet).toBeGreaterThan(phone);
  });

  it('says where a long page was cut and names the sections below, each with its ref', async () => {
    const { words } = await read({});
    const note = words.find((w) => w.startsWith('The picture'))!;
    const footer = site.sections.find((s) => s.kind === 'footer')!;
    expect(note).toMatch(/shows the top 2800 px of 5\d{3} px/);
    expect(note).toContain(`footer (${footer.id})`);
    expect(note).toContain('ref');
  });

  it('refuses a page the site does not have, naming its pages', async () => {
    const { image, words } = await read({ page: 'Nowhere' });
    expect(image).toBeNull();
    expect(words[0]).toContain('No page "Nowhere" on that site. Pages: 1 / "Home"');
  });

  it('says so when the picture can’t be drawn, with the text still answered and no picture', async () => {
    const refusal = Response.json(
      { error: 'picture_failed', message: 'This page is too big to draw.' },
      { status: 422 },
    );
    const { image, words } = await read({}, api(site, refusal));
    expect(image).toBeNull();
    expect(words.at(-1)).toBe('No picture: This page is too big to draw.');
    expect(words[0]).toContain('Home');
  });
});
