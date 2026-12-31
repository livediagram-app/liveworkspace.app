import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('../person/profiles', async () => ({
  ...(await import('../test-profiles')),
  getParticipants: async (_env: unknown, ids: readonly string[]) =>
    new Map(ids.map((id) => [id, { id, name: `Name of ${id}`, color: '#123456', createdAt: 1 }])),
  participantPicture: async () => null,
}));
import type { ReaderInsightsResponse, ReaderViewWrite } from '@livedocuments/api-schema';
import {
  forgetEntitlementsForTests,
  limitsFor,
  type OwnerScope,
  type Tier,
} from '@liveworkspace/subscription';
import { deleteOldReaderViews } from '../reader-insights/reader-store';
import type { AccessLevel } from '@livedocuments/api-schema';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import type { Env } from '../types';
import type { WorkbenchContext } from './context';
import { makeTestRouteContext } from './test-route-context';
import { handleDocuments } from './documents';

// Reader Insights' routes (docs/specs/012-collaboration/reader-insights.md "Who is counted", "Share roles", "Tiers";
// blueprint RI5 to RI12): who is counted, who is named, GPC and DNT, the switch, the owner's plan (every plan the last
// 7 days, Pro the rest; Work Tracker 1971), and the roles that may read.

const OWNER = 'user_owner';
// The document's owner as the grant names it (`undefined`: a grant that names nobody): the tier tests each take their
// own (the entitlement cache is the isolate's).
let docOwner: string | undefined = OWNER;
const room = {
  idFromName: (name: string) => name,
  get: () => ({ fetch: async () => new Response(null, { status: 204 }) }),
};

async function setUp(env: Partial<Env> = {}): Promise<SqliteD1> {
  const db = sqliteD1({ DOCUMENT_ROOM: room, ...env } as unknown as Partial<Env>);
  const created = await handleDocuments(
    makeTestRouteContext('POST', '/api/documents', {
      env: db.env,
      owner: OWNER,
      accountUserId: OWNER,
      body: { id: 'D', name: 'Pitch', tabs: [{ id: 't1', name: 'Pitch', elements: [] }] },
    }),
  );
  expect(created.status).toBe(201);
  return db;
}

type Caller = {
  // The caller's id (resolveOwner): an account, a guest, or none (a link visitor with no identity).
  id: string | null;
  account?: boolean;
  level: AccessLevel;
  shareCode?: string | null;
  tab?: string | null;
  headers?: Record<string, string>;
  token?: boolean;
  workbench?: boolean;
};

const owner: Caller = { id: OWNER, account: true, level: 'edit' };
const editor: Caller = { id: 'user_ed', account: true, level: 'edit' };
const participant: Caller = { id: 'user_pa', account: true, level: 'participate' };
const viewer: Caller = { id: 'user_vi', account: true, level: 'view' };
const linkGuest: Caller = { id: 'guest_g1', level: 'view', shareCode: 'code1' };
const linkAccount: Caller = { id: 'user_la', account: true, level: 'view', shareCode: 'code1' };
const anonymous: Caller = { id: null, level: 'view', shareCode: 'code1' };

function send(db: SqliteD1, method: string, path: string, caller: Caller, body?: unknown) {
  return handleDocuments(
    makeTestRouteContext(method, path, {
      env: db.env,
      owner: caller.id,
      accountUserId: caller.account ? caller.id : null,
      headers: caller.headers,
      body,
      ...(caller.token ? { token: { id: 'tok' } } : {}),
      ...(caller.workbench ? { workbench: { sessionId: 's' } as WorkbenchContext } : {}),
      grant: {
        item: 'D',
        level: caller.level,
        tab: caller.tab ?? null,
        sub: caller.id ?? 'link:code1',
        team: null,
        owner: docOwner,
        exp: 9_999_999_999,
        shareCode: caller.shareCode ?? null,
        token: 't',
      },
    }),
  );
}

let serial = 0;
const viewId = () => `rv_${(++serial).toString(16).padStart(16, '0')}`;
const write = (over: Partial<ReaderViewWrite> = {}): ReaderViewWrite => ({
  view: viewId(),
  pages: [
    { tab: 't1', page: 'p1', ms: 4000 },
    { tab: 't1', page: 'p2', ms: 2500 },
  ],
  ended: false,
  ...over,
});

const views = (db: SqliteD1) =>
  db.sql.prepare('SELECT kind, person, reader_key FROM reader_views ORDER BY rowid').all();
const pageCount = (db: SqliteD1) =>
  (db.sql.prepare('SELECT COUNT(*) AS n FROM reader_view_pages').get() as { n: number }).n;

const insights = async (db: SqliteD1, caller: Caller, query = '?range=30d&tab=t1') => {
  const res = await send(db, 'GET', `/api/documents/D/reader-insights${query}`, caller);
  return {
    status: res.status,
    body: res.status === 200 ? await res.json<ReaderInsightsResponse>() : null,
  };
};

afterEach(() => {
  vi.restoreAllMocks();
  docOwner = OWNER;
});

describe('who is counted (RI10)', () => {
  it.each([
    ['a Viewer by name', viewer],
    ['a Participant by name', participant],
    ['a guest on a link', linkGuest],
    ['a link visitor with no identity', anonymous],
  ])('counts %s, and tells them so', async (_name, caller) => {
    const db = await setUp();
    const status = await send(db, 'GET', '/api/documents/D/reader-views', caller);
    expect(await status.json()).toEqual({ recording: true });
    expect((await send(db, 'POST', '/api/documents/D/reader-views', caller, write())).status).toBe(
      204,
    );
    expect(views(db)).toHaveLength(1);
  });

  it.each([
    ['the owner', owner],
    ['an Editor', editor],
    ['an API token', { ...viewer, token: true }],
    ['a workbench frame', { ...viewer, workbench: true }],
    [
      'the owner reading through a view link',
      { ...owner, level: 'view' as const, shareCode: 'code1' },
    ],
  ])('never counts %s, and never tells them they are counted', async (_name, caller) => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await setUp();
    const status = await send(db, 'GET', '/api/documents/D/reader-views', caller);
    expect(await status.json()).toEqual({ recording: false });
    expect((await send(db, 'POST', '/api/documents/D/reader-views', caller, write())).status).toBe(
      204,
    );
    expect(views(db)).toEqual([]);
  });

  it('refuses a caller with no grant, and a body that is not an open', async () => {
    const db = await setUp();
    const none = await handleDocuments(
      makeTestRouteContext('POST', '/api/documents/D/reader-views', {
        env: db.env,
        owner: 'user_x',
        body: write(),
        grant: null,
      }),
    );
    expect(none.status).toBe(403);
    expect(
      (await send(db, 'POST', '/api/documents/D/reader-views', viewer, { view: 'nope' })).status,
    ).toBe(400);
    expect(
      (
        await send(db, 'POST', '/api/documents/D/reader-views', viewer, {
          ...write(),
          pages: [{ tab: 't1', page: 'p1', ms: -1 }],
        })
      ).status,
    ).toBe(400);
  });
});

describe('who is named (RI12)', () => {
  it('names a signed-in reader, by the team or a pass, and never a guest or a visitor with no identity', async () => {
    const db = await setUp();
    for (const caller of [viewer, linkAccount, linkGuest, anonymous])
      await send(db, 'POST', '/api/documents/D/reader-views', caller, write());
    const rows = views(db) as { kind: string; person: string | null; reader_key: string | null }[];
    expect(rows.map((r) => [r.kind, r.person])).toEqual([
      ['named', 'user_vi'],
      ['named', 'user_la'],
      ['anonymous', null],
      ['anonymous', null],
    ]);
    // A guest is counted by a one-way hash; a visitor with no identity has none, so each open is one person.
    expect(rows[2]!.reader_key).toMatch(/^[0-9a-f]{32}$/);
    expect(rows[3]!.reader_key).toBeNull();
  });

  it.each([
    ['Sec-GPC: 1', { 'Sec-GPC': '1' }, false],
    ['DNT: 1', { DNT: '1' }, false],
    ['the editor saying so', {}, true],
  ])(
    'keeps a reader sending %s to the totals: never named, never timed',
    async (_n, headers, sent) => {
      const db = await setUp();
      const res = await send(
        db,
        'POST',
        '/api/documents/D/reader-views',
        { ...viewer, headers },
        write({ ended: true, ...(sent ? { private: true } : {}) }),
      );
      expect(res.status).toBe(204);
      expect(views(db)).toEqual([{ kind: 'private', person: null, reader_key: null }]);
      expect(pageCount(db)).toBe(0);
      const { body } = await insights(db, owner);
      expect(body!.totals).toEqual({ opens: 1, people: 1, ended: 1 });
      expect(body!.readers).toEqual([]);
      expect(body!.pages).toEqual([]);
    },
  );
});

describe('the switch (RI8)', () => {
  it('stops recording at once, keeps what was kept, and starts again', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const db = await setUp();
    await send(db, 'POST', '/api/documents/D/reader-views', viewer, write());
    const off = await send(db, 'PUT', '/api/documents/D/reader-insights', editor, { on: false });
    expect(await off.json()).toEqual({ on: false });
    expect(await (await send(db, 'GET', '/api/documents/D/reader-views', viewer)).json()).toEqual({
      recording: false,
    });
    await send(db, 'POST', '/api/documents/D/reader-views', viewer, write());
    expect(views(db)).toHaveLength(1);
    const { body } = await insights(db, owner);
    expect(body!.on).toBe(false);
    expect(body!.totals.opens).toBe(1);
    await send(db, 'PUT', '/api/documents/D/reader-insights', owner, { on: true });
    await send(db, 'POST', '/api/documents/D/reader-views', viewer, write());
    expect(views(db)).toHaveLength(2);
  });

  it('refuses a switch that is not a boolean', async () => {
    const db = await setUp();
    expect(
      (await send(db, 'PUT', '/api/documents/D/reader-insights', owner, { on: 'no' })).status,
    ).toBe(400);
  });
});

describe('who may read the insights (share roles)', () => {
  it.each([
    ['the owner', owner],
    ['an Editor', editor],
  ])('answers %s', async (_n, caller) => {
    const db = await setUp();
    expect((await insights(db, caller)).status).toBe(200);
    expect(
      (await send(db, 'PUT', '/api/documents/D/reader-insights', caller, { on: true })).status,
    ).toBe(200);
  });

  it.each([
    ['a Participant', participant],
    ['a Viewer', viewer],
    ['a link visitor', linkGuest],
    ['a link visitor with no identity', anonymous],
    ['an Editor confined to one tab', { ...editor, tab: 't1' }],
  ])('refuses %s, the switch too', async (_n, caller) => {
    const db = await setUp();
    expect((await insights(db, caller)).status).toBe(403);
    expect(
      (await send(db, 'PUT', '/api/documents/D/reader-insights', caller, { on: false })).status,
    ).toBe(403);
  });

  it('refuses a range it does not know', async () => {
    const db = await setUp();
    expect((await insights(db, owner, '?range=1y')).status).toBe(400);
  });

  it('answers the panel: totals, pages, named people and the rest', async () => {
    const db = await setUp();
    await send(db, 'POST', '/api/documents/D/reader-views', viewer, write({ ended: true }));
    await send(
      db,
      'POST',
      '/api/documents/D/reader-views',
      linkGuest,
      write({ pages: [{ tab: 't1', page: 'p1', ms: 2000 }] }),
    );
    const { body } = await insights(db, editor);
    expect(body).toMatchObject({
      on: true,
      longer: true,
      range: '30d',
      totals: { opens: 2, people: 2, ended: 1 },
      tabOpens: 2,
      others: 1,
      kept: 2,
    });
    // A range with no opens of its own still says opens are kept, so the panel shows zeros, not the explainer.
    db.sql.prepare('UPDATE reader_views SET opened_at = opened_at - 10 * 86400000').run();
    expect((await insights(db, editor, '?range=7d&tab=t1')).body).toMatchObject({
      totals: { opens: 0 },
      kept: 2,
    });
    expect(body!.pages).toEqual(
      expect.arrayContaining([
        { page: 'p1', reached: 2, avgMs: 3000 },
        { page: 'p2', reached: 1, avgMs: 2500 },
      ]),
    );
    expect(body!.readers).toEqual([
      expect.objectContaining({ id: 'user_vi', name: 'Name of user_vi', opens: 1, ms: 6500 }),
    ]);
  });
});

describe("by the owner's plan (RI4, RI7, RI11; Work Tracker 1971)", () => {
  // The owner's plan as the subscription service answers it, changed between steps (an upgrade, a downgrade).
  let plan: Tier = 'free';
  function service() {
    return {
      PRO_ENABLED: 'true',
      SUBSCRIPTION_KEY: 'k',
      SUBSCRIPTION: {
        fetch: async (_input: string, init?: RequestInit) => {
          const { owner: scope } = JSON.parse(init?.body as string) as { owner: OwnerScope };
          return Response.json({ owner: scope, tier: plan, seats: 3, limits: limitsFor(plan, 3) });
        },
      },
    } as unknown as Partial<Env>;
  }
  const changePlan = (to: Tier) => {
    plan = to;
    forgetEntitlementsForTests();
  };
  const marks = (db: SqliteD1) =>
    db.sql.prepare('SELECT pro FROM reader_views ORDER BY rowid').all() as { pro: number }[];
  const age = (db: SqliteD1, days: number) =>
    db.sql.prepare('UPDATE reader_views SET opened_at = opened_at - ? * 86400000').run(days);
  const refusal = async (db: SqliteD1, caller: Caller, range: string) => {
    const res = await send(
      db,
      'GET',
      `/api/documents/D/reader-insights?range=${range}&tab=t1`,
      caller,
    );
    return { status: res.status, body: await res.json() };
  };

  afterEach(() => {
    plan = 'free';
    forgetEntitlementsForTests();
  });

  it.each([
    ['the owner', owner],
    ['an Editor', editor],
  ])(
    'on Free records, reads the last 7 days and refuses 30 days and all time, server side, for %s',
    async (_n, caller) => {
      vi.spyOn(console, 'info').mockImplementation(() => {});
      docOwner = 'user_free_owner';
      changePlan('free');
      const db = await setUp(service());
      expect(await (await send(db, 'GET', '/api/documents/D/reader-views', viewer)).json()).toEqual(
        { recording: true },
      );
      await send(db, 'POST', '/api/documents/D/reader-views', viewer, write({ ended: true }));
      expect(marks(db)).toEqual([{ pro: 0 }]);
      // No range asked: the plan's first, the last 7 days, with every number the panel draws.
      const first = await insights(db, caller, '?tab=t1');
      expect(first.body).toMatchObject({
        longer: false,
        owner: 't:my_user_free_owner',
        range: '7d',
        totals: { opens: 1, people: 1, ended: 1 },
        tabOpens: 1,
        kept: 1,
      });
      expect(first.body!.pages).toHaveLength(2);
      expect(first.body!.readers).toEqual([expect.objectContaining({ id: 'user_vi' })]);
      expect((await insights(db, caller, '?range=7d&tab=t1')).status).toBe(200);
      for (const range of ['30d', 'all']) {
        expect(await refusal(db, caller, range)).toEqual({
          status: 403,
          body: {
            error: 'range_needs_pro',
            message:
              'Readers from the last 7 days are on every plan. 30 days and all time need Pro.',
            limit: 'readerInsights',
          },
        });
      }
    },
  );

  it.each([
    ['the owner', owner],
    ['an Editor', editor],
  ])('on Pro reads all three ranges and keeps opens 180 days, for %s', async (_n, caller) => {
    docOwner = 'user_pro_owner';
    changePlan('pro');
    const db = await setUp(service());
    await send(db, 'POST', '/api/documents/D/reader-views', viewer, write());
    expect(marks(db)).toEqual([{ pro: 1 }]);
    expect((await insights(db, caller, '?tab=t1')).body).toMatchObject({
      longer: true,
      range: '30d',
    });
    age(db, 20);
    expect((await insights(db, caller, '?range=7d&tab=t1')).body).toMatchObject({
      totals: { opens: 0 },
      kept: 1,
    });
    expect((await insights(db, caller, '?range=30d&tab=t1')).body).toMatchObject({
      totals: { opens: 1 },
    });
    expect((await insights(db, caller, '?range=all&tab=t1')).body).toMatchObject({
      totals: { opens: 1 },
    });
    expect(await deleteOldReaderViews(db.env, Date.now())).toBe(0);
  });

  it('upgrading starts 180 days of keeping from then on, with nothing older to reveal', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    docOwner = 'user_upgrading';
    changePlan('free');
    const db = await setUp(service());
    await send(db, 'POST', '/api/documents/D/reader-views', viewer, write());
    age(db, 10);
    changePlan('pro');
    await send(db, 'POST', '/api/documents/D/reader-views', viewer, write());
    expect(marks(db)).toEqual([{ pro: 0 }, { pro: 1 }]);
    // The Free open is past its 7 days: not shown for All Time, even before the upkeep deletes it.
    expect((await insights(db, owner, '?range=all&tab=t1')).body).toMatchObject({
      longer: true,
      totals: { opens: 1 },
      kept: 1,
    });
    expect(await deleteOldReaderViews(db.env, Date.now())).toBe(1);
    // The one recorded on Pro is kept past 7 days and shows for 30.
    age(db, 20);
    expect(await deleteOldReaderViews(db.env, Date.now())).toBe(0);
    expect((await insights(db, owner, '?range=30d&tab=t1')).body).toMatchObject({
      totals: { opens: 1 },
    });
  });

  it('downgrading keeps opens recorded on Pro to their 180 days, hidden past 7 days; new ones keep 7', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    docOwner = 'user_downgrading';
    changePlan('pro');
    const db = await setUp(service());
    await send(db, 'POST', '/api/documents/D/reader-views', viewer, write());
    age(db, 20);
    changePlan('free');
    await send(db, 'POST', '/api/documents/D/reader-views', linkGuest, write());
    expect(marks(db)).toEqual([{ pro: 1 }, { pro: 0 }]);
    // Free reads the last 7 days: the new open only, and the Pro one stays out of sight.
    expect((await insights(db, editor, '?tab=t1')).body).toMatchObject({
      longer: false,
      range: '7d',
      totals: { opens: 1 },
      readers: [],
      kept: 1,
    });
    expect((await refusal(db, editor, '30d')).status).toBe(403);
    // Eight days on: the upkeep takes the open recorded on Free and keeps the one recorded on Pro.
    age(db, 8);
    expect(await deleteOldReaderViews(db.env, Date.now())).toBe(1);
    expect(marks(db)).toEqual([{ pro: 1 }]);
    // Back on Pro, it shows again.
    changePlan('pro');
    expect((await insights(db, owner, '?range=all&tab=t1')).body).toMatchObject({
      longer: true,
      totals: { opens: 1 },
      readers: [expect.objectContaining({ id: 'user_vi' })],
    });
  });

  it('reads a grant that names no owner as Free: nothing past 7 days kept or shown on a guess', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    docOwner = undefined;
    changePlan('pro');
    const db = await setUp(service());
    await send(db, 'POST', '/api/documents/D/reader-views', viewer, write());
    expect(marks(db)).toEqual([{ pro: 0 }]);
    expect((await insights(db, owner, '?tab=t1')).body).toMatchObject({
      longer: false,
      range: '7d',
    });
    expect((await refusal(db, owner, 'all')).status).toBe(403);
  });

  it('with Pro off, keeps 180 days and reads every range', async () => {
    const db = await setUp();
    await send(db, 'POST', '/api/documents/D/reader-views', viewer, write());
    expect(marks(db)).toEqual([{ pro: 1 }]);
    expect((await insights(db, owner, '?range=all&tab=t1')).body).toMatchObject({ longer: true });
  });
});
