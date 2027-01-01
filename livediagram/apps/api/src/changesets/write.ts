import { CHANGESET_PART_MAX_BYTES } from '@livediagram/api-schema';
import {
  diffToElementOps,
  elementFingerprint,
  invertElementOps,
  type Element,
  type Tab,
} from '@livediagram/document';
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
import { AGENT_CHANGED_EVENT } from '@livediagram/document/automations';
import { lockTabWrite } from '../whole-tab-lock';
import { asTabWriter, queueEvent, writerOf } from '@liveworkspace/automations/room';
import { TabTooLargeError } from '../limits';
import { relayChangeset, relayTabStyle } from '../room-client';
import type { DocumentEnv } from '../types';
import { changesetRoomOp } from './room-op';

// One changeset's write (docs/specs/024-agents/blueprints/agent-changesets.md "The pipeline" steps 7 to 10), shared by
// a submit and a revert.

export type { ChangesetAuthor as Author } from '@liveworkspace/api-core/changesets/write';

type ChangesetWrite = SharedWrite<Tab, 'document'> & {
  // The agent's name for the record (CS49); null for a person.
  agentName?: string | null;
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
  // A changeset writes the tab whole, so it is locked like a save (docs/specs/013-workspace/share-roles.md "The collab
  // key"): a token changes nobody's reactions, responses or dots, a person's revert only their own.
  lockWrite: (env, w) =>
    lockTabWrite(
      env,
      w.documentId,
      w.tabId,
      w.next,
      w.stored?.tab ?? null,
      w.tokenId ? null : w.author.id,
      'changeset',
    ),
  stampTab: (next) => next,
  recordFields: (w) => ({ agentName: w.tokenId ? (w.agentName ?? null) : null }),
  tabChange: (stored, next) => {
    // The sources record rides the tab (diagram-sources.md "Writing the record"): a re-read whose drawing is the same
    // but whose files changed still writes, and the editors with the tab open hear the record.
    const sourcesChanged = recordOf(stored.sources) !== recordOf(next.sources);
    // A restyle may change only the tab's own fields (a finish on a tab whose elements carry none): still a write.
    const style = styleChangeOf(stored, next);
    if (!sourcesChanged && !style) return null;
    return {
      roomFields: sourcesChanged ? { sources: next.sources ?? null } : {},
      // After the changeset op, so an editor recolours the elements and then takes the theme they were recoloured for.
      afterRelay: style
        ? (env, documentId, tabId) =>
            relayTabStyle(env, documentId, tabId, style.patch, style.clear)
        : null,
    };
  },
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
  tokenWrote: (env, w, id, now) =>
    queueEvent(env, {
      id: `agent:${id}`,
      kind: AGENT_CHANGED_EVENT,
      at: now,
      tab: w.tabId,
      ...writerOf(w.author, w.tokenId ? { name: w.tokenName } : null),
    }),
  roomFields: () => ({}),
});

// The Tab Style fields of a tab (docs/specs/011-theme/canvas-and-theme-dialog.md): what a `style` changeset changes
// besides elements, and what the editors must hear of it. Only a style changes them on an existing tab.
const TAB_STYLE_FIELDS = [
  'theme',
  'backgroundColor',
  'backgroundPattern',
  'patternColor',
  'backgroundOpacity',
  'finish',
  'font',
] as const;

// The style fields `next` changed from `before`, as a tab-meta patch and the fields it removed; null when none changed.
export function styleChangeOf(
  before: Tab,
  next: Tab,
): { patch: Record<string, unknown>; clear: string[] } | null {
  const patch: Record<string, unknown> = {};
  const clear: string[] = [];
  for (const key of TAB_STYLE_FIELDS) {
    if (JSON.stringify(before[key]) === JSON.stringify(next[key])) continue;
    if (next[key] === undefined) clear.push(key);
    else patch[key] = next[key];
  }
  return Object.keys(patch).length > 0 || clear.length > 0 ? { patch, clear } : null;
}

// A sources record as compared for a change: its time of reading left out, so a re-read of the same files is no change.
function recordOf(sources: unknown): string {
  if (sources === undefined || sources === null) return '';
  const { readAt: _readAt, ...rest } = sources as Record<string, unknown>;
  return JSON.stringify(rest);
}
