// A setting change in an item's outbox (Work Tracker 1657): written in the batch that changes the setting, sent beside
// the edits as a `setting_changed` event, and a key that does not read is done.
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { APP_EVENTS_MAX, type IndexAppClient } from '@liveworkspace/index-client';
import { ItemDb } from './item-db';
import {
  drainIndexOutbox,
  editKeyOf,
  SETTING_CHANGED_KIND,
  settingChangeKeyOf,
  settingChangeOf,
  settingChangeStatement,
} from './outbox';
import { nodeItemSql, nodeTransaction } from './test-sqlite';

const change = {
  key: 'k-1',
  actorId: 'user_a',
  actorName: 'Ann Lee',
  agent: { name: 'Claude', via: 'mcp' as const },
  setting: { name: 'AI Editing', to: 'Edit Any Page', from: 'Suggest Edits Only' },
  at: 7,
};

function recordingIndex() {
  const events: unknown[] = [];
  const client = {
    pushEvents: async (_id: string, sent: unknown[]) => void events.push(...sent),
  } as unknown as IndexAppClient;
  return { client, events };
}

const source = {
  collab: async () => ({ threads: [], actions: [] }),
  summary: async () => ({ summary: {}, updatedAt: 0 }),
};

describe('a setting change in the outbox', () => {
  it('reads back as the event it was written as', () => {
    expect(settingChangeOf(settingChangeKeyOf(change))).toEqual({
      type: 'setting_changed',
      ...change,
    });
    const person = { ...change, agent: null, actorName: null };
    expect(settingChangeOf(settingChangeKeyOf(person))).toEqual({
      type: 'setting_changed',
      key: 'k-1',
      actorId: 'user_a',
      setting: change.setting,
      at: 7,
    });
  });

  it('never writes a change with no key, no words or nobody behind it', () => {
    expect(() => settingChangeKeyOf({ ...change, key: 'a:b' })).toThrow(TypeError);
    expect(() =>
      settingChangeKeyOf({ ...change, setting: { name: 'AI Editing', to: '', from: 'x' } }),
    ).toThrow(TypeError);
    expect(() => settingChangeKeyOf({ ...change, actorId: '' })).toThrow(TypeError);
  });

  it('takes a key that does not read as done', () => {
    for (const key of [
      'not json',
      'null',
      JSON.stringify({ ...change, key: '' }),
      JSON.stringify({ ...change, actorId: 5 }),
      JSON.stringify({ ...change, setting: null }),
      JSON.stringify({ ...change, at: 'soon' }),
    ])
      expect(settingChangeOf(key)).toBeNull();
    // An agent part that does not read leaves the person's change.
    expect(settingChangeOf(JSON.stringify({ ...change, agent: { name: '' } }))?.agent).toBe(
      undefined,
    );
  });

  it('is written by the statement into the room’s outbox, in the batch that changes the setting', async () => {
    const raw = new DatabaseSync(':memory:');
    raw.exec(
      'CREATE TABLE outbox (id INTEGER PRIMARY KEY, document_id TEXT, kind TEXT, key TEXT, attempts INTEGER NOT NULL DEFAULT 0, retry_at INTEGER NOT NULL DEFAULT 0)',
    );
    const db = new ItemDb(nodeItemSql(raw), {
      transaction: nodeTransaction(raw),
      ensureSchema: () => {},
      onWrite: () => {},
    }).asD1();
    await db.batch([
      settingChangeStatement(db, { table: 'outbox', itemColumn: 'document_id' }, 'D', change),
    ]);
    const rows = raw.prepare('SELECT document_id, kind, key FROM outbox').all();
    expect(rows).toEqual([
      { document_id: 'D', kind: SETTING_CHANGED_KIND, key: settingChangeKeyOf(change) },
    ]);
  });

  it('goes to the index beside the edits, in one events push', async () => {
    const { client, events } = recordingIndex();
    const rows = [
      { id: 1, kind: 'edit', key: editKeyOf('user_a', 5) },
      { id: 2, kind: SETTING_CHANGED_KIND, key: settingChangeKeyOf(change) },
      { id: 3, kind: SETTING_CHANGED_KIND, key: 'broken' },
    ];
    const out = await drainIndexOutbox('D', rows, client, source);
    expect(out).toMatchObject({ done: expect.arrayContaining([1, 2, 3]), pushes: 1, more: false });
    expect(events).toEqual([
      { type: 'edited', actorId: 'user_a', at: 5 },
      { type: 'setting_changed', ...change },
    ]);
  });

  it('counts against the one push’s cap with the edits', async () => {
    const { client, events } = recordingIndex();
    const rows = [
      ...Array.from({ length: APP_EVENTS_MAX }, (_, i) => ({
        id: i + 1,
        kind: 'edit',
        key: editKeyOf(`user_${i}`, i),
      })),
      { id: APP_EVENTS_MAX + 1, kind: SETTING_CHANGED_KIND, key: settingChangeKeyOf(change) },
    ];
    const out = await drainIndexOutbox('D', rows, client, source);
    expect(events).toHaveLength(APP_EVENTS_MAX);
    expect(out.more).toBe(true);
    expect(out.done).not.toContain(APP_EVENTS_MAX + 1);
  });
});
