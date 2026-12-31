// @vitest-environment jsdom
// A page's pictures in a site export (docs/specs/020-import-export/site-export.md): each fetched once as bytes and
// drawn from them, in the markup and in the rules; one its host refuses is left out.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blankSite } from '@livesites/templates/site';

vi.mock('@liveworkspace/workbench/lib/export-fonts', () => ({
  embeddedFaceCssFromHref: async () => '',
}));
vi.mock('@/components/site/site-render-cache', () => ({
  renderEditorPage: () => ({
    open: '<div class="ls-site">',
    shared: '.a{background:url("https://x/bg.png")}.b{background:url(https://x/gone.png)}',
    sections: [
      {
        html: '<img src="https://x/a.png" srcset="y 2x" loading="lazy"><img src="data:image/png;base64,AA"><img src="https://x/gone.png"><img><p data-live contenteditable>hi</p>',
        css: '.c{background:url(blob:abc)}',
      },
    ],
  }),
}));

const { drawSitePage, siteExportAssets } = await import('./site-export');

describe('a site export’s pictures', () => {
  const fetched: string[] = [];
  beforeEach(() => {
    fetched.length = 0;
    class FakeImage {
      onload: (() => void) | null = null;
      set src(_: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    vi.stubGlobal('Image', FakeImage);
    vi.stubGlobal('fetch', async (src: string) => {
      fetched.push(src);
      if (src.includes('gone')) throw new Error('refused');
      return { ok: !src.includes('bad'), blob: async () => new Blob(['png']) };
    });
    HTMLCanvasElement.prototype.getContext = (() => ({ scale() {}, drawImage() {} })) as never;
    (HTMLImageElement.prototype as { decode?: () => Promise<void> }).decode = () =>
      Promise.reject(new Error('undecodable'));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('fetches each address once across pages, and draws the page with what it got', async () => {
    const site = blankSite('Bakery');
    const assets = siteExportAssets(site);
    const opts = {
      breakpoint: 'phone' as const,
      connected: {},
      scheme: 'light' as const,
      assets,
      scale: 1,
    };
    const drawn = await drawSitePage(site, site.pages[0]!.id, opts);
    await drawSitePage(site, site.pages[0]!.id, opts);
    expect(drawn.height).toBeGreaterThan(0);
    expect(new Set(fetched)).toEqual(
      new Set(['https://x/bg.png', 'https://x/gone.png', 'blob:abc', 'https://x/a.png']),
    );
    expect(fetched).toHaveLength(4);
  });
});
