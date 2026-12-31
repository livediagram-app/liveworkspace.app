// The Worker's routes (liveworkspace/docs/specs/005-drive/drive.md "The service"): who may call what, the 503 when not configured,
// config's cheap answer, the state and consent round trip, the marks across a person's spaces, and the index's and
// accounts' calls, over
// the test harness's mirror standing in for the Durable Object.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose';
import { DRIVE_SCOPES } from '@liveworkspace/drive';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DRIVE_PICTURE_RECHECKS_MAX } from './mirror/picture';
import type { Env } from './env';
import { handle } from './dispatch';
import type { MirrorApi, RouteDeps } from './routes';
import { spaceKey } from './mirror/team';
import {
  FOLDER,
  GOOGLE_USER,
  harness,
  ORIGIN,
  PERSON,
  SPACE,
  TOKEN_KEY,
  type Harness,
} from './test-support';

const ACCOUNTS = 'https://accounts.test';
const ISSUER = `${ACCOUNTS}/api/auth`;
const AUDIENCE = 'https://liveplanner.app/api';

let key: CryptoKey;
let jwk: JWK;

beforeAll(async () => {
  const pair = await generateKeyPair('EdDSA', { crv: 'Ed25519' });
  key = pair.privateKey;
  jwk = { ...(await exportJWK(pair.publicKey)), kid: 'acc1', alg: 'EdDSA' };
});

function token(
  sub: string,
  claims: Record<string, unknown> = {},
  audience = AUDIENCE,
): Promise<string> {
  return new SignJWT(claims)
    .setProtectedHeader({ alg: 'EdDSA', kid: 'acc1' })
    .setIssuer(ISSUER)
    .setAudience(audience)
    .setSubject(sub)
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(key);
}

const ENV = {
  ENVIRONMENT: 'development',
  GOOGLE_CLIENT_ID: 'client',
  GOOGLE_CLIENT_SECRET: 'secret',
  DRIVE_TOKEN_KEY: TOKEN_KEY,
  DRIVE_PUBLIC_URL: ORIGIN,
  ACCOUNTS_URL: ACCOUNTS,
  INDEX_AUDIENCES: AUDIENCE,
  DRIVE_KEY_INDEX: 'index-key',
  DRIVE_KEY_ACCOUNTS: 'accounts-key',
  APP_ORIGIN_LIVEPLANNER: 'http://localhost:3200',
} as unknown as Env;

let h: Harness;
let deps: RouteDeps;
let objectWakes: number;

/** A harness's mirror as the routes see the object: every call a promise. */
function asObject(of: Harness = h): MirrorApi {
  const m = () => {
    objectWakes++;
    return of.mirror;
  };
  return {
    connectGoogle: (k, a, code, uri, f) => m().connect(k, a, code, uri, f),
    takenBy: (k, a) => m().takenBy(k, a),
    summary: (k, v, i) => m().summary(k, v, i),
    memberSummary: (k, v, i) => m().memberSummary(k, v, i),
    rename: (k, a, f) => m().rename(k, a, f),
    pause: (k, a, p) => m().pause(k, a, p),
    disconnect: (k, a) => m().disconnect(k, a),
    leaving: (k, p, reason, a, l) => m().leaving(k, p, reason, a, l),
    signal: (k, c) => m().signal(k, c),
    check: (k) => m().check(k),
    sync: (k, v, runs) => m().sync(k, v, runs),
    open: (k, p, t) => m().open(k, p, t),
    importFile: (k, p, t) => m().importFile(k, p, t),
  };
}

// A Connect for My Work, as its card sends it.
const MINE = { teamId: SPACE, folderName: FOLDER };

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url === `${ISSUER}/jwks`) return Response.json({ keys: [jwk] });
    throw new Error(`unexpected fetch ${url}`);
  });
  h = harness();
  objectWakes = 0;
  const object = asObject();
  deps = {
    mirrors: () => object,
    index: h.index,
    now: h.clock.now,
  };
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function call(
  path: string,
  {
    method = 'GET',
    body,
    bearer,
    env = ENV,
    headers = {},
  }: {
    method?: string;
    body?: unknown;
    bearer?: string;
    env?: Env;
    headers?: Record<string, string>;
  } = {},
) {
  const init: RequestInit = { method, headers: { ...headers } };
  if (bearer) (init.headers as Record<string, string>).Authorization = `Bearer ${bearer}`;
  if (body !== undefined) init.body = JSON.stringify(body);
  return handle(new Request(`${ORIGIN}${path}`, init), env, deps);
}

describe('config', () => {
  it('says not enabled without the client, the secret or a valid key, and refuses every other route', async () => {
    for (const off of [
      { GOOGLE_CLIENT_ID: '' },
      { GOOGLE_CLIENT_SECRET: undefined },
      { DRIVE_TOKEN_KEY: 'short' },
    ]) {
      const env = { ...ENV, ...off } as Env;
      const res = await call('/api/drive/config', { env });
      expect(await res.json()).toEqual({
        enabled: false,
        connected: false,
        clientId: null,
      });
      const marks = await call('/api/drive/marks', { env, bearer: await token(PERSON) });
      expect(marks.status).toBe(503);
      expect(await marks.json()).toEqual({ error: 'drive_not_configured' });
    }
  });

  it('answers from the index’s flags for My Work and the token’s spaces, waking no object, and false for a guest', async () => {
    h.index.flags.set('team_1', true);
    const res = await call('/api/drive/config', {
      bearer: await token(PERSON, { teams: [{ id: 'team_1', name: 'Acme', role: 'member' }] }),
    });
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await res.json()).toEqual({ enabled: true, connected: true, clientId: 'client' });
    // Not in that space, and My Work has none.
    const alone = await call('/api/drive/config', { bearer: await token(PERSON) });
    expect(await alone.json()).toMatchObject({ connected: false });
    h.index.flags.set(SPACE, true);
    const mine = await call('/api/drive/config', { bearer: await token(PERSON) });
    expect(await mine.json()).toMatchObject({ connected: true });
    const guest = await call('/api/drive/config', {
      bearer: await token('guest_1', { kind: 'guest' }),
    });
    expect(await guest.json()).toMatchObject({ enabled: true, connected: false });
    expect(objectWakes).toBe(0);
  });

  it('says connected when the index can’t say, so that the marks are asked', async () => {
    h.index.flagsDown = true;
    const res = await call('/api/drive/config', { bearer: await token(PERSON) });
    expect(await res.json()).toMatchObject({ connected: true });
    expect((await call('/api/drive/marks', { bearer: await token(PERSON) })).status).toBe(503);
  });
});

describe('who may call', () => {
  it('refuses a guest, a bad token and none with 401', async () => {
    for (const bearer of [await token('guest_1', { kind: 'guest' }), 'nonsense', undefined]) {
      const res = await call('/api/drive/marks', { bearer });
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: 'unauthorised' });
    }
    expect(objectWakes).toBe(0);
  });

  // livehuddle is mirrored like any app: its signed-in people connect from its own address, and
  // its guests (whatever a share link let them do in a Space) are refused before the object wakes.
  it("lets in a livehuddle account and keeps its return page, and refuses livehuddle's guests", async () => {
    const huddle = 'https://livehuddle.app/api';
    const env = { ...ENV, INDEX_AUDIENCES: `${AUDIENCE},${huddle}` } as Env;
    const guest = await token('guest_1', { kind: 'guest' }, huddle);
    for (const path of [`/api/drive/team-connection?team=${SPACE}`, '/api/drive/marks']) {
      expect((await call(path, { bearer: guest, env })).status).toBe(401);
    }
    expect(
      (await call('/api/drive/state', { method: 'POST', bearer: guest, env, body: {} })).status,
    ).toBe(401);
    expect(objectWakes).toBe(0);

    const bearer = await token(PERSON, {}, huddle);
    const res = await call('/api/drive/state', {
      method: 'POST',
      bearer,
      env,
      body: { ...MINE, returnTo: 'http://localhost:3500/explorer?tab=people' },
    });
    const { state } = (await res.json()) as { state: string };
    const connect = await call('/api/drive/connect', {
      method: 'POST',
      bearer,
      env,
      body: { code: h.google.consent(GOOGLE_USER), state },
    });
    expect(await connect.json()).toEqual({
      outcome: 'connected',
      returnTo: 'http://localhost:3500/explorer?tab=people',
    });
  });

  it('answers 404 for an unknown route or method, the individual sync’s own among them', async () => {
    const bearer = await token(PERSON);
    for (const gone of ['connection', 'account-switch', 'picker-token', 'adopt', 'push'])
      for (const method of ['GET', 'POST', 'DELETE'])
        expect((await call(`/api/drive/${gone}`, { method, bearer })).status, gone).toBe(404);
    expect((await call('/api/drive/nope', { bearer })).status).toBe(404);
    expect((await call('/api/drive/marks', { method: 'DELETE', bearer })).status).toBe(404);
    expect((await call('/api/drive/marks/x', { bearer })).status).toBe(404);
    expect((await call('/elsewhere', { bearer })).status).toBe(404);
  });
});

describe('connecting through the routes', () => {
  it('signs a state, keeps returnTo to this environment’s pages, and connects with the code', async () => {
    const bearer = await token(PERSON);
    const res = await call('/api/drive/state', {
      method: 'POST',
      bearer,
      body: { ...MINE, returnTo: 'http://localhost:3200/explorer?x=1' },
    });
    const answer = (await res.json()) as { state: string; authUrl: string; redirectUri: string };
    expect(answer.redirectUri).toBe(`${ORIGIN}/drive/connected`);
    const auth = new URL(answer.authUrl);
    expect(auth.origin + auth.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(auth.searchParams.get('access_type')).toBe('offline');
    expect(auth.searchParams.get('prompt')).toBe('consent');
    expect(auth.searchParams.get('state')).toBe(answer.state);

    const connect = await call('/api/drive/connect', {
      method: 'POST',
      bearer,
      body: { code: h.google.consent(GOOGLE_USER), state: answer.state },
    });
    expect(await connect.json()).toEqual({
      outcome: 'connected',
      returnTo: 'http://localhost:3200/explorer?x=1',
    });
    expect(h.index.flags.get(SPACE)).toBe(true);
    const connection = await call(`/api/drive/team-connection?team=${SPACE}`, { bearer });
    expect(await connection.json()).toMatchObject({ connected: true, status: 'ok' });
  });

  it('connects no one without naming a space', async () => {
    const bearer = await token(PERSON);
    const state = await call('/api/drive/state', { method: 'POST', bearer, body: {} });
    expect(state.status).toBe(400);
    expect(objectWakes).toBe(0);
  });

  // Work Tracker 1776: Drive connects any Google account, whatever its email address, and that account never becomes
  // a way to sign in (drive.md "Connecting"): the consent asks no sign-in scope, reads no address, and nothing of it
  // reaches the accounts Worker, whose `account` table is the only place a Google sign-in is kept.
  it('connects a Google account of another email address, without making it a sign-in method', async () => {
    const fetched: string[] = [];
    vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
      const url = String(input instanceof Request ? input.url : input);
      fetched.push(url);
      if (url === `${ISSUER}/jwks`) return Response.json({ keys: [jwk] });
      throw new Error(`unexpected fetch ${url}`);
    });
    const bearer = await token(PERSON, { email: 'ada@example.com' });
    const res = await call('/api/drive/state', { method: 'POST', bearer, body: MINE });
    const { state, authUrl } = (await res.json()) as { state: string; authUrl: string };
    const scopes = new URL(authUrl).searchParams.get('scope')!.split(' ');
    expect(scopes).toEqual([...DRIVE_SCOPES]);
    for (const signIn of ['openid', 'email', 'profile']) expect(scopes).not.toContain(signIn);

    const connect = await call('/api/drive/connect', {
      method: 'POST',
      bearer,
      body: { code: h.google.consent('ada.personal@gmail.com'), state },
    });
    expect(await connect.json()).toMatchObject({ outcome: 'connected' });
    const connection = await call(`/api/drive/team-connection?team=${SPACE}`, { bearer });
    expect(await connection.json()).toMatchObject({ connected: true, status: 'ok' });
    // Only the accounts Worker's signing keys were asked for: no account, link or session was touched.
    expect(fetched.every((url) => url === `${ISSUER}/jwks`)).toBe(true);
    // The service has no binding to the accounts database at all.
    const wrangler = readFileSync(
      fileURLToPath(new URL('../wrangler.toml', import.meta.url).href),
      'utf8',
    );
    expect(wrangler).not.toMatch(/d1_databases|AUTH_DB/);
  });

  it('sends returnTo elsewhere back to the Explorer, and refuses a state for someone else', async () => {
    const res = await call('/api/drive/state', {
      method: 'POST',
      bearer: await token(PERSON),
      body: { ...MINE, returnTo: 'https://evil.test/' },
    });
    const { state } = (await res.json()) as { state: string };
    const other = await call('/api/drive/connect', {
      method: 'POST',
      bearer: await token('user_bob'),
      body: { code: 'c', state },
    });
    expect(other.status).toBe(400);
    expect(await other.json()).toEqual({ error: 'invalid_state' });
    const self = await call('/api/drive/connect', {
      method: 'POST',
      bearer: await token(PERSON),
      body: { code: h.google.consent(GOOGLE_USER), state },
    });
    expect(await self.json()).toMatchObject({ returnTo: `${ORIGIN}/explorer/people?at=drive` });
  });

  it('refuses a malformed open or import', async () => {
    const bearer = await token(PERSON);
    for (const route of ['open', 'import']) {
      const res = await call(`/api/drive/${route}`, {
        method: 'POST',
        bearer,
        body: { fileId: 42 },
      });
      expect(res.status).toBe(400);
    }
  });
});

describe('open and import', () => {
  it('answer 502 google_failed, never a 500, when Google, the index or a door fails unexpectedly', async () => {
    await h.connect();
    const object = asObject();
    const boom = async () => {
      throw Object.assign(new Error('upstream'), { name: 'DriveApiError', status: 503 });
    };
    deps = { ...deps, mirrors: () => ({ ...object, open: boom, importFile: boom }) };
    for (const route of ['open', 'import']) {
      const res = await call(`/api/drive/${route}`, {
        method: 'POST',
        bearer: await token(PERSON),
        body: { fileId: 'file_1' },
      });
      expect(res.status).toBe(502);
      expect(await res.json()).toEqual({ error: 'google_failed' });
    }
  });

  it('reads with the person’s own sync alone, asking each space they run in turn, and imports into their My Work', async () => {
    const flow = h.index.addItem({ name: 'Flow' });
    // team_1's sync is Bo's; team_2's is Ada's, in another Google account's Drive.
    const others = { team_1: harness(), team_2: harness() };
    const connect = async (id: 'team_1' | 'team_2', person: string, user: string) => {
      const of = others[id];
      of.index.admins.set(id, new Set([person]));
      const admin = { id: person, name: person };
      const code = of.google.consent(user);
      await of.mirror.connect(spaceKey(id), admin, code, `${ORIGIN}/drive/connected`, 'F');
      h.index.flags.set(id, true);
    };
    await connect('team_1', 'user_bo', GOOGLE_USER);
    await connect('team_2', PERSON, 'ada-work');
    await h.connect();
    await h.runDue();
    const objects: Record<string, MirrorApi> = {
      [SPACE]: asObject(),
      team_1: asObject(others.team_1),
      team_2: asObject(others.team_2),
    };
    deps = { ...deps, mirrors: (space) => objects[space]! };
    const bearer = await token(PERSON, {
      teams: ['team_1', 'team_2'].map((id) => ({ id, name: id, role: 'admin' })),
    });
    const post = async (route: string, fileId: string) =>
      (await call(`/api/drive/${route}`, { method: 'POST', bearer, body: { fileId } })).json();
    expect(await post('open', h.fileOf(flow.id)!.id)).toMatchObject({
      action: 'open',
      itemId: flow.id,
    });
    const copy = h.google.userCopy(h.fileOf(flow.id)!.id, { visibleToApp: true });
    expect(await post('open', copy)).toMatchObject({ action: 'import', reason: 'copy' });
    expect(await post('import', copy)).toMatchObject({ app: 'livediagram' });
    expect(h.doors.imports[0]!.owner).toBe(PERSON);
    // Only in the other account's Drive: the sync that reaches it answers.
    const make = () =>
      others.team_2.google.otherUserFile({
        owner: 'ada-work',
        name: 'Notes.livediagram',
        mimeType: 'application/vnd.livediagram+json',
        content: '{"kind":"livediagram.document"}',
        appProperties: {},
      });
    // Each fake Google counts its own ids: one the first has no file by.
    let theirs = make();
    while (h.google.get(theirs)) theirs = make();
    expect(await post('open', theirs)).toMatchObject({ action: 'import', reason: 'shared' });
    expect(await post('import', theirs)).toMatchObject({ app: 'livediagram' });
    expect(await post('open', 'nowhere')).toEqual({ action: 'allow_access' });
    expect(await post('import', 'nowhere')).toEqual({ error: 'not_found' });
    // Without a sync of their own there is nothing to read it with, whoever else's reaches it.
    h.index.flags.clear();
    h.index.flags.set('team_1', true);
    expect(await post('open', h.fileOf(flow.id)!.id)).toEqual({ action: 'allow_access' });
    expect(await post('import', copy)).toEqual({ error: 'not_connected' });
    h.index.flagsDown = true;
    expect(await post('open', copy)).toEqual({ error: 'team_unavailable' });
    expect(await post('import', copy)).toEqual({ error: 'team_unavailable' });
  });

  it('answers 413 file_too_large for a file bigger than an import takes', async () => {
    await h.connect();
    const object = asObject();
    deps = {
      ...deps,
      mirrors: () => ({
        ...object,
        importFile: async () => ({ refused: 'file_too_large' as const }),
      }),
    };
    const res = await call('/api/drive/import', {
      method: 'POST',
      bearer: await token(PERSON),
      body: { fileId: 'file_1' },
    });
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: 'file_too_large' });
  });
});

describe('the index’s and accounts’ calls', () => {
  it('takes the index’s signal with its key only', async () => {
    await h.connect();
    await h.runDue();
    const body = { teamId: SPACE, at: h.clock.now() };
    expect(
      (await call('/app/changes', { method: 'POST', body, bearer: 'accounts-key' })).status,
    ).toBe(401);
    expect(
      (await call('/app/changes', { method: 'POST', body: { teamId: 1 }, bearer: 'index-key' }))
        .status,
    ).toBe(400);
    expect((await call('/app/changes', { method: 'POST', body, bearer: 'index-key' })).status).toBe(
      204,
    );
    expect(h.alarm.at).toBe(h.clock.now() + 30_000);
    expect(h.store.pictureRechecks()).toEqual([]);
  });

  // Work Tracker 1779: the items a request moved or deleted for good, for the next pass to read on their own.
  it('keeps the items the index’s signal names, ignoring what isn’t an id, and reads whole when it asks', async () => {
    await h.connect();
    await h.runDue();
    const signal = (extra: Record<string, unknown>) =>
      call('/app/changes', {
        method: 'POST',
        body: { teamId: SPACE, at: h.clock.now(), ...extra },
        bearer: 'index-key',
      });
    expect((await signal({ itemIds: ['item1', 7, '../x', 'item2'] })).status).toBe(204);
    expect(h.store.pictureRechecks().map((r) => r.id)).toEqual(['item1', 'item2']);
    expect((await signal({ itemIds: 'item3' })).status).toBe(204);
    expect(h.store.pictureRechecks()).toHaveLength(2);
    // However many it names, the mirror keeps one past what a read takes one by one.
    const many = Array.from({ length: 50 }, (_, i) => `many${i}`);
    expect((await signal({ itemIds: many })).status).toBe(204);
    expect(h.store.pictureRechecks()).toHaveLength(DRIVE_PICTURE_RECHECKS_MAX + 1);
    // `full`: the kept picture is stale, so the next read is whole.
    expect(h.store.pictureState()!.fullAt).toBeGreaterThan(0);
    expect((await signal({ full: true, itemIds: ['item4'] })).status).toBe(204);
    expect(h.store.pictureState()!.fullAt).toBe(0);
    expect(h.alarm.at).toBe(h.clock.now() + 30_000);
  });

  const leaving = (body: unknown, bearer = 'accounts-key', env = ENV, person = PERSON) =>
    call(`/app/people/${person}/leaving`, { method: 'POST', body, bearer, env });
  const LEFT = { spaces: [SPACE], reason: 'left', actorId: 'user_bo' };

  it('takes the new key beside the old while a rotation runs, and neither alone once dropped', async () => {
    const rotating = { ...ENV, DRIVE_KEY_ACCOUNTS_NEXT: 'accounts-key-next' } as unknown as Env;
    for (const bearer of ['accounts-key', 'accounts-key-next'])
      expect((await leaving(LEFT, bearer, rotating)).status).toBe(200);
    const promoted = { ...ENV, DRIVE_KEY_ACCOUNTS: 'accounts-key-next' } as unknown as Env;
    expect((await leaving(LEFT, 'accounts-key', promoted)).status).toBe(401);
    expect((await leaving(LEFT, 'index-key')).status).toBe(401);
  });

  it('stops the syncs a person who is leaving connected, saying which, before it answers', async () => {
    expect(await (await leaving(LEFT)).json()).toEqual({ stopped: [] });
    await h.connect();
    const other = asObject();
    deps = {
      ...deps,
      mirrors: (space) => (space === SPACE ? other : { ...other, leaving: async () => null }),
    };
    const res = await leaving({ ...LEFT, spaces: [SPACE, 'team_1', SPACE], reason: 'closed' });
    expect(await res.json()).toEqual({ stopped: [{ space: SPACE, folderName: FOLDER }] });
    expect(h.store.connection()).toBeNull();
    expect(h.google.requests.some((r) => r.path === '/revoke')).toBe(true);
  });

  it('names what it stopped again when asked for the same leaving again', async () => {
    await h.connect();
    const stopped = { stopped: [{ space: SPACE, folderName: FOLDER }] };
    const asked = { ...LEFT, leaving: 'leaving-1' };
    expect(await (await leaving(asked)).json()).toEqual(stopped);
    expect(await (await leaving(asked)).json()).toEqual(stopped);
    expect(await (await leaving({ ...LEFT, leaving: 'leaving-2' })).json()).toEqual({
      stopped: [],
    });
  });

  it('fails whole when one space’s object can’t be reached, so accounts keeps them and asks again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const object = asObject();
    const down = async () => Promise.reject(Object.assign(new Error('reset'), { retryable: true }));
    deps = {
      ...deps,
      mirrors: (space) => (space === 'team_1' ? { ...object, leaving: down } : object),
    };
    expect((await leaving({ ...LEFT, spaces: [SPACE, 'team_1'] })).status).toBe(503);
  });

  it('refuses a malformed leaving', async () => {
    for (const body of [
      { ...LEFT, spaces: 'team_1' },
      { ...LEFT, spaces: ['a:b'] },
      { ...LEFT, spaces: Array.from({ length: 101 }, (_, i) => `team_${i}`) },
      { ...LEFT, reason: 'bored' },
      { ...LEFT, actorId: 7 },
      { ...LEFT, leaving: 7 },
      { ...LEFT, leaving: 'a b' },
      {},
    ])
      expect((await leaving(body)).status).toBe(400);
    expect((await leaving(LEFT, 'accounts-key', ENV, 'guest_1')).status).toBe(400);
    const off = { ...ENV, GOOGLE_CLIENT_ID: '' } as Env;
    expect((await leaving(LEFT, 'accounts-key', off)).status).toBe(503);
  });
});

// A mirror's Durable Object out of reach (liveworkspace/docs/specs/002-architecture/architecture.md "When a request
// fails"): a retryable 503, never a Google failure.
describe('when the mirror is unavailable', () => {
  const outage = () =>
    Object.assign(new Error('Durable Object reset because its code was updated.'), {
      retryable: true,
    });

  it('answers open 503 storage_unavailable, not 502 google_failed', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    await h.connect();
    const object = asObject();
    deps = { ...deps, mirrors: () => ({ ...object, open: async () => Promise.reject(outage()) }) };

    const res = await call('/api/drive/open', {
      method: 'POST',
      bearer: await token(PERSON),
      body: { fileId: 'file_1' },
    });

    expect(res.status).toBe(503);
    expect(res.headers.get('Retry-After')).toBe('5');
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await res.json()).toEqual({ error: 'storage_unavailable' });
    expect(error).toHaveBeenCalledWith(
      '[durable-object] unavailable route=Post.Drive.Open',
      expect.any(Error),
    );
  });

  it("names an app door under Drive's path, never with the person's id", async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const object = asObject();
    deps = {
      ...deps,
      mirrors: () => ({ ...object, leaving: async () => Promise.reject(outage()) }),
    };

    const res = await call('/app/people/user_secret_7/leaving', {
      method: 'POST',
      bearer: 'accounts-key',
      body: { spaces: [SPACE], reason: 'left', actorId: 'user_secret_7' },
    });

    expect(res.status).toBe(503);
    expect(error).toHaveBeenCalledWith(
      '[durable-object] unavailable route=Post.Drive.App.People.Leaving',
      expect.any(Error),
    );
    for (const [line] of error.mock.calls) expect(String(line)).not.toContain('user_secret_7');
  });
});

// What the Explorer reads across a person's spaces (drive.md "The Explorer shows each item's sync").
describe('the marks', () => {
  it('answers each space with a sync: whose Drive to all in it, and the items’ marks to those who run it', async () => {
    const item = h.index.addItem({ name: 'Flow' });
    await h.connect();
    await h.runDue();
    const team = harness();
    team.index.admins.set('team_1', new Set(['user_bo']));
    const bo = { id: 'user_bo', name: 'Bo Chen' };
    const code = team.google.consent('bo-google');
    await team.mirror.connect(spaceKey('team_1'), bo, code, `${ORIGIN}/drive/connected`, 'Acme');
    h.index.flags.set('team_1', true);
    // Flagged, but disconnected since: left out.
    h.index.flags.set('team_2', true);
    const objects: Record<string, MirrorApi> = {
      [SPACE]: asObject(),
      team_1: asObject(team),
      team_2: asObject(harness()),
    };
    deps = { ...deps, mirrors: (space) => objects[space]! };
    const teams = [
      { id: 'team_1', name: 'Acme', role: 'member' },
      { id: 'team_2', name: 'Two', role: 'admin' },
      { id: 'team_3', name: 'Three', role: 'admin' },
    ];
    const res = await call('/api/drive/marks', { bearer: await token(PERSON, { teams }) });
    const { spaces } = (await res.json()) as { spaces: { space: string; admin: unknown }[] };
    expect(spaces.map((s) => s.space)).toEqual([SPACE, 'team_1']);
    expect(spaces[0]).toMatchObject({
      connectedBy: { name: 'Ada Lovelace', you: true },
      paused: false,
      admin: { status: 'ok', reason: null, marks: [{ id: item.id, state: 'synced' }] },
    });
    expect(spaces[1]).toEqual({
      space: 'team_1',
      connectedBy: { name: 'Bo Chen', you: false },
      paused: false,
      admin: null,
    });
  });

  // The token names who ran a space when it was minted, up to 15 minutes ago.
  describe('for someone the token still calls an admin', () => {
    const TEAM = 'team_1';
    const teams = [
      { id: TEAM, name: 'Acme', role: 'admin' },
      { id: 'team_2', name: 'Unsynced', role: 'admin' },
    ];
    let asked: string[];
    const marks = async () =>
      call('/api/drive/marks', { bearer: await token('user_cy', { teams }) });

    beforeEach(async () => {
      h.index.addItem({ name: 'Secret plan' });
      h.index.admins.set(TEAM, new Set(['user_bo']));
      const bo = { id: 'user_bo', name: 'Bo Chen' };
      const code = h.google.consent('bo-google');
      await h.mirror.connect(spaceKey(TEAM), bo, code, `${ORIGIN}/drive/connected`, 'Acme');
      asked = [];
      const standing = h.index.spaceStanding.bind(h.index);
      h.index.spaceStanding = async (space, person) => {
        asked.push(`${person} ${space}`);
        return standing(space, person);
      };
      objectWakes = 0;
    });

    it('gives the items to one who still is, asking only of spaces with a sync', async () => {
      h.index.admins.get(TEAM)!.add('user_cy');
      const { spaces } = (await (await marks()).json()) as { spaces: { admin: unknown }[] };
      expect(spaces).toHaveLength(1);
      expect(spaces[0]!.admin).not.toBeNull();
      expect(asked).toEqual([`user_cy ${TEAM}`]);
      expect(objectWakes).toBe(1);
    });

    it('gives one made a member what a member reads, and one removed nothing, waking no object', async () => {
      h.index.members.set(TEAM, new Set(['user_cy']));
      const demoted = await (await marks()).text();
      expect(JSON.parse(demoted)).toMatchObject({ spaces: [{ space: TEAM, admin: null }] });
      expect(demoted).not.toContain('Secret plan');
      h.index.members.clear();
      objectWakes = 0;
      expect(await (await marks()).json()).toEqual({ spaces: [] });
      expect(objectWakes).toBe(0);
    });

    it('is team_unavailable while that can’t be learnt, waking no object', async () => {
      h.index.adminsUnknown = true;
      const res = await marks();
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ error: 'team_unavailable' });
      expect(objectWakes).toBe(0);
    });

    // own-space.md "Nobody owns it": whoever a space was made for is asked about once it is a space like any other.
    it('asks about the space made for somebody once it is theirs as any admin’s, and leaves it out when they are not in it', async () => {
      h.index.flags.clear();
      h.index.flags.set('my_user_cy', true);
      const signedIn = async (spaces: Record<string, unknown>[]) =>
        call('/api/drive/marks', { bearer: await token('user_cy', { teams: spaces }) });
      const own = { id: 'my_user_cy', name: 'Cy’s Space', role: 'admin', own: true };
      h.index.admins.set('my_user_cy', new Set(['user_bo']));
      h.index.members.set('my_user_cy', new Set(['user_cy']));
      const demoted = await (await signedIn([own])).text();
      expect(demoted).not.toContain('Secret plan');
      expect(asked).toEqual(['user_cy my_user_cy']);
      // Taken out of it: their own is another, and the one made for them isn't even looked at.
      asked.length = 0;
      objectWakes = 0;
      const elsewhere = { ...own, id: 'space_new' };
      expect(await (await signedIn([elsewhere])).json()).toEqual({ spaces: [] });
      expect(asked).toEqual([]);
      expect(objectWakes).toBe(0);
    });

    it('asks nothing of anyone with no synced space, nor of My Work’s owner', async () => {
      h.index.flags.clear();
      expect(await (await marks()).json()).toEqual({ spaces: [] });
      expect(objectWakes).toBe(0);
      h.index.flags.set('my_user_cy', true);
      await marks();
      expect(asked).toEqual([]);
    });
  });
});

// One space's sync through the routes (drive.md "Who and what", "The service"): who runs the space is accounts' answer now,
// never the token; one connection per space, refused before the second admin leaves.
describe('a space’s routes', () => {
  const TEAM = 'team_1';
  const ADMIN = 'user_admin';
  const OTHER_ADMIN = 'user_admin2';
  const MEMBER = 'user_member';
  // The organisation's admin, acting as one of the team's admins: accounts counts them as running it.
  const ORG_ADMIN = 'user_owner';

  beforeEach(() => {
    h.index.admins.set(TEAM, new Set([ADMIN, OTHER_ADMIN, ORG_ADMIN]));
    h.index.members.set(TEAM, new Set([MEMBER]));
    h.index.names.set(ADMIN, 'Ada Admin');
    h.index.names.set(ORG_ADMIN, 'Olu Owner');
  });

  async function teamState(person: string, extra: Record<string, unknown> = {}) {
    return call('/api/drive/state', {
      method: 'POST',
      bearer: await token(person),
      body: {
        returnTo: 'http://localhost:3200/explorer/team/team_1',
        teamId: TEAM,
        folderName: 'Acme',
        ...extra,
      },
    });
  }

  async function connectTeam(person: string, user = GOOGLE_USER) {
    const { state } = (await (await teamState(person)).json()) as { state: string };
    return call('/api/drive/connect', {
      method: 'POST',
      bearer: await token(person),
      body: { code: h.google.consent(user), state },
    });
  }

  it('connects for an admin and for the organisation’s admin, with their name now and the folder they named', async () => {
    for (const person of [ADMIN, ORG_ADMIN]) {
      h = harness();
      h.index.admins.set(TEAM, new Set([person]));
      h.index.names.set(person, person === ADMIN ? 'Ada Admin' : 'Olu Owner');
      const object = asObject();
      deps = { ...deps, mirrors: () => object, index: h.index, now: h.clock.now };
      const res = await connectTeam(person);
      expect(await res.json()).toEqual({
        outcome: 'connected',
        returnTo: 'http://localhost:3200/explorer/team/team_1',
      });
      expect(h.store.team()).toMatchObject({
        teamId: TEAM,
        connectedBy: person,
        connectedByName: person === ADMIN ? 'Ada Admin' : 'Olu Owner',
        folderName: 'Acme',
      });
      expect(h.index.audit).toEqual([
        { space: TEAM, change: 'connected', actorId: person, folderName: 'Acme' },
      ]);
    }
  });

  it('takes someone’s My Work as any space: its owner and an admin of it alike', async () => {
    const shared = 'my_user_ada';
    h.index.admins.get(shared)!.add(OTHER_ADMIN);
    for (const person of [PERSON, OTHER_ADMIN]) {
      const bearer = await token(person);
      const body = { teamId: shared, folderName: 'Hers' };
      expect((await call('/api/drive/state', { method: 'POST', bearer, body })).status).toBe(200);
    }
  });

  it('refuses a member with 403 at every route but the read, and someone outside at that too; wakes no object', async () => {
    const routes: [string, { method: string; body?: unknown }][] = [
      ['/api/drive/state', { method: 'POST', body: { teamId: TEAM, folderName: 'Acme' } }],
      ['/api/drive/team-connection', { method: 'PATCH', body: { teamId: TEAM, folderName: 'X' } }],
      [`/api/drive/team-connection?team=${TEAM}`, { method: 'DELETE' }],
      ['/api/drive/check', { method: 'POST', body: { teamId: TEAM } }],
      ['/api/drive/pause', { method: 'POST', body: { teamId: TEAM, paused: true } }],
    ];
    const read = [`/api/drive/team-connection?team=${TEAM}`, { method: 'GET' }] as const;
    for (const [person, asked] of [
      [MEMBER, routes],
      ['user_left', [...routes, read]],
    ] as const) {
      const bearer = await token(person);
      for (const [path, init] of asked) {
        const res = await call(path, { ...init, bearer });
        expect(res.status, `${person} ${path}`).toBe(403);
        expect(await res.json()).toEqual({ error: 'not_team_admin' });
      }
    }
    expect(objectWakes).toBe(0);
  });

  it('tells a member that there is one, whose Drive it is and whether it is paused, and nothing more', async () => {
    const read = async () =>
      (
        await call(`/api/drive/team-connection?team=${TEAM}`, { bearer: await token(MEMBER) })
      ).json();
    expect(await read()).toEqual({ view: 'member', connected: false });
    await connectTeam(ADMIN);
    await h.runDue();
    const on = { view: 'member', connected: true, connectedBy: { name: 'Ada Admin', you: false } };
    expect(await read()).toEqual({ ...on, paused: false });
    h.index.included.set(TEAM, false);
    expect(await read()).toEqual({ ...on, paused: true });
  });

  it('pauses and resumes for any admin, and answers the connection', async () => {
    const bearer = await token(OTHER_ADMIN);
    const pause = (paused: unknown, teamId: unknown = TEAM) =>
      call('/api/drive/pause', { method: 'POST', bearer, body: { teamId, paused } });
    expect((await pause(true)).status).toBe(404);
    await connectTeam(ADMIN);
    expect(await (await pause(true)).json()).toMatchObject({ connected: true, reason: 'admin' });
    expect(await (await pause(false)).json()).toMatchObject({ connected: true, reason: null });
    expect((await pause('yes')).status).toBe(400);
    expect((await pause(true, 'a:b')).status).toBe(400);
  });

  it('refuses a guest, an API caller with no account, and no token with 401', async () => {
    for (const bearer of [await token('guest_1', { kind: 'guest' }), 'nonsense', undefined]) {
      for (const path of [`/api/drive/team-connection?team=${TEAM}`]) {
        expect((await call(path, { bearer })).status).toBe(401);
      }
      expect(
        (
          await call('/api/drive/state', {
            method: 'POST',
            bearer,
            body: { teamId: TEAM, folderName: 'Acme' },
          })
        ).status,
      ).toBe(401);
    }
    expect(objectWakes).toBe(0);
  });

  it('answers 503 team_unavailable, changing nothing, when accounts can’t say who runs the team', async () => {
    h.index.adminsUnknown = true;
    const res = await teamState(ADMIN);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'team_unavailable' });
    expect(objectWakes).toBe(0);
  });

  it('checks the admin again at connect: one who stepped down since the state is refused', async () => {
    const { state } = (await (await teamState(ADMIN)).json()) as { state: string };
    h.index.admins.set(TEAM, new Set([OTHER_ADMIN]));
    const res = await call('/api/drive/connect', {
      method: 'POST',
      bearer: await token(ADMIN),
      body: { code: h.google.consent(GOOGLE_USER), state },
    });
    expect(res.status).toBe(403);
    expect(h.store.connection()).toBeNull();
  });

  // Work Tracker 1973 (drive.md "Pro").
  it('refuses a team not on Pro 403 team_needs_pro, up front and at connect, and never reaches Google', async () => {
    h.index.included.set(TEAM, false);
    const refused = await teamState(ADMIN);
    expect(refused.status).toBe(403);
    expect(await refused.json()).toEqual({ error: 'team_needs_pro' });
    expect(objectWakes).toBe(0);
    // A state signed while it had Pro, then a downgrade before the code came back.
    h.index.included.set(TEAM, true);
    const { state } = (await (await teamState(ADMIN)).json()) as { state: string };
    h.index.included.set(TEAM, false);
    const googleBefore = h.google.requests.length;
    const res = await call('/api/drive/connect', {
      method: 'POST',
      bearer: await token(ADMIN),
      body: { code: h.google.consent(GOOGLE_USER), state },
    });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'team_needs_pro' });
    expect(h.google.requests.length).toBe(googleBefore);
    expect(h.store.connection()).toBeNull();
    // While the tier can't be learnt, a connect waits (503), never let through.
    h.index.included.set(TEAM, null);
    const unknown = await teamState(ADMIN);
    expect(unknown.status).toBe(503);
    expect(await unknown.json()).toEqual({ error: 'team_unavailable' });
  });

  it('tells admins whether the team has it, and shows a downgraded mirror paused with its folder kept', async () => {
    h.index.included.set(TEAM, false);
    const bearer = await token(ADMIN);
    expect(
      await (await call(`/api/drive/team-connection?team=${TEAM}`, { bearer })).json(),
    ).toEqual({ connected: false, included: false });
    h.index.included.set(TEAM, true);
    expect((await connectTeam(ADMIN)).status).toBe(200);
    await h.runDue();
    h.index.included.set(TEAM, false);
    // Read from the tier now: paused before any pass has run.
    expect(
      await (await call(`/api/drive/team-connection?team=${TEAM}`, { bearer })).json(),
    ).toMatchObject({ connected: true, included: false, status: 'ok', reason: 'plan' });
    // Renaming the folder writes to Drive, so it waits for the upgrade too.
    const rename = await call('/api/drive/team-connection', {
      method: 'PATCH',
      bearer,
      body: { teamId: TEAM, folderName: 'Renamed' },
    });
    expect(rename.status).toBe(403);
    expect(await rename.json()).toEqual({ error: 'team_needs_pro' });
    expect(h.store.connection()!.rootName).toBe('Acme');
    // Check now on Free: the pass stops at its gate, and Drive is left alone.
    const googleBefore = h.google.requests.length;
    h.clock.advance(60_000);
    const check = await call('/api/drive/check', {
      method: 'POST',
      bearer,
      body: { teamId: TEAM },
    });
    expect(await check.json()).toMatchObject({ connected: true, reason: 'plan' });
    await h.runDue();
    expect(h.google.requests.length).toBe(googleBefore);
    expect(h.store.team()!.pausedReason).toBe('plan');
    // Upgraded again: Check now resumes it at once.
    h.index.included.set(TEAM, true);
    h.clock.advance(60_000);
    await call('/api/drive/check', { method: 'POST', bearer, body: { teamId: TEAM } });
    await h.runDue();
    expect(h.store.team()!.pausedReason).toBeNull();
    expect(
      await (await call(`/api/drive/team-connection?team=${TEAM}`, { bearer })).json(),
    ).toMatchObject({ included: true, reason: null });
  });

  it('refuses a second admin’s Connect up front with 409, and their connect too', async () => {
    expect((await connectTeam(ADMIN)).status).toBe(200);
    const state = await teamState(OTHER_ADMIN);
    expect(state.status).toBe(409);
    expect(await state.json()).toEqual({ error: 'team_already_connected' });
    // The connecting admin may start again (a reconnect).
    expect((await teamState(ADMIN)).status).toBe(200);
  });

  it('lets exactly one of two admins win when both pass the state check at once', async () => {
    const [a, b] = await Promise.all([teamState(ADMIN), teamState(OTHER_ADMIN)]);
    const sa = ((await a.json()) as { state: string }).state;
    const sb = ((await b.json()) as { state: string }).state;
    const [ta, tb] = [await token(ADMIN), await token(OTHER_ADMIN)];
    const [ra, rb] = await Promise.all([
      call('/api/drive/connect', {
        method: 'POST',
        bearer: ta,
        body: { code: h.google.consent(GOOGLE_USER), state: sa },
      }),
      call('/api/drive/connect', {
        method: 'POST',
        bearer: tb,
        body: { code: h.google.consent('other-google'), state: sb },
      }),
    ]);
    expect([ra.status, rb.status].sort()).toEqual([200, 409]);
    expect(h.index.audit.filter((x) => x.change === 'connected')).toHaveLength(1);
  });

  it('answers a bad team id, folder name or state shape with 400', async () => {
    const bearer = await token(ADMIN);
    for (const body of [
      { teamId: 'a:b', folderName: 'Acme' },
      { teamId: TEAM, folderName: '' },
      { teamId: TEAM, folderName: 'x'.repeat(101) },
      { teamId: 7, folderName: 'Acme' },
    ]) {
      expect((await call('/api/drive/state', { method: 'POST', bearer, body })).status).toBe(400);
    }
    expect((await call('/api/drive/team-connection?team=a:b', { bearer })).status).toBe(400);
    expect(
      (
        await call('/api/drive/team-connection', {
          method: 'PATCH',
          bearer,
          body: { teamId: TEAM, folderName: '  ' },
        })
      ).status,
    ).toBe(400);
    expect(
      (await call('/api/drive/check', { method: 'POST', bearer, body: { teamId: 'a:b' } })).status,
    ).toBe(400);
  });

  it('shows another admin who connected it, the folder and the sync; lets them rename and disconnect', async () => {
    await connectTeam(ADMIN);
    await h.runDue();
    const bearer = await token(OTHER_ADMIN);
    const read = await call(`/api/drive/team-connection?team=${TEAM}`, { bearer });
    expect(await read.json()).toMatchObject({
      connected: true,
      status: 'ok',
      reason: null,
      connectedBy: { id: ADMIN, name: 'Ada Admin', you: false },
      rootFolderName: 'Acme',
      syncing: false,
    });
    const renamed = await call('/api/drive/team-connection', {
      method: 'PATCH',
      bearer,
      body: { teamId: TEAM, folderName: ' Acme Drive ' },
    });
    expect(await renamed.json()).toMatchObject({ rootFolderName: 'Acme Drive' });
    expect(h.index.audit.at(-1)).toMatchObject({
      change: 'renamed',
      actorId: OTHER_ADMIN,
      from: 'Acme',
    });
    // Check now for the team.
    h.clock.advance(60_000);
    const check = await call('/api/drive/check', {
      method: 'POST',
      bearer,
      body: { teamId: TEAM },
    });
    expect(await check.json()).toMatchObject({ connected: true });
    const gone = await call(`/api/drive/team-connection?team=${TEAM}`, {
      method: 'DELETE',
      bearer,
    });
    expect(gone.status).toBe(204);
    expect(h.index.audit.at(-1)).toMatchObject({
      change: 'disconnected',
      actorId: OTHER_ADMIN,
    });
    expect(
      await (await call(`/api/drive/team-connection?team=${TEAM}`, { bearer })).json(),
    ).toEqual({
      connected: false,
      included: true,
    });
    // Disconnecting again is still 204.
    expect(
      (await call(`/api/drive/team-connection?team=${TEAM}`, { method: 'DELETE', bearer })).status,
    ).toBe(204);
    // And now the other admin may connect their own.
    expect((await connectTeam(OTHER_ADMIN, 'other-google')).status).toBe(200);
  });

  it('answers a rename before any connection 404, and one Google refuses 502', async () => {
    const bearer = await token(ADMIN);
    const body = { teamId: TEAM, folderName: 'X' };
    const none = await call('/api/drive/team-connection', { method: 'PATCH', bearer, body });
    expect(none.status).toBe(404);
    await connectTeam(ADMIN);
    await h.runDue();
    h.google.fail({ status: 500, times: 10, match: (r) => r.path.includes('/files/') });
    const failed = await call('/api/drive/team-connection', { method: 'PATCH', bearer, body });
    expect(failed.status).toBe(502);
  });

  it('answers a consent with no refresh token, and a code Google refuses, storing nothing', async () => {
    h.google.omitRefreshToken = true;
    expect(await (await connectTeam(ADMIN)).json()).toMatchObject({ outcome: 'no_refresh_token' });
    h.google.omitRefreshToken = false;
    const { state } = (await (await teamState(ADMIN)).json()) as { state: string };
    const bad = await call('/api/drive/connect', {
      method: 'POST',
      bearer: await token(ADMIN),
      body: { code: 'bogus', state },
    });
    expect(bad.status).toBe(502);
  });

  it('refuses Check now for a team that isn’t connected', async () => {
    const res = await call('/api/drive/check', {
      method: 'POST',
      bearer: await token(ADMIN),
      body: { teamId: TEAM },
    });
    expect(res.status).toBe(404);
  });

  it('takes the index’s signal for a team to the team’s object', async () => {
    await connectTeam(ADMIN);
    await h.runDue();
    const body = { teamId: TEAM, at: h.clock.now() };
    expect((await call('/app/changes', { method: 'POST', body, bearer: 'index-key' })).status).toBe(
      204,
    );
    expect(h.alarm.at).toBe(h.clock.now() + 30_000);
    expect(
      (
        await call('/app/changes', {
          method: 'POST',
          body: { teamId: 'a:b' },
          bearer: 'index-key',
        })
      ).status,
    ).toBe(400);
  });
});
