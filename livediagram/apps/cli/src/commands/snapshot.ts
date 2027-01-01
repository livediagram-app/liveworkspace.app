// A document as `pull` and `sync` read it (docs/specs/015-api/blueprints/cli.md "Pull and push"; repository-link
// blueprint "One sync pass" step 7), each tab kept as a read copy (CLI24, RL15): @liveworkspace/cli-kit's.

import { revOfEtag, type DocumentResponse } from '@livediagram/api-schema';
import { createSnapshot } from '@liveworkspace/cli-kit/item/pull';
import { ITEM } from '../item';
import { PULL_FILES } from '../sync/pull-file';

export const readDocumentSnapshot = createSnapshot({
  item: ITEM,
  fieldsOf: ({ id, name, presentation }: DocumentResponse['document']) => ({
    id,
    name,
    presentation: presentation ?? null,
  }),
  tabHashes: PULL_FILES.tabHashes,
  revOfEtag,
});
