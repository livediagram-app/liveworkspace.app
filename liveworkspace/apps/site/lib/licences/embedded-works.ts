import {
  PDF_DECODER_WORKS,
  PDF_EMSCRIPTEN_WORK,
  LUCIDE_WORK,
  RESVG_WORKS,
  type EmbeddedWork,
} from '@liveworkspace/licences/tables';

// The works the bundlers cannot see into, as in every product's table: every emitted binary asset
// must match at least one entry.

const text = (file: string) => [{ label: 'LICENSE', file }];

export const EMBEDDED_WORKS: readonly EmbeddedWork[] = [
  // The media worker's SVG renderer (packages/render-png): resvg 0.34 and its rasteriser, compiled
  // by resvg-js 2.6.2, and the typeface it renders with.
  ...RESVG_WORKS,
  {
    id: 'inter',
    name: 'Inter',
    version: '3.19',
    licence: 'OFL-1.1',
    carrier: 'the media service (font)',
    homepage: 'https://github.com/rsms/inter',
    trigger: { assets: /(^|-)Inter-(Regular\.ttf|Bold\.otf)$/ },
    texts: text('inter-3.19-LICENSE.txt'),
  },
  // The MCP's WebP decoder (packages/agent-pictures): libwebp at the commit @jsquash/webp 1.5.0's Makefile builds,
  // compiled to WebAssembly; the package ships libwebp's licence beside it.
  {
    id: 'libwebp',
    name: 'libwebp',
    version: 'd2e245ea',
    licence: 'BSD-3-Clause',
    carrier: '@jsquash/webp (WebAssembly)',
    homepage: 'https://github.com/webmproject/libwebp',
    trigger: { assets: /(^|[-/])webp_dec\.wasm$/ },
    texts: [{ label: 'LICENSE', package: '@jsquash/webp', path: 'codec/LICENSE.codec.md' }],
  },
  // The site draws the apps' icons from packages/icons, whose Lucide geometry is vendored source.
  LUCIDE_WORK,
  // The Explorer's file viewer's PDF decoders (packages/file-viewer).
  ...PDF_DECODER_WORKS,
  PDF_EMSCRIPTEN_WORK,
];
