// Remove Background's model (liveworkspace/docs/specs/011-workbench/remove-background.md "The model"): IS-Net general use with 8-bit
// weights, one file in the media service's bucket, never in git (liveworkspace/docs/specs/006-media/models.md). The
// editor's router forwards `/api/media/models/<file>` to the media service, so the worker fetches it from this origin.
// The file, its size and its SHA-256 come from media-models.json, which the deploy also reads to put the file in the
// bucket before the editor goes out; scripts/remove-background-model/build_model.py rebuilds it and prints them.
//
// Only the worker imports this module, so none of it is in a first load. The licences page lists the model through
// packages/licences/src/embedded-works.ts.

import manifest from '../../../media-models.json';

export type ModelPart = { url: string; bytes: number; sha256: string };

/** Where an editor reaches a model's file: on its own origin, which its router forwards to the media service. */
export const MODELS_PATH = '/api/media/models';

const [isnet] = manifest.models;

/** The model, whole: one part, downloaded once and kept in Cache Storage. */
export const MODEL_PARTS: readonly ModelPart[] = [
  { url: `${MODELS_PATH}/${isnet!.file}`, bytes: isnet!.bytes, sha256: isnet!.sha256 },
];

/** The whole download, in bytes. */
export const MODEL_BYTES = MODEL_PARTS.reduce((sum, part) => sum + part.bytes, 0);
