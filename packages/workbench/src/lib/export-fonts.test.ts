import { describe, expect, it, vi } from 'vitest';
import { sentUrl } from '@liveworkspace/vitest-config/sent-request';
import { FONTS, googleFontsHref } from '@liveworkspace/model-core/fonts';
import {
  createFontEmbedder,
  embeddedFaceCssFromHref,
  embeddedFontFaceCss,
  latinFaceBlocks,
} from './export-fonts';

// A product with faces of its own beside the shared ones.
const { embeddedFontFaces } = createFontEmbedder({
  fonts: [
    ...FONTS,
    { id: 'lobster', label: 'Lobster', google: 'Lobster' },
    { id: 'playfair-display', label: 'Playfair Display', google: 'Playfair+Display:wght@400..900' },
  ],
  hrefOf: googleFontsHref,
});

// An export leaves the browser that made it: a font-family the reader hasn't
// got installed paints as the fallback, and the PNG path rasterises through
// an <img>, where an external @import is blocked outright. So the bytes come
// with the file (docs/specs/004-interface-design/fonts.md).
const GOOGLE_CSS = `
/* cyrillic */
@font-face {
  font-family: 'Shantell Sans';
  src: url(https://fonts.gstatic.com/s/pm/cyrillic.woff2) format('woff2');
  unicode-range: U+0301;
}
/* latin-ext */
@font-face {
  font-family: 'Shantell Sans';
  src: url(https://fonts.gstatic.com/s/pm/latin-ext.woff2) format('woff2');
  unicode-range: U+0100;
}
/* latin */
@font-face {
  font-family: 'Shantell Sans';
  src: url(https://fonts.gstatic.com/s/pm/latin.woff2) format('woff2');
  unicode-range: U+0000-00FF;
}
`;

function stubFetch() {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = sentUrl(input);
    if (new URL(url).hostname === 'fonts.googleapis.com') {
      return new Response(GOOGLE_CSS, { status: 200 });
    }
    if (url.endsWith('.woff2')) {
      return new Response(new Uint8Array([1, 2, 3, 4]), { status: 200 });
    }
    return new Response('nope', { status: 404 });
  }) as unknown as typeof fetch;
}

describe('latinFaceBlocks', () => {
  it('keeps the Latin subsets and drops the rest', () => {
    const blocks = latinFaceBlocks(GOOGLE_CSS);
    expect(blocks).toHaveLength(2);
    expect(blocks.join()).toContain('latin.woff2');
    expect(blocks.join()).toContain('latin-ext.woff2');
    expect(blocks.join()).not.toContain('cyrillic.woff2');
  });
});

describe('embeddedFontFaceCss', () => {
  it('inlines each font file as a data URL', async () => {
    const css = await embeddedFontFaceCss(['permanent-marker'], stubFetch());
    expect(css).toContain('@font-face');
    expect(css).toContain("font-family: 'Shantell Sans'");
    expect(css).toContain('data:font/woff2;base64,');
    expect(css).not.toContain('https://fonts.gstatic.com');
  });

  it('asks for nothing when no face was used', async () => {
    const fetchImpl = stubFetch();
    expect(await embeddedFontFaceCss([], fetchImpl)).toBe('');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('degrades to the system fallback rather than failing the export', async () => {
    const dead = vi.fn(
      async () => new Response('down', { status: 503 }),
    ) as unknown as typeof fetch;
    expect(await embeddedFontFaceCss(['lora'], dead)).toBe('');
    const throws = vi.fn(async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    expect(await embeddedFontFaceCss(['oswald'], throws)).toBe('');
  });

  it('tries again after a failed fetch, rather than keeping the fallback for the session', async () => {
    const dead = vi.fn(
      async () => new Response('down', { status: 503 }),
    ) as unknown as typeof fetch;
    expect(await embeddedFontFaceCss(['permanent-marker', 'unknown-id-2'], dead)).toBe('');
    const throws = vi.fn(async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    expect(await embeddedFontFaceCss(['permanent-marker', 'unknown-id-2'], throws)).toBe('');
    expect(await embeddedFontFaceCss(['permanent-marker', 'unknown-id-2'], stubFetch())).toContain(
      'data:font/woff2',
    );
  });

  it('downloads a face once, however many exports ask for it', async () => {
    const fetchImpl = stubFetch();
    await embeddedFontFaceCss(['permanent-marker'], fetchImpl);
    const callsAfterFirst = (fetchImpl as unknown as { mock: { calls: unknown[] } }).mock.calls
      .length;
    await embeddedFontFaceCss(['permanent-marker'], fetchImpl);
    expect((fetchImpl as unknown as { mock: { calls: unknown[] } }).mock.calls.length).toBe(
      callsAfterFirst,
    );
  });
});

// docs/specs/007-editor/logo-pages.md "Outlined text": the Logo Kit needs to know which face did not come.
describe('embeddedFontFaces', () => {
  it('names nothing missing when every face came', async () => {
    const faces = await embeddedFontFaces(['permanent-marker', 'unknown-id'], stubFetch());
    expect(faces.missing).toEqual([]);
    expect(faces.css).toContain('data:font/woff2;base64,');
  });

  it('names, by label, a face the stylesheet held no file of, and asks again next time', async () => {
    const fetchImpl = stubFetch();
    expect((await embeddedFontFaces(['permanent-marker', 'lobster'], fetchImpl)).missing).toEqual([
      'Lobster',
    ]);
    const calls = vi.mocked(fetchImpl).mock.calls.length;
    await embeddedFontFaces(['permanent-marker', 'lobster'], fetchImpl);
    expect(vi.mocked(fetchImpl).mock.calls.length).toBeGreaterThan(calls);
  });

  it('names every face when the stylesheet fails or the network is down', async () => {
    const dead = vi.fn(
      async () => new Response('down', { status: 503 }),
    ) as unknown as typeof fetch;
    expect((await embeddedFontFaces(['inter', 'lobster'], dead)).missing).toEqual([
      'Inter',
      'Lobster',
    ]);
    const throws = vi.fn(async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    expect(await embeddedFontFaces(['playfair-display'], throws)).toEqual({
      css: '',
      missing: ['Playfair Display'],
    });
  });

  it('wants nothing for no faces', async () => {
    expect(await embeddedFontFaces([])).toEqual({ css: '', missing: [] });
  });
});

describe('embeddedFaceCssFromHref', () => {
  it("inlines a site theme's stylesheet's Latin faces", async () => {
    const css = await embeddedFaceCssFromHref(
      'https://fonts.googleapis.com/css2?family=Fraunces&display=swap',
      stubFetch(),
    );
    expect(css).toContain('data:font/woff2;base64,');
    expect(css).not.toContain('cyrillic');
  });

  it('is empty, and asked again next time, when the stylesheet does not come', async () => {
    const refused = vi.fn(
      async () => new Response('no', { status: 500 }),
    ) as unknown as typeof fetch;
    const href = 'https://fonts.googleapis.com/css2?family=Refused';
    expect(await embeddedFaceCssFromHref(href, refused)).toBe('');
    await Promise.resolve();
    expect(await embeddedFaceCssFromHref(href, stubFetch())).toContain('@font-face');
  });
});
