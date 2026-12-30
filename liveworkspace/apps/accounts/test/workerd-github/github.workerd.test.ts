// Continue with GitHub's two reads in workerd, the runtime the accounts Worker runs in (Work Tracker 2063). Node, where
// the other tests run, takes fetch options workerd refuses, so a sign-in that passed there failed for everyone.
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { unstable_dev, type Unstable_DevWorker } from 'wrangler';

const USER = { id: 1001, login: 'ada-l', name: 'Ada King Lovelace', email: null };
const EMAILS = [{ email: 'Ada@Example.com', primary: true, verified: true }];

const at = (file: string) => join(dirname(fileURLToPath(import.meta.url)), file);

let github: Server;
let worker: Unstable_DevWorker;
// The paths asked for, each with the token it carried, and the ones that answer with a redirect.
let asked: { path: string; auth: string | undefined }[] = [];
let moved = new Set<string>();

beforeAll(async () => {
  github = createServer((request, response) => {
    const path = request.url ?? '';
    asked.push({ path, auth: request.headers.authorization });
    if (moved.has(path)) {
      response.writeHead(302, { location: `/elsewhere${path}` }).end();
      return;
    }
    const body = path.endsWith('/user/emails') ? EMAILS : USER;
    response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  });
  await new Promise<void>((resolve) => github.listen(0, '127.0.0.1', resolve));
  worker = await unstable_dev(at('worker.ts'), {
    ip: '127.0.0.1',
    inspect: false,
    logLevel: 'none',
    // Its own, so the accounts Worker's wrangler.toml beside it is not read: the same compatibility date and flags, less
    // the one that keeps fetch off this machine's addresses.
    config: at('wrangler.json'),
    vars: { STUB: `http://127.0.0.1:${(github.address() as AddressInfo).port}` },
    experimental: { disableExperimentalWarning: true, disableDevRegistry: true },
  });
}, 60_000);

afterAll(async () => {
  await worker?.stop();
  await new Promise((resolve) => github.close(resolve));
});

beforeEach(() => {
  asked = [];
  moved = new Set();
});

const who = async () =>
  ((await (await worker.fetch('/')).json()) as { info: { user: Record<string, unknown> } | null })
    .info;

describe('Continue with GitHub in workerd', () => {
  it('reads the profile and the verified primary address', async () => {
    expect((await who())?.user).toMatchObject({
      name: 'Ada King Lovelace',
      email: 'ada@example.com',
      emailVerified: true,
    });
    expect(asked.map((a) => a.path).sort()).toEqual(['/user', '/user/emails']);
    expect(asked.every((a) => a.auth === 'Bearer gh-access')).toBe(true);
  });

  it('never follows a redirect with the token: a moved profile signs nobody in', async () => {
    moved = new Set(['/user', '/user/emails']);
    expect(await who()).toBeNull();
    expect(asked.map((a) => a.path).sort()).toEqual(['/user', '/user/emails']);
  });

  it('takes no address from a redirected email read', async () => {
    moved = new Set(['/user/emails']);
    expect((await who())?.user).toMatchObject({ email: '', emailVerified: false });
    expect(asked.some((a) => a.path.startsWith('/elsewhere'))).toBe(false);
  });
});
