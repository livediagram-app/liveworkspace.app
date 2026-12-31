// The changeset records of this app's own SQLite: @liveworkspace/api-core's store, bound to its table's item column.

import {
  createChangesetStore,
  type ChangesetFields,
} from '@liveworkspace/api-core/changeset-store';
import type { ElementOp } from '@livedesign/design';
import { CHANGESET_MERGE_PAGE } from '@livedesign/api-schema';
import type { DesignEnv } from '../types';

export type { ChangesetFingerprints } from '@liveworkspace/api-core/changeset-store';

export type ChangesetRecord = ChangesetFields & { designId: string };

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
} = createChangesetStore<DesignEnv, ChangesetRecord, ElementOp>({
  db: (env) => env.DESIGN_DB,
  column: 'design_id',
  idKey: 'designId',
  mergePage: CHANGESET_MERGE_PAGE,
});
