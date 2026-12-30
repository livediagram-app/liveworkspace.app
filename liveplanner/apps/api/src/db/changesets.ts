// The changeset records of this app's own SQLite: @liveworkspace/api-core's store, bound to its table's item column.

import {
  createChangesetStore,
  type ChangesetFields,
} from '@liveworkspace/api-core/changeset-store';
import type { ElementOp } from '@liveplanner/project';
import { CHANGESET_MERGE_PAGE } from '@liveplanner/api-schema';
import type { PlanEnv } from '../types';

export type { ChangesetFingerprints } from '@liveworkspace/api-core/changeset-store';

export type ChangesetRecord = ChangesetFields & { projectId: string };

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
} = createChangesetStore<PlanEnv, ChangesetRecord, ElementOp>({
  db: (env) => env.PLAN_DB,
  column: 'plan_id',
  idKey: 'projectId',
  mergePage: CHANGESET_MERGE_PAGE,
});
