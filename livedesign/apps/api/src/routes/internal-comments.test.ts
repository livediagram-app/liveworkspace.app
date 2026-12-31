import { describeInternalComments } from '@liveworkspace/api-core/testing/internal-comments-suite';
import { upsertTab } from '../db/tabs';
import { sqliteD1 } from '../test-sqlite-d1';
import { handleInternalItems } from './internal-items';

// The data export's comments route over this app's real store.
describeInternalComments({
  item: 'design',
  upsertTab,
  startItem: (db, id, owner, name) =>
    db.sql
      .prepare(
        'INSERT INTO test_designs (id, owner_id, name, shareable, saved_at, created_at) VALUES (?, ?, ?, 0, 1, 1)',
      )
      .run(id, owner, name),
  sqliteD1,
  handleInternalItems,
});
