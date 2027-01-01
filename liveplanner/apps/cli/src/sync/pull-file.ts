// The pull file (docs/specs/015-api/blueprints/cli.md "The pull file", CLI27, CLI28):
// @liveworkspace/cli-kit's, over the editor's `liveplanner.project` envelope plus `liveplannerSync`.

import { canonicalJson, isValidTab, parseProjectEnvelope } from '@liveplanner/project';
import { createPullFile, type PullSync } from '@liveworkspace/cli-kit/item/pull-file';
import type { ProjectEnvelope } from '@liveplanner/project';
import { ITEM } from '../item';

export type PullFile = ProjectEnvelope & { liveplannerSync: PullSync };

export const PULL_FILES = createPullFile({
  item: ITEM,
  syncKey: 'liveplannerSync',
  parseEnvelope: parseProjectEnvelope,
  itemOf: (envelope: ProjectEnvelope) => envelope.project,
  isValidTab: (tab) => isValidTab(tab),
  canonicalJson,
  wrongKind: 'not a liveplanner plan',
});
