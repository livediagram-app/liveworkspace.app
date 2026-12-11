import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BUCKETS,
  MEDIA_DIR,
  MODEL_FILE as SCRIPT_MODEL_FILE,
  parseArgs,
  putArgs,
  readManifest,
  sha256,
  uploadModels,
  type ModelEntry,
} from '../scripts/upload-models.mjs';
import { MODEL_FILE } from './models';

// liveworkspace/docs/specs/006-media/models.md "Putting a model there".

const BYTES = new TextEncoder().encode('weights');
const SHA = sha256(BYTES);
const MODEL: ModelEntry = { file: `tiny-${SHA}.onnx`, bytes: BYTES.length, sha256: SHA };
const manifest = (models: unknown[] = [MODEL]) => JSON.stringify({ models });

const dirs: string[] = [];
const scratch = () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'upload-models-test-'));
  dirs.push(dir);
  return dir;
};
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

// A wrangler that records its calls and the bytes each put was handed.
function recorder() {
  const calls: { cmd: string; args: string[]; bytes?: Uint8Array }[] = [];
  const exec = vi.fn((cmd: string, args: string[]) => {
    const at = args.indexOf('--file');
    calls.push({ cmd, args, ...(at >= 0 && { bytes: readFileSync(args[at + 1]!) }) });
    return 0;
  });
  return { calls, exec };
}

const answer = (status: number, body: Uint8Array | null = null, length?: number) =>
  new Response(status === 200 && body ? (body as Uint8Array<ArrayBuffer>) : null, {
    status,
    headers: length === undefined ? {} : { 'Content-Length': String(length) },
  });

describe('parseArgs', () => {
  it('reads the manifest, the environment and --from', () => {
    expect(parseArgs(['m.json'])).toEqual({
      manifest: 'm.json',
      environment: 'production',
      from: '',
    });
    expect(parseArgs(['m.json', '--staging']).environment).toBe('staging');
    expect(parseArgs(['--local', 'm.json', '--from', '/d'])).toEqual({
      manifest: 'm.json',
      environment: 'local',
      from: '/d',
    });
  });

  it('refuses no manifest, an unknown option and --from with no folder', () => {
    expect(() => parseArgs([])).toThrow(/usage/);
    expect(() => parseArgs(['m.json', '--prod'])).toThrow(/unknown option/);
    expect(() => parseArgs(['m.json', '--from'])).toThrow(/needs a folder/);
  });
});

describe('readManifest', () => {
  it('takes the workbench manifest, whose names the route serves', () => {
    const real = readFileSync(
      path.join(MEDIA_DIR, '../../../packages/workbench/media-models.json'),
      'utf8',
    );
    const models = readManifest(real);
    expect(models.length).toBeGreaterThan(0);
    for (const m of models) expect(MODEL_FILE.test(m.file)).toBe(true);
    expect(SCRIPT_MODEL_FILE.source.replace('([0-9a-f]{64})', '[0-9a-f]{64}')).toBe(
      MODEL_FILE.source,
    );
  });

  it('refuses no models, a name without its hash, a name and hash that differ, and no size', () => {
    expect(() => readManifest('{"models":[]}')).toThrow(/no models/);
    expect(() => readManifest(manifest([{ ...MODEL, file: 'tiny.onnx' }]))).toThrow(/not a model/);
    expect(() => readManifest(manifest([{ ...MODEL, sha256: '0'.repeat(64) }]))).toThrow(/differ/);
    expect(() => readManifest(manifest([{ ...MODEL, bytes: 0 }]))).toThrow(/no size/);
  });
});

describe('putArgs', () => {
  it('puts under models/ in the right bucket, remote or local', () => {
    expect(putArgs(MODEL, 'staging', '/f')).toEqual([
      'r2',
      'object',
      'put',
      `liveworkspace-media-staging/models/${MODEL.file}`,
      '--file',
      '/f',
      '--content-type',
      'application/octet-stream',
      '--remote',
    ]);
    expect(putArgs(MODEL, 'production', '/f')[3]).toBe(`liveworkspace-media/models/${MODEL.file}`);
    expect(putArgs(MODEL, 'local', '/f').at(-1)).toBe('--local');
    expect(BUCKETS.local).toBe('liveworkspace-media');
  });
});

describe('uploadModels', () => {
  const run = (
    args: Partial<Parameters<typeof uploadModels>[0]>,
    deps: Parameters<typeof uploadModels>[1] = {},
  ) =>
    uploadModels(
      { manifest: '/repo/app/media-models.json', environment: 'staging', from: '', ...args },
      { readText: () => manifest(), log: () => {}, ...deps },
    );

  it('skips a model the route already serves at its size', async () => {
    const { calls, exec } = recorder();
    const doFetch = vi.fn(async () => answer(200, null, BYTES.length));
    expect(await run({}, { doFetch, exec })).toBe(0);
    expect(doFetch).toHaveBeenCalledWith(
      `https://staging.liveworkspace.app/api/media/models/${MODEL.file}`,
      { method: 'HEAD' },
    );
    expect(calls).toEqual([]);
  });

  it('downloads a missing model from the other route, checks it and puts it', async () => {
    const { calls, exec } = recorder();
    const doFetch = vi.fn(async (url: string, init: { method?: string }) => {
      if (init.method === 'HEAD') return answer(404);
      return url.startsWith('https://www.') ? answer(200, BYTES) : answer(404);
    });
    expect(await run({}, { doFetch, exec })).toBe(0);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.cmd).toBe(path.join(MEDIA_DIR, 'node_modules', '.bin', 'wrangler'));
    expect(calls[0]!.args[3]).toBe(`liveworkspace-media-staging/models/${MODEL.file}`);
    expect(calls[0]!.bytes).toEqual(Buffer.from(BYTES));
  });

  it('puts again when the route answers another size', async () => {
    const { calls, exec } = recorder();
    const doFetch = vi.fn(async (_url: string, init: { method?: string }) =>
      init.method === 'HEAD' ? answer(200, null, 1) : answer(200, BYTES),
    );
    expect(await run({ environment: 'production' }, { doFetch, exec })).toBe(0);
    expect(calls).toHaveLength(1);
  });

  it('takes --from first, and seeds --local without asking any route', async () => {
    const from = scratch();
    writeFileSync(path.join(from, MODEL.file), BYTES);
    const { calls, exec } = recorder();
    const doFetch = vi.fn(async () => answer(404));
    expect(await run({ environment: 'local', from }, { doFetch, exec })).toBe(0);
    expect(doFetch).not.toHaveBeenCalled();
    expect(calls[0]!.args.at(-1)).toBe('--local');
  });

  it("builds a model no route has, in a virtualenv with the manifest's pip pins", async () => {
    const { calls, exec } = recorder();
    exec.mockImplementation((cmd: string, args: string[]) => {
      calls.push({ cmd, args });
      // The build script writes the file into the folder it is given.
      if (args[0]?.endsWith('build.py')) writeFileSync(path.join(args[1]!, MODEL.file), BYTES);
      return 0;
    });
    const doFetch = vi.fn(async () => answer(404));
    const readText = () => manifest([{ ...MODEL, build: 'build.py', pip: ['onnx==1'] }]);
    expect(await run({}, { doFetch, exec, readText })).toBe(0);
    expect(calls.map((c) => c.args.slice(0, 2).join(' '))).toEqual([
      expect.stringMatching(/^-m venv$/),
      '-m pip',
      expect.stringMatching(/\/repo\/app\/build\.py /),
      'r2 object',
    ]);
    expect(calls[1]!.args).toContain('onnx==1');
    expect(calls[1]!.args).toContain('--only-binary=:all:');
  });

  it('fails when the model is nowhere, or the bytes found are not it', async () => {
    const { exec } = recorder();
    const log = vi.fn();
    expect(await run({}, { doFetch: async () => answer(404), exec, log })).toBe(1);
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/not found/));
    const from = scratch();
    writeFileSync(path.join(from, MODEL.file), new TextEncoder().encode('wrong'));
    expect(await run({ from }, { doFetch: async () => answer(404), exec, log })).toBe(1);
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/do not match/));
  });

  it('fails when a download or a build is wrong or cannot run, and when the put fails', async () => {
    const log = vi.fn();
    const garbled = vi.fn(async (_u: string, init: { method?: string }) =>
      init.method === 'HEAD'
        ? Promise.reject(new TypeError('offline'))
        : answer(200, BYTES.slice(1)),
    );
    expect(await run({}, { doFetch: garbled, exec: () => 0, log })).toBe(1);
    const readText = () => manifest([{ ...MODEL, build: 'build.py' }]);
    // The build runs but writes nothing.
    expect(await run({}, { doFetch: async () => answer(404), exec: () => 0, log, readText })).toBe(
      1,
    );
    // The virtualenv can't be made.
    const pinned = () => manifest([{ ...MODEL, build: 'build.py', pip: ['onnx==1'] }]);
    expect(
      await run({}, { doFetch: async () => answer(404), exec: () => 1, log, readText: pinned }),
    ).toBe(1);
    const from = scratch();
    writeFileSync(path.join(from, MODEL.file), BYTES);
    expect(await run({ from }, { doFetch: async () => answer(404), exec: () => 1, log })).toBe(1);
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/put failed/));
  });
});
