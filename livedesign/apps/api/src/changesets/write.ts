import { CHANGESET_PART_MAX_BYTES } from '@livedesign/api-schema';
import {
  diffToElementOps,
  elementFingerprint,
  invertElementOps,
  type Element,
  type Tab,
} from '@livedesign/design';
import {
  createChangesetWrite,
  type ChangesetWrite as SharedWrite,
} from '@liveworkspace/api-core/changesets/write';
import {
  insertChangesetPartStatement,
  insertChangesetStatement,
  isTabRevStale,
  revFromBatch,
  tabWriteStatements,
  type ChangesetRecord,
} from '../db';
import { asTabWriter, queueAgentChanged, writerOf } from '@liveworkspace/automations/room';
import { TabTooLargeError } from '../limits';
import { relayChangeset } from '../room-client';
import type { DesignEnv } from '../types';
import { changesetRoomOp } from './room-op';

// One changeset's write (docs/specs/024-agents/blueprints/agent-changesets.md "The pipeline" steps 7 to 10), shared by
// a submit and a revert.

export type { ChangesetAuthor as Author } from '@liveworkspace/api-core/changesets/write';

type ChangesetWrite = SharedWrite<Tab, 'design'>;

export const writeChangeset = createChangesetWrite<
  DesignEnv,
  Element,
  Tab,
  ChangesetRecord,
  'design',
  ChangesetWrite
>({
  noun: 'design',
  linkTable: 'design_tabs',
  db: (env) => env.DESIGN_DB,
  partMaxBytes: CHANGESET_PART_MAX_BYTES,
  diffToElementOps,
  invertElementOps,
  elementFingerprint,
  tabWriteStatements: (...args) => tabWriteStatements(...args),
  insertChangesetStatement: (...args) => insertChangesetStatement(...args),
  insertChangesetPartStatement: (...args) => insertChangesetPartStatement(...args),
  revFromBatch: (...args) => revFromBatch(...args),
  isTabRevStale: (...args) => isTabRevStale(...args),
  isTabTooLarge: (err) => err instanceof TabTooLargeError,
  relay: (env, itemId, op, more) =>
    relayChangeset(env, itemId, changesetRoomOp({ ...op, ...more })),
  lockWrite: null,
  stampTab: (next) => next,
  recordFields: () => ({}),
  tabChange: () => null,
  firstStatements: () => [],
  besideTab: null,
  // A changeset that makes its tab says who made it, for a Tab Added rule.
  addTab: (env, w, write) =>
    asTabWriter(
      env,
      'tab_added',
      async () => writerOf(w.author, w.tokenId ? { name: w.tokenName } : null),
      write,
    ),
  tokenWrote: (env, w, id) =>
    queueAgentChanged(env, {
      key: id,
      tab: w.tabId,
      author: w.author,
      tokenName: w.tokenName ?? null,
    }),
  roomFields: () => ({}),
});
