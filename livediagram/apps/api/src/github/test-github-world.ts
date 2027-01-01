// Tests only: the whole of a diagram kept in GitHub in one process (docs/specs/027-repositories/github-diagrams.md).
// The real worker, documents' rooms, installations and people's stores, the real index deciding who may do what, and
// a GitHub in memory (test-fake-github.ts) behind the addresses the App calls. A delivery GitHub makes waits until
// `settle` posts it, signed, through the worker's own door, so a test can lose one, send it twice or out of order.
// Not a `.test.ts` file, so vitest doesn't collect it.
import { generateKeyPairSync } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { holdRoomState } from '@liveworkspace/automations/testing/room-world';
import { nodeDurableState } from '@liveworkspace/index-app/testing';
import {
  DOCUMENT_ENVELOPE_KIND,
  DOCUMENT_SCHEMA_VERSION,
  type Element,
} from '@livediagram/document';
import type { GithubAccountResponse, GithubKeepView } from '@livediagram/api-schema';
import { mirrorFileText, tabHashes, type PulledTab } from '@livediagram/repository-link';
import { vi } from 'vitest';
import worker from '../index';
import { DocumentRoom } from '../document-room/document-room';
import { box } from '../document-room/automations/test-automation-world';
import { accountsServiceFor, type TestAccountsService } from '../test-accounts-service';
import { FakeGithub, type FakeDelivery, type FakeRepository } from '../test-fake-github';
import { indexServiceFor } from '../test-index';
import { testPersonStores } from '../test-person-store';
import type { Env } from '../types';
import { GithubInstallation } from './github-installation';

export const ORIGIN = 'https://livediagram.test';
export const DIR = 'docs/diagrams';
export const ANA = 'user_ana';
export const BEN = 'user_ben';
export const CAT = 'user_cat';

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const APP_KEY = privateKey.export({ type: 'pkcs1', format: 'pem' }).toString();

type RepositoryOptions = {
  name?: string;
  push?: string[];
  read?: string[];
  private?: boolean;
  more?: string;
  files?: Record<string, string>;
};

export type TestTab = { id: string; name: string; elements: Element[] };

type Instance<T> = {
  object: T;
  db: DatabaseSync;
  settled: () => Promise<void>;
  alarmAt: number | null;
};

type Ask = {
  body?: unknown;
  // Share code, as a link visitor sends it.
  code?: string;
  // Extra request headers.
  headers?: Record<string, string>;
};

export async function githubWorld(settings: Partial<Env> = {}) {
  const gh = new FakeGithub();
  const pendingWork: Promise<unknown>[] = [];
  const waiting: FakeDelivery[] = [];
  gh.onDelivery = (d) => void waiting.push(d);

  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    if (url.origin === 'https://api.github.com' || url.origin === 'https://github.com')
      return gh.handle(
        request.method,
        `${url.pathname}${url.search}`,
        request.headers,
        await request.text(),
      );
    return new Response('no such host', { status: 599 });
  });

  const env: Partial<Env> = {
    APP_BASE_URL: ORIGIN,
    GITHUB_APP_ID: gh.app.id,
    GITHUB_APP_SLUG: gh.app.slug,
    GITHUB_APP_PRIVATE_KEY: APP_KEY,
    GITHUB_APP_CLIENT_ID: gh.app.clientId,
    GITHUB_APP_CLIENT_SECRET: gh.app.clientSecret,
    GITHUB_WEBHOOK_SECRET: gh.app.webhookSecret,
    GITHUB_TOKEN_KEY: btoa('\x07'.repeat(32)),
    ...settings,
  };
  const accounts: TestAccountsService = accountsServiceFor(env);
  const index = await indexServiceFor(env);
  env.PERSON_STORE = testPersonStores(env);

  const rooms = new Map<string, Instance<DocumentRoom>>();
  const installations = new Map<string, Instance<GithubInstallation>>();
  function make<T>(name: string, build: (state: DurableObjectState) => T): Instance<T> {
    const { state, db } = nodeDurableState(name);
    const { settled } = holdRoomState(state);
    const made: Instance<T> = { object: undefined as T, db, settled, alarmAt: null };
    const { storage } = state;
    storage.setAlarm = (async (at: number) => {
      made.alarmAt = at;
    }) as typeof storage.setAlarm;
    storage.deleteAlarm = async () => {
      made.alarmAt = null;
    };
    const wipe = storage.deleteAll;
    storage.deleteAll = async () => {
      await wipe();
      db.exec('PRAGMA foreign_keys = OFF');
      const tables = db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
        .all() as { name: string }[];
      for (const t of tables) db.exec(`DROP TABLE IF EXISTS "${t.name}"`);
      db.exec('PRAGMA foreign_keys = ON');
    };
    made.object = build(state as unknown as DurableObjectState);
    return made;
  }
  const namespace = <T>(held: Map<string, Instance<T>>, build: (state: DurableObjectState) => T) =>
    ({
      idFromName: (name: string) => ({
        name,
        toString: () => name,
        equals: (o: { name?: string }) => o?.name === name,
      }),
      get: (id: { name: string }) => {
        let one = held.get(id.name);
        if (!one) held.set(id.name, (one = make(id.name, build)));
        return one.object;
      },
    }) as never;
  env.DOCUMENT_ROOM = namespace(rooms, (state) => new DocumentRoom(state, env as Env));
  if (!('GITHUB_INSTALLATION' in settings))
    env.GITHUB_INSTALLATION = namespace(
      installations,
      (state) => new GithubInstallation(state, env as Env),
    );

  const execution = {
    waitUntil: (p: Promise<unknown>) => void pendingWork.push(p.catch(() => {})),
    passThroughOnException: () => {},
  } as unknown as ExecutionContext;
  const call = (request: Request) => worker.fetch(request, env as Env, execution);

  const teamsOf = (person: string) =>
    (accounts.memberships.get(person) ?? []).map((t) => ({ id: t.id, role: t.role }));

  /** A request as a signed-in person, or nobody. */
  const api = async (person: string | null, method: string, path: string, ask: Ask = {}) => {
    const headers = new Headers(ask.headers);
    if (person)
      headers.set(
        'Authorization',
        `Bearer ${await index.tokenFor(person, { guest: person.startsWith('guest_'), teams: teamsOf(person) })}`,
      );
    if (ask.code) headers.set('X-Share-Code', ask.code);
    if (ask.body !== undefined) headers.set('Content-Type', 'application/json');
    return call(
      new Request(`${ORIGIN}${path}`, {
        method,
        headers,
        ...(ask.body === undefined ? {} : { body: JSON.stringify(ask.body) }),
      }),
    );
  };

  const post = (d: FakeDelivery, over: Record<string, string> = {}) => {
    const { headers, body } = gh.signed(d);
    return call(
      new Request(`${ORIGIN}/api/github/webhook`, {
        method: 'POST',
        headers: { ...headers, ...over },
        body,
      }),
    );
  };

  const w = {
    gh,
    env: env as Env,
    accounts,
    index,
    api,
    call,
    post,
    // Deliveries made and not yet posted.
    waiting,
    room: (id: string) => {
      (env.DOCUMENT_ROOM as DurableObjectNamespace<DocumentRoom>).get(
        env.DOCUMENT_ROOM!.idFromName(id),
      );
      return rooms.get(id)!;
    },
    installation: () => [...installations.values()][0]!,

    person(id: string, name: string, login: string | null = null) {
      accounts.accounts.set(id, { name, email: `${id}@example.test` });
      if (login) gh.addPerson(login);
      return id;
    },

    /** Everything owed: background work, deliveries, and every alarm that is due. */
    async settle(): Promise<void> {
      for (let round = 0; round < 12; round += 1) {
        while (pendingWork.length > 0) await Promise.all(pendingWork.splice(0));
        for (const i of [...rooms.values(), ...installations.values()]) await i.settled();
        const due = waiting.splice(0);
        for (const d of due) await post(d);
        let ran = false;
        for (const i of [...installations.values(), ...rooms.values()])
          if (i.alarmAt !== null && i.alarmAt <= Date.now()) {
            i.alarmAt = null;
            ran = true;
            await i.object.alarm();
          }
        if (!ran && due.length === 0 && pendingWork.length === 0) return;
      }
    },

    /** Time passing, then whatever that makes due; in steps, as alarms ring on their own. */
    async pass(ms: number, step = 6_000): Promise<void> {
      for (let left = ms; left > 0; left -= step) {
        vi.setSystemTime(Date.now() + Math.min(left, step));
        await w.settle();
      }
    },

    async create(
      person: string,
      id: string,
      name = 'Board',
      tabs: TestTab[] = [{ id: `${id}-t1`, name: 'One', elements: [box('a')] }],
      more: Record<string, unknown> = {},
    ): Promise<string> {
      const res = await api(person, 'POST', '/api/documents', {
        body: { id, name, tabs, ...more },
      });
      if (res.status !== 201) throw new Error(`create ${res.status} ${await res.text()}`);
      return id;
    },

    async tabs(id: string): Promise<TestTab[]> {
      const { db } = w.room(id);
      const rows = db
        .prepare(
          `SELECT t.id, t.name, t.data FROM tabs t JOIN document_tabs d ON d.tab_id = t.id
           ORDER BY d.order_index`,
        )
        .all() as { id: string; name: string; data: string }[];
      return rows.map((r) => ({ ...(JSON.parse(r.data) as TestTab), id: r.id, name: r.name }));
    },

    labels: async (id: string): Promise<string[]> =>
      (await w.tabs(id)).flatMap((t: TestTab) =>
        t.elements.map((e) => (e as { label?: string }).label ?? ''),
      ),

    /** The mirror file a sync would write for these tabs. */
    async file(id: string, name: string, tabs: TestTab[]): Promise<string> {
      const pulled: Record<string, PulledTab> = {};
      const written = tabs.map((t, orderIndex) => ({
        ...t,
        documentId: id,
        orderIndex,
        rev: 1,
        updatedAt: 1,
      }));
      for (const t of written) pulled[t.id] = { rev: 1, ...(await tabHashes(t)) };
      return mirrorFileText({
        kind: DOCUMENT_ENVELOPE_KIND,
        schemaVersion: DOCUMENT_SCHEMA_VERSION,
        document: { id, name, presentation: null, tabs: written },
        livediagramSync: { host: ORIGIN, tabs: pulled },
      } as never);
    },

    link: (ids: string[], more = 'in_charge = true', covers = ''): string =>
      `host = "${ORIGIN}"\n\n[covers]\n${covers || `documents = [${ids.map((i) => `"${i}"`).join(', ')}]`}\n\n[mirror]\nlevel = "files"\ndir = "${DIR}"\n${more}\n`,

    path: (id: string): string => `${DIR}/${id}.livediagram.json`,

    /** A repository holding these diagrams' files as they stand, with the App on it. */
    async repository(ids: string[], opts: RepositoryOptions = {}): Promise<FakeRepository> {
      const files: Record<string, string> = {
        'README.md': '# Read me',
        'livediagram.toml': w.link(ids, opts.more),
        ...opts.files,
      };
      for (const id of ids) files[w.path(id)] ??= await w.file(id, 'Board', await w.tabs(id));
      const repo = gh.addRepository(opts.name ?? 'acme/app', files, {
        push: opts.push ?? ['ana'],
        read: opts.read ?? [],
        private: opts.private ?? false,
      });
      gh.install(repo);
      return repo;
    },

    /** A trip to GitHub and back, as the browser makes it; answers the outcome it landed with. */
    async trip(
      person: string,
      login: string,
      door: 'connect' | 'sign-in' = 'connect',
      returnTo = '/document/d1',
    ): Promise<string> {
      const started = await api(person, 'POST', `/api/github/${door}`, {
        body: { returnTo },
      });
      if (!started.ok) return `${started.status}`;
      const { url } = await started.json<{ url: string }>();
      const cookie = started.headers.get('Set-Cookie')!.split(';')[0]!;
      return w.land(url, cookie, login);
    },

    async land(url: string, cookie: string, login: string): Promise<string> {
      const state = new URL(url).searchParams.get('state')!;
      const install = url.includes('/installations/new')
        ? `&installation_id=${gh.installation?.id}`
        : '';
      const res = await call(
        new Request(
          `${ORIGIN}/api/github/callback?code=${gh.code(login)}&state=${state}${install}`,
          { headers: { Cookie: cookie } },
        ),
      );
      const to = res.headers.get('Location') ?? '';
      if (to.includes('/installations/new')) return 'install';
      return to.split('#github=')[1] ?? `${res.status}`;
    },

    async connect(person: string, login: string, returnTo?: string): Promise<string> {
      const outcome = await w.trip(person, login, 'connect', returnTo);
      await w.settle();
      return outcome;
    },

    async view(person: string | null, id: string, code?: string): Promise<GithubKeepView | null> {
      const res = await api(person, 'GET', `/api/documents/${id}/github`, code ? { code } : {});
      return (await res.json<{ github: GithubKeepView | null }>()).github;
    },

    account: async (person: string, from?: string): Promise<GithubAccountResponse> =>
      (await api(person, 'GET', `/api/github${from ? `?document=${from}` : ''}`)).json(),

    move: (person: string | null, id: string, move: 'unlock' | 'lock' | 'release', ask: Ask = {}) =>
      api(person, 'POST', `/api/documents/${id}/github/${move}`, ask),

    async save(person: string | null, id: string, tab: TestTab, ask: Ask = {}): Promise<Response> {
      const { db } = w.room(id);
      const row = db.prepare('SELECT rev FROM tabs WHERE id = ?').get(tab.id) as
        { rev: number } | undefined;
      return api(person, 'PUT', `/api/documents/${id}/tabs/${tab.id}`, {
        ...ask,
        body: { ...tab, rev: row?.rev ?? 0 },
      });
    },

    snapshots: (id: string): { name: string; kind: string }[] =>
      w.room(id).db.prepare('SELECT name, kind FROM snapshots ORDER BY created_at, id').all() as {
        name: string;
        kind: string;
      }[],

    /** Ana's diagram kept by a repository she connected: what most tests start from. */
    async kept(id = 'd1', opts: RepositoryOptions = {}): Promise<FakeRepository> {
      w.person(ANA, 'Ana Lima', 'ana');
      await w.create(ANA, id);
      const repo = await w.repository([id], opts);
      const outcome = await w.connect(ANA, 'ana');
      if (outcome !== 'connected') throw new Error(`connect ${outcome}`);
      return repo;
    },
  };
  return w;
}

export type GithubWorld = Awaited<ReturnType<typeof githubWorld>>;
export { box };
