import {
  createChangesetRevert,
  type RevertArgs as SharedArgs,
} from '@liveworkspace/api-core/changesets/revert';
import type { Element, Tab } from '@liveplanner/project';
import { formatResultLines } from '@liveplanner/edit-operations';
import { getChangesetPart, lastChangesetRev, type ChangesetRecord } from '../db';
import { foreignImageRefusal, foreignTabImages, type ImageWriter } from '../routes/scoped-images';
import { structureChange, structureRefusal } from '../tab-structure';
import { readRoomSelections } from '../room-client';
import type { ProjectDTO, PlanEnv } from '../types';
import { afterChangeset } from './after';
import type { FrontDoor } from './front-door';
import { planRevert } from './plans';
import { readStoredTab } from './stored-tab';
import { writtenFooter } from './submit';
import { writeChangeset } from './write';

// A revert (docs/specs/024-agents/agent-changesets.md "Revert"): anyone with edit access to the tab may; a person's is
// never held, a token's is.

type RevertArgs = SharedArgs<PlanEnv, 'project', ProjectDTO, ChangesetRecord, FrontDoor> & {
  // The one tab a tab-scoped grant reaches: its structure stays as stored (tab-structure.ts).
  scope?: string | null;
  // The author's teams, as their token names them: a tab-scoped grant places its author's own pictures.
  teams: ImageWriter['teams'];
};

export const revertChangeset = createChangesetRevert<
  PlanEnv,
  'project',
  ProjectDTO,
  Element,
  Tab,
  ChangesetRecord,
  FrontDoor,
  RevertArgs,
  object
>({
  noun: 'project',
  getChangesetPart: (...args) => getChangesetPart(...args),
  readStoredTab,
  lastChangesetRev: (...args) => lastChangesetRev(...args),
  planRevert,
  readSelections: (...args) => readRoomSelections(...args),
  writeChangeset: writeChangeset,
  after: afterChangeset,
  textFor: (written, projectId, lint) =>
    [...formatResultLines([]), writtenFooter(written, projectId, lint)].join('\n'),
  confinedRefusal: async (args, stored, next, where) => {
    if (!args.scope) return null;
    const why = structureChange(stored.tab, next, args.scope);
    if (why) return structureRefusal(why, where);
    // Nor a picture beyond its tab (docs/specs/030-forms/forms.md "A tab-scoped Editor's pictures").
    const foreign = await foreignTabImages(
      args.env,
      args.project.id,
      args.scope,
      { id: args.author.id ?? '', teams: args.teams },
      stored.tab,
      next,
    );
    return foreign.size > 0 ? foreignImageRefusal() : null;
  },
  lint: () => ({}),
  noLint: {},
  writeFields: () => ({}),
});
