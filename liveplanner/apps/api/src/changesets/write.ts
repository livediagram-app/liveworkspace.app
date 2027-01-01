import { CHANGESET_PART_MAX_BYTES, type RoomOp } from '@liveplanner/api-schema';
import {
  diffToElementOps,
  elementFingerprint,
  invertElementOps,
  type Element,
  type Tab,
} from '@liveplanner/project';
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

import { TabTooLargeError } from '../limits';
import { relayChangeset, relayRoomOps } from '../room-client';
import type { PlanEnv } from '../types';
import { changesetRoomOp } from './room-op';

// One changeset's write (docs/specs/024-agents/blueprints/agent-changesets.md "The pipeline" steps 7 to 10), shared by
// a submit and a revert.

export type { ChangesetAuthor as Author } from '@liveworkspace/api-core/changesets/write';

type ChangesetWrite = SharedWrite<Tab, 'project'>;

export const writeChangeset = createChangesetWrite<
  PlanEnv,
  Element,
  Tab,
  ChangesetRecord,
  'project',
  ChangesetWrite
>({
  noun: 'project',
  linkTable: 'plan_tabs',
  db: (env) => env.PLAN_DB,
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
  tabChange: (stored, next) => {
    // A rebuilt Dashboard's layout (docs/specs/012-collaboration/collab-race-hardening.md "A Dashboard's layout travels
    // as deltas"): relayed whole so open editors take it, and a write on its own even when no element changed (a layout
    // of notes and tabs has none).
    const dashboard = rebuiltDashboard(stored, next);
    // A restyled tab's own look (agent-changesets.md "Style"): a write even when no element changed (a theme picked
    // again over hand-set colours, a font on an empty tab), relayed as the tab-meta an editor's own pick sends.
    const look = restyledLook(stored, next);
    if (!dashboard && !look) return null;
    return {
      roomFields: dashboard ? { dashboard } : {},
      // After the element ops, so an editor takes the new colours and the theme they belong to in the order they were
      // made.
      afterRelay: look
        ? (env, projectId, tabId) =>
            relayRoomOps(env, projectId, [{ kind: 'tab-meta', tabId, ...look }], '[changeset]')
        : null,
    };
  },
  firstStatements: () => [],
  besideTab: null,
  addTab: (_env, _w, write) => write(),
  tokenWrote: () => {},
  roomFields: () => ({}),
});

// The layout an existing tab now has, when the changeset changed it; null otherwise (a created tab carries its
// fields whole in `tab`).
function rebuiltDashboard(stored: Tab, next: Tab): Tab['dashboard'] | null {
  if (!next.dashboard) return null;
  return JSON.stringify(stored.dashboard) === JSON.stringify(next.dashboard)
    ? null
    : next.dashboard;
}

// The tab's own look fields: what a theme, a finish or a font pick sets beside the element colours.
const LOOK_FIELDS = [
  'theme',
  'finish',
  'font',
  'backgroundColor',
  'backgroundPattern',
  'patternColor',
  'backgroundOpacity',
] as const;

// The look an existing tab now has, as a tab-meta patch and the fields it cleared; null when it is as stored (a
// created tab carries its fields whole in `tab`).
function restyledLook(
  stored: Tab,
  next: Tab,
): Pick<Extract<RoomOp, { kind: 'tab-meta' }>, 'patch' | 'clear'> | null {
  const patch: Partial<Omit<Tab, 'elements'>> = {};
  const clear: string[] = [];
  for (const key of LOOK_FIELDS) {
    if (stored[key] === next[key]) continue;
    if (next[key] === undefined) clear.push(key);
    else Object.assign(patch, { [key]: next[key] });
  }
  if (Object.keys(patch).length === 0 && clear.length === 0) return null;
  return { patch, ...(clear.length ? { clear } : {}) };
}
