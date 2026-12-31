import { describeChangesetStore } from '@liveworkspace/api-core/testing/changeset-store-suite';
import { CHANGESET_MERGE_PAGE } from '@livediagram/api-schema';
import { sqliteD1 } from '../test-sqlite-d1';
import * as changesets from './changesets';
import { tabWriteStatements, upsertTab } from './tabs';

// The changeset records in this app's own tables, over every migration.
describeChangesetStore({
  item: 'document',
  sqliteD1,
  changesets,
  mergePage: CHANGESET_MERGE_PAGE,
  tabWriteStatements,
  upsertTab,
  recorded: { agentName: 'Claude' },
});
