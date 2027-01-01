// The pull file (docs/specs/015-api/blueprints/cli.md "The pull file", CLI27, CLI28):
// @liveworkspace/cli-kit's, over the editor's `liveknowledge.document` envelope plus `liveknowledgeSync`.

import { canonicalJson, isValidTab, parseDocumentEnvelope } from '@liveknowledge/document';
import { createPullFile, type PullSync } from '@liveworkspace/cli-kit/item/pull-file';
import type { DocumentEnvelope } from '@liveknowledge/document';
import { ITEM } from '../item';

export type PullFile = DocumentEnvelope & { liveknowledgeSync: PullSync };

export const PULL_FILES = createPullFile({
  item: ITEM,
  syncKey: 'liveknowledgeSync',
  parseEnvelope: parseDocumentEnvelope,
  itemOf: (envelope: DocumentEnvelope) => envelope.document,
  isValidTab: (tab) => isValidTab(tab),
  canonicalJson,
  wrongKind: 'not a liveknowledge document',
});
