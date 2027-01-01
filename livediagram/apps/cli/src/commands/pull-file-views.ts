// A pull file read as a document, offline and read-only (docs/specs/015-api/blueprints/cli.md "Addressing", CLI70):
// @liveworkspace/cli-kit's, with the views the api renders.

import type { PullFile } from '@livediagram/repository-link';
import { resolveTab, tabListOf } from '@livediagram/agent-verbs';
import { INVALID_VIEW_VALUE_ERROR, VIEW_REQUIRED } from '@livediagram/api-schema';
import { headerFactsOf, overviewView, renderView } from '@livediagram/document-views';
import { createCanvasView, createPullFileViews } from '@liveworkspace/cli-kit/item/pull-file-views';
import { ITEM } from '../item';
import { PULL_FILES } from '../sync/pull-file';

export type { ViewInput } from '@liveworkspace/cli-kit/item/pull-file-views';

// A mirror file holds no time: its overview is dated by its newest tab (repository-link blueprint RL10).
function savedAtOf(file: PullFile): number {
  if (file.livediagramSync.pulledAt !== undefined) return file.livediagramSync.pulledAt;
  const updated = file.document.tabs.map((t): unknown => Reflect.get(t, 'updatedAt'));
  return Math.max(0, ...updated.filter((at): at is number => typeof at === 'number'));
}

export const { pullFileOf, pullFileView } = createPullFileViews({
  item: ITEM,
  files: PULL_FILES,
  logged: 'document',
  resolveTab,
  tabListOf,
  headerFactsOf,
  overviewView,
  savedAtOf,
  tabView: createCanvasView({
    renderView,
    required: VIEW_REQUIRED,
    invalidValue: INVALID_VIEW_VALUE_ERROR,
  }),
});
