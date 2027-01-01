// `pull <doc> [--to <dir>] [--svg]` (docs/specs/015-api/blueprints/cli.md "Pull and push", CLI27): @liveworkspace/cli-kit's,
// over this CLI's pull file.

import { resolveDocument } from '@livediagram/agent-verbs';
import { DOCUMENT_ENVELOPE_KIND, DOCUMENT_SCHEMA_VERSION } from '@livediagram/document';
import { createPull } from '@liveworkspace/cli-kit/item/pull';
import { ITEM } from '../item';
import { PULL_FILES, type PullFile } from '../sync/pull-file';
import { readDocumentSnapshot } from './snapshot';

export const pullDocument = createPull({
  item: ITEM,
  files: PULL_FILES,
  resolveItem: resolveDocument,
  readSnapshot: readDocumentSnapshot,
  fileFor: (document, tabs, sync): PullFile => ({
    kind: DOCUMENT_ENVELOPE_KIND,
    schemaVersion: DOCUMENT_SCHEMA_VERSION,
    exportedAt: sync.pulledAt,
    document: { ...document, tabs },
    livediagramSync: sync,
  }),
  unsent: 'name, theme or background',
});
