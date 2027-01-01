// A pull file read as a site, offline and read-only (docs/specs/015-api/blueprints/cli.md "Addressing", CLI70):
// @liveworkspace/cli-kit's, with the views the site has.

import { resolveTab, tabListOf, tabSiteView } from '@livesites/agent-verbs';
import { READ_SITE_DEFAULT_BUDGET } from '@livesites/agent-verbs/mcp';
import type { Tab } from '@livesites/design';
import { buildViewModel, commentsView, headerFactsOf, overviewView } from '@livesites/site-views';
import { CliError } from '@liveworkspace/cli-kit/cli-error';
import { EXIT } from '@liveworkspace/cli-kit/exit-codes';
import {
  createPullFileViews,
  type ViewContext,
  type ViewInput,
} from '@liveworkspace/cli-kit/item/pull-file-views';
import { ITEM } from '../item';
import { PULL_FILES } from '../sync/pull-file';

export type { ViewInput };

// A tab's comments, or its site: the page or section a ref names.
function tabView(tab: Tab, input: ViewInput, context: ViewContext): unknown {
  const budget = input.budget === undefined ? {} : { budget: input.budget };
  if (input.view === 'comments') {
    const view = commentsView(buildViewModel(tab, context), {
      ...budget,
      door: 'cli',
      ...(input.all ? { all: true } : {}),
    });
    return input.json ? { json: view.json } : { text: view.text };
  }
  const view = tabSiteView(tab, {
    budget: READ_SITE_DEFAULT_BUDGET,
    ...budget,
    ...(input.ref === undefined ? {} : { ref: input.ref }),
  });
  // A refusal reads as the site's would.
  if (!view.ok) throw new CliError({ exit: EXIT.notFound, code: view.code, message: view.message });
  return { text: view.text };
}

export const { pullFileOf, pullFileView } = createPullFileViews({
  item: ITEM,
  files: PULL_FILES,
  logged: 'design',
  resolveTab,
  tabListOf,
  headerFactsOf,
  overviewView,
  savedAtOf: (file) => file.livesitesSync.pulledAt,
  tabView,
});
