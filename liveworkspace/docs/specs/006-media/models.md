# Models

Some editor features run a machine learning model in the browser: [Remove
Background](../011-workbench/remove-background.md), in every editor with pictures, runs IS-Net, 47 MB of weights. A
model is data, not code, so it is kept in the media service's bucket and served from there, never committed to the
repository (owner, 2026-12-10): 47 MB in git stays in every clone for good, and each new model would add another copy.
This spec covers where the files live, the route that serves them, how an editor reaches it and how a model gets there.

## Where the files live

In the media service's existing bucket (`liveworkspace-media`, staging's `liveworkspace-media-staging`) under
`models/<file>`, one whole file each (R2 has no 25 MiB limit, so a model is never split). A file's name ends with its
own SHA-256: `isnet-general-use-w8-<sha256>.onnx`. A new model is a new name, never a changed file under an old one,
so the route caches it for a year and an editor's Cache Storage never holds a stale copy.

A **`media-models.json`** manifest lists the models a shared feature needs (Remove Background's is
`packages/workbench/media-models.json`): for each, `file`, `bytes`, `sha256`, and how to rebuild it (`build`, a script
beside the manifest, with the `pip` pins it needs), and under `editors` the editor folders that download them. Those
editors read the same file for the address, size and hash they download and check, so the two never drift.

No new bucket, Worker, binding, route, DNS record or secret: the bucket, the media Worker and its `/api/media*` routes
are the ones every image already uses.

## The route

`GET /api/media/models/<file>` (and `HEAD`) on the media service, with no key, as a tour's video ([tours.md](tours.md#the-route)).
`<file>` must be lowercase words joined by hyphens, then a 64-character hex SHA-256, then `.onnx`; anything else, or a
file the bucket does not hold, is `404`, and only `models/` is ever read. The answer is the file, or the byte range
asked for (`206`, or `416` past the end), with `Content-Type: application/octet-stream`, `Content-Length` (an editor's
progress bar counts against it), `Accept-Ranges: bytes`, its ETag, `X-Content-Type-Options: nosniff` and
`Cache-Control: public, max-age=31536000, immutable`. Other methods are `404`. With `MEDIA_ENABLED` off it is `404`,
and without a bucket `503`, as every media route.

## On the app's own address

Every app's router forwards `/api/media/models/*` to the media service at the same path (over its `WORKSPACE_MEDIA`
binding, or `PREVIEWS_ORIGIN` without one, as previews), cookies dropped. So an editor fetches its model from its own
origin: no CORS, no Content Security Policy entry, and a local stack reaches the media dev Worker (8792) through the
router as it does previews. Nothing else under `/api/media` is forwarded: the media API stays server to server.

## Putting a model there

`liveworkspace/apps/media/scripts/upload-models.mjs <media-models.json> [--staging | --local] [--from <dir>]` puts
each model the manifest lists into the bucket, only when it is missing: a `HEAD` on that environment's route that
answers `200` with the model's size means it is already there. A missing model is taken from `--from <dir>`, else
downloaded from production's or staging's route, else rebuilt by its `build` script (in a virtualenv with its `pip`
pins, installed from wheels only, never compiled); its size and SHA-256 are checked before `wrangler r2 object put`
puts it. Anything that cannot be found or does not match stops the run with an error.

The `pip` pins name every package the build installs, its dependencies' dependencies included, so a new release can
never change what it resolves to, and they must all have wheels for the Python the deploy sets up: **Python 3.12**
(`actions/setup-python` in `deploy-group.yml`), never the runner image's own `python3`, which moves with the image
(Ubuntu 26.04's is 3.14, which `numpy==2.0.2` has no wheel for). Remove Background's set is `onnx==1.19.1`,
`numpy==2.0.2`, `ml_dtypes==0.7.0`, `protobuf==7.37.0` and `typing_extensions==4.16.0`; built with it on 3.12 the
model's bytes match its manifest's SHA-256. Changing a pin or the Python means building again and checking the hash
still matches, or giving the model a new name.

- **Deploys.** A Worker whose folder a manifest's `editors` names runs the script with that manifest as its first
  deploy step, **Upload models**, before its build and `wrangler deploy` (`.github/scripts/deploy-group.mjs`, [docs/ci.md](../../../../docs/ci.md)
  "Deploys"), for staging with `--staging`. It uses the deploy's own `CLOUDFLARE_API_TOKEN`, which needs R2 edit
  rights on the account. When the step fails, that editor does not deploy (the others go on), so an editor is never
  live naming a model its bucket lacks. On most deploys the step is one `HEAD`. The five editors' site jobs run side by
  side, so on the very first deploy of a model each may find it missing and rebuild it; they put the same bytes, so the
  race is harmless, and putting the file by hand first (`--from`) skips it.
- **Local development.** Run once, with the media dev Worker's folder state:
  `node liveworkspace/apps/media/scripts/upload-models.mjs packages/workbench/media-models.json --local`
  puts the file into the local bucket the media dev Worker (and `dev:workspace`) reads. It downloads the published
  file, or builds it when nothing is published yet (Python 3.10 to 3.12 with `venv`; 3.12 as the deploy), or takes it from `--from <dir>`.
- **Tests never need a model**: the route's tests put a few bytes under `models/`, and the editor's tests fake the
  download.

## Licences

Serving the weights from the bucket still redistributes them, so the licences page lists the model with its licence
texts as before, on every app's page that loads it (each product's `002-project-scope/third-party-licences.md`, for
example [livedocuments'](../../../../livedocuments/docs/specs/002-project-scope/third-party-licences.md)).
