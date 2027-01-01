// The pull file (docs/specs/015-api/blueprints/cli.md "The pull file", CLI27, CLI28):
// @liveworkspace/cli-kit's, over the editor's `livedocuments.document` envelope plus `livedocumentsSync`.

import { canonicalJson, isValidTab, parseDocumentEnvelope } from '@livedocuments/document';
import { createPullFile, type PullSync } from '@liveworkspace/cli-kit/item/pull-file';
import type { DocumentEnvelope } from '@livedocuments/document';
import { ITEM } from '../item';

export type PullFile = DocumentEnvelope & { livedocumentsSync: PullSync };

export const PULL_FILES = createPullFile({
  item: ITEM,
  syncKey: 'livedocumentsSync',
  parseEnvelope: parseDocumentEnvelope,
  itemOf: (envelope: DocumentEnvelope) => envelope.document,
  isValidTab: (tab) => isValidTab(tab),
  canonicalJson,
  wrongKind: 'not a livedocuments document',
});
