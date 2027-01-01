// `pull <project> [--to <dir>] [--svg]` (docs/specs/015-api/blueprints/cli.md "Pull and push", CLI27): @liveworkspace/cli-kit's,
// over this CLI's pull file.

import { resolveProject } from '@liveplanner/agent-verbs';
import { revOfEtag, type ProjectResponse } from '@liveplanner/api-schema';
import { PROJECT_ENVELOPE_KIND, PROJECT_SCHEMA_VERSION } from '@liveplanner/project';
import { createPull, createSnapshot } from '@liveworkspace/cli-kit/item/pull';
import { ITEM } from '../item';
import { PULL_FILES, type PullFile } from '../sync/pull-file';

const readProjectSnapshot = createSnapshot({
  item: ITEM,
  fieldsOf: ({ id, name }: ProjectResponse['project']) => ({ id, name }),
  tabHashes: PULL_FILES.tabHashes,
  revOfEtag,
});

export const pullProject = createPull({
  item: ITEM,
  files: PULL_FILES,
  resolveItem: resolveProject,
  readSnapshot: readProjectSnapshot,
  fileFor: (project, tabs, sync): PullFile => ({
    kind: PROJECT_ENVELOPE_KIND,
    schemaVersion: PROJECT_SCHEMA_VERSION,
    exportedAt: sync.pulledAt,
    project: { ...project, tabs },
    liveplannerSync: sync,
  }),
  unsent: 'name, theme or background',
});
