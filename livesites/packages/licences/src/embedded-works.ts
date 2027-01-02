import {
  PDF_DECODER_WORKS,
  PDF_WASM,
  FEATHER_WORK,
  INTER_WORK,
  LUCIDE_WORK,
  RESVG_WORKS,
  ORT_WASM,
  REMOVE_BACKGROUND_WORKS,
  type EmbeddedWork,
} from '@liveworkspace/licences/tables';
import type { TextRef } from '@liveworkspace/licences/texts';

// The works this product's bundlers cannot see into (docs/specs/002-project-scope/third-party-licences.md
// "What counts as shipped"). Every emitted binary asset must match at least one entry.

const text = (file: string): TextRef[] => [{ label: 'LICENSE', file }];

export const EMBEDDED_WORKS: readonly EmbeddedWork[] = [
  // Remove Background's runtime and model (liveworkspace/docs/specs/011-workbench/remove-background.md).
  ...REMOVE_BACKGROUND_WORKS,
  // The runtime Emscripten compiles into ONNX Runtime's module.
  {
    id: 'emscripten',
    name: 'Emscripten runtime',
    version: '3.x',
    licence: 'MIT OR NCSA',
    carrier: 'WebAssembly modules compiled with Emscripten',
    homepage: 'https://github.com/emscripten-core/emscripten',
    trigger: { assets: new RegExp(`${ORT_WASM.source}|${PDF_WASM.source}`) },
    texts: text('emscripten-3.1.28-LICENSE.txt'),
  },
  ...RESVG_WORKS,
  // The photo editor's WebP codec: libwebp at the commit @jsquash/webp 1.5.0's Makefile builds,
  // compiled to WebAssembly; the package ships libwebp's licence beside it.
  {
    id: 'libwebp',
    name: 'libwebp',
    version: 'd2e245ea',
    licence: 'BSD-3-Clause',
    carrier: '@jsquash/webp (WebAssembly)',
    homepage: 'https://github.com/webmproject/libwebp',
    trigger: { assets: /(^|[-/])webp_(enc|dec)(_simd)?\.[\w.-]*wasm$/ },
    texts: [{ label: 'LICENSE', package: '@jsquash/webp', path: 'codec/LICENSE.codec.md' }],
  },
  INTER_WORK,
  // The example sites' fonts (packages/example-sites/fonts), which the host carries in its own modules.
  {
    id: 'fraunces-google-fonts',
    name: 'Fraunces',
    version: 'Google Fonts v40',
    licence: 'OFL-1.1',
    carrier: 'the example sites (font)',
    homepage: 'https://github.com/undercasetype/Fraunces',
    trigger: { sources: ['apps/host/src/examples.ts'] },
    texts: text('fraunces-google-fonts-v40-LICENSE.txt'),
  },
  {
    id: 'inter-google-fonts',
    name: 'Inter',
    version: 'Google Fonts v21',
    licence: 'OFL-1.1',
    carrier: 'the example sites (font)',
    homepage: 'https://github.com/rsms/inter',
    trigger: { sources: ['apps/host/src/examples.ts'] },
    texts: text('inter-google-fonts-v21-LICENSE.txt'),
  },
  {
    id: 'archivo-google-fonts',
    name: 'Archivo',
    version: 'Google Fonts v25',
    licence: 'OFL-1.1',
    carrier: 'the example sites (font)',
    homepage: 'https://github.com/Omnibus-Type/Archivo',
    trigger: { sources: ['apps/host/src/examples.ts'] },
    texts: text('archivo-google-fonts-v25-LICENSE.txt'),
  },
  LUCIDE_WORK,
  FEATHER_WORK,
  // The Explorer's file viewer's PDF decoders (packages/file-viewer).
  ...PDF_DECODER_WORKS,
];
