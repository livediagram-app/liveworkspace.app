// A site tab's Export (docs/specs/020-import-export/site-export.md): each page drawn by the site's own renderer (the
// one the canvas's frames and the published site use) at a breakpoint's width, as a PNG, a .zip of PNGs or one PDF
// with a page per route. The browser draws the page's markup itself: laid out off screen in a shadow root to measure
// it, then its HTML and CSS, pictures and faces embedded, drawn through an SVG foreignObject onto a canvas. One page
// at a time, yielding between pages, so a big site never holds the main thread for long.
import {
  BREAKPOINT_WIDTHS,
  googleFontsHref,
  themeFonts,
  type Breakpoint,
  type Site,
  type SitePage,
} from '@livesites/design/site';
import { plural } from '@livesites/design';
import { builtMarkup, setHtml } from '@livesites/ui';
import { exportScale } from '@liveworkspace/model-core/export-canvas';
import { sanitizeFilename } from '@liveworkspace/model-core/file-name';
import { writeZip } from '@liveworkspace/workbench/lib/zip-writer';
import { renderEditorPage, type ConnectedReads } from '@/components/site/site-render-cache';
import { embeddedFaceCssFromHref } from '@liveworkspace/workbench/lib/export-fonts';

export type SiteExportFormat = 'png' | 'pdf';
export type SitePageScope = 'all' | 'one';

/** Where each format starts: a PDF is every page, a PNG one page. */
export const DEFAULT_SITE_SCOPE: Record<SiteExportFormat, SitePageScope> = {
  pdf: 'all',
  png: 'one',
};

/** Device pixels per CSS pixel of a download; the preview draws at a quarter of it. */
export const SITE_EXPORT_SCALE = 2;
export const SITE_PREVIEW_SCALE = SITE_EXPORT_SCALE / 4;

const SVG_NS = 'http://www.w3.org/2000/svg';
const XHTML_NS = 'http://www.w3.org/1999/xhtml';

/** A page as the export names it: its title, else its route. */
export function sitePageLabel(page: Pick<SitePage, 'title' | 'route'>): string {
  return page.title.trim() || page.route;
}

/** The files a zip of every page holds: `NN <Title>.png`, in the Pages panel's order. */
export function sitePageZipName(page: Pick<SitePage, 'title' | 'route'>, index: number): string {
  return `${String(index + 1).padStart(2, '0')} ${sanitizeFilename(sitePageLabel(page), 'page')}.png`;
}

/** What the download will be, for the line under the page choice. */
export function siteExportOutcome(
  scope: SitePageScope,
  format: SiteExportFormat,
  count: number,
): string {
  if (scope === 'one') return format === 'pdf' ? 'A one-page PDF.' : 'One PNG.';
  if (format === 'pdf') return count === 1 ? 'The page, as a PDF.' : `${count} pages, one PDF.`;
  return `A .zip of ${plural(count, 'PNG file')}, one per page.`;
}

/** The page's markup and rules as the frames draw them, without the editor's own chrome. */
export function sitePageParts(
  site: Site,
  pageId: string,
  connected: ConnectedReads,
  scheme: 'light' | 'dark',
): { html: string; css: string } {
  const render = renderEditorPage(site, pageId, connected, scheme);
  return {
    html: `${render.open}${render.sections.map((s) => s.html).join('')}</div>`,
    css: `${render.shared}\n${render.sections.map((s) => s.css).join('\n')}`,
  };
}

/** The SVG that draws `xhtml` (one serialised XHTML element) at `width` x `height` CSS pixels. */
export function foreignObjectSvg(xhtml: string, width: number, height: number): string {
  return `<svg xmlns="${SVG_NS}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><foreignObject x="0" y="0" width="${width}" height="${height}">${xhtml}</foreignObject></svg>`;
}

/** The pictures and faces one export fetches, each once, whatever number of pages show them. */
export type SiteExportAssets = {
  faces: Promise<string>;
  pictures: Map<string, Promise<string | null>>;
};

export function siteExportAssets(site: Site): SiteExportAssets {
  return {
    faces: embeddedFaceCssFromHref(googleFontsHref(themeFonts(site.theme))),
    pictures: new Map(),
  };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('read failed'));
    reader.readAsDataURL(blob);
  });
}

/** A picture's bytes as a data URL, fetched once per export; null when its host refuses. */
function pictureData(assets: SiteExportAssets, src: string): Promise<string | null> {
  if (src.startsWith('data:')) return Promise.resolve(src);
  let hit = assets.pictures.get(src);
  if (!hit) {
    hit = fetch(src, { mode: 'cors', credentials: 'omit' })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => (blob ? blobToDataUrl(blob) : null))
      .catch(() => null);
    assets.pictures.set(src, hit);
  }
  return hit;
}

const CSS_URL = /url\(\s*(['"]?)((?:https?:|blob:)[^'")\s]+)\1\s*\)/g;

/** The rules with every outside picture they name swapped for its bytes (an SVG drawn as a picture loads nothing). */
async function inlineCssUrls(css: string, assets: SiteExportAssets): Promise<string> {
  const urls = [...new Set([...css.matchAll(CSS_URL)].map((m) => m[2]!))];
  let out = css;
  for (const url of urls) {
    const data = await pictureData(assets, url);
    out = out.split(url).join(data ?? '');
  }
  return out;
}

// What the editor's frame adds that a download leaves out: the Live badge's attribute and editable fields' marks.
const EDITOR_ONLY_ATTRS = ['data-live', 'contenteditable'];

const nextFrame = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function loadSvg(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('The page could not be drawn.'));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

/** One page drawn onto a canvas at `scale` device pixels per CSS pixel (lowered to the shared caps). */
export async function drawSitePage(
  site: Site,
  pageId: string,
  opts: {
    breakpoint: Breakpoint;
    connected: ConnectedReads;
    scheme: 'light' | 'dark';
    assets: SiteExportAssets;
    scale: number;
  },
): Promise<{ canvas: HTMLCanvasElement; width: number; height: number; scale: number }> {
  const width = BREAKPOINT_WIDTHS[opts.breakpoint];
  const { html, css } = sitePageParts(site, pageId, opts.connected, opts.scheme);
  // Off screen, at the breakpoint's width, in a shadow root as the frames draw it: the editor's rules never reach it.
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = `position:fixed;left:-100000px;top:0;width:${width}px;pointer-events:none;contain:layout style`;
  document.body.appendChild(host);
  try {
    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = await inlineCssUrls(css, opts.assets);
    const wrap = document.createElement('div');
    wrap.style.width = `${width}px`;
    wrap.append(style);
    const page = document.createElement('div');
    // The site's own renderer's output, escaped by it: the same markup the frames mount.
    setHtml(page, builtMarkup(html));
    wrap.append(...page.childNodes);
    shadow.append(wrap);
    for (const el of wrap.querySelectorAll(EDITOR_ONLY_ATTRS.map((a) => `[${a}]`).join(',')))
      for (const a of EDITOR_ONLY_ATTRS) el.removeAttribute(a);
    // Pictures from their bytes, drawn before measuring so the page is as tall as it will be.
    const imgs = [...wrap.querySelectorAll('img')];
    await Promise.all(
      imgs.map(async (img) => {
        img.removeAttribute('loading');
        img.removeAttribute('srcset');
        const src = img.getAttribute('src') ?? '';
        const data = src ? await pictureData(opts.assets, src) : null;
        if (data) img.setAttribute('src', data);
        else img.removeAttribute('src');
        await img.decode().catch(() => undefined);
      }),
    );
    await document.fonts?.ready;
    const root = wrap.lastElementChild as HTMLElement | null;
    const height = Math.max(1, Math.ceil(root?.getBoundingClientRect().height ?? 1));
    const faces = await opts.assets.faces;
    if (faces) style.textContent = `${faces}\n${style.textContent}`;
    wrap.setAttribute('xmlns', XHTML_NS);
    const svg = foreignObjectSvg(new XMLSerializer().serializeToString(wrap), width, height);
    const img = await loadSvg(svg);
    const scale = exportScale(opts.scale, width, height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('The page could not be drawn.');
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);
    return { canvas, width, height, scale };
  } finally {
    host.remove();
  }
}

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('The page could not be drawn.'))),
        type,
        quality,
      );
    } catch {
      // A browser that marks a drawn web page as foreign refuses to read it back.
      reject(new Error("This browser can't save a drawn page. Try Chrome, Edge or Firefox."));
    }
  });
}

/** The chosen pages as the one file to download, with its extension. `onPage` hears each page as it starts. */
export async function exportSitePages({
  site,
  pages,
  format,
  breakpoint,
  connected,
  scheme,
  onPage,
}: {
  site: Site;
  pages: readonly SitePage[];
  format: SiteExportFormat;
  breakpoint: Breakpoint;
  connected: ConnectedReads;
  scheme: 'light' | 'dark';
  onPage?: (index: number, count: number) => void;
}): Promise<{ blob: Blob; ext: string }> {
  const assets = siteExportAssets(site);
  const draw = async (page: SitePage, i: number) => {
    onPage?.(i, pages.length);
    await nextFrame();
    return drawSitePage(site, page.id, {
      breakpoint,
      connected,
      scheme,
      assets,
      scale: SITE_EXPORT_SCALE,
    });
  };
  if (format === 'png') {
    if (pages.length === 1)
      return { blob: await canvasBlob((await draw(pages[0]!, 0)).canvas, 'image/png'), ext: 'png' };
    const files = [];
    for (const [i, page] of pages.entries()) {
      const blob = await canvasBlob((await draw(page, i)).canvas, 'image/png');
      files.push({
        name: sitePageZipName(page, site.pages.indexOf(page)),
        data: new Uint8Array(await blob.arrayBuffer()),
      });
    }
    return { blob: new Blob([writeZip(files)], { type: 'application/zip' }), ext: 'zip' };
  }
  const out = [];
  for (const [i, page] of pages.entries()) {
    const drawn = await draw(page, i);
    const jpeg = await canvasBlob(drawn.canvas, 'image/jpeg', 0.92);
    const href = await blobToDataUrl(jpeg);
    out.push({
      svg: `<svg xmlns="${SVG_NS}" width="${drawn.width}" height="${drawn.height}" viewBox="0 0 ${drawn.width} ${drawn.height}"><image href="${href}" x="0" y="0" width="${drawn.width}" height="${drawn.height}" preserveAspectRatio="none"/></svg>`,
    });
  }
  const { svgPagesToPdf } = await import('@liveworkspace/vector-export/pdf');
  return { blob: await svgPagesToPdf(out, { title: site.settings.name || 'Site' }), ext: 'pdf' };
}

/** A page's preview: the export's own drawing at a quarter of its scale, as a PNG object URL. */
export async function previewSitePage(
  site: Site,
  pageId: string,
  opts: {
    breakpoint: Breakpoint;
    connected: ConnectedReads;
    scheme: 'light' | 'dark';
    assets: SiteExportAssets;
  },
): Promise<string> {
  const drawn = await drawSitePage(site, pageId, { ...opts, scale: SITE_PREVIEW_SCALE });
  return URL.createObjectURL(await canvasBlob(drawn.canvas, 'image/png'));
}
