// A file fetched with `api` reaches a file or a pipe byte for byte (docs/specs/023-cli/cli.md "Files from `api`"): the
// built command, run as a process against a stand-in host on this machine, through node's own stdout.

import { spawn } from 'node:child_process';
import { closeSync, openSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// A real 1x1 PNG.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
  'base64',
);
const EVERY_BYTE = Buffer.from(Array.from({ length: 256 }, (_, i) => i));
const BIG = Buffer.alloc(4 * 1024 * 1024);
for (let i = 0; i < BIG.length; i++) BIG[i] = (i * 31 + (i >> 11)) & 0xff;
const JSON_BODY = '{"name":"Zoë","tabs":[]}';

const ANSWERS: Record<string, [type: string | null, body: Buffer | string, status?: number]> = {
  '/api/png': ['image/png', PNG],
  '/api/bytes': ['application/octet-stream', EVERY_BYTE],
  '/api/big': ['application/zip', BIG],
  '/api/json': ['application/json', JSON_BODY],
  '/api/svg': ['image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg"/>\n'],
  '/api/untyped-text': [null, 'plain words'],
  '/api/untyped-bytes': [null, EVERY_BYTE],
  '/api/empty': [null, ''],
  '/api/gone': ['image/png', 'no such picture', 404],
};

let server: Server;
let host: string;
let dir: string;

beforeAll(async () => {
  server = createServer((req, res) => {
    const path = req.url!.split('?')[0]!;
    if (path === '/api/capabilities') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ apiBase: `${host}/api`, authEnabled: true }));
      return;
    }
    const [type, body, status = 200] = ANSWERS[path]!;
    res.writeHead(status, type ? { 'Content-Type': type } : {});
    res.end(body);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  host = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  dir = await mkdtemp(join(tmpdir(), 'cli-api-file-'));
  await build({
    entryPoints: [fileURLToPath(new URL('./bin/liveplanner.ts', import.meta.url))],
    outfile: join(dir, 'liveplanner.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    logLevel: 'error',
  });
}, 60_000);

afterAll(async () => {
  server.close();
  server.closeAllConnections();
  await rm(dir, { recursive: true, force: true });
});

// `liveplanner api GET <path>`, its stdout into a file, or into a pipe this end reads at its own pace.
async function get(path: string, into: 'file' | 'pipe' | 'slow-pipe') {
  const out = join(dir, 'out');
  const fd = into === 'file' ? openSync(out, 'w') : null;
  const child = spawn(process.execPath, [join(dir, 'liveplanner.mjs'), 'api', 'GET', path], {
    // Nothing of this machine's own: no config, no credential, no telemetry.
    env: {
      HOME: dir,
      XDG_CONFIG_HOME: dir,
      XDG_CACHE_HOME: dir,
      LIVEPLANNER_HOST: host,
      LIVEWORKSPACE_TOKEN: `lwt_${'a'.repeat(43)}`,
      LIVEWORKSPACE_TELEMETRY: '0',
    },
    stdio: ['ignore', fd ?? 'pipe', 'pipe'],
  });
  const chunks: Buffer[] = [];
  const errors: Buffer[] = [];
  child.stdout?.on('data', (chunk: Buffer) => {
    chunks.push(chunk);
    if (into === 'slow-pipe') {
      child.stdout!.pause();
      setTimeout(() => child.stdout!.resume(), 5);
    }
  });
  child.stderr!.on('data', (chunk: Buffer) => errors.push(chunk));
  const code = await new Promise((resolve) => child.once('close', resolve));
  if (fd !== null) closeSync(fd);
  return {
    code,
    stdout: fd === null ? Buffer.concat(chunks) : await readFile(out),
    stderr: Buffer.concat(errors).toString(),
  };
}

describe('a file from `api`', () => {
  it.each(['file', 'pipe'] as const)(
    'is the original in a %s',
    async (into) => {
      for (const [path, bytes] of [
        ['/png', PNG],
        ['/bytes', EVERY_BYTE],
        ['/untyped-bytes', EVERY_BYTE],
      ] as const) {
        const answer = await get(path, into);
        expect(answer).toMatchObject({ code: 0, stderr: '' });
        expect(answer.stdout.equals(bytes)).toBe(true);
      }
    },
    30_000,
  );

  it('is whole when it is a few MB and the pipe is slow', async () => {
    const answer = await get('/big', 'slow-pipe');
    expect(answer.code).toBe(0);
    expect(answer.stdout.length).toBe(BIG.length);
    expect(answer.stdout.equals(BIG)).toBe(true);
  }, 30_000);

  it('leaves text, JSON, an SVG and an empty answer as they printed', async () => {
    for (const [path, out] of [
      ['/json', `${JSON_BODY}\n`],
      ['/svg', '<svg xmlns="http://www.w3.org/2000/svg"/>\n'],
      ['/untyped-text', 'plain words\n'],
      ['/empty', '\n'],
    ] as const) {
      const answer = await get(path, 'pipe');
      expect(answer.code).toBe(0);
      expect(answer.stdout.equals(Buffer.from(out))).toBe(true);
    }
  }, 30_000);

  it("prints an error answer with a file's type, and exits by its status", async () => {
    const answer = await get('/gone', 'pipe');
    expect(answer.code).toBe(3);
    expect(answer.stdout.toString()).toBe('no such picture\n');
  });
});
