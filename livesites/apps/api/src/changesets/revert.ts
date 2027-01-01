import {
  createChangesetRevert,
  type RevertArgs as SharedArgs,
} from '@liveworkspace/api-core/changesets/revert';
import type { Element, Tab } from '@livesites/design';
import { getChangesetPart, lastChangesetRev, type ChangesetRecord } from '../db';
import { readRoomSelections } from '../room-client';
import type { SiteDTO, SiteEnv } from '../types';
import { afterChangeset } from './after';
import type { FrontDoor } from './front-door';
import { planRevert } from './plans';
import { readStoredTab } from './stored-tab';
import { writeChangeset } from './write';

// A revert (docs/specs/024-agents/agent-changesets.md "Revert"): anyone with edit access to the tab may; a person's is
// never held, a token's is.

type RevertArgs = SharedArgs<SiteEnv, 'site', SiteDTO, ChangesetRecord, FrontDoor>;

export const revertChangeset = createChangesetRevert<
  SiteEnv,
  'site',
  SiteDTO,
  Element,
  Tab,
  ChangesetRecord,
  FrontDoor,
  RevertArgs,
  { lint: null }
>({
  noun: 'site',
  getChangesetPart: (...args) => getChangesetPart(...args),
  readStoredTab,
  lastChangesetRev: (...args) => lastChangesetRev(...args),
  planRevert,
  readSelections: (...args) => readRoomSelections(...args),
  writeChangeset: (env, w) => writeChangeset(env, { ...w, stored: w.stored! }),
  after: afterChangeset,
  // What the history keeps of the revert.
  textFor: ({ id, previousRev, rev }) => `rev ${previousRev} -> ${rev} · changeset ${id}`,
  confinedRefusal: null,
  lint: () => ({ lint: null }),
  noLint: { lint: null },
  writeFields: () => ({}),
});
