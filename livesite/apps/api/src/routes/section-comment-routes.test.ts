import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Comment, Element } from '@livesite/design';
import { defaultSiteTheme, SITE_HEADER, type Site } from '@livesite/design/site';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import * as db from '../db';
import { makeTestRouteContext } from './test-route-context';
import { handleDesigns } from './designs';
import { resetProfiles, seedProfile } from '../test-profiles';

// Comments on a section (docs/specs/030-site/section-comments.md "Starting a thread"): the comment endpoint makes a
// section's thread host on its first comment, for an Editor, a Participant or an agent, refuses a Viewer and a
// section the site does not hold, and tells the room the bare host before the comment.

vi.mock('../accounts/profiles', async () =>
  (await import('../test-profiles')).fakeProfilesModule(),
);

const relayed = vi.hoisted(() => ({ ops: [] as unknown[], deltas: [] as unknown[] }));
vi.mock('../room-client', async (importOriginal) => {
  const real = await importOriginal<typeof import('../room-client')>();
  return {
    ...real,
    relayPages: async (_env: unknown, _id: string, ops: readonly unknown[]) => {
      relayed.ops.push(...ops);
      return ops.length;
    },
    relayElementDelta: async (
      _env: unknown,
      _id: string,
      tabId: string,
      elementId: string,
      delta: unknown,
    ) => {
      relayed.deltas.push({ tabId, elementId, delta });
      return true;
    },
  };
});

let sql: SqliteD1;
let pending: Promise<unknown>[];

const site = (): Site => ({
  v: 1,
  settings: { name: 'Harbour & Hearth' },
  theme: defaultSiteTheme(),
  pages: [
    { id: 'home', route: '/', title: 'Home' },
    { id: 'menu', route: '/menu', title: 'Menu' },
  ],
  sections: [
    {
      id: 'hdr',
      pageId: SITE_HEADER,
      kind: 'header',
      root: { id: 'r0', type: 'section', props: {} },
    },
    { id: 's1', pageId: 'home', kind: 'hero', root: { id: 'r1', type: 'section', props: {} } },
  ],
});

function seed(elements: Element[] = [], withSite = true) {
  sql.sql
    .prepare('UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = ?')
    .run(JSON.stringify({ elements, ...(withSite ? { site: site() } : {}) }), 't1');
}

function post(
  elementId: string,
  text: string,
  who: { owner?: string; code?: string; token?: string } = {},
) {
  const { owner = 'owner', code, token } = who;
  return handleDesigns(
    makeTestRouteContext('POST', '/api/designs/d1/tabs/t1/comments', {
      env: sql.env,
      owner,
      ...(code ? { headers: { 'X-Share-Code': code } } : {}),
      ...(token ? { token: { id: token } } : {}),
      body: { elementId, text },
      waitUntil: (p) => void pending.push(p),
    }),
  );
}

type Host = Element & {
  siteAnchor?: { pageId: string; sectionId: string };
  label?: string;
  commentThread?: { resolved: boolean; comments: Comment[] };
};
const hostOf = async (id: string) =>
  (await db.getTab(sql.env, 'd1', 't1'))!.elements.find((e) => e.id === id) as Host | undefined;

beforeEach(() => {
  resetProfiles();
  seedProfile('owner', 'Webber', '#3b82f6');
  sql = sqliteD1();
  pending = [];
  relayed.ops = [];
  relayed.deltas = [];
  sql.sql.exec(`
    INSERT INTO test_designs (id, owner_id, name, shareable, saved_at, created_at)
      VALUES ('d1', 'owner', 'Harbour', 1, 1, 1);
    INSERT INTO tabs (id, name, data, updated_at) VALUES ('t1', 'Site', '{"elements":[]}', 1);
    INSERT INTO design_tabs (design_id, tab_id, order_index, added_at) VALUES ('d1', 't1', 0, 1);
    INSERT INTO test_share_links (code, design_id, role, level, tab_id, created_at) VALUES ('JOIN', 'd1', 'view', 'participate', NULL, 1);
    INSERT INTO test_share_links (code, design_id, role, tab_id, created_at) VALUES ('LOOK', 'd1', 'view', NULL, 1);
  `);
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
});

afterEach(() => vi.restoreAllMocks());

describe('starting a section thread', () => {
  it('makes the host with the first comment, named and anchored, for a Participant', async () => {
    seed();
    const res = await post('section-thread-s1', 'Shorter headline?', {
      owner: 'guest',
      code: 'JOIN',
    });
    expect(res.status).toBe(201);
    const host = (await hostOf('section-thread-s1'))!;
    expect(host).toMatchObject({
      type: 'annotation',
      siteAnchor: { pageId: 'home', sectionId: 's1' },
      label: 'Hero on Home',
    });
    expect(host.commentThread!.comments.map((c) => c.text)).toEqual(['Shorter headline?']);
  });

  it('tells the room the bare host, then the comment without its author id', async () => {
    seed();
    await post('section-thread-s1', 'One');
    await Promise.all(pending);
    expect(relayed.ops).toHaveLength(1);
    const op = relayed.ops[0] as {
      kind: string;
      tabId: string;
      op: { kind: string; element: Host };
    };
    expect(op).toMatchObject({ kind: 'el', tabId: 't1', op: { kind: 'add' } });
    expect(op.op.element.id).toBe('section-thread-s1');
    expect(op.op.element.commentThread).toBeUndefined();
    const [delta] = relayed.deltas as {
      elementId: string;
      delta: { kind: string; comment: Comment };
    }[];
    expect(delta).toMatchObject({ elementId: 'section-thread-s1', delta: { kind: 'comment-add' } });
    expect(delta!.delta.comment.authorId).toBeUndefined();
  });

  it('adds a second comment to the same host, telling the room only the comment', async () => {
    seed();
    await post('section-thread-s1', 'One');
    await Promise.all(pending);
    relayed.ops = [];
    expect((await post('section-thread-s1', 'Two')).status).toBe(201);
    await Promise.all(pending);
    expect(relayed.ops).toHaveLength(0);
    expect((await hostOf('section-thread-s1'))!.commentThread!.comments).toHaveLength(2);
    const stored = (await db.getTab(sql.env, 'd1', 't1'))!.elements;
    expect(stored.filter((e) => e.id === 'section-thread-s1')).toHaveLength(1);
  });

  it('anchors a header thread to the first page and names it by itself', async () => {
    seed();
    expect((await post('section-thread-hdr', 'Logo bigger', { token: 'tok_1' })).status).toBe(201);
    expect(await hostOf('section-thread-hdr')).toMatchObject({
      siteAnchor: { pageId: 'home', sectionId: 'hdr' },
      label: 'Header',
    });
  });

  it('refuses a Viewer, a section the site does not hold, and a tab with no site', async () => {
    seed();
    expect((await post('section-thread-s1', 'x', { owner: 'looker', code: 'LOOK' })).status).toBe(
      403,
    );
    expect((await post('section-thread-gone', 'x')).status).toBe(404);
    seed([], false);
    expect((await post('section-thread-s1', 'x')).status).toBe(404);
    expect(await hostOf('section-thread-s1')).toBeUndefined();
  });

  it('replies, resolves and reopens a section thread through the thread verbs', async () => {
    seed();
    const res = await post('section-thread-s1', 'One', { owner: 'guest', code: 'JOIN' });
    const { comment } = await res.json<{ comment: Comment }>();
    const verb = (path: string, body?: unknown) =>
      handleDesigns(
        makeTestRouteContext('POST', `/api/designs/d1/tabs/t1/comments/${comment.id}/${path}`, {
          env: sql.env,
          owner: 'guest',
          headers: { 'X-Share-Code': 'JOIN' },
          ...(body ? { body } : {}),
          waitUntil: (p) => void pending.push(p),
        }),
      );
    expect((await verb('reply', { text: 'Two' })).status).toBe(201);
    expect((await verb('resolve')).status).toBe(204);
    expect((await hostOf('section-thread-s1'))!.commentThread).toMatchObject({ resolved: true });
    expect((await verb('reopen')).status).toBe(204);
    expect((await hostOf('section-thread-s1'))!.commentThread!.comments).toHaveLength(2);
  });
});
