import type { AppId, Side } from './contract.ts';
import type { TextRef } from './texts.ts';

// The shapes of the tables each product keeps in its own @<product>/licences: its apps, the texts for
// package versions that ship none, and the works its bundlers cannot see
// (docs/specs/002-project-scope/third-party-licences.md in each product).

export type LicenceApp = { id: AppId; label: string; side: Side; bundler: 'next' | 'worker' };

// Texts for exact package versions that ship no licence file
// (docs/specs/002-project-scope/third-party-licences.md "Licence texts"). Keyed
// to the version, so an upgrade fails the build until someone reviews it again.
export type Override = { package: string; version: string; licence?: string; texts: TextRef[] };

// Material a bundler cannot see into: libraries compiled into an emitted
// WebAssembly binary or font, and third-party geometry vendored into our own
// source (docs/specs/002-project-scope/third-party-licences.md "What counts as
// shipped"). Every emitted binary asset must match at least one entry. A source
// trigger is a path from the product's folder, so the monorepo's shared packages
// read `../packages/…`; one ending in `/` is a folder, and any bundled file under it
// triggers (Lucide's glyphs, one module each).
export type EmbeddedWork = {
  id: string;
  name: string;
  version: string;
  licence: string;
  carrier: string;
  homepage: string;
  trigger: { assets: RegExp } | { sources: string[] };
  texts: TextRef[];
};

// A product's licences page as the generator and the checks take it (its @<product>/licences `src/product.ts`):
// its folder and its own tables.
export type LicencesProduct = {
  // The product's folder (the one holding apps/), as a file: URL or a path.
  productRoot: URL | string;
  // Every deployed app, in the order the page lists them.
  apps: readonly LicenceApp[];
  // Apps distributed rather than deployed, which carry their own notices, so the page leaves them out.
  distributed?: readonly string[];
  // Apps another Worker bundles, listed under that Worker instead: each product's apps/mcp is a package the one
  // MCP (liveworkspace/apps/mcp) runs in process, so liveworkspace.app/licences lists its dependencies.
  bundledElsewhere?: readonly string[];
  overrides: readonly Override[];
  embedded: readonly EmbeddedWork[];
};

// fontkit's dfa and its WOFF2 decoder, which ship no licence file (fontkit itself ships its LICENSE): in every
// editor's PDF export and livedesign's Logo Kit, through @liveworkspace/vector-export
// (liveworkspace/docs/specs/013-export/vector-pdf.md). Each product spreads these into its overrides.
export const VECTOR_EXPORT_OVERRIDES: readonly Override[] = [
  {
    package: 'dfa',
    version: '2.0.0',
    texts: [{ label: 'LICENSE (dfa 2.0.0 README)', file: 'dfa-2.0.0-LICENSE.txt' }],
  },
  {
    package: 'brotli',
    version: '2.2.0',
    texts: [
      {
        label: 'LICENSE (brotli.js 2.2.0 readme, dec/ header and Apache 2.0)',
        file: 'brotli-2.2.0-LICENSE.txt',
      },
    ],
  },
];

// Remove Background, in every editor with pictures (liveworkspace/docs/specs/011-workbench/remove-background.md "The
// model"), through @liveworkspace/workbench. Each such product spreads these into its embedded works and overrides.
// ONNX Runtime's WebAssembly matches ORT_WASM; a product that already ships another ONNX Runtime (livediagram's
// photo reader) lists both versions' notices.
export const ORT_WASM = /^ort-wasm[\w.-]*\.wasm$/;

// The module that names the model's file: shipping it ships the model.
const REMOVE_BACKGROUND_MODEL = ['../packages/workbench/src/lib/remove-background/model-files.ts'];

const ONNXRUNTIME_1_31_1 = [
  { label: 'LICENSE', file: 'onnxruntime-1.31.1-LICENSE.txt' },
  { label: 'ThirdPartyNotices.txt', file: 'onnxruntime-1.31.1-ThirdPartyNotices.txt' },
];

export const REMOVE_BACKGROUND_WORKS: readonly EmbeddedWork[] = [
  // The runtime compiled to WebAssembly. ONNX Runtime's notices cover the libraries built into it; the onnxruntime-web
  // package's entry (its JavaScript) carries the same texts through REMOVE_BACKGROUND_OVERRIDES.
  {
    id: 'onnxruntime-1.31.1',
    name: 'ONNX Runtime (WebAssembly)',
    version: '1.31.1',
    licence: 'MIT',
    carrier: 'onnxruntime-web (WebAssembly)',
    homepage: 'https://github.com/microsoft/onnxruntime',
    trigger: { assets: ORT_WASM },
    texts: ONNXRUNTIME_1_31_1,
  },
  // The model: IS-Net general use weights (Apache-2.0), from rembg's ONNX export (MIT), stored with 8-bit weights by
  // packages/workbench/scripts/remove-background-model/build_model.py.
  {
    id: 'isnet-general-use',
    name: 'IS-Net general use (Remove Background model)',
    version: 'b6764e2',
    licence: 'Apache-2.0',
    carrier: 'Remove Background model (ONNX weights)',
    homepage: 'https://github.com/xuebinqin/DIS',
    trigger: { sources: REMOVE_BACKGROUND_MODEL },
    texts: [{ label: 'LICENSE', file: 'dis-b6764e2-LICENSE.txt' }],
  },
  {
    id: 'rembg-isnet-onnx',
    name: 'rembg (IS-Net ONNX export)',
    version: 'df5c92f',
    licence: 'MIT',
    carrier: 'Remove Background model (ONNX weights)',
    homepage: 'https://github.com/danielgatis/rembg',
    trigger: { sources: REMOVE_BACKGROUND_MODEL },
    texts: [{ label: 'LICENSE', file: 'rembg-df5c92f-LICENSE.txt' }],
  },
];

// ONNX Runtime Web publishes no licence file to npm: its repository's licence and notices at the tag.
export const REMOVE_BACKGROUND_OVERRIDES: readonly Override[] = [
  {
    package: 'onnxruntime-web',
    version: '1.31.1',
    texts: [
      { label: 'LICENSE (onnxruntime 1.31.1)', file: 'onnxruntime-1.31.1-LICENSE.txt' },
      {
        label: 'ThirdPartyNotices (onnxruntime 1.31.1)',
        file: 'onnxruntime-1.31.1-ThirdPartyNotices.txt',
      },
    ],
  },
];

// resvg-js 2.6.2, the PNG export's SVG rasteriser, ships no licence file.
export const RESVG_OVERRIDES: readonly Override[] = [
  {
    package: '@resvg/resvg-wasm',
    version: '2.6.2',
    texts: [{ label: 'LICENSE (resvg-js 2.6.2)', file: 'resvg-js-2.6.2-LICENSE.txt' }],
  },
];

// What a picture editor with the PNG and PDF exports and Remove Background ships without a licence file:
// livedocuments, livedesign, livehuddle and liveknowledge (livediagram adds its own AI runtimes).
export const PICTURE_EDITOR_OVERRIDES: readonly Override[] = [
  ...RESVG_OVERRIDES,
  ...VECTOR_EXPORT_OVERRIDES,
  ...REMOVE_BACKGROUND_OVERRIDES,
];

// The works most products ship, each entry in their EMBEDDED_WORKS tables.

// The SVG renderer behind every PNG a Worker or the CLI draws (@liveworkspace/render-png): resvg 0.34 and its
// rasteriser, compiled by resvg-js 2.6.2.
export const RESVG_WORKS: readonly EmbeddedWork[] = [
  {
    id: 'resvg',
    name: 'resvg',
    version: '0.34.0',
    licence: 'MPL-2.0',
    carrier: '@resvg/resvg-wasm (WebAssembly)',
    homepage: 'https://github.com/linebender/resvg',
    trigger: { assets: /(^|-)index_bg\.wasm$/ },
    texts: [{ label: 'LICENSE', file: 'resvg-js-2.6.2-LICENSE.txt' }],
  },
  {
    id: 'tiny-skia',
    name: 'tiny-skia',
    version: '0.10.0',
    licence: 'BSD-3-Clause',
    carrier: '@resvg/resvg-wasm (WebAssembly)',
    homepage: 'https://github.com/linebender/tiny-skia',
    trigger: { assets: /(^|-)index_bg\.wasm$/ },
    texts: [{ label: 'LICENSE', file: 'tiny-skia-0.10.0-LICENSE.txt' }],
  },
];

// The typeface the MCP server and the CLI render PNG previews with (packages/render-png/fonts).
export const INTER_WORK: EmbeddedWork = {
  id: 'inter',
  name: 'Inter',
  version: '3.19',
  licence: 'OFL-1.1',
  carrier: 'the MCP server and the CLI (font)',
  homepage: 'https://github.com/rsms/inter',
  trigger: { assets: /(^|-)Inter-(Regular\.ttf|Bold\.otf)$/ },
  texts: [{ label: 'LICENSE', file: 'inter-3.19-LICENSE.txt' }],
};

// Icon geometry vendored into the monorepo's own source (packages/icons, shared by every product).
export const LUCIDE_WORK: EmbeddedWork = {
  id: 'lucide',
  name: 'Lucide',
  version: '1.52.0',
  licence: 'ISC AND MIT',
  carrier: 'liveworkspace source (icons)',
  homepage: 'https://lucide.dev',
  trigger: { sources: ['../packages/icons/src/lucide/'] },
  texts: [{ label: 'LICENSE', file: 'lucide-1.52.0-LICENSE.txt' }],
};

export const FEATHER_WORK: EmbeddedWork = {
  id: 'feather',
  name: 'Feather',
  version: '4.29.2',
  licence: 'MIT',
  carrier: 'liveworkspace source (icons)',
  homepage: 'https://feathericons.com',
  trigger: {
    sources: [
      '../packages/icons/src/icon-catalog-1.ts',
      '../packages/icons/src/icon-catalog-2.ts',
      '../packages/icons/src/icon-catalog-3.ts',
    ],
  },
  texts: [{ label: 'LICENSE', file: 'feather-4.29.2-LICENSE.txt' }],
};

// PDF.js's decoders for scanned black-and-white pages (JBIG2, PDFium's decoder) and JPEG 2000 pictures (OpenJPEG),
// compiled to WebAssembly and shipped in pdfjs-dist 6.5.438 with PDF.js's own glue: in every app whose Explorer opens
// files (liveworkspace/docs/specs/006-media/file-viewer.md), through @liveworkspace/file-viewer, and in livedocuments'
// PDF import. Each product spreads these into its embedded works.
const PDF_JBIG2_WASM = /^jbig2\.[\w-]+\.wasm$/;
const PDF_OPENJPEG_WASM = /^openjpeg\.[\w-]+\.wasm$/;

/** Both, for the trigger of a product's Emscripten entry: Emscripten compiled them. */
export const PDF_WASM = new RegExp(`${PDF_JBIG2_WASM.source}|${PDF_OPENJPEG_WASM.source}`);

export const PDF_DECODER_WORKS: readonly EmbeddedWork[] = [
  {
    id: 'pdfium-jbig2',
    name: 'PDFium JBIG2 decoder',
    version: 'pdfjs-dist 6.5.438',
    licence: 'BSD-3-Clause',
    carrier: 'pdfjs-dist (WebAssembly)',
    homepage: 'https://pdfium.googlesource.com/pdfium',
    trigger: { assets: PDF_JBIG2_WASM },
    texts: [
      { label: 'LICENSE', package: 'pdfjs-dist', path: 'wasm/LICENSE_JBIG2' },
      { label: 'LICENSE (PDF.js build)', package: 'pdfjs-dist', path: 'wasm/LICENSE_PDFJS_JBIG2' },
    ],
  },
  {
    id: 'openjpeg',
    name: 'OpenJPEG',
    version: 'pdfjs-dist 6.5.438',
    licence: 'BSD-2-Clause',
    carrier: 'pdfjs-dist (WebAssembly)',
    homepage: 'https://www.openjpeg.org',
    trigger: { assets: PDF_OPENJPEG_WASM },
    texts: [
      { label: 'LICENSE', package: 'pdfjs-dist', path: 'wasm/LICENSE_OPENJPEG' },
      {
        label: 'LICENSE (PDF.js build)',
        package: 'pdfjs-dist',
        path: 'wasm/LICENSE_PDFJS_OPENJPEG',
      },
    ],
  },
];

/** Emscripten's runtime in those two, for a product that ships no other module it compiled. */
export const PDF_EMSCRIPTEN_WORK: EmbeddedWork = {
  id: 'emscripten',
  name: 'Emscripten runtime',
  version: '3.x',
  licence: 'MIT OR NCSA',
  carrier: 'WebAssembly modules compiled with Emscripten',
  homepage: 'https://github.com/emscripten-core/emscripten',
  trigger: { assets: PDF_WASM },
  texts: [{ label: 'LICENSE', file: 'emscripten-3.1.28-LICENSE.txt' }],
};
