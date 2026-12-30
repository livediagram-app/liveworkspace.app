import { afterEach, describe, expect, it, vi } from 'vitest';
import { sentJson } from '@liveworkspace/vitest-config/sent-request';
import { NO_WIREFRAME_PAGES_WORDS, type TabStyleAnswer } from '@livesites/api-schema';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import type { Env } from '../types';
import { makeTestRouteContext } from './test-route-context';
import { handleSites } from './sites';
import { tabStyleRoomOps } from '../changesets/tab-fields';

// POST /api/sites/:id/tabs/:tabId/pages (docs/specs/015-api/mcp-server.md §4.9g): a tab's restyle, at the tab's
// revision, relayed to the room as an editor's own pick; the wireframe page changes it once took, refused.

function roomRecorder(status = 204) {
  type Relayed = { op: { kind: string; [k: string]: unknown } };
  const bodies: Relayed[] = [];
  const binding = {
    idFromName: (name: string) => name,
    get: () => ({
      fetch: async (_url: string, init?: RequestInit) => {
        if (init?.body) bodies.push(sentJson(init) as Relayed);
        return new Response(null, { status });
      },
    }),
  };
  return { bodies, binding };
}

const call = (
  db: SqliteD1,
  body: unknown,
  { owner = 'user_o', token = true, path = '/api/sites/D/tabs/t1/pages' } = {},
) =>
  handleSites(
    makeTestRouteContext('POST', path, {
      env: db.env,
      owner,
      accountUserId: token ? null : owner,
      verifiedUserId: owner,
      body,
      token: token ? { id: 'tok_1' } : null,
    }),
  );

async function setUp(status = 204, tab: Record<string, unknown> = {}) {
  const room = roomRecorder(status);
  const db = sqliteD1({ SITE_ROOM: room.binding } as unknown as Partial<Env>);
  await handleSites(
    makeTestRouteContext('POST', '/api/sites', {
      env: db.env,
      owner: 'user_o',
      accountUserId: 'user_o',
      verifiedUserId: 'user_o',
      body: { id: 'D', name: 'Doc', tabs: [{ id: 't1', name: 'Board', elements: [], ...tab }] },
    }),
  );
  room.bodies.length = 0;
  return { db, room };
}

// The stored tab, as far as these tests read it.
type StoredTab = {
  elements: unknown[];
};

const stored = (db: SqliteD1) => {
  const row = db.sql.prepare("SELECT data, rev FROM tabs WHERE id = 't1'").get() as {
    data: string;
    rev: number;
  };
  return { ...(JSON.parse(row.data) as StoredTab), rev: row.rev };
};

afterEach(() => vi.restoreAllMocks());

const RESTYLE = { pages: [{ op: 'tab_style', theme: 'forest' }] };

describe("a tab's restyle", () => {
  it('writes the style at the next revision and relays it', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const { db, room } = await setUp();
    const res = await call(db, {
      pages: [
        { op: 'tab_style', theme: 'forest' },
        { op: 'tab_style', finish: 'marker' },
      ],
    });
    expect(res.status).toBe(200);
    const body = await res.json<TabStyleAnswer>();
    expect(body.lines).toEqual([
      'Restyled the tab: theme forest.',
      'Restyled the tab: finish marker.',
    ]);
    expect(body.changesetId).toBeNull();
    const tab = stored(db);
    expect(tab).toMatchObject({ theme: 'forest', finish: 'marker' });
    expect(body.tab.rev).toBe(tab.rev);
    expect(room.bodies.map((b) => b.op.kind)).toEqual(['tab-meta']);
    expect(info).toHaveBeenCalledWith(
      '[tab-style] applied',
      expect.objectContaining({ changes: 2 }),
    );
  });

  it('refuses every wireframe page change in words that point to change_site, writing nothing', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { db, room } = await setUp();
    const before = stored(db);
    for (const op of ['add', 'set', 'layout', 'move', 'duplicate', 'delete']) {
      const res = await call(db, { pages: [...RESTYLE.pages, { op, kind: 'wireframe' }] });
      expect(res.status, op).toBe(400);
      expect(await res.json(), op).toEqual({
        error: 'elements_retired',
        message: NO_WIREFRAME_PAGES_WORDS,
        change: 1,
      });
    }
    expect(stored(db)).toEqual(before);
    expect(room.bodies).toEqual([]);
  });

  // mcp-server.md §4.9g: the recoloured elements as a changeset, the style as a tab-meta.
  it('recolours the elements a tab still stores as a changeset, its theme and finish relayed', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { db, room } = await setUp(204, {
      theme: 'ocean',
      elements: [
        {
          id: 'b',
          type: 'shape',
          shape: 'square',
          x: 0,
          y: 0,
          width: 40,
          height: 40,
          fillColor: '#cffafe',
        },
        {
          id: 'c',
          type: 'shape',
          shape: 'square',
          x: 60,
          y: 0,
          width: 40,
          height: 40,
          fillColor: '#123456',
        },
      ],
    });
    const res = await call(db, { pages: [{ op: 'tab_style', theme: 'forest', finish: 'sketch' }] });
    expect(res.status).toBe(200);
    const body = await res.json<TabStyleAnswer>();
    expect(body.lines).toEqual(['Restyled the tab: theme forest, finish sketch.']);
    expect(body.changesetId).toMatch(/^cs_/);
    const tab = stored(db) as StoredTab & { theme?: string; finish?: string };
    expect(tab).toMatchObject({ theme: 'forest', finish: 'sketch' });
    expect(tab.elements).toMatchObject([{ fillColor: '#dcfce7' }, { fillColor: '#123456' }]);
    expect(room.bodies.map((b) => b.op.kind)).toEqual(['changeset', 'tab-meta']);
    expect(room.bodies[1]!.op).toMatchObject({ patch: { theme: 'forest', finish: 'sketch' } });
  });

  it('refuses a malformed body, and a locked tab, with 400 and the code', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { db } = await setUp();
    const bad = await call(db, { pages: [{ op: 'fly' }] });
    expect(bad.status).toBe(400);
    expect(await bad.json()).toMatchObject({ error: 'invalid_value', change: 0 });
    const locked = await setUp(204, { locked: true });
    const res = await call(locked.db, RESTYLE);
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'tab_locked' });
  });

  it('is gated like any write (a read-only token is refused in index.ts): a stranger is refused, a missing tab is 404', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { db } = await setUp();
    expect((await call(db, RESTYLE, { owner: 'user_x' })).status).toBe(403);
    expect((await call(db, RESTYLE, { path: '/api/sites/D/tabs/nope/pages' })).status).toBe(404);
    expect((await call(db, RESTYLE, { path: '/api/sites/Z/tabs/t1/pages' })).status).toBe(404);
  });

  it('keeps the write when the room cannot be reached, logging it', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { db } = await setUp(500);
    const res = await call(db, RESTYLE);
    expect(res.status).toBe(200);
    expect(stored(db)).toMatchObject({ theme: 'forest' });
    expect(warn).toHaveBeenCalledWith(
      '[tab-style] relay-missed',
      expect.objectContaining({ op: 'tab-meta' }),
    );
  });
});

describe('the room ops', () => {
  it('patches what changed and clears what went', () => {
    const before = {
      id: 't',
      name: 'T',
      elements: [],
      opensIn: 'pages' as const,
      newPageBackground: {},
    };
    const after = { id: 't', name: 'T', elements: [], opensIn: 'pages' as const, pages: [] };
    expect(tabStyleRoomOps(before, after)).toEqual([
      {
        kind: 'tab-meta',
        tabId: 't',
        patch: { pages: [] },
        clear: ['newPageBackground'],
        // The pages' steps, so an open editor keeps a page it added meanwhile (collab-race-hardening.md "Pages").
        pageSteps: [{ kind: 'remove', id: 'page-1' }],
      },
    ]);
    expect(tabStyleRoomOps(after, after)).toEqual([]);
  });

  // A tab_style's fields reach open editors (mcp-server.md §4.9g): the theme, what it moved, the finish.
  it('patches a restyle’s theme, backdrop and finish', () => {
    const before = { id: 't', name: 'T', elements: [], theme: 'ocean', backgroundColor: '#ecfeff' };
    const after = {
      id: 't',
      name: 'T',
      elements: [],
      theme: 'forest',
      backgroundColor: '#f0fdf4',
      finish: 'sketch' as const,
    };
    expect(tabStyleRoomOps(before, after)).toEqual([
      {
        kind: 'tab-meta',
        tabId: 't',
        patch: { theme: 'forest', backgroundColor: '#f0fdf4', finish: 'sketch' },
      },
    ]);
  });
});
