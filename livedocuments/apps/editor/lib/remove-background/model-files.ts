// Remove Background's model files (docs/specs/009-elements/remove-background.md "The model"): IS-Net general use with
// 8-bit weights, in two parts under the 25 MiB Workers Static Assets limit. The bundler emits each part as one of the
// editor's own static files (hashed and served from this origin), so nothing comes from another site. Rebuilt by
// scripts/remove-background-model/build_model.py, which prints these sizes and hashes.
//
// Only the worker imports this module, so the parts are never in a first load. The licences page lists the model
// through this file (packages/licences/src/embedded-works.ts).

export type ModelPart = { url: string; bytes: number; sha256: string };

export const MODEL_PARTS: readonly ModelPart[] = [
  {
    url: new URL('./model/isnet-general-use-w8.part1.bin', import.meta.url).href,
    bytes: 25_165_824,
    sha256: '4186927574a273bff13313e78ac77d30ef0dc75e85e02db4640e0319513db98f',
  },
  {
    url: new URL('./model/isnet-general-use-w8.part2.bin', import.meta.url).href,
    bytes: 21_370_076,
    sha256: '9188562b8daa7984948f198b1bb8cccf7b133e593fea418b3766d9fa389352ff',
  },
];

/** The whole download, in bytes. */
export const MODEL_BYTES = MODEL_PARTS.reduce((sum, part) => sum + part.bytes, 0);
