// SVG to PNG with resvg (WebAssembly), for every front door that shows a drawing as a picture
// (docs/specs/015-api/blueprints/cli.md "render-png"): the MCP server's inline previews and the CLI's
// `tab render`, `graph render` and `export --format png`. Each front door says how to load the wasm and the
// font: a Worker imports them as modules, Node reads them from beside its bundle, and only when it renders.
//
// Inter is the one font and the default for every family: resvg has no system fonts in a Worker and must not
// read them in Node, or the same drawing would come out differently on every machine. Without a font buffer it
// would draw no text at all. Its Bold draws every weight past 500 (a title, a sheet's header row, a total), which
// Regular alone would draw regular.

import { initWasm, Resvg } from '@resvg/resvg-wasm';
import { bothDecorations } from './decorations';
import { statedSize } from './stated-size';
import { uprightPictures } from './upright';

// Read without the wasm from @liveworkspace/render-png/stated-size (an export's size in a test that cannot load it).
export { statedSize };

export type PngLoaders = {
  wasm: () => Promise<WebAssembly.Module | ArrayBuffer | Uint8Array>;
  font: () => Promise<Uint8Array | ArrayBuffer>;
  bold: () => Promise<Uint8Array | ArrayBuffer>;
};

type RenderedPng = { png: Uint8Array; width: number; height: number };

const PNG_FONT_FAMILY = 'Inter';

// resvg's wasm initialises once per process, whichever renderer asks first; asking twice throws.
let wasmReady: Promise<void> | null = null;

function ensureWasm(load: PngLoaders['wasm']): Promise<void> {
  wasmReady ??= load().then((module) => initWasm(module));
  // A failed load is retried by the next render rather than cached as broken.
  wasmReady.catch(() => (wasmReady = null));
  return wasmReady;
}

export function createPngRenderer(loaders: PngLoaders): {
  /** `maxSide` bounds the picture's longer side in px (an inline preview in a memory-capped Worker): a
   *  bigger drawing is drawn smaller rather than allocating a pixel buffer the Worker cannot hold. */
  renderPng(
    svg: string,
    scale?: number,
    maxSide?: number,
    // More faces for this render (an element's own font, fetched by the caller); Inter draws whatever they lack.
    extraFonts?: readonly Uint8Array[],
  ): Promise<RenderedPng>;
  /** Where a drawing's shapes lie, in its own units, for one that states no size of its own; null when it draws none. */
  drawnBox(
    svg: string,
    extraFonts?: readonly Uint8Array[],
  ): Promise<{ x: number; y: number; width: number; height: number } | null>;
} {
  let fonts: Promise<Uint8Array[]> | null = null;
  // The wasm started and the fonts read, once each; what every parse is given.
  const ready = async (extraFonts: readonly Uint8Array[]) => {
    await ensureWasm(loaders.wasm);
    if (!fonts) {
      const loading = Promise.all([loaders.font(), loaders.bold()]).then((all) =>
        all.map((bytes) => new Uint8Array(bytes)),
      );
      // As with the wasm, a failed load is tried again by the next render rather than kept as broken.
      loading.catch(() => (fonts = null));
      fonts = loading;
    }
    return {
      font: {
        fontBuffers: [...(await fonts), ...extraFonts],
        loadSystemFonts: false,
        defaultFontFamily: PNG_FONT_FAMILY,
      },
    };
  };
  return {
    async drawnBox(svg, extraFonts = []) {
      const resvg = new Resvg(svg, await ready(extraFonts));
      try {
        const box = resvg.getBBox();
        if (!box) return null;
        const { x, y, width, height } = box;
        box.free();
        return { x, y, width, height };
      } finally {
        resvg.free();
      }
    },
    async renderPng(given, scale = 1, maxSide, extraFonts = []) {
      const svg = bothDecorations(uprightPictures(given));
      const options = await ready(extraFonts);
      const at = (zoom: number) =>
        new Resvg(svg, zoom === 1 ? options : { ...options, fitTo: { mode: 'zoom', value: zoom } });
      // The SVG's own size (resvg's width / height, before any zoom), read from its root tag when it says it in
      // plain numbers, so a drawing past the bound is parsed once, at the zoom that fits; parsing a big drawing is
      // most of a render. Otherwise it is known once parsed, and a drawing past the bound is parsed again.
      const stated = maxSide === undefined ? null : statedSize(svg);
      const fitted = (side: number) =>
        maxSide !== undefined && side * scale > maxSide ? maxSide / side : null;
      const first = stated ? (fitted(Math.max(stated.width, stated.height)) ?? scale) : scale;
      let resvg: ReturnType<typeof at> | null = at(first);
      // Freed whatever happens: the wasm's memory is not the garbage collector's.
      try {
        const refit = stated ? null : fitted(Math.max(resvg.width, resvg.height));
        if (refit !== null) {
          resvg.free();
          resvg = null;
          resvg = at(refit);
        }
        const image = resvg.render();
        try {
          return { png: image.asPng(), width: image.width, height: image.height };
        } finally {
          image.free();
        }
      } finally {
        resvg?.free();
      }
    },
  };
}
