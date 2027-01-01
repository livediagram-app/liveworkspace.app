// `pull <doc> [--to <dir>] [--svg]` (docs/specs/015-api/blueprints/cli.md "Pull and push", CLI27): @liveworkspace/cli-kit's,
// over this CLI's pull file.

import { resolveDocument } from '@livedocuments/agent-verbs';
import { revOfEtag, type DocumentResponse } from '@livedocuments/api-schema';
import { DOCUMENT_ENVELOPE_KIND, DOCUMENT_SCHEMA_VERSION } from '@livedocuments/document';
import { createPull, createSnapshot } from '@liveworkspace/cli-kit/item/pull';
import { ITEM } from '../item';
import { PULL_FILES, type PullFile } from '../sync/pull-file';

const readDocumentSnapshot = createSnapshot({
  item: ITEM,
  fieldsOf: ({ id, name, presentation }: DocumentResponse['document']) => ({
    id,
    name,
    presentation: presentation ?? null,
  }),
  tabHashes: PULL_FILES.tabHashes,
  revOfEtag,
});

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
    livedocumentsSync: sync,
  }),
  unsent: 'name, writing, theme or background',
});
