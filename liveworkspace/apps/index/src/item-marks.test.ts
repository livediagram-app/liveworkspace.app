// The file card's marks on the list read (item-marks.ts): each item's newest edit and live call, on every view but
// the Trash, in one batch over the answer's ids, each statement on its own index.
import type { Item } from '@liveworkspace/index-client';
import type { SQLInputValue } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { buildLastEditQuery, lastEditOf } from './item-marks';
import { body, call, h, makeItem, person, useHarness } from './test-support';

useHarness();

type Page = { items: Item[] };
const list = async (auth: string, query: string) =>
  body<Page>(await call(`/items?${query}`, { auth }));
const MINUTE = 60_000;
let eventN = 0;
const edited = (
  itemId: string,
  actorId: string,
  actorName: string | null,
  at: number,
  detail: string | null = null,
) =>
  h.db.sql
    .prepare(
      `INSERT INTO events (id, app, item_id, actor_id, actor_name, type, title, detail, occurred_at)
       VALUES (?, 'liveplanner', ?, ?, ?, 'edited', 't', ?, ?)`,
    )
    .run(`mk-${eventN++}`, itemId, actorId, actorName, detail, at);
const opened = (itemId: string, actorId: string, at: number) =>
  h.db.sql
    .prepare(
      `INSERT INTO events (id, app, item_id, actor_id, actor_name, type, title, occurred_at)
       VALUES (?, 'liveplanner', ?, ?, 'X', 'opened', 't', ?)`,
    )
    .run(`mk-${eventN++}`, itemId, actorId, at);
const liveCall = (itemId: string, spaceId: string, names: string[]) =>
  h.db.sql
    .prepare(
      `INSERT INTO item_calls (id, item_id, space_id, host_id, share_code, people, names, started_at, ended_at,
         updated_at)
       VALUES (?, ?, ?, 'user_host', NULL, ?, ?, ?, NULL, 1)`,
    )
    .run(`mk-call-${eventN++}`, itemId, spaceId, names.length, JSON.stringify(names), Date.now());

describe('the list read’s marks', () => {
  it('gives each item its newest edit and its live call, null with none', async () => {
    const ada = await person('user_mk_a');
    const now = Date.now();
    const edit = await makeItem(ada.auth, { title: 'Edited' });
    const quiet = await makeItem(ada.auth, { title: 'Quiet' });
    const called = await makeItem(ada.auth, { title: 'Called' });
    edited(edit.id, 'user_sam', 'Sam', now - 10 * MINUTE);
    edited(edit.id, 'user_priya', 'Priya', now - 2 * MINUTE, '{"agent":"Claude Code"}');
    // A newer event of another type never counts as the edit.
    opened(edit.id, 'user_jo', now - MINUTE);
    const space = await makeItem(ada.auth, { title: 'Room', app: 'livehuddle' });
    liveCall(called.id, space.id, ['Priya Shah', 'Sam Roe']);

    const page = await list(ada.auth, 'view=all');
    const by = new Map(page.items.map((i) => [i.title, i]));
    expect(by.get('Edited')!.lastEdit).toEqual({
      editor: { id: 'user_priya', name: 'Priya', agent: 'Claude Code' },
      at: now - 2 * MINUTE,
    });
    expect(by.get('Quiet')!.lastEdit).toBeNull();
    expect(by.get('Quiet')!.call).toBeNull();
    expect(by.get('Called')!.call).toMatchObject({ people: 2, names: ['Priya Shah', 'Sam Roe'] });
    expect(quiet.id).toBeTruthy();
  });

  it('carries them on a folder’s list and on Recent, and leaves them off the Trash', async () => {
    const ada = await person('user_mk_b');
    const folder = await body<{ folder: { id: string } }>(
      await call('/folders', { method: 'POST', auth: ada.auth, body: { name: 'Mk' } }),
    );
    const inside = await makeItem(ada.auth, { title: 'Inside', folderId: folder.folder.id });
    edited(inside.id, 'user_sam', 'Sam', Date.now() - MINUTE);
    const inFolder = await list(ada.auth, `view=all&folder=${folder.folder.id}`);
    expect(inFolder.items[0]!.lastEdit?.editor.name).toBe('Sam');

    await call(`/items/${inside.id}/open`, { method: 'POST', auth: ada.auth });
    const recent = await list(ada.auth, 'view=recent');
    for (const item of recent.items) expect(item).toHaveProperty('lastEdit');

    await call(`/items/${inside.id}`, { method: 'DELETE', auth: ada.auth });
    const trash = await body<Page>(await call('/trash', { auth: ada.auth }));
    expect(trash.items.map((i) => i.title)).toEqual(['Inside']);
    expect(trash.items[0]).not.toHaveProperty('lastEdit');
    expect(trash.items[0]).not.toHaveProperty('call');
  });

  it('reads one probe of events_item an id, never the table', () => {
    const q = buildLastEditQuery(['a', 'b', 'c']);
    expect(q.args).toHaveLength(1);
    const lines = h.db.sql
      .prepare(`EXPLAIN QUERY PLAN ${q.sql}`)
      .all(...(q.args as SQLInputValue[]))
      .map((r) => String((r as { detail: string }).detail));
    console.info(`[item-marks] last edit plan:\n  ${lines.join('\n  ')}`);
    expect(lines.some((l) => l.includes('USING INDEX events_item'))).toBe(true);
    expect(lines.filter((l) => /\bSCAN e\b(?! USING)/.test(l))).toEqual([]);
  });
});

describe('lastEditOf', () => {
  it('reads the editor and the time, and nothing from a malformed row', () => {
    expect(lastEditOf(JSON.stringify(['user_a', 'Ada', null, 5]))).toEqual({
      editor: { id: 'user_a', name: 'Ada' },
      at: 5,
    });
    expect(lastEditOf(null)).toBeNull();
    expect(lastEditOf('not json')).toBeNull();
    expect(lastEditOf(JSON.stringify(['user_a', 'Ada', null, 'soon']))).toBeNull();
    expect(lastEditOf(JSON.stringify([null, 'Ada', null, 5]))).toBeNull();
  });
});
