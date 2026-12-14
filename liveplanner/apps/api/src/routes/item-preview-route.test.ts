import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../person/profiles', () => import('../test-profiles'));
import { clearTestProfiles, setTestProfile } from '../test-profiles';
import type { ItemPreviewResponse, ItemResponse } from '@liveplanner/api-schema';
import { ITEM_TYPES, presetSetup, type Item } from '@liveplanner/items';
import { sqliteD1, testShareLink, type SqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';
import { handleProjects } from './projects';

// The card as the Inbox draws it (docs/specs/026-plan/items.md "In the Inbox", Work Tracker 1611): what its Detailed
// face shows, for an Editor, a Participant, a Viewer and an agent alike; a tab-scoped link only for its tab's cards;
// nobody without access; a card in the Trash, archived or gone not found; read only.

let sql: SqliteD1;

type Who = { owner?: string | null; code?: string; agent?: boolean };

async function call<T = unknown>(method: string, path: string, body?: unknown, who: Who = {}) {
  const pending: Promise<unknown>[] = [];
  const ctx = makeTestRouteContext(method, `/api/projects/p1${path}`, {
    env: sql.env,
    owner: who.owner === undefined ? 'owner' : who.owner,
    ...(who.code ? { headers: { 'X-Share-Code': who.code } } : {}),
    ...(who.agent ? { token: { id: 'tok-1' } } : {}),
    ...(body === undefined ? {} : { body }),
    waitUntil: (p) => void pending.push(p),
  });
  const res = await handleProjects(ctx);
  await Promise.all(pending);
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : null) as T };
}

const make = async (fields: Item['fields'], type = 'task') =>
  (await call<ItemResponse>('POST', '/items', { type, fields })).body.item;

const preview = (itemId: string, who: Who = {}, query = '') =>
  call<ItemPreviewResponse>('GET', `/items/${itemId}/preview${query}`, undefined, who);

beforeEach(() => {
  sql = sqliteD1();
  (sql.env as unknown as { PLAN_ROOM: unknown }).PLAN_ROOM = {
    idFromName: (n: string) => n,
    get: () => ({ fetch: async () => new Response(null, { status: 204 }) }),
  };
  clearTestProfiles();
  setTestProfile('owner', 'Webber', '#3b82f6');
  setTestProfile('visitor', 'Vee', '#16a34a');
  const board = {
    id: 'b1',
    type: 'shape',
    shape: 'plan-board',
    x: 0,
    y: 0,
    width: 800,
    height: 500,
    planBoard: presetSetup('bug-triage'),
  };
  sql.sql.exec(`INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at)
                VALUES ('p1', 'owner', 'Plan', 1, 1, 1)`);
  sql.sql
    .prepare(`INSERT INTO tabs (id, name, data, updated_at) VALUES ('t1', 'Board', ?, 1)`)
    .run(JSON.stringify({ elements: [board] }));
  sql.sql.exec(
    `INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('p1', 't1', 0, 1)`,
  );
  testShareLink(sql, 'p1', 'PART', 'participate');
  testShareLink(sql, 'p1', 'LOOK', 'view');
  testShareLink(sql, 'p1', 'TAB1', 'edit', 'never', 't1');
});

describe('GET /items/:itemId/preview', () => {
  it('answers the card as its Detailed face shows it', async () => {
    // The plan's catalogue: Task, with an App field its Detailed face shows and a Notes field it hides.
    const task = ITEM_TYPES.find((t) => t.id === 'task')!;
    const itemTypes = {
      version: 1,
      types: [
        {
          ...task,
          prefix: 'WI',
          fields: [...task.fields, 'f-app', 'f-notes'],
          custom: [
            { id: 'f-app', label: 'App', kind: 'multichoice', options: ['liveplanner'] },
            { id: 'f-notes', label: 'Notes', kind: 'text' },
          ],
          display: {
            detailed: {
              head: ['type', 'key'],
              headEnd: ['priority'],
              body: ['description', 'f-app', 'labels'],
              footEnd: ['assignee'],
            },
          },
        },
      ],
    };
    expect((await call('PUT', '/item-types', { itemTypes })).status).toBe(200);
    const card = await make({
      title: 'Inbox picture',
      description: 'Shows **the card**, not the board.',
      priority: 'high',
      labels: ['inbox'],
      status: 'todo',
      'f-app': ['liveplanner'],
      'f-notes': 'hidden from the face',
    });
    const res = await preview(card.id);
    expect(res.status).toBe(200);
    expect(res.body.preview).toMatchObject({
      ref: `WI-${card.key}`,
      title: 'Inbox picture',
      type: { id: 'task', label: 'Task' },
      priority: { level: 'high', label: 'High' },
      description: 'Shows the card, not the board.',
      fields: [{ label: 'App', value: 'liveplanner' }],
      labels: [{ name: 'inbox' }],
    });
    expect(JSON.stringify(res.body)).not.toContain('hidden from the face');
    // Nothing beyond the face: no fields map, no comments, no history.
    expect(Object.keys(res.body.preview).sort()).toEqual([
      'assignee',
      'description',
      'fields',
      'labels',
      'priority',
      'ref',
      'title',
      'type',
    ]);
  });

  it('answers an Editor, a Participant, a Viewer and an agent alike', async () => {
    const card = await make({ title: 'Seen by all', priority: 'low' });
    for (const who of [
      {},
      { owner: 'visitor', code: 'PART' },
      { owner: 'visitor', code: 'LOOK' },
      { agent: true },
    ]) {
      const res = await preview(card.id, who);
      expect(res.status).toBe(200);
      expect(res.body.preview.title).toBe('Seen by all');
    }
  });

  it('refuses someone with no access', async () => {
    const card = await make({ title: 'Private' });
    const res = await preview(card.id, { owner: 'stranger' });
    expect(res.status).toBe(403);
    expect(JSON.stringify(res.body)).not.toContain('Private');
  });

  it('confines a tab-scoped link to the cards its tab shows', async () => {
    const bug = await make({ title: 'On the tab', status: 'new' }, 'bug');
    const task = await make({ title: 'Off the tab', status: 'todo' });
    sql.sql.prepare(`UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = 't1'`).run(
      JSON.stringify({
        elements: [
          {
            id: 'c1',
            type: 'shape',
            shape: 'plan-card',
            x: 0,
            y: 0,
            width: 240,
            height: 120,
            planCard: { itemId: bug.id },
          },
        ],
      }),
    );
    const who = { owner: 'visitor', code: 'TAB1' };
    expect((await preview(bug.id, who, '?tabId=t1')).status).toBe(200);
    expect((await preview(task.id, who, '?tabId=t1')).body).toMatchObject({
      error: 'item_not_found',
    });
  });

  it('answers a card in the Trash, archived or not in the plan as not found', async () => {
    const trashed = await make({ title: 'Binned', status: 'todo' });
    await call('POST', `/items/${trashed.id}`, { set: { status: 'trash', trashedFrom: 'todo' } });
    const archived = await make({ title: 'Shelved', status: 'todo' });
    await call('POST', `/items/${archived.id}`, { set: { archived: true } });
    for (const id of [trashed.id, archived.id, 'nope']) {
      const res = await preview(id);
      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({ error: 'item_not_found' });
    }
  });

  it('is read only', async () => {
    const card = await make({ title: 'Read only' });
    expect((await call('POST', `/items/${card.id}/preview`)).status).toBe(405);
  });
});
