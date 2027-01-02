import {
  PDF_DECODER_WORKS,
  PDF_WASM,
  FEATHER_WORK,
  LUCIDE_WORK,
  RESVG_WORKS,
  ORT_WASM,
  REMOVE_BACKGROUND_WORKS,
  type EmbeddedWork,
} from '@liveworkspace/licences/tables';
import type { TextRef } from '@liveworkspace/licences/texts';

// The works this product's bundlers cannot see into (docs/specs/002-project-scope/third-party-licences.md
// "What counts as shipped"). Every emitted binary asset must match at least one entry.

const WEBP_WASM = /^webp_(enc|dec)(_simd)?\.[\w-]+\.wasm$/;

const text = (file: string): TextRef[] => [{ label: 'LICENSE', file }];

export const EMBEDDED_WORKS: readonly EmbeddedWork[] = [
  // libwebp inside @jsquash/webp, built from libwebp d2e245e (jSquash's codec Makefile).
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
  // Remove Background's runtime and model (liveworkspace/docs/specs/011-workbench/remove-background.md).
  ...REMOVE_BACKGROUND_WORKS,
  // The runtime Emscripten compiles into that module. Its licence
  // text has not changed across the 3.x releases they were built with.
  {
    id: 'emscripten',
    name: 'Emscripten runtime',
    version: '3.x',
    licence: 'MIT OR NCSA',
    carrier: 'WebAssembly modules compiled with Emscripten',
    homepage: 'https://github.com/emscripten-core/emscripten',
    trigger: { assets: new RegExp(`${WEBP_WASM.source}|${ORT_WASM.source}|${PDF_WASM.source}`) },
    texts: text('emscripten-3.1.28-LICENSE.txt'),
  },
  // An SVG renderer a Worker may bundle: resvg 0.34 and its rasteriser, compiled by resvg-js 2.6.2. No livehuddle
  // app bundles it since the MCP server went, so the page lists it only if one does again.
  ...RESVG_WORKS,
  // The typeface PNG previews render with (packages/render-png/fonts), listed only when an app bundles it.
  {
    id: 'inter',
    name: 'Inter',
    version: '3.19',
    licence: 'OFL-1.1',
    carrier: 'PNG previews (font)',
    homepage: 'https://github.com/rsms/inter',
    trigger: { assets: /(^|-)Inter-(Regular\.ttf|Bold\.otf)$/ },
    texts: text('inter-3.19-LICENSE.txt'),
  },
  // The 3D view's characters: Quaternius' modular men and women, combined into one model file per pack
  // (apps/editor/scripts/build-characters.mjs). Public domain; credited all the same.
  {
    id: 'quaternius-modular-characters',
    name: 'Ultimate Modular Men and Women Packs (Quaternius)',
    version: '2022-02',
    licence: 'CC0-1.0',
    carrier: 'the 3D view (character models)',
    homepage: 'https://quaternius.com/packs/ultimatemodularcharacters.html',
    trigger: { assets: /^(men|women)\.[\w-]+\.glb$/ },
    texts: text('quaternius-modular-characters-CC0.txt'),
  },
  LUCIDE_WORK,
  FEATHER_WORK,
  // The Explorer's file viewer's PDF decoders (packages/file-viewer).
  ...PDF_DECODER_WORKS,
];
