import { describeOutbox } from '@liveworkspace/api-core/testing/outbox-suite';
import { outboxKit } from '@liveworkspace/api-core/testing/outbox-kit';
import { describe, expect, it, vi } from 'vitest';

import { deleteTabRow, swapTabData, upsertTab } from '../db/tabs';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { ACCOUNTS_ENV, fakeAccounts } from '../test-accounts';
import { siteShares } from './tab-shares';
import {
  DRAIN_TABS,
  drainOutbox,
  itemSummaryOf,
  readContentSummary,
  SITE_OUTBOX,
} from './site-outbox';

const outbox = {
  item: 'site',
  sqliteD1,
  shape: 'square',
};

describeOutbox({
  ...outbox,
  OUTBOX: SITE_OUTBOX,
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

// What a site pushes to the index (site-outbox.ts): the triggers key each change in the write's own transaction,
// and a drain pushes the keys with this app's key. Real SQLite (test-sqlite-d1.ts); the index is a recording fake.

describe('readContentSummary', () => {
  // docs/specs/013-workspace/empty-site-cleanup.md: a site's sections are no elements, and the clean-up must never
  // take them.
  it('counts a site with a section alone as content, with something to draw', async () => {
    const db = started();
    const site = { sections: [{ id: 's1' }] };
    await upsertTab(db.env, 'P', { id: 't', name: 'T', elements: [], site } as never, 0);
    expect((await readContentSummary(db.env, 'P')).summary).toMatchObject({
      hasContent: true,
      firstTabCount: 1,
    });
  });

  it('counts a component library as content', async () => {
    const db = started();
    await upsertTab(db.env, 'P', { id: 't', name: 'T', elements: [] }, 0);
    db.sql.exec(`INSERT INTO components (id, data, updated_at) VALUES ('c', '{}', 1)`);
    expect((await readContentSummary(db.env, 'P')).summary.hasContent).toBe(true);
  });

  it('keeps the count when another holder of a shared tab or a Participant writes it', async () => {
    const db = started();
    const site = { sections: [{ id: 's1' }] };
    await upsertTab(db.env, 'P', { id: 't', name: 'T', elements: [], site } as never, 0);
    const count = () => db.sql.prepare('SELECT element_count AS n FROM tabs').get()!.n;
    const data = JSON.stringify({ elements: [], site });
    const { rev, updated_at: updatedAt } = db.sql
      .prepare('SELECT rev, updated_at FROM tabs')
      .get() as { rev: number; updated_at: number };
    expect(
      await swapTabData(db.env, 'P', 't', { rev, updatedAt }, data, JSON.parse(data) as never),
    ).toBe(true);
    expect(count()).toBe(1);
    await siteShares.receive(db.env, 'P', 'Q', [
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
