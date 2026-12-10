import type { EmbeddedWork } from '@liveworkspace/licences/tables';
import type { TextRef } from '@liveworkspace/licences/texts';

// The works this product's bundlers cannot see into (docs/specs/002-project-scope/third-party-licences.md
// "What counts as shipped"). Every emitted binary asset must match at least one entry.

const WEBP_WASM = /^webp_(enc|dec)(_simd)?\.[\w-]+\.wasm$/;
// Remove Background's runtime (docs/specs/009-elements/remove-background.md "The model").
const ORT_WASM = /^ort-wasm[\w.-]*\.wasm$/;
// The module that names the model's files: shipping it ships the model.
const REMOVE_BACKGROUND_MODEL = ['apps/editor/lib/remove-background/model-files.ts'];

const text = (file: string): TextRef[] => [{ label: 'LICENSE', file }];

export const EMBEDDED_WORKS: readonly EmbeddedWork[] = [
  // The editor's image encoder: libwebp inside @jsquash/webp, built from libwebp d2e245e (jSquash's
  // codec Makefile).
  {
    id: 'libwebp',
    name: 'libwebp',
    version: 'd2e245e',
    licence: 'BSD-3-Clause',
    carrier: '@jsquash/webp (WebAssembly)',
    homepage: 'https://github.com/webmproject/libwebp',
    trigger: { assets: WEBP_WASM },
    texts: [{ label: 'COPYING', package: '@jsquash/webp', path: 'codec/LICENSE.codec.md' }],
  },
  // Remove Background's runtime compiled to WebAssembly. ONNX Runtime's notices cover the libraries built into it; the
  // onnxruntime-web package's entry (its JavaScript) carries the same texts through OVERRIDES.
  {
    id: 'onnxruntime',
    name: 'ONNX Runtime (WebAssembly)',
    version: '1.31.1',
    licence: 'MIT',
    carrier: 'onnxruntime-web (WebAssembly)',
    homepage: 'https://github.com/microsoft/onnxruntime',
    trigger: { assets: ORT_WASM },
    texts: [
      { label: 'LICENSE', file: 'onnxruntime-1.31.1-LICENSE.txt' },
      { label: 'ThirdPartyNotices.txt', file: 'onnxruntime-1.31.1-ThirdPartyNotices.txt' },
    ],
  },
  // Remove Background's model: IS-Net general use weights (Apache-2.0), from rembg's ONNX export (MIT), stored
  // with 8-bit weights by apps/editor/scripts/remove-background-model/build_model.py.
  {
    id: 'isnet-general-use',
    name: 'IS-Net general use (Remove Background model)',
    version: 'b6764e2',
    licence: 'Apache-2.0',
    carrier: 'Remove Background model (ONNX weights)',
    homepage: 'https://github.com/xuebinqin/DIS',
    trigger: { sources: REMOVE_BACKGROUND_MODEL },
    texts: text('dis-b6764e2-LICENSE.txt'),
  },
  {
    id: 'rembg-isnet-onnx',
    name: 'rembg (IS-Net ONNX export)',
    version: 'df5c92f',
    licence: 'MIT',
    carrier: 'Remove Background model (ONNX weights)',
    homepage: 'https://github.com/danielgatis/rembg',
    trigger: { sources: REMOVE_BACKGROUND_MODEL },
    texts: text('rembg-df5c92f-LICENSE.txt'),
  },
  // The runtime Emscripten compiles into those modules.
  {
    id: 'emscripten',
    name: 'Emscripten runtime',
    version: '3.x',
    licence: 'MIT OR NCSA',
    carrier: 'WebAssembly modules compiled with Emscripten',
    homepage: 'https://github.com/emscripten-core/emscripten',
    trigger: { assets: new RegExp(`${WEBP_WASM.source}|${ORT_WASM.source}`) },
    texts: text('emscripten-3.1.28-LICENSE.txt'),
  },
  // The mcp worker's SVG renderer: resvg 0.34 and its rasteriser, compiled by resvg-js 2.6.2.
  {
    id: 'resvg',
    name: 'resvg',
    version: '0.34.0',
    licence: 'MPL-2.0',
    carrier: '@resvg/resvg-wasm (WebAssembly)',
    homepage: 'https://github.com/linebender/resvg',
    trigger: { assets: /(^|-)index_bg\.wasm$/ },
    texts: text('resvg-js-2.6.2-LICENSE.txt'),
  },
  {
    id: 'tiny-skia',
    name: 'tiny-skia',
    version: '0.10.0',
    licence: 'BSD-3-Clause',
    carrier: '@resvg/resvg-wasm (WebAssembly)',
    homepage: 'https://github.com/linebender/tiny-skia',
    trigger: { assets: /(^|-)index_bg\.wasm$/ },
    texts: text('tiny-skia-0.10.0-LICENSE.txt'),
  },
  // The typeface the MCP server and the CLI render PNG previews with (packages/render-png/fonts).
  {
    id: 'inter',
    name: 'Inter',
    version: '3.19',
    licence: 'OFL-1.1',
    carrier: 'the MCP server and the CLI (font)',
    homepage: 'https://github.com/rsms/inter',
    trigger: { assets: /(^|-)Inter-(Regular\.ttf|Bold\.otf)$/ },
    texts: text('inter-3.19-LICENSE.txt'),
  },
  // Icon geometry vendored into the monorepo's own source (packages/icons, shared by every product).
  {
    id: 'lucide',
    name: 'Lucide',
    version: '1.52.0',
    licence: 'ISC AND MIT',
    carrier: 'liveworkspace source (icons)',
    homepage: 'https://lucide.dev',
    trigger: { sources: ['../packages/icons/src/lucide/'] },
    texts: text('lucide-1.52.0-LICENSE.txt'),
  },
  {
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
    texts: text('feather-4.29.2-LICENSE.txt'),
  },
  // The map element's country outlines and places (docs/specs/009-elements/map.md "Geometry"), generated from
  // Natural Earth 1:110m into the document package's own source.
  {
    id: 'natural-earth',
    name: 'Natural Earth',
    version: '5.1.2',
    licence: 'LicenseRef-Public-Domain',
    carrier: 'livedocuments source (map geometry)',
    homepage: 'https://www.naturalearthdata.com',
    trigger: { sources: ['packages/document/src/map-geometry.generated.ts'] },
    texts: text('natural-earth-5.1.2-LICENSE.txt'),
  },
];
