// A Contact form's card in its plan's room, over SQLite (docs/specs/015-api/api.md "Internal"): one message is one card
// however many times it is sent, a try that races another included.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { presetSetup } from '@liveplanner/items';
import { listItems } from '../db';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { deliverSiteContact, type SiteContactDelivery } from './contact-delivery';

let sql: SqliteD1;
let wrote: ReturnType<typeof vi.fn<() => void>>;
const MESSAGE: SiteContactDelivery = {
  sendId: 'sendAAAAAAAAAAAAAAAAAA',
  siteId: 's1',
  siteName: 'Bakery',
  typeId: 'bug',
  status: 'new',
  title: 'Ada',
  description: 'Message: Two loaves',
  replyTo: null,
};
const deliver = (message: Partial<SiteContactDelivery> = {}) =>
  deliverSiteContact({ env: sql.env, putAway: false, wrote, waitUntil: () => {} }, 'd1', {
    ...MESSAGE,
    ...message,
  });
const cards = () => listItems(sql.env, 'd1');

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  wrote = vi.fn<() => void>();
  sql = sqliteD1();
  (sql.env as unknown as { PLAN_ROOM: unknown }).PLAN_ROOM = {
    idFromName: (n: string) => n,
    get: () => ({ fetch: async () => new Response(null, { status: 204 }) }),
  };
  const fields = ['title', 'status', 'description'];
  const types = [
    { id: 'bug', label: 'Bug', newTitle: 'New bug', glyph: 'bug', color: '#0284c7', fields },
  ];
  sql.sql
    .prepare(
      `INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at) VALUES ('d1', 'owner', 'Ops', 1, 1, 1)`,
    )
    .run();
  sql.sql
    .prepare(`UPDATE plan SET item_types = ? WHERE id = 'd1'`)
    .run(JSON.stringify({ version: 1, types }));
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
  sql.sql
    .prepare(`INSERT INTO tabs (id, name, data, updated_at) VALUES ('board', 'Bugs', ?, 1)`)
    .run(JSON.stringify({ kind: 'board', elements: [board] }));
  sql.sql.exec(
    `INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('d1', 'board', 0, 1)`,
  );
});

describe('deliverSiteContact', () => {
  it('makes one card of a message sent again', async () => {
    expect(await deliver()).toBe('made');
    expect(await deliver()).toBe('made');
    expect(await cards()).toHaveLength(1);
    expect(wrote).toHaveBeenCalledTimes(1);
  });

  it('makes one card of two tries at once', async () => {
    expect(await Promise.all([deliver(), deliver()])).toEqual(['made', 'made']);
    expect(await cards()).toHaveLength(1);
  });

  it('makes a card each for other messages, other sites and ones without an id', async () => {
    await deliver();
    await deliver({ sendId: 'sendBBBBBBBBBBBBBBBBBB' });
    await deliver({ siteId: 's2' });
    await deliver({ sendId: undefined });
    await deliver({ sendId: undefined });
    expect(await cards()).toHaveLength(5);
  });

  it('finds the card already made when its column has gone since', async () => {
    await deliver();
    sql.sql.prepare(`DELETE FROM tabs`).run();
    expect(await deliver()).toBe('made');
    expect(await deliver({ sendId: 'sendBBBBBBBBBBBBBBBBBB' })).toBe('gone');
  });
});
