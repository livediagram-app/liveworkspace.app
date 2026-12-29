import { afterEach, describe, expect, it, vi } from 'vitest';
import { sentJson } from '@liveworkspace/vitest-config/sent-request';
import type { SiteChangesAnswer } from '@livesites/api-schema';
import { mergeSite, type Site } from '@livesites/design/site';
import { sqliteD1, testShareLink, type SqliteD1 } from '../test-sqlite-d1';
import type { Env } from '../types';
import { makeTestRouteContext } from './test-route-context';
import { handleDesigns } from './designs';

// POST /api/designs/:id/tabs/:tabId/site (docs/specs/024-agents/site-for-agents.md "change_site"): site changes at the
// tab's revision, written once and relayed to the room as one op an open editor merges by id; an Editor's alone.

function roomRecorder() {
  type Relayed = { op: { kind: string; [k: string]: unknown } };
  const bodies: Relayed[] = [];
  const binding = {
    idFromName: (name: string) => name,
    get: () => ({
      fetch: async (_url: string, init?: RequestInit) => {
        if (init?.body) bodies.push(sentJson(init) as Relayed);
        return new Response(null, { status: 204 });
      },
    }),
  };
  return { bodies, binding };
}

type CallOpts = { owner?: string; code?: string; path?: string };

const call = (db: SqliteD1, body: unknown, opts: CallOpts = {}) => {
  const owner = opts.owner ?? 'user_o';
  return handleDesigns(
    makeTestRouteContext('POST', opts.path ?? '/api/designs/D/tabs/t1/site', {
      env: db.env,
      owner,
      accountUserId: null,
      verifiedUserId: opts.code ? null : owner,
      body,
      headers: opts.code ? { 'X-Share-Code': opts.code } : {},
      token: opts.code ? null : { id: 'tok_1' },
    }),
  );
};

async function setUp() {
  const room = roomRecorder();
  const db = sqliteD1({ DESIGN_ROOM: room.binding } as unknown as Partial<Env>);
  await handleDesigns(
    makeTestRouteContext('POST', '/api/designs', {
      env: db.env,
      owner: 'user_o',
      accountUserId: 'user_o',
      verifiedUserId: 'user_o',
      body: { id: 'D', name: 'Bakery', tabs: [{ id: 't1', name: 'Site', elements: [] }] },
    }),
  );
  room.bodies.length = 0;
  return { db, room };
}

const stored = (db: SqliteD1) => {
  const row = db.sql.prepare("SELECT data, rev FROM tabs WHERE id = 't1'").get() as {
    data: string;
    rev: number;
  };
  return { ...(JSON.parse(row.data) as { site?: Site }), rev: row.rev };
};

afterEach(() => vi.restoreAllMocks());

describe('site changes', () => {
  it('starts a site and changes it as one write and one room op an editor merges by id', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { db, room } = await setUp();
    const before = stored(db).rev;
    const res = await call(db, {
      changes: [
        { op: 'start', template: 'bakery' },
        { op: 'add_page', title: 'Classes', sections: [{ variant: 'hero.split' }] },
        { op: 'theme', preset: 'night' },
      ],
    });
    expect(res.status).toBe(200);
    const body = await res.json<SiteChangesAnswer>();
    expect(body.tab.rev).toBe(before + 1);
    expect(body.lines).toHaveLength(3);
    expect(body.pages.some((p) => p.route === '/classes' && p.sections === 1)).toBe(true);
    const site = stored(db).site!;
    expect(site.theme.preset).toBe('night');
    expect(room.bodies).toHaveLength(1);
    const op = room.bodies[0]!.op;
    expect(op).toMatchObject({ kind: 'tab-meta', tabId: 't1', patch: { site: { v: 1 } } });

    // A second batch: the op carries the steps, so an editor holding a section of its own keeps it.
    room.bodies.length = 0;
    const page = site.pages.find((p) => p.route === '/classes')!;
    await call(db, { changes: [{ op: 'set_page', page: page.id, title: 'Baking Classes' }] });
    const second = room.bodies[0]!.op as unknown as { patch: { site: Site }; siteSteps: unknown };
    expect(second.siteSteps).toBeDefined();
    const local: Site = {
      ...site,
      sections: [...site.sections, { ...site.sections[1]!, id: 'mine', pageId: page.id }],
    };
    const merged = mergeSite(local, second.patch.site, second.siteSteps)!;
    expect(merged.sections.some((s) => s.id === 'mine')).toBe(true);
    expect(merged.pages.find((p) => p.id === page.id)!.title).toBe('Baking Classes');
  });

  it('refuses a change naming it, and writes nothing', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { db, room } = await setUp();
    const before = stored(db).rev;
    const res = await call(db, {
      changes: [
        { op: 'start', blank: true },
        { op: 'remove_section', section: 'nope' },
      ],
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'section_unknown', change: 1 });
    expect(stored(db).rev).toBe(before);
    expect(stored(db).site).toBeUndefined();
    expect(room.bodies).toEqual([]);
    const none = await call(db, { changes: [{ op: 'add_page', title: 'Menu' }] });
    expect(none.status).toBe(409);
    expect(await none.json()).toMatchObject({ error: 'no_site' });
    expect((await call(db, { changes: [] })).status).toBe(400);
  });
});

describe('share roles (site-for-agents.md "Share roles")', () => {
  it('lets an Editor link change the site, and refuses a Participant, a Viewer and a stranger', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { db, room } = await setUp();
    testShareLink(db, 'D', 'EDIT', 'edit');
    testShareLink(db, 'D', 'PART', 'participate');
    testShareLink(db, 'D', 'VIEW', 'view');
    const start = { changes: [{ op: 'start', blank: true }] };
    for (const code of ['PART', 'VIEW']) {
      expect((await call(db, start, { owner: 'g', code })).status).toBe(403);
    }
    expect((await call(db, start, { owner: 'user_x' })).status).toBe(403);
    expect(room.bodies).toEqual([]);
    expect(stored(db).site).toBeUndefined();
    expect((await call(db, start, { owner: 'g', code: 'EDIT' })).status).toBe(200);
    expect(stored(db).site).toBeDefined();
  });

  it('answers 404 for a tab the site does not hold', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { db } = await setUp();
    const res = await call(
      db,
      { changes: [{ op: 'start', blank: true }] },
      { path: '/api/designs/D/tabs/nope/site' },
    );
    expect(res.status).toBe(404);
  });
});
