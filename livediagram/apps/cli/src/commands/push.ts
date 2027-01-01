// `push <file>` (docs/specs/015-api/blueprints/cli.md "Pull and push", CLI28): @liveworkspace/cli-kit's, over this CLI's
// pull file and its changeset write.

import { submitChangeset } from '@livediagram/agent-verbs';
import { createPush } from '@liveworkspace/cli-kit/item/push';
import { ITEM } from '../item';
import { PULL_FILES } from '../sync/pull-file';

export type { PushInput } from '@liveworkspace/cli-kit/item/push';

export const pushFile = createPush({
  item: ITEM,
  files: PULL_FILES,
  submit: (ctx, { itemId, tabId, tabName }, replace, flags) =>
    submitChangeset(ctx, { documentId: itemId, tabId, tabName, doc: itemId }, { replace }, flags),
  unsent: 'name, theme or background',
  writing: null,
});
