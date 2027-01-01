import { describeOutbox } from '@liveworkspace/api-core/testing/outbox-suite';

import { deleteTabRow, upsertTab } from '../db/tabs';
import { sqliteD1 } from '../test-sqlite-d1';
import { accountsServiceFor } from '../test-accounts-service';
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
  shape: 'signpost',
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
  inbox: false,
  closers: true,
  namesRows: false,
  contentRule: false,
  images: true,
  reportedSaves: () => {
    const env = {};
    return { env, activity: accountsServiceFor(env).activity };
  },
  articleCount: 0,
});

// What a document pushes to the index (document-outbox.ts): the triggers key each change in the write's own transaction,
// and a drain pushes the keys with this app's key. Real SQLite (test-sqlite-d1.ts); the index is a recording fake.
