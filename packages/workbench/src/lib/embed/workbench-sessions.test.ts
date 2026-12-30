import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sentJson } from '@liveworkspace/vitest-config/sent-request';
import { createWorkbenchSessions } from './workbench-sessions';

type ItemSession = {
  session: string;
  scope: 'item' | 'workspace';
  itemId: string | null;
  folderId: string | null;
  tabId: string | null;
  origin: string;
  role: string;
  expiresAt: number;
  person: { id: string; name: string; color: string };
};
type Pairing = { id: string; tokenId: string; origin: string; name: string | null };

// The callers' core, as an editor's: the signed-in person's token when there is one.
let token: string | null = null;
const {
  apiEndWorkbenchSession,
  apiListWorkbenchPairings,
  apiRedeemWorkbenchTicket,
  apiUnpairWorkbench,
} = createWorkbenchSessions<ItemSession, Pairing>({
  apiBase: '/api',
  apiFetch: (url, init) => fetch(url, init),
  apiHeaders: async () => ({ Authorization: `Bearer ${token}` }),
  apiDelete: (url) =>
    fetch(url, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }),
  expectOk: async <T>(res: Response) => (await res.json()) as T,
});

// The workbench calls (each product's docs/specs/013-workspace/blueprints/workbench-embeds.md "Routes"): redemption is
// credential-free, the page's own end presents the session, the pairing calls are the person's own.

type Seen = { method: string; url: string; headers: Headers; body: unknown };

const SESSION: ItemSession = {
  session: `lvw_${'a'.repeat(43)}.${'0f'.repeat(32)}`,
  scope: 'item',
  itemId: 'doc-1',
  folderId: null,
  tabId: null,
  origin: 'https://127.0.0.1:5175',
  role: 'edit',
  expiresAt: 1_000,
  person: { id: 'user_1', name: 'Webber', color: '#0ea5e9' },
};

let seen: Seen[];
let answer: () => Promise<Response>;

function reply(status: number, body?: unknown): () => Promise<Response> {
  return () =>
    Promise.resolve(
      new Response(body === undefined ? null : JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
}

beforeEach(() => {
  seen = [];
  answer = reply(200, {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      seen.push({
        method: init?.method ?? 'GET',
        url: String(url),
        headers: new Headers(init?.headers),
        body: init?.body ? sentJson(init) : undefined,
      });
      return answer();
    }),
  );
});

afterEach(() => {
  token = null;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('apiRedeemWorkbenchTicket', () => {
  it('posts the ticket with no credential and answers the session', async () => {
    token = 'person-jwt';
    answer = reply(201, SESSION);

    const outcome = await apiRedeemWorkbenchTicket('t'.repeat(22));

    expect(outcome).toEqual({ kind: 'opened', session: SESSION });
    expect(seen[0]).toMatchObject({ method: 'POST', body: { ticket: 't'.repeat(22) } });
    expect(seen[0]!.url).toMatch(/\/workbench\/sessions$/);
    expect(seen[0]!.headers.get('Authorization')).toBeNull();
    expect(seen[0]!.headers.get('X-Owner-Id')).toBeNull();
  });

  it('reads a refused ticket with its reason', async () => {
    answer = reply(401, { error: 'invalid_ticket', reason: 'used' });

    expect(await apiRedeemWorkbenchTicket('t'.repeat(22))).toEqual({
      kind: 'refused',
      status: 401,
      reason: 'used',
    });
  });

  it('reads a refusal without a known reason as reasonless', async () => {
    answer = reply(401, { error: 'invalid_ticket', reason: 'stolen' });
    expect(await apiRedeemWorkbenchTicket('t'.repeat(22))).toMatchObject({ reason: null });
    answer = () => Promise.resolve(new Response('not json', { status: 401 }));
    expect(await apiRedeemWorkbenchTicket('t'.repeat(22))).toMatchObject({ reason: null });
  });

  it('reads a missing or trashed item as refused', async () => {
    answer = reply(404, { error: 'not_found' });
    expect(await apiRedeemWorkbenchTicket('t'.repeat(22))).toEqual({
      kind: 'refused',
      status: 404,
      reason: null,
    });
    answer = reply(410, { error: 'item_trashed' });
    expect((await apiRedeemWorkbenchTicket('t'.repeat(22))).kind).toBe('refused');
  });

  it('reads a server error as failed', async () => {
    answer = reply(503, { error: 'unavailable' });

    expect(await apiRedeemWorkbenchTicket('t'.repeat(22))).toEqual({ kind: 'failed', status: 503 });
  });

  it('reads a network failure as failed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    answer = () => Promise.reject(new TypeError('offline'));

    expect(await apiRedeemWorkbenchTicket('t'.repeat(22))).toEqual({ kind: 'failed', status: 0 });
  });
});

describe('apiEndWorkbenchSession', () => {
  it('deletes the current session presenting it', async () => {
    answer = reply(204);

    await apiEndWorkbenchSession(SESSION.session);

    expect(seen[0]).toMatchObject({ method: 'DELETE' });
    expect(seen[0]!.url).toMatch(/\/workbench\/sessions\/current$/);
    expect(seen[0]!.headers.get('Authorization')).toBe(`Bearer ${SESSION.session}`);
  });

  it('never throws when the end is refused or unreachable', async () => {
    answer = reply(401, { error: 'invalid_session' });
    await expect(apiEndWorkbenchSession(SESSION.session)).resolves.toBeUndefined();
    answer = () => Promise.reject(new TypeError('offline'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(apiEndWorkbenchSession(SESSION.session)).resolves.toBeUndefined();
  });
});

describe('the pairing calls', () => {
  beforeEach(() => {
    token = 'person-jwt';
  });

  it('lists the pairings and unpairs one', async () => {
    const pairing = {
      id: 'pair-1',
      tokenId: 'tok-1',
      origin: 'https://127.0.0.1:5175',
      name: 'Acme Editor',
      pairedAt: 3,
    };
    answer = reply(200, { pairings: [pairing] });
    expect(await apiListWorkbenchPairings('user_1')).toEqual([pairing]);
    expect(seen[0]!.url).toMatch(/\/workbench\/pairings$/);

    answer = reply(204);
    await apiUnpairWorkbench('user_1', 'pair-1');
    expect(seen[1]).toMatchObject({ method: 'DELETE' });
    expect(seen[1]!.url).toMatch(/\/workbench\/pairings\/pair-1$/);
  });
});
