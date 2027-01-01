import { describeOutbox } from '@liveworkspace/api-core/testing/outbox-suite';
import { fakeIndex, outboxKit } from '@liveworkspace/api-core/testing/outbox-kit';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Element } from '@liveknowledge/document';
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
  articleCount: 1,
});

const { started, box: anyBox, actionOn: anyActionOn } = outboxKit<SqliteD1>(outbox);
const box = (id: string, extra?: Record<string, unknown>) =>
  anyBox(id, extra) as unknown as Element;
const actionOn = (id: string) => anyActionOn(id) as unknown as Element;

// What a document pushes to the index (document-outbox.ts): the triggers key each change in the write's own transaction,
// and a drain pushes the keys with this app's key. Real SQLite (test-sqlite-d1.ts); the index is a recording fake.

describe('the outbox', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('pushes an action’s due day for its Inbox row, and none for one without (Work Tracker 1487)', async () => {
    const db = started();
    const dated = box('a', {
      action: {
        ...(actionOn('a') as unknown as { action: Record<string, unknown> }).action,
        due: '2026-12-03',
      },
    });
    await upsertTab(db.env, 'P', { id: 't1', name: 'Board', elements: [dated, actionOn('b')] }, 0);
    const index = fakeIndex();
    await drainOutbox(db.env, 'P', index.client);
    const [first, second] = index.collab[0]!.push.actions;
    expect(first).toMatchObject({ elementId: 'a', due: '2026-12-03' });
    expect('due' in second!).toBe(false);
  });
});
