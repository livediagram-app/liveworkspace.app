// The Worker's routes (liveworkspace/docs/specs/005-drive/drive.md "The service"): who may call what, the 503 when not configured,
// config's cheap answer, the state and consent round trip, Google's push, and the index's and accounts' calls, over
// the test harness's mirror standing in for the Durable Object.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose';
import { DRIVE_SCOPES } from '@liveworkspace/drive';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { channelToken } from './channel-token';
import { DRIVE_PICTURE_RECHECKS_MAX } from './mirror/picture';
import type { Env } from './env';
import { handle } from './dispatch';
import type { MirrorApi, RouteDeps } from './routes';
import { GOOGLE_USER, harness, ORIGIN, PERSON, TOKEN_KEY, type Harness } from './test-support';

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
let pending: Promise<unknown>[];
let objectWakes: number;

/** The harness's mirror as the routes see the object: every call a promise. */
function asObject(): MirrorApi {
  const m = h.mirror;
  const wake = () => objectWakes++;
  return {
    isConnected: async (p) => (wake(), m.isConnected(p)),
    connectGoogle: (p, code, uri) => (wake(), m.connect(p, code, uri)),
    connection: async (p, i) => (wake(), m.connectionSummary(p, i)),
    confirmSwitch: (p) => (wake(), m.confirmSwitch(p)),
    cancelSwitch: (p) => (wake(), m.cancelSwitch(p)),
    disconnect: (p) => (wake(), m.disconnect(p)),
    signal: (p, c) => (wake(), m.signal(p, c)),
    check: (p) => (wake(), m.check(p)),
    marks: async (p) => (wake(), m.marks(p)),
    pickerToken: (p) => (wake(), m.pickerToken(p)),
    adopt: (p, f, i) => (wake(), m.adopt(p, f, i)),
    open: (p, t) => (wake(), m.open(p, t)),
    importFile: (p, t) => (wake(), m.importFile(p, t)),
    connectTeam: (k, a, code, uri, f) => (wake(), m.connectTeam(k, a, code, uri, f)),
    teamTakenBy: async (k, a) => (wake(), m.teamTakenBy(k, a)),
    teamSummary: async (k, v, i) => (wake(), m.teamSummary(k, v, i)),
    renameTeamFolder: (k, a, f) => (wake(), m.renameTeamFolder(k, a, f)),
    disconnectTeam: (k, a) => (wake(), m.disconnectTeam(k, a)),
  };
}

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url === `${ISSUER}/jwks`) return Response.json({ keys: [jwk] });
    throw new Error(`unexpected fetch ${url}`);
  });
  h = harness();
  pending = [];
  objectWakes = 0;
  const object = asObject();
  deps = {
    mirrors: () => object,
    index: h.index,
    now: h.clock.now,
    waitUntil: (p) => pending.push(p),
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
      // Google's notifications still get 200, so it never retries or backs off the address.
      const push = await call('/api/drive/push', { env, method: 'POST' });
      expect(push.status).toBe(200);
    }
  });

  it('answers from the index’s flag, never waking the object, and connected false for a guest', async () => {
    h.index.mirrored.add(PERSON);
    const res = await call('/api/drive/config', { bearer: await token(PERSON) });
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await res.json()).toEqual({
      enabled: true,
      connected: true,
      clientId: 'client',
    });
    const guest = await call('/api/drive/config', {
      bearer: await token('guest_1', { kind: 'guest' }),
    });
    expect(await guest.json()).toMatchObject({ enabled: true, connected: false });
    expect(objectWakes).toBe(0);
  });

  it('asks the object only when the index can’t say', async () => {
    h.index.isMirrored = async () => null;
    await call('/api/drive/config', { bearer: await token(PERSON) });
    expect(objectWakes).toBe(1);
  });
});

describe('who may call', () => {
  it('refuses a guest, a bad token and none with 401', async () => {
    for (const bearer of [await token('guest_1', { kind: 'guest' }), 'nonsense', undefined]) {
      const res = await call('/api/drive/connection', { bearer });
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
    for (const path of ['/api/drive/connection', '/api/drive/marks']) {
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
      body: { returnTo: 'http://localhost:3500/explorer?settings=account:account' },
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
      returnTo: 'http://localhost:3500/explorer?settings=account:account',
    });
  });

  it('answers 404 for an unknown route or method', async () => {
    const bearer = await token(PERSON);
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
      body: { returnTo: 'http://localhost:3200/explorer?x=1' },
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
    expect(h.index.mirrored.has(PERSON)).toBe(true);
    const connection = await call('/api/drive/connection', { bearer });
    expect(await connection.json()).toMatchObject({ connected: true, status: 'ok' });
  });

  // Work Tracker 1973: a person's own Cloud Sync is the same on every tier; only a team's mirror asks for one.
  it('never asks a tier for a person’s own sync', async () => {
    const standing = vi.spyOn(h.index, 'teamStanding');
    const access = vi.spyOn(h.index, 'teamAccess');
    const bearer = await token(PERSON);
    const res = await call('/api/drive/state', {
      method: 'POST',
      bearer,
      body: { returnTo: 'http://localhost:3200/explorer' },
    });
    const { state } = (await res.json()) as { state: string };
    const connect = await call('/api/drive/connect', {
      method: 'POST',
      bearer,
      body: { code: h.google.consent(GOOGLE_USER), state },
    });
    expect(connect.status).toBe(200);
    await h.runDue();
    expect(standing).not.toHaveBeenCalled();
    expect(access).not.toHaveBeenCalled();
    expect(await (await call('/api/drive/connection', { bearer })).json()).toMatchObject({
      connected: true,
      status: 'ok',
    });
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
    const res = await call('/api/drive/state', { method: 'POST', bearer, body: {} });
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
    const connection = await call('/api/drive/connection', { bearer });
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
      body: { returnTo: 'https://evil.test/' },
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
    expect(await self.json()).toMatchObject({ returnTo: `${ORIGIN}/explorer` });
  });

  it('disconnects with DELETE /connection, and 404s an account switch that isn’t pending', async () => {
    const bearer = await token(PERSON);
    await h.connect();
    expect((await call('/api/drive/account-switch', { method: 'POST', bearer })).status).toBe(404);
    expect((await call('/api/drive/connection', { method: 'DELETE', bearer })).status).toBe(204);
    expect(h.index.mirrored.has(PERSON)).toBe(false);
  });

  it('refuses Check now and the Picker for someone not connected', async () => {
    const bearer = await token(PERSON);
    const check = await call('/api/drive/check', { method: 'POST', bearer });
    expect(check.status).toBe(404);
    expect(await check.json()).toEqual({ error: 'not_connected' });
    expect((await call('/api/drive/picker-token', { method: 'POST', bearer })).status).toBe(404);
  });

  it('refuses a malformed open, import or adopt', async () => {
    const bearer = await token(PERSON);
    for (const route of ['open', 'import', 'adopt']) {
      const res = await call(`/api/drive/${route}`, {
        method: 'POST',
        bearer,
        body: { fileId: 42 },
      });
      expect(res.status).toBe(400);
    }
  });
});

describe('Google’s push', () => {
  it('signals the person its token names, ignores sync and strangers, and always answers 200', async () => {
    await h.connect();
    await h.runDue();
    const token = await channelToken(TOKEN_KEY, PERSON);
    const push = (headers: Record<string, string>) =>
      call('/api/drive/push', { method: 'POST', headers });

    expect(
      (await push({ 'X-Goog-Resource-State': 'sync', 'X-Goog-Channel-Token': token })).status,
    ).toBe(200);
    expect(pending).toHaveLength(0);
    expect(
      (await push({ 'X-Goog-Resource-State': 'change', 'X-Goog-Channel-Token': 'user_ada.forged' }))
        .status,
    ).toBe(200);
    expect(pending).toHaveLength(0);
    const before = h.alarm.at;
    expect(
      (await push({ 'X-Goog-Resource-State': 'change', 'X-Goog-Channel-Token': token })).status,
    ).toBe(200);
    await Promise.all(pending);
    expect(h.alarm.at).toBe(h.clock.now() + 30_000);
    expect(h.alarm.at).not.toBe(before);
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
    const body = { personId: PERSON, at: h.clock.now() };
    expect(
      (await call('/app/changes', { method: 'POST', body, bearer: 'accounts-key' })).status,
    ).toBe(401);
    expect(
      (await call('/app/changes', { method: 'POST', body: { personId: 1 }, bearer: 'index-key' }))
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
        body: { personId: PERSON, at: h.clock.now(), ...extra },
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

  it('takes the new key beside the old while a rotation runs, and neither alone once dropped', async () => {
    const path = `/app/people/${PERSON}`;
    const rotating = { ...ENV, DRIVE_KEY_ACCOUNTS_NEXT: 'accounts-key-next' } as unknown as Env;
    for (const bearer of ['accounts-key', 'accounts-key-next'])
      expect((await call(path, { method: 'DELETE', bearer, env: rotating })).status).toBe(404);
    const promoted = { ...ENV, DRIVE_KEY_ACCOUNTS: 'accounts-key-next' } as unknown as Env;
    expect(
      (await call(path, { method: 'DELETE', bearer: 'accounts-key', env: promoted })).status,
    ).toBe(401);
  });

  it('forgets a deleted account with accounts’ key, 404 when it never connected', async () => {
    const path = `/app/people/${PERSON}`;
    expect((await call(path, { method: 'DELETE', bearer: 'index-key' })).status).toBe(401);
    expect((await call(path, { method: 'DELETE', bearer: 'accounts-key' })).status).toBe(404);
    await h.connect();
    expect((await call(path, { method: 'DELETE', bearer: 'accounts-key' })).status).toBe(204);
    expect(h.store.connection()).toBeNull();
    expect(h.google.requests.some((r) => r.path === '/revoke')).toBe(true);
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
      mirrors: () => ({ ...object, disconnect: async () => Promise.reject(outage()) }),
    };

    const res = await call('/app/people/user_secret_7', {
      method: 'DELETE',
      bearer: 'accounts-key',
    });

    expect(res.status).toBe(503);
    expect(error).toHaveBeenCalledWith(
      '[durable-object] unavailable route=Delete.Drive.App.People',
      expect.any(Error),
    );
    for (const [line] of error.mock.calls) expect(String(line)).not.toContain('user_secret_7');
  });
});

// My Work's plan at the routes (drive.md "Pro").
describe('My Work’s plan', () => {
  const post = async (path: string, body?: unknown) =>
    call(path, { method: 'POST', bearer: await token(PERSON), body });
  const connection = async () =>
    (await call('/api/drive/connection', { bearer: await token(PERSON) })).json();

  async function signedState() {
    return ((await (await post('/api/drive/state', {})).json()) as { state: string }).state;
  }

  async function connect(user = GOOGLE_USER) {
    const state = await signedState();
    return post('/api/drive/connect', { code: h.google.consent(user), state });
  }

  it('refuses a connect on Free 403 needs_pro, up front and at connect, and never reaches Google', async () => {
    h.index.included.set(PERSON, false);
    const refused = await post('/api/drive/state', {});
    expect(refused.status).toBe(403);
    expect(await refused.json()).toEqual({ error: 'needs_pro' });
    expect(objectWakes).toBe(0);
    // A state signed on Pro, then a downgrade before the code came back.
    h.index.included.set(PERSON, true);
    const state = await signedState();
    h.index.included.set(PERSON, false);
    const googleBefore = h.google.requests.length;
    const res = await post('/api/drive/connect', { code: h.google.consent(GOOGLE_USER), state });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'needs_pro' });
    expect(h.google.requests.length).toBe(googleBefore);
    expect(h.store.connection()).toBeNull();
    expect(await connection()).toEqual({ connected: false, included: false });
  });

  it('connects on Pro', async () => {
    h.index.included.set(PERSON, true);
    expect(await (await connect()).json()).toMatchObject({ outcome: 'connected' });
    expect(await connection()).toMatchObject({ connected: true, included: true, reason: null });
  });

  it('answers a connect 503 plan_unavailable while the tier can’t be learnt', async () => {
    const state = await signedState();
    h.index.included.set(PERSON, null);
    for (const res of [
      await post('/api/drive/state', {}),
      await post('/api/drive/connect', { code: h.google.consent(GOOGLE_USER), state }),
    ]) {
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ error: 'plan_unavailable' });
    }
    expect(h.store.connection()).toBeNull();
  });

  it('shows a downgraded mirror paused at once, keeps it so on Check now, and resumes on Pro', async () => {
    await connect();
    await h.runDue();
    h.index.included.set(PERSON, false);
    expect(await connection()).toMatchObject({ connected: true, included: false, reason: 'plan' });
    const googleBefore = h.google.requests.length;
    h.clock.advance(60_000);
    expect(await (await post('/api/drive/check')).json()).toMatchObject({
      included: false,
      reason: 'plan',
    });
    await h.runDue();
    expect(h.google.requests.length).toBe(googleBefore);
    const adopt = await post('/api/drive/adopt', { folderId: 'folder_x' });
    expect(adopt.status).toBe(403);
    expect(await adopt.json()).toEqual({ error: 'needs_pro' });
    h.index.included.set(PERSON, true);
    await post('/api/drive/check');
    await h.runDue();
    expect(h.store.connection()!.pausedReason).toBeNull();
    expect(h.google.requests.length).toBeGreaterThan(googleBefore);
  });

  it('refuses to finish a switch of Google account on Free, keeping the account connected', async () => {
    await connect();
    expect(await (await connect('ada-other')).json()).toMatchObject({ outcome: 'switch_pending' });
    h.index.included.set(PERSON, false);
    const account = h.store.connection()!.googleAccount;
    expect((await post('/api/drive/account-switch')).status).toBe(403);
    expect(h.store.connection()!.googleAccount).toBe(account);
  });

  it('is asked of My Work alone: a team on Pro doesn’t carry it, nor My Work a team', async () => {
    h.index.admins.set('team_1', new Set([PERSON]));
    h.index.included.set(PERSON, false);
    const team = { teamId: 'team_1', folderName: 'Acme' };
    expect((await post('/api/drive/state', team)).status).toBe(200);
    h.index.included.set(PERSON, true);
    h.index.included.set('team_1', false);
    const refused = await post('/api/drive/state', team);
    expect(await refused.json()).toEqual({ error: 'team_needs_pro' });
  });
});

// A team's mirror through the routes (drive.md "A team's mirror", "The service's routes for a team"): who runs the team
// is accounts' answer now, never the token; one connection per team, refused before the second admin leaves.
describe('a team’s routes', () => {
  const TEAM = 'team_1';
  const ADMIN = 'user_admin';
  const OTHER_ADMIN = 'user_admin2';
  const MEMBER = 'user_member';
  // The organisation's admin, acting as one of the team's admins: accounts counts them as running it.
  const ORG_ADMIN = 'user_owner';

  beforeEach(() => {
    h.index.admins.set(TEAM, new Set([ADMIN, OTHER_ADMIN, ORG_ADMIN]));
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
      expect(h.index.teamAudit).toEqual([
        { teamId: TEAM, change: 'connected', actorId: person, folderName: 'Acme' },
      ]);
      // A person's own flag is never set by a team's connect.
      expect(h.index.mirrored.size).toBe(0);
    }
  });

  it('mirrors nobody’s My Work as a team’s, whoever runs it', async () => {
    const bearer = await token(MEMBER);
    const shared = 'my_user_ada';
    for (const [path, init] of [
      ['/api/drive/state', { method: 'POST', body: { teamId: shared, folderName: 'Hers' } }],
      [`/api/drive/team-connection?team=${shared}`, { method: 'GET' }],
      ['/api/drive/check', { method: 'POST', body: { teamId: shared } }],
    ] as const) {
      const res = await call(path, { ...init, bearer });
      expect(res.status, path).toBe(400);
    }
  });

  it('refuses a member with 403 at every route, and wakes no object', async () => {
    const bearer = await token(MEMBER);
    const routes: [string, { method: string; body?: unknown }][] = [
      ['/api/drive/state', { method: 'POST', body: { teamId: TEAM, folderName: 'Acme' } }],
      [`/api/drive/team-connection?team=${TEAM}`, { method: 'GET' }],
      ['/api/drive/team-connection', { method: 'PATCH', body: { teamId: TEAM, folderName: 'X' } }],
      [`/api/drive/team-connection?team=${TEAM}`, { method: 'DELETE' }],
      ['/api/drive/check', { method: 'POST', body: { teamId: TEAM } }],
    ];
    for (const [path, init] of routes) {
      const res = await call(path, { ...init, bearer });
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ error: 'not_team_admin' });
    }
    expect(objectWakes).toBe(0);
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
    expect(h.index.teamAudit.filter((x) => x.change === 'connected')).toHaveLength(1);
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
    expect(h.index.teamAudit.at(-1)).toMatchObject({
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
    expect(h.index.teamAudit.at(-1)).toMatchObject({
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

  it('answers a consent with no refresh token, and a code Google refuses, as personal connects do', async () => {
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
