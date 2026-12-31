import { describeInternalComments } from '@liveworkspace/api-core/testing/internal-comments-suite';
import { upsertTab } from '../db/tabs';
import { sqliteD1, testDocument, type SqliteD1 } from '../test-sqlite-d1';
import { handleInternalItems } from './internal-items';

// The data export's comments route over this app's real store.
describeInternalComments({
  item: 'document',
  upsertTab,
  startItem: (db: SqliteD1, id, owner, name) => testDocument(db, id, owner, { name }),
  sqliteD1,
  handleInternalItems,
  shape: 'signpost',
});
