// The changeset records of this app's own SQLite: @liveworkspace/api-core's store, bound to its table's item column.

import {
  createChangesetStore,
  type ChangesetFields,
} from '@liveworkspace/api-core/changeset-store';
import type { ElementOp } from '@livesites/design';
import { CHANGESET_MERGE_PAGE } from '@livesites/api-schema';
import type { SiteEnv } from '../types';

export type { ChangesetFingerprints } from '@liveworkspace/api-core/changeset-store';

export type ChangesetRecord = ChangesetFields & { siteId: string };

export type MergeEntry = { record: ChangesetRecord; ops: ElementOp[] };

export const {
  insertChangesetStatement,
  insertChangesetPartStatement,
  lastChangesetRev,
  getChangeset,
  getChangesetPart,
  listChangesets,
  changesetMergePages,
  deleteOldChangesets,
} = createChangesetStore<SiteEnv, ChangesetRecord, ElementOp>({
  db: (env) => env.SITE_DB,
  column: 'site_id',
  idKey: 'siteId',
  mergePage: CHANGESET_MERGE_PAGE,
});
