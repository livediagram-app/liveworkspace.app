import { CHANGESET_PART_MAX_BYTES } from '@livesites/api-schema';
import {
  diffToElementOps,
  elementFingerprint,
  invertElementOps,
  type Element,
  type Tab,
} from '@livesites/design';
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
import { stampContactChoosers } from '@livesites/design/site';
import { queueAgentChanged } from '@liveworkspace/automations/room';
import type { StoredTab } from './stored-tab';
import { sourcePeopleStatements } from '../connected/source-people';
import { TabTooLargeError } from '../limits';
import { relayChangeset } from '../room-client';
import type { SiteEnv } from '../types';
import { changesetRoomOp } from './room-op';

// One changeset's write (docs/specs/024-agents/blueprints/agent-changesets.md "The pipeline" steps 7 to 10), shared by
// a submit and a revert.

export type { ChangesetAuthor as Author } from '@liveworkspace/api-core/changesets/write';

// A write that lost its race is repeated once, from the read (agent-changesets.md "The write path").
export { SUBMIT_ATTEMPTS as WRITE_ATTEMPTS } from '@liveworkspace/api-core/changesets/submit';

const write = createChangesetWrite<
  SiteEnv,
  Element,
  Tab,
  ChangesetRecord,
  'site',
  SharedWrite<Tab, 'site'>
>({
  noun: 'site',
  linkTable: 'site_tabs',
  db: (env) => env.SITE_DB,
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
  // Who chose each Contact form's plan (section-library.md "Who chose the plan"): the stored site's, else this author.
  stampTab: (next, w) => {
    const site = stampContactChoosers(next.site, w.stored?.tab.site, w.author.id);
    return site === next.site ? next : { ...next, site };
  },
  recordFields: () => ({}),
  tabChange: () => null,
  firstStatements: () => [],
  // Who put each connected source on the site (docs/specs/050-connected-content/connected-content.md "What a rule may
  // publish"): it lands with the content it is about, or not at all.
  besideTab: (env, w, next, now) =>
    sourcePeopleStatements(env.SITE_DB, w.stored?.tab.site, next.site, w.author.id, now),
  addTab: (_env, _w, write) => write(),
  tokenWrote: (env, w, id) =>
    queueAgentChanged(env, {
      key: id,
      tab: w.tabId,
      author: w.author,
      tokenName: w.tokenName ?? null,
    }),
  roomFields: () => ({}),
});

// livesites' changesets change a tab that exists, with no summary, base or results to keep.
export const writeChangeset = (
  env: SiteEnv,
  w: Omit<
    SharedWrite<Tab, 'site'>,
    'stored' | 'orderIndex' | 'summary' | 'rebasedOver' | 'results'
  > & { stored: StoredTab },
) =>
  write(env, {
    ...w,
    orderIndex: w.stored.orderIndex,
    summary: null,
    rebasedOver: 0,
    results: [],
  });
