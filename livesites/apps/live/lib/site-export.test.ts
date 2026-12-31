// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blankSite } from '@livesites/templates/site';
import { BREAKPOINT_WIDTHS, addPage } from '@livesites/design/site';
import {
  DEFAULT_SITE_SCOPE,
  foreignObjectSvg,
  siteExportOutcome,
  sitePageLabel,
  sitePageParts,
  sitePageZipName,
  drawSitePage,
  exportSitePages,
  previewSitePage,
  siteExportAssets,
} from './site-export';

vi.mock('@liveworkspace/workbench/lib/export-fonts', () => ({
  embeddedFaceCssFromHref: async () => '@font-face{font-family:X}',
}));
vi.mock('@liveworkspace/vector-export/pdf', () => ({
  svgPagesToPdf: async (pages: unknown[], opts: { title: string }) =>
    new Blob([`pdf:${pages.length}:${opts.title}`], { type: 'application/pdf' }),
}));

// A site tab's Export (docs/specs/020-import-export/site-export.md): the site's pages, drawn by its own renderer.
describe('site export', () => {
  it('starts a PDF on every page and a PNG on one', () => {
    expect(DEFAULT_SITE_SCOPE).toEqual({ pdf: 'all', png: 'one' });
  });

  it('names a page by its title, else its route, and numbers the zip in page order', () => {
    expect(sitePageLabel({ title: 'Menu', route: '/menu' })).toBe('Menu');
    expect(sitePageLabel({ title: '  ', route: '/menu' })).toBe('/menu');
    expect(sitePageZipName({ title: 'Our Menu', route: '/menu' }, 1)).toBe('02 Our Menu.png');
  });

  it('says what the download will be', () => {
    expect(siteExportOutcome('all', 'pdf', 4)).toBe('4 pages, one PDF.');
    expect(siteExportOutcome('all', 'pdf', 1)).toBe('The page, as a PDF.');
    expect(siteExportOutcome('all', 'png', 3)).toBe('A .zip of 3 PNG files, one per page.');
    expect(siteExportOutcome('one', 'png', 3)).toBe('One PNG.');
    expect(siteExportOutcome('one', 'pdf', 3)).toBe('A one-page PDF.');
  });

  it("draws a page with the frames' renderer: the site's root, its header and footer, and its rules", () => {
    const site = blankSite('Bakery');
    const { html, css } = sitePageParts(site, site.pages[0]!.id, {}, 'light');
    expect(html.startsWith('<div class="ls-site')).toBe(true);
    expect(html).toContain('<header');
    expect(html).toContain('<footer');
    expect(html.endsWith('</div>')).toBe(true);
    expect(css).toMatch(/\.ls-site\{[^}]*container:/);
  });

  it('wraps the page in an SVG of its size', () => {
    const svg = foreignObjectSvg('<div xmlns="http://www.w3.org/1999/xhtml"></div>', 390, 1200);
    expect(svg).toContain('width="390" height="1200" viewBox="0 0 390 1200"');
    expect(svg).toContain('<foreignObject x="0" y="0" width="390" height="1200">');
  });
});

// The drawing itself, in a browser's terms: the page laid out off screen, its pictures from their bytes, drawn through an
// SVG onto a canvas. jsdom has no canvas or SVG image loading, so those are stood in for.
describe('drawing a page', () => {
  const drawImage = vi.fn();
  const scale = vi.fn();
  let blobMode: 'ok' | 'empty' | 'throws' = 'ok';
  let loadFails = false;
  let noContext = false;

  beforeEach(() => {
    blobMode = 'ok';
    loadFails = false;
    noContext = false;
    drawImage.mockClear();
    class FakeImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_: string) {
        queueMicrotask(() => (loadFails ? this.onerror?.() : this.onload?.()));
      }
    }
    vi.stubGlobal('Image', FakeImage);
    HTMLCanvasElement.prototype.getContext = (() =>
      noContext ? null : { scale, drawImage }) as never;
    HTMLCanvasElement.prototype.toBlob = (cb: BlobCallback, type?: string) => {
      if (blobMode === 'throws') throw new Error('tainted');
      cb(blobMode === 'empty' ? null : new Blob(['x'], { type }));
    };
    (HTMLImageElement.prototype as { decode?: () => Promise<void> }).decode = () =>
      Promise.resolve();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:preview' }));
  });
  afterEach(() => vi.unstubAllGlobals());

  const opts = (site = blankSite('Bakery')) => ({
    site,
    pageId: site.pages[0]!.id,
    o: {
      breakpoint: 'tablet' as const,
      connected: {},
      scheme: 'light' as const,
      assets: siteExportAssets(site),
    },
  });

  it('draws the page at the breakpoint’s width and leaves nothing in the document', async () => {
    const { site, pageId, o } = opts();
    const drawn = await drawSitePage(site, pageId, { ...o, scale: 2 });
    expect(drawn.width).toBe(BREAKPOINT_WIDTHS.tablet);
    expect(drawn.canvas.width).toBe(Math.ceil(drawn.width * drawn.scale));
    expect(drawImage).toHaveBeenCalled();
    expect(document.body.children).toHaveLength(0);
  });

  it('says so when the page cannot be drawn', async () => {
    const { site, pageId, o } = opts();
    loadFails = true;
    await expect(drawSitePage(site, pageId, { ...o, scale: 1 })).rejects.toThrow(
      'could not be drawn',
    );
    loadFails = false;
    noContext = true;
    await expect(drawSitePage(site, pageId, { ...o, scale: 1 })).rejects.toThrow(
      'could not be drawn',
    );
    expect(document.body.children).toHaveLength(0);
  });

  it('exports one page as a PNG, many as a zip in the Pages panel’s order', async () => {
    let site = blankSite('Bakery');
    site = addPage(site, 'Menu').site;
    const calls: Array<[number, number]> = [];
    const base = { site, breakpoint: 'desktop' as const, connected: {}, scheme: 'light' as const };
    const one = await exportSitePages({
      ...base,
      pages: [site.pages[0]!],
      format: 'png',
      onPage: (i, n) => calls.push([i, n]),
    });
    expect(one.ext).toBe('png');
    expect(one.blob.type).toBe('image/png');
    expect(calls).toEqual([[0, 1]]);
    const many = await exportSitePages({ ...base, pages: site.pages, format: 'png' });
    expect(many.ext).toBe('zip');
    expect(many.blob.type).toBe('application/zip');
  });

  it('exports a PDF with a page per route', async () => {
    let site = blankSite('Bakery');
    site = addPage(site, 'Menu').site;
    const pdf = await exportSitePages({
      site,
      pages: site.pages,
      format: 'pdf',
      breakpoint: 'phone',
      connected: {},
      scheme: 'light',
    });
    expect(pdf.ext).toBe('pdf');
    expect(await pdf.blob.text()).toBe('pdf:2:Bakery');
  });

  it('refuses a canvas the browser will not read back, and one that gives nothing', async () => {
    const site = blankSite('Bakery');
    const args = {
      site,
      pages: [site.pages[0]!],
      format: 'png' as const,
      breakpoint: 'desktop' as const,
      connected: {},
      scheme: 'light' as const,
    };
    blobMode = 'throws';
    await expect(exportSitePages(args)).rejects.toThrow("can't save a drawn page");
    blobMode = 'empty';
    await expect(exportSitePages(args)).rejects.toThrow('could not be drawn');
  });

  it('previews a page as an object URL', async () => {
    const { site, pageId, o } = opts();
    expect(await previewSitePage(site, pageId, o)).toBe('blob:preview');
  });
});
