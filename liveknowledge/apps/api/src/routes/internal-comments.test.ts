import { describeInternalComments } from '@liveworkspace/api-core/testing/internal-comments-suite';
import { upsertTab } from '../db/tabs';
import { liveDoc } from '../db/test-image-fixtures';
import { sqliteD1 } from '../test-sqlite-d1';
import { handleInternalItems } from './internal-items';

// The data export's comments route over this app's real store.
describeInternalComments({
  item: 'document',
  upsertTab,
  startItem: (db, id, owner, name) => liveDoc(db.sql, id, owner, name),
  sqliteD1,
  handleInternalItems,
});
