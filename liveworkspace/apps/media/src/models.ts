// The apps' in-browser models (liveworkspace/docs/specs/006-media/models.md "The route"): `GET` and `HEAD
// /api/media/models/<file>`, no key, the weights an editor downloads once and keeps (livedocuments' Remove
// Background). A file's name ends with its SHA-256, so a new model is a new name and the answer is cached for a year.
// Each app's router forwards the same path on its own address, so an editor fetches it from its own origin.

import { notFound } from './http';
import { servePublicFile } from './public-file';

/** A model's file name: lowercase words joined by hyphens, then its SHA-256 in hex, then `.onnx`. Never a path. */
export const MODEL_FILE = /^[a-z0-9]+(?:-[a-z0-9]+)*-[0-9a-f]{64}\.onnx$/;

/** Every model lives under `models/` in the bucket, and the route reads nothing outside it. */
export const modelKey = (file: string) => `models/${file}`;

export function handleModel(request: Request, bucket: R2Bucket, file: string): Promise<Response> {
  if (!MODEL_FILE.test(file)) return Promise.resolve(notFound());
  return servePublicFile(request, bucket, modelKey(file), 'application/octet-stream');
}
