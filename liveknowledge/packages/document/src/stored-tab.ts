// The stored-tab migrations (@liveworkspace/document-model/stored-tab) with a knowledgebase page's own steps: every
// entry point (the api worker, the offline store, a file import) runs these.
import { createStoredTabMigration } from '@liveworkspace/document-model/stored-tab';
import { withArticleContinuous } from './continuous-article';
import { withContinuousPageWidth } from './continuous-page-width';
import { withKnowledgebasePage } from './knowledgebase-page';
import { withoutPageLooks } from './page-looks';
import { withSettledCover } from './page-cover';
import { withSettledIcon } from './page-icon';
import { withSettledLabels } from './page-labels';
import type { Tab } from './index';

export const { migrateStoredTab, migrateIncomingTab } = createStoredTabMigration({
  // A page's own background, style and lock are not in liveknowledge (./page-looks): read without them.
  // An article that arrives on paper sheets reads as one continuous page (./continuous-article).
  // A page's cover, its icon and its labels keep what of them is valid (./page-cover, ./page-icon, ./page-labels).
  settle: (tab) =>
    withSettledLabels(
      withSettledIcon(withSettledCover(withArticleContinuous(withoutPageLooks(tab)))),
    ),
  finish: <T extends object>(tab: T): T => {
    // A continuous page stored at its first width (856 px) reads at the continuous width, its height, zones and margin
    // notes moved to match (./continuous-page-width), over the settled writing and elements.
    const widened = withContinuousPageWidth(tab as T & Tab);
    // A tab with nothing on it and no page of a kind (an agent's, a script's, an older client's) is an empty
    // knowledgebase page (docs/specs/030-knowledgebase/describe-to-set-up.md "The start screen"): it opens as an
    // article page.
    return withKnowledgebasePage(widened);
  },
});
