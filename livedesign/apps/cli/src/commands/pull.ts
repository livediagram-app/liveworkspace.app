// `pull <doc> [--to <dir>] [--svg]` (docs/specs/015-api/blueprints/cli.md "Pull and push", CLI27): @liveworkspace/cli-kit's,
// over this CLI's pull file.

import { resolveDesign } from '@livedesign/agent-verbs';
import { revOfEtag, type DesignResponse } from '@livedesign/api-schema';
import { DESIGN_ENVELOPE_KIND, DESIGN_SCHEMA_VERSION } from '@livedesign/design';
import { createPull, createSnapshot } from '@liveworkspace/cli-kit/item/pull';
import { ITEM } from '../item';
import { PULL_FILES, type PullFile } from '../sync/pull-file';

const readDesignSnapshot = createSnapshot({
  item: ITEM,
  fieldsOf: ({ id, name }: DesignResponse['design']) => ({ id, name }),
  tabHashes: PULL_FILES.tabHashes,
  revOfEtag,
});

export const pullDesign = createPull({
  item: ITEM,
  files: PULL_FILES,
  resolveItem: resolveDesign,
  readSnapshot: readDesignSnapshot,
  fileFor: (design, tabs, sync): PullFile => ({
    kind: DESIGN_ENVELOPE_KIND,
    schemaVersion: DESIGN_SCHEMA_VERSION,
    exportedAt: sync.pulledAt,
    design: { ...design, tabs },
    livedesignSync: sync,
  }),
  unsent: 'name, theme or background',
});
