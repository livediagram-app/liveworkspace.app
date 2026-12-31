// The pictures' tools as a Cloudflare Worker loads them: the one resvg every Worker draws with
// (@liveworkspace/render-png/worker) and libwebp's decoder, each a compiled module in the bundle. Imported only when a
// picture is to be drawn, so nothing else a tool does waits for them.
// oxlint-disable-next-line typescript/triple-slash-reference -- an ambient wildcard module cannot be imported
/// <reference path="../../render-png/src/worker-modules.d.ts" />
import webpWasm from '@jsquash/webp/codec/dec/webp_dec.wasm';
import { workerPngRenderer } from '@liveworkspace/render-png/worker';
import { shrinkWebp } from './shrink/webp';
import { createPictureTools } from './tools';

export const { contactSheet, drawSvg } = createPictureTools(workerPngRenderer, (bytes, size, to) =>
  shrinkWebp(bytes, size, to, webpWasm),
);
