import type { TeamClaim, TeamPerson } from '@liveworkspace/auth-client';
import { afterEach, beforeEach, vi, type Mock } from 'vitest';
import type { Bound, ItemNoun, SqliteD1, TestEnv, TestRouteOptions } from './bindings';

// What the team notices suite runs over: a product's routes and notifiers, its item store, and liveworkspace's accounts
// and index as its own test-accounts.ts stands in for them.

/** liveworkspace's accounts and index, as a product's stand-in holds them. */
export type NoticeAccounts = {
  /** Every internal call, by path (with or without its leading slash) and body. */
  calls: { path: string; body: Record<string, unknown> }[];
  /** Each team's joined and invited people, by team id. */
  teamPeople: Map<string, TeamPerson[]>;
  /** How many items each person has made, as the index counts them. */
  made: Map<string, number>;
  /** An account's verified address. */
  email: (person: string, address: string) => unknown;
  /** An account's email switches, for every app and for this one. */
  switches: (
    person: string,
    prefs: { all: Record<string, boolean>; app: Record<string, boolean> },
  ) => unknown;
  /** Counts the person among those seen by accounts. */
  seen: (person: string) => unknown;
};

/** A comment, as a save or a notifier carries it. */
export type NoticeComment = { id: string; text: string; [field: string]: unknown };

export type TeamNoticeBindings<Store extends SqliteD1 = SqliteD1> = ItemNoun & {
  /** The product, as its packages and origin name it. */
  app: string;
  /** Its item in an email's words, where that is not `item` (a knowledgebase, a plan). */
  noun: string;
  handleItems: Bound<[ctx: unknown], Promise<Response>>;
  handleInternalItems: Bound<
    [request: Request, env: TestEnv, waitUntil?: (p: Promise<unknown>) => void],
    Promise<Response>
  >;
  makeTestRouteContext: Bound<[method: string, path: string, opts?: TestRouteOptions], object>;
  /** Stubs `fetch` with accounts and the index, empty, and answers what the stand-in holds. */
  startAccounts: () => NoticeAccounts;
  /** The api's store, set up for accounts, the index and email. */
  startStore: () => Store;
  /** The key the index's notices carry. */
  noticeKey: string;
  setProfile: Bound<[person: string, name: string], unknown>;
  /** The product's mocked `sendEmail`. */
  sendEmail: Mock;
};

export const OWNER = 'user_owner';
export const BOB = 'user_bob';
export const TEAM = 'team1';
export const TEAM_CLAIM: TeamClaim[] = [{ id: TEAM, name: 'Team', role: 'admin' }];

export const person = (
  id: string,
  userId: string | null,
  email: string,
  status: TeamPerson['status'] = 'joined',
): TeamPerson => ({ id, userId, email, name: null, role: 'member', status });

/** One person as a comment mentions them. */
export const mention = (userId: string | null, memberId?: string) => ({
  userId,
  ...(memberId ? { memberId } : {}),
  name: 'X',
  handle: 'x',
});

export type RouteOptions = {
  body?: unknown;
  as?: string;
  teams?: TeamClaim[];
  token?: boolean;
  code?: string;
};

/** A team's item `d1` and its owner's own `solo`, with their people known to accounts, before each test. */
export function teamNotices<Store extends SqliteD1>(f: TeamNoticeBindings<Store>) {
  let db: Store;
  let accounts: NoticeAccounts;

  beforeEach(() => {
    accounts = f.startAccounts();
    db = f.startStore();
    for (const [id, address] of [
      [OWNER, 'owner@x.test'],
      [BOB, 'bob@x.test'],
      ['user_carol', 'carol@x.test'],
    ] as const) {
      accounts.email(id, address);
      accounts.seen(id);
    }
    accounts.teamPeople.set(TEAM, [
      person('m-owner', OWNER, 'owner@x.test'),
      person('m-bob', BOB, 'bob@x.test'),
      person('m-inv', null, 'inv@x.test', 'invited'),
    ]);
    f.setProfile(OWNER, 'Owen');
    f.setProfile(BOB, 'Bob');
    const start = db.sql.prepare(
      `INSERT INTO test_${f.store ?? f.item}s (id, owner_id, name, team_id, saved_at, created_at) VALUES (?, ?, ?, ?, 1, 1)`,
    );
    start.run('d1', OWNER, 'Roadmap', TEAM);
    start.run('solo', OWNER, 'Solo', null);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  /** Every email sent, in order. */
  const sent = () =>
    f.sendEmail.mock.calls.map(([, e]) => {
      const { to, kind, subject, html } = e as Record<'to' | 'kind' | 'subject' | 'html', string>;
      return { to, kind, subject, html };
    });

  /** A request to the item's routes, everything it left running finished. */
  async function route(method: string, path: string, opts: RouteOptions = {}) {
    const pending: Promise<unknown>[] = [];
    const as = opts.as ?? OWNER;
    const res = await f.handleItems(
      f.makeTestRouteContext(method, path, {
        env: db.env,
        owner: as,
        accountUserId: opts.token ? null : as,
        verifiedUserId: as,
        body: opts.body,
        teams: opts.teams ?? TEAM_CLAIM,
        token: opts.token ? { id: 'tok_1' } : null,
        ...(opts.code ? { headers: { 'X-Share-Code': opts.code } } : {}),
        waitUntil: (p) => void pending.push(p),
      }),
    );
    await Promise.all(pending);
    return res;
  }

  /** The index's notice about an item. */
  async function notice(itemId: string, body: unknown) {
    const pending: Promise<unknown>[] = [];
    const res = await f.handleInternalItems(
      new Request(`https://api.test/api/internal/items/${itemId}/notices`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${f.noticeKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
      db.env,
      (p) => void pending.push(p),
    );
    await Promise.all(pending);
    return res;
  }

  /** The owner assigning an action on `d1` to somebody of its team. */
  const assign = (body: Record<string, unknown>, opts: RouteOptions = {}) =>
    route('POST', `/api/${f.item}s/d1/notify-action`, {
      body: { teamId: TEAM, actionName: 'Ship it', description: 'By Friday', ...body },
      ...opts,
    });

  return { db: () => db, accounts: () => accounts, sent, route, notice, assign };
}
