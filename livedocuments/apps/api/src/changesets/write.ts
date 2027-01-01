import { CHANGESET_PART_MAX_BYTES } from '@livedocuments/api-schema';
import {
  diffToElementOps,
  elementFingerprint,
  invertElementOps,
  type Element,
  type PageCopy,
  type Tab,
} from '@livedocuments/document';
import {
  createChangesetWrite,
  type ChangesetWrite as SharedWrite,
} from '@liveworkspace/api-core/changesets/write';
import {
  agentVersionStatement,
  insertChangesetPartStatement,
  insertChangesetStatement,
  isTabRevStale,
  revFromBatch,
  tabWriteStatements,
  type ChangesetRecord,
} from '../db';
import { queueAgentChanged } from '../document-room/automations/version-events';
import { asTabWriter, writerOf } from '@liveworkspace/automations/room';
import { TabTooLargeError } from '../limits';
import { relayChangeset } from '../room-client';
import type { DocumentEnv } from '../types';
import { changesetRoomOp } from './room-op';

// One changeset's write (docs/specs/024-agents/blueprints/agent-changesets.md "The pipeline" steps 7 to 10), shared by
// a submit and a revert.

export type { ChangesetAuthor as Author } from '@liveworkspace/api-core/changesets/write';

type ChangesetWrite = SharedWrite<Tab, 'document'> & {
  // Statements that run first in the write's batch, before the tab moves (the version a restore keeps of what it
  // replaces, versions/restore.ts), so they land with it or not at all.
  preStatements?: D1PreparedStatement[];
  // The pages whose slides `preStatements` copied, for the open editors' decks.
  copiedPages?: readonly PageCopy[];
};

export const writeChangeset = createChangesetWrite<
  DocumentEnv,
  Element,
  Tab,
  ChangesetRecord,
  'document',
  ChangesetWrite
>({
  noun: 'document',
  linkTable: 'document_tabs',
  db: (env) => env.DOCUMENT_DB,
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
  firstStatements: (env, w, now) => [
    ...(w.preStatements ?? []),
    // An agent's burst starts with the tab as it found it kept as a version (VH4).
    ...(w.tokenId && w.stored
      ? [
          agentVersionStatement(env, {
            tabId: w.tabId,
            tokenId: w.tokenId,
            author: w.author,
            now,
          }),
        ]
      : []),
  ],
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
  roomFields: (w) => ({ copiedPages: w.copiedPages }),
});
