# Models: blueprint

Derived from [models.md](../models.md). The spec decides; this file adds engineering precision. Paths are relative to
the repository root.

| File                                                          | Role                                                                                                                      |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `liveworkspace/apps/media/src/models.ts`                      | `handleModel`: `GET`/`HEAD /api/media/models/<file>`, `MODEL_FILE`, `modelKey`                                            |
| `liveworkspace/apps/media/src/public-file.ts`                 | `servePublicFile`: a public, immutable object whole or by range (tours and models share it)                               |
| `liveworkspace/apps/media/src/index.ts`                       | Routes `/api/media/models` before the app API; the route label word `models`                                              |
| `liveworkspace/apps/media/scripts/upload-models.mjs`          | Puts each model a manifest lists into the bucket when missing (`--staging`, `--local`, `--from <dir>`)                    |
| `liveworkspace/apps/media/scripts/upload-models.d.mts`        | Its types, for its tests                                                                                                  |
| `packages/sites/src/workspace-proxy.ts`                       | `MEDIA_MODELS_PATH`; `previewsTargetFor` passes `/api/media/models/*` through at the same path                            |
| `.github/scripts/deploy-group.mjs`                            | `UPLOAD_MODELS`, `MODEL_MANIFESTS`; `workerSteps` adds **Upload models** first for an editor a manifest's `editors` names |
| `packages/workbench/media-models.json`                        | Remove Background's model: `file`, `bytes`, `sha256`, `build`, `pip`; `editors`, the editors that load it                 |
| `packages/workbench/src/lib/remove-background/model-files.ts` | Reads the manifest: `MODELS_PATH`, `MODEL_PARTS` (the one file on the editor's origin), `MODEL_BYTES`                     |

## Route

- `MODEL_FILE = /^[a-z0-9]+(?:-[a-z0-9]+)*-[0-9a-f]{64}\.onnx$/`; the key is `models/<file>`. A name with a slash or
  dots never matches, so no other prefix is reachable.
- `servePublicFile(request, bucket, key, 'application/octet-stream')`: methods other than `GET` and `HEAD` are `404`;
  the size comes from `bucket.head(key)`, so a range is clamped and a `416` decided before the body is read; ranges
  reuse `parseRange` from `walkthroughs.ts`.
- Headers: `Content-Type`, `Content-Length`, `Accept-Ranges: bytes`, `ETag` (`httpEtag`), `X-Content-Type-Options:
nosniff`, `Cache-Control: public, max-age=31536000, immutable`, and `Content-Range` on a `206`.
- The route label word is `models` (`Get.Media.Models`), never the file name.

## Upload script

- Dependency-free (node builtins). Its pieces are exported for its tests: `parseArgs`, `readManifest` (refuses no
  models, a name that is not `MODEL_FILE`, a name whose hash differs from `sha256`, no size), `isPublished`,
  `download`, `build`, `putArgs`, `uploadModels`.
- Missing means the environment's `HEAD` (`https://www.liveworkspace.app`, `https://staging.liveworkspace.app`) is
  not `200` with `Content-Length` equal to `bytes`. `--local` never asks and always puts.
- Sources in order: `--from <dir>/<file>`, production's then staging's route (`GET`, size and hash checked), then
  `build`: `python3 -m venv`, `pip install <pins>`, `python <build> <tmp>`, reading `<tmp>/<file>`.
- The put: `<media>/node_modules/.bin/wrangler r2 object put <bucket>/models/<file> --file <tmp> --content-type
application/octet-stream --remote|--local`, run in `liveworkspace/apps/media` (its `wrangler.toml` pins the account).
- Exit `1` when a model is nowhere, its bytes do not match, or the put fails; `2` for a bad command line or manifest.

## Deploy step

- `{ name: 'Upload models', cwd: '.', cmd: 'node', args: [UPLOAD_MODELS, '<manifest>', '--staging'?] }`, before `Build`,
  for a Worker whose `dir` is in a manifest's `editors` (`MODEL_MANIFESTS` lists the manifests: today
  `packages/workbench/media-models.json`). It fails the Worker like any step, so the editor does not deploy without its model.
- The media Worker deploys in tier 0, before the editors (tier 1), so the route the step asks is the new one.

## Tests

- `liveworkspace/apps/media/src/models.test.ts`: the whole file with its headers, a range and `416`, `HEAD`, `404` for a
  missing model, a name without its hash, uppercase, another extension, a path, other methods and an object outside
  `models/`, `MEDIA_ENABLED` off and no bucket.
- `liveworkspace/apps/media/src/tours.test.ts`: unchanged, now through `servePublicFile`.
- `liveworkspace/apps/media/src/upload-models.test.ts`: the command line, livedocuments' real manifest against the
  route's `MODEL_FILE`, a bad manifest, `putArgs`, skip when published, download and put, put again on another size,
  `--from` and `--local`, the build in a virtualenv, and each failure.
- `packages/sites/src/previews-proxy.test.ts` and `router-bindings-testing.ts` (every router's tests): the path is
  forwarded over `WORKSPACE_MEDIA` at the same path, the rest of `/api/media` is not.
- `.github/scripts/deploy-group.test.mjs`: the step, its arguments for staging and production, none without a manifest.
- `livedocuments/apps/editor/lib/remove-background/model-download.test.ts`: the shipped model is one file on
  `/api/media/models/`, named by its hash.
