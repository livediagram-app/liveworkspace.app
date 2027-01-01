// `push <file>` (docs/specs/015-api/blueprints/cli.md "Pull and push", CLI28): @liveworkspace/cli-kit's, over this CLI's
// pull file and its changeset write.

import { submitChangeset } from '@liveknowledge/agent-verbs';
import { articlesOf, type Tab } from '@liveknowledge/document';
import { createPush } from '@liveworkspace/cli-kit/item/push';
import { ITEM } from '../item';
import { PULL_FILES } from '../sync/pull-file';

export type { PushInput } from '@liveworkspace/cli-kit/item/push';

// Whether a tab holds writing of its own, which a tab made from its elements alone comes out without.
const holdsWriting = (tab: Tab): boolean =>
  Object.values(articlesOf(tab)).some((flow) =>
    flow.blocks?.some((b) =>
      'runs' in b ? b.runs.some((r) => r.text.trim() !== '') : b.type !== 'zone',
    ),
  );

export const pushFile = createPush({
  item: ITEM,
  files: PULL_FILES,
  submit: (ctx, { itemId, tabId, tabName }, replace, flags) =>
    submitChangeset(ctx, { documentId: itemId, tabId, tabName, doc: itemId }, { replace }, flags),
  unsent: 'name, writing, theme or background',
  writing: { field: 'articles', holds: holdsWriting },
});
