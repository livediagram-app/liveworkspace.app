import { describeOutbox } from '@liveworkspace/api-core/testing/outbox-suite';
import { outboxKit } from '@liveworkspace/api-core/testing/outbox-kit';
import { describe, expect, it, vi } from 'vitest';

import { deleteTabRow, swapTabData, upsertTab } from '../db/tabs';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { ACCOUNTS_ENV, fakeAccounts } from '../test-accounts';
import { designShares } from './tab-shares';
import {
  DRAIN_TABS,
  drainOutbox,
  itemSummaryOf,
  readContentSummary,
  DESIGN_OUTBOX,
} from './design-outbox';

const outbox = {
  item: 'design',
  sqliteD1,
  shape: 'square',
};

describeOutbox({
  ...outbox,
  OUTBOX: DESIGN_OUTBOX,
  DRAIN_TABS,
  drainOutbox,
  readContentSummary,
  itemSummaryOf,
  upsertTab,
  deleteTabRow,
  inbox: true,
  closers: true,
  namesRows: true,
  contentRule: true,
  images: false,
  reportedSaves: () => {
    const accounts = fakeAccounts();
    vi.stubGlobal('fetch', accounts.fetch);
    return { env: ACCOUNTS_ENV, activity: accounts.activity };
  },
  articleCount: null,
});

const { started } = outboxKit<SqliteD1>(outbox);

// What a design pushes to the index (design-outbox.ts): the triggers key each change in the write's own transaction,
// and a drain pushes the keys with this app's key. Real SQLite (test-sqlite-d1.ts); the index is a recording fake.

describe('readContentSummary', () => {
  // docs/specs/013-workspace/empty-design-cleanup.md: neither is an element, and the clean-up must never take them.
  it.each([
    ['a photo', { photos: { p1: { width: 1, height: 1, layers: [{ id: 'l' }] } } }],
    ['a model', { models: { p1: { parts: [{ id: 'a' }] } } }],
  ])('counts %s alone as content, with something to draw', async (_name, held) => {
    const db = started();
    await upsertTab(db.env, 'P', { id: 't', name: 'T', elements: [], ...held } as never, 0);
    const read = async () => (await readContentSummary(db.env, 'P')).summary;
    expect(await read()).toMatchObject({ hasContent: true, firstTabCount: 1 });
    // A tab stored before they were counted is read for them.
    db.sql.exec('UPDATE tabs SET element_count = 0');
    expect((await read()).hasContent).toBe(true);
  });

  it('is empty with a photo or a model holding nothing, or one malformed', async () => {
    const db = started();
    const blank = { photos: { p1: { layers: [] }, p2: 'x' }, models: { p3: { parts: [] } } };
    await upsertTab(db.env, 'P', { id: 't', name: 'T', elements: [], ...blank } as never, 0);
    expect((await readContentSummary(db.env, 'P')).summary.hasContent).toBe(false);
  });

  it('counts a component library as content', async () => {
    const db = started();
    await upsertTab(db.env, 'P', { id: 't', name: 'T', elements: [] }, 0);
    db.sql.exec(`INSERT INTO components (id, data, updated_at) VALUES ('c', '{}', 1)`);
    expect((await readContentSummary(db.env, 'P')).summary.hasContent).toBe(true);
  });

  it('keeps the count when another holder of a shared tab or a Participant writes it', async () => {
    const db = started();
    const photos = { p1: { layers: [{ id: 'l' }] } };
    await upsertTab(db.env, 'P', { id: 't', name: 'T', elements: [], photos } as never, 0);
    const count = () => db.sql.prepare('SELECT element_count AS n FROM tabs').get()!.n;
    const data = JSON.stringify({ elements: [], photos });
    const { rev, updated_at: updatedAt } = db.sql
      .prepare('SELECT rev, updated_at FROM tabs')
      .get() as { rev: number; updated_at: number };
    expect(
      await swapTabData(db.env, 'P', 't', { rev, updatedAt }, data, JSON.parse(data) as never),
    ).toBe(true);
    expect(count()).toBe(1);
    await designShares.receive(db.env, 'P', 'Q', [
      {
        kind: 'body',
        tabId: 't',
        name: 'T',
        data,
        updatedAt: Date.now() + 60_000,
        members: ['Q'],
      },
    ]);
    expect(count()).toBe(1);
  });
});
