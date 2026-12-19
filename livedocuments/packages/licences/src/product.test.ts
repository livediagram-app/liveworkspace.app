import { describeLicenceTables } from '@liveworkspace/licences/product-checks';

import { LICENCES } from './product.ts';

// This product's licence tables, through @liveworkspace/licences' checks: every app in apps/ is listed, the
// tables name only texts in the shared pool, each override and embedded work is sound, and each app's declared
// dependencies come out of the real install with a licence and its text. The assets are the emitted names (as
// the bundlers write them) the embedded works must cover.
describeLicenceTables(LICENCES, {
  embeddedAssets: [
    // Remove Background's ONNX Runtime (liveworkspace/docs/specs/011-workbench/remove-background.md).
    ['ort-wasm-simd-threaded.0abc.wasm', ['onnxruntime-1.31.1', 'emscripten']],
    // PDF import's image decoders (docs/specs/020-import-export/pdf-import.md, D83).
    ['jbig2.31m8gst1beb1k.wasm', ['pdfium-jbig2', 'emscripten']],
    ['openjpeg.0hlxapo3_pem6.wasm', ['openjpeg', 'emscripten']],
    ['dd4dd8881e2df4e64203b5c0ae65e1648ab55207-index_bg.wasm', ['resvg', 'tiny-skia']],
    ['7237d9cf55f177702066a28a4dde1e4c7e8ab576-Inter-Regular.ttf', ['inter']],
    ['0f3a9c2e5d71b8a4c6e2f0d9b3a7c5e1f8d2b6a4-Inter-Bold.otf', ['inter']],
  ],
});
