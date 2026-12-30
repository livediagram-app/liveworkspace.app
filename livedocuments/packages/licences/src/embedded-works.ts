import {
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

const WEBP_WASM = /^webp_(enc|dec)(_simd)?\.[\w-]+\.wasm$/;
// PDF import's image decoders, as pdfjs-dist ships them (docs/specs/020-import-export/pdf-import.md, D83).
const PDF_JBIG2_WASM = /^jbig2\.[\w-]+\.wasm$/;
const PDF_OPENJPEG_WASM = /^openjpeg\.[\w-]+\.wasm$/;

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
  // PDF import's decoders for scanned black-and-white pages (JBIG2, PDFium's decoder) and JPEG 2000 pictures
  // (OpenJPEG), compiled to WebAssembly by PDF.js and shipped in pdfjs-dist 6.5.438, with PDF.js's own glue.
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
  // Remove Background's runtime and model (liveworkspace/docs/specs/011-workbench/remove-background.md).
  ...REMOVE_BACKGROUND_WORKS,
  // The runtime Emscripten compiles into those modules.
  {
    id: 'emscripten',
    name: 'Emscripten runtime',
    version: '3.x',
    licence: 'MIT OR NCSA',
    carrier: 'WebAssembly modules compiled with Emscripten',
    homepage: 'https://github.com/emscripten-core/emscripten',
    trigger: {
      assets: new RegExp(
        [WEBP_WASM, ORT_WASM, PDF_JBIG2_WASM, PDF_OPENJPEG_WASM].map((r) => r.source).join('|'),
      ),
    },
    texts: text('emscripten-3.1.28-LICENSE.txt'),
  },
  ...RESVG_WORKS,
  INTER_WORK,
  LUCIDE_WORK,
  FEATHER_WORK,
  // The map element's country outlines and places (docs/specs/009-elements/map.md "Geometry"), generated from
  // Natural Earth 1:110m into the shared document model.
  {
    id: 'natural-earth',
    name: 'Natural Earth',
    version: '5.1.2',
    licence: 'LicenseRef-Public-Domain',
    carrier: 'livedocuments source (map geometry)',
    homepage: 'https://www.naturalearthdata.com',
    trigger: { sources: ['../packages/document-model/src/map-geometry.generated.ts'] },
    texts: text('natural-earth-5.1.2-LICENSE.txt'),
  },
];
