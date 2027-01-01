// A pull file read as a document, offline and read-only (docs/specs/015-api/blueprints/cli.md "Addressing", CLI70):
// @liveworkspace/cli-kit's, with the views the api renders.

import { resolveTab, tabListOf } from '@livedocuments/agent-verbs';
import { INVALID_VIEW_VALUE_ERROR, VIEW_REQUIRED } from '@livedocuments/api-schema';
import { headerFactsOf, overviewView, renderView } from '@livedocuments/document-views';
import { createCanvasView, createPullFileViews } from '@liveworkspace/cli-kit/item/pull-file-views';
import { ITEM } from '../item';
import { PULL_FILES } from '../sync/pull-file';

export type { ViewInput } from '@liveworkspace/cli-kit/item/pull-file-views';

export const { pullFileOf, pullFileView } = createPullFileViews({
  item: ITEM,
  files: PULL_FILES,
  logged: 'document',
  resolveTab,
  tabListOf,
  headerFactsOf,
  overviewView,
  savedAtOf: (file) => file.livedocumentsSync.pulledAt,
  tabView: createCanvasView({
    renderView,
    required: VIEW_REQUIRED,
    invalidValue: INVALID_VIEW_VALUE_ERROR,
  }),
});
