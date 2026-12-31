// The changeset records of this app's own SQLite: @liveworkspace/api-core's store, bound to its table's item column.

import {
  createChangesetStore,
  type ChangesetFields,
} from '@liveworkspace/api-core/changeset-store';
import type { ElementOp } from '@livediagram/document';
import { CHANGESET_MERGE_PAGE } from '@livediagram/api-schema';
import type { DocumentEnv } from '../types';

export type { ChangesetFingerprints } from '@liveworkspace/api-core/changeset-store';

export type ChangesetRecord = ChangesetFields & { documentId: string; agentName: string | null };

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
} = createChangesetStore<DocumentEnv, ChangesetRecord, ElementOp>({
  db: (env) => env.DOCUMENT_DB,
  column: 'document_id',
  idKey: 'documentId',
  mergePage: CHANGESET_MERGE_PAGE,
  agentName: true,
});
