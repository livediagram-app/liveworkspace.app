import { describeOutbox } from '@liveworkspace/api-core/testing/outbox-suite';
import { outboxKit } from '@liveworkspace/api-core/testing/outbox-kit';
import { describe, expect, it } from 'vitest';

import { deleteTabRow, upsertTab } from '../db/tabs';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { ACCOUNTS_ON, stubAccounts } from '../test-accounts';
import {
  DRAIN_TABS,
  drainOutbox,
  itemSummaryOf,
  readContentSummary,
  DOCUMENT_OUTBOX,
} from './document-outbox';

const outbox = {
  item: 'document',
  sqliteD1,
  shape: 'square',
};

describeOutbox({
  ...outbox,
  OUTBOX: DOCUMENT_OUTBOX,
  DRAIN_TABS,
  drainOutbox,
  readContentSummary,
  itemSummaryOf,
  upsertTab,
  deleteTabRow,
  inbox: true,
  closers: true,
  namesRows: false,
  contentRule: false,
  images: true,
  reportedSaves: () => ({ env: ACCOUNTS_ON, activity: stubAccounts().activity }),
  articleCount: 0,
});

const { started } = outboxKit<SqliteD1>(outbox);

// What a document pushes to the index (document-outbox.ts): the triggers key each change in the write's own transaction,
// and a drain pushes the keys with this app's key. Real SQLite (test-sqlite-d1.ts); the index is a recording fake.

describe('readContentSummary', () => {
  it("reads the first tab's first page kind as its lead, and none before one is chosen", async () => {
    const db = started();
    const deck = { kind: 'slide', id: 'p1', orientation: 'landscape' };
    await upsertTab(
      db.env,
      'P',
      { id: 'd', name: 'Deck', elements: [], pages: [deck] } as never,
      0,
    );
    await upsertTab(
      db.env,
      'P',
      { id: 'a', name: 'Essay', elements: [], pages: [{ kind: 'article', id: 'p2' }] } as never,
      1,
    );
    expect((await readContentSummary(db.env, 'P')).summary.lead).toBe('slide');
    const plain = started();
    await upsertTab(plain.env, 'P', { id: 't', name: 'T', elements: [] }, 0);
    expect((await readContentSummary(plain.env, 'P')).summary.lead).toBeNull();
  });
});

// The index's daily empty clean-up reads `hasContent` (liveworkspace/apps/index/src/purge.ts sweepEmpty).
describe('itemSummaryOf', () => {
  it('carries the leading page kind as `pageKind`, and nothing for none or an unknown one', () => {
    const blank = { firstTabCount: 1, tabCounts: {}, stats: null, hasContent: true };
    expect(itemSummaryOf({ ...blank, lead: 'slide' }).pageKind).toBe('slide');
    expect(itemSummaryOf({ ...blank, lead: 'article' }).pageKind).toBe('article');
    expect(itemSummaryOf({ ...blank, lead: null })).not.toHaveProperty('pageKind');
    expect(itemSummaryOf({ ...blank, lead: 'poster' })).not.toHaveProperty('pageKind');
    expect(itemSummaryOf(blank).mode).toBe('pages');
  });
});
