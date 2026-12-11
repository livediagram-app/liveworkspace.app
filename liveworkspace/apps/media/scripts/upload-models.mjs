// Puts the apps' in-browser models into the media bucket (liveworkspace/docs/specs/006-media/models.md "Putting a model
// there"), each only when the bucket does not already hold it. The deploy runs it before an editor that names models
// goes out (.github/scripts/deploy-group.mjs), with the token it deploys with; a developer runs it once with --local to
// seed the media dev Worker's own bucket.
//
//   node liveworkspace/apps/media/scripts/upload-models.mjs <manifest.json>                 # production's bucket
//   node liveworkspace/apps/media/scripts/upload-models.mjs <manifest.json> --staging       # staging's
//   node liveworkspace/apps/media/scripts/upload-models.mjs <manifest.json> --local         # the dev Worker's
//   ... --from <dir>     takes <dir>/<file> rather than downloading or building it
//
// The manifest (a media-models.json, such as packages/workbench/media-models.json) lists
// `{ file, bytes, sha256, build?, pip? }`. A model the bucket lacks
// comes from --from, else from production's or staging's public route (whichever answers with the right bytes), else
// from its `build` script (a Python script run as `python3 <build> <out-dir>`, in a virtualenv with its `pip` pins
// installed from wheels only). The deploy sets up the Python those pins have wheels for (deploy-group.yml). Its SHA-256 is checked before it is put; a mismatch stops the run.
//
// Dependency-free (node builtins): wrangler is media's own (node_modules/.bin/wrangler), run in this folder.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const MEDIA_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** The same rule as the route's (src/models.ts `MODEL_FILE`): words, then the file's SHA-256, then `.onnx`. */
export const MODEL_FILE = /^[a-z0-9]+(?:-[a-z0-9]+)*-([0-9a-f]{64})\.onnx$/;

export const BUCKETS = {
  production: 'liveworkspace-media',
  staging: 'liveworkspace-media-staging',
  local: 'liveworkspace-media',
};

/** Where each environment's media service answers the public route. */
export const ORIGINS = {
  production: 'https://www.liveworkspace.app',
  staging: 'https://staging.liveworkspace.app',
};

export const modelUrl = (origin, file) => `${origin}/api/media/models/${file}`;

/** The command line: the manifest, the environment and an optional folder to take the files from. */
export function parseArgs(argv) {
  let manifest = '';
  let environment = 'production';
  let from = '';
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--staging') environment = 'staging';
    else if (arg === '--local') environment = 'local';
    else if (arg === '--from') from = argv[++i] ?? '';
    else if (arg.startsWith('--')) throw new Error(`unknown option ${arg}`);
    else manifest = arg;
  }
  if (!manifest)
    throw new Error('usage: upload-models.mjs <manifest.json> [--staging|--local] [--from <dir>]');
  if (argv.includes('--from') && !from) throw new Error('--from needs a folder');
  return { manifest, environment, from };
}

/** The manifest's models, each checked: a file name that carries its own SHA-256, and a size. */
export function readManifest(text) {
  const models = JSON.parse(text).models;
  if (!Array.isArray(models) || models.length === 0)
    throw new Error('the manifest lists no models');
  for (const m of models) {
    const named = MODEL_FILE.exec(m.file ?? '');
    if (!named) throw new Error(`not a model file name: ${m.file}`);
    if (named[1] !== m.sha256) throw new Error(`${m.file}: its name and its sha256 differ`);
    if (!Number.isInteger(m.bytes) || m.bytes <= 0) throw new Error(`${m.file}: no size`);
  }
  return models;
}

export const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

const matches = (model, bytes) => bytes.length === model.bytes && sha256(bytes) === model.sha256;

/** Whether `origin`'s route already answers the model with its size: then the bucket holds it. */
export async function isPublished(model, origin, doFetch) {
  try {
    const res = await doFetch(modelUrl(origin, model.file), { method: 'HEAD' });
    return res.ok && Number(res.headers.get('Content-Length')) === model.bytes;
  } catch {
    return false;
  }
}

/** The model's bytes from production's or staging's route, or null when neither has them right. */
export async function download(model, doFetch, log) {
  for (const origin of Object.values(ORIGINS)) {
    try {
      const res = await doFetch(modelUrl(origin, model.file), {});
      if (!res.ok) continue;
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (matches(model, bytes)) {
        log(`downloaded ${model.file} from ${origin}`);
        return bytes;
      }
    } catch {
      // That origin can't be reached; try the next.
    }
  }
  return null;
}

/** Runs the model's build script into a temporary folder and reads the file it wrote, or null without one. */
export function build(model, manifestDir, { exec, log }) {
  if (!model.build) return null;
  const out = mkdtempSync(path.join(tmpdir(), 'media-models-'));
  try {
    let python = 'python3';
    const pip = model.pip ?? [];
    if (pip.length > 0) {
      const venv = path.join(out, 'venv');
      if (exec('python3', ['-m', 'venv', venv]) !== 0) return null;
      python = path.join(venv, 'bin', 'python');
      // Wheels only: a source build would depend on the runner's compilers and could change the bytes.
      const install = ['-m', 'pip', 'install', '--quiet', '--only-binary=:all:', ...pip];
      if (exec(python, install) !== 0) return null;
    }
    log(`building ${model.file} with ${model.build}`);
    if (exec(python, [path.resolve(manifestDir, model.build), out]) !== 0) return null;
    const file = path.join(out, model.file);
    return existsSync(file) ? new Uint8Array(readFileSync(file)) : null;
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}

/** The wrangler call that puts `file` at the model's key in the environment's bucket. */
export function putArgs(model, environment, file) {
  return [
    'r2',
    'object',
    'put',
    `${BUCKETS[environment]}/models/${model.file}`,
    '--file',
    file,
    '--content-type',
    'application/octet-stream',
    environment === 'local' ? '--local' : '--remote',
  ];
}

/**
 * Each model: skipped when the environment's route already serves it (never for --local, whose seed always puts),
 * else found, checked and put. Returns the exit code: 1 when a model could not be found or put.
 */
export async function uploadModels(
  { manifest, environment, from },
  {
    doFetch = fetch,
    exec = spawnExec,
    log = console.log,
    readText = (f) => readFileSync(f, 'utf8'),
  } = {},
) {
  const models = readManifest(readText(manifest));
  const manifestDir = path.dirname(path.resolve(manifest));
  for (const model of models) {
    if (environment !== 'local' && (await isPublished(model, ORIGINS[environment], doFetch))) {
      log(`${model.file}: already in ${BUCKETS[environment]}`);
      continue;
    }
    const local = from && existsSync(path.join(from, model.file));
    let bytes = local ? new Uint8Array(readFileSync(path.join(from, model.file))) : null;
    bytes ??= await download(model, doFetch, log);
    bytes ??= build(model, manifestDir, { exec, log });
    if (!bytes) {
      log(`::error::${model.file}: not found (--from, the public routes or its build)`);
      return 1;
    }
    if (!matches(model, bytes)) {
      log(`::error::${model.file}: the bytes found do not match its size and sha256`);
      return 1;
    }
    const dir = mkdtempSync(path.join(tmpdir(), 'media-models-'));
    try {
      const file = path.join(dir, model.file);
      writeFileSync(file, bytes);
      log(`putting models/${model.file} into ${BUCKETS[environment]} (${environment})`);
      const wrangler = path.join(MEDIA_DIR, 'node_modules', '.bin', 'wrangler');
      if (exec(wrangler, putArgs(model, environment, file), { cwd: MEDIA_DIR }) !== 0) {
        log(`::error::${model.file}: wrangler r2 object put failed`);
        return 1;
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  return 0;
}

/** Runs a command with its output on this one's; its exit status. */
export function spawnExec(cmd, args, { cwd } = {}) {
  const run = spawnSync(cmd, args, { cwd, stdio: 'inherit' });
  if (run.error) console.error(`[upload-models] ${cmd}: ${run.error.message}`);
  return run.error ? 1 : (run.status ?? 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.exitCode = await uploadModels(parseArgs(process.argv.slice(2)));
  } catch (e) {
    console.error(`[upload-models] ${e instanceof Error ? e.message : e}`);
    process.exitCode = 2;
  }
}
