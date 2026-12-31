// Document views over REST (docs/specs/024-agents/document-views.md "Where views are made";
// blueprint "REST"): `?view=` on the tab GET and on the document GET, answered after the same gate and
// redaction as the plain read, as text or (`json=1`) as JSON.
import {
  DOCUMENT_VIEW_NAMES,
  LINT_VIEW_NAME,
  TAB_VIEW_NAMES,
  VIEW_PARAMETERS,
  VIEW_REQUIRED,
  type DocumentViewName,
  type TabViewName,
} from '@liveknowledge/api-schema';
import { formatLintReport, lintTab } from '@liveknowledge/diagram-lint';
import { isKnownElement, withoutDraft } from '@liveknowledge/document';
import {
  FIND_QUERY_MAX_LENGTH,
  headerFactsOf,
  OVERVIEW_TAB_BATCH,
  overviewView,
  REF_INPUT_MAX_LENGTH,
  renderView,
  VIEW_BUDGET_MAX,
  VIEW_SLOW_MS,
} from '@liveknowledge/document-views';
import { createItemViews } from '@liveworkspace/api-core/routes/item-views';
import { lintLog } from '../changesets/lint';
import { redactPageForCommunity } from '../community-redact';
import { getTab, tabBodiesInOrder } from '../db/tabs';
import { json, textPlain } from '../responses';
import { readRoomSelections } from '../room-client';
import { reportServerEvent } from '../server-telemetry';
import type { DocumentEnv, DocumentDTO, TabDTO } from '../types';
import type { DocumentRouteContext } from './context';

const TITLE_CASE: Record<DocumentViewName | TabViewName | typeof LINT_VIEW_NAME, string> = {
  lint: 'Lint',
  overview: 'Overview',
  outline: 'Outline',
  graph: 'Graph',
  layout: 'Layout',
  comments: 'Comments',
  show: 'Show',
  find: 'Find',
  pages: 'Pages',
};

export const { parseViewQuery, answerTabView, answerOverview } = createItemViews<
  DocumentEnv,
  DocumentRouteContext,
  'document',
  DocumentDTO,
  TabDTO,
  TabViewName,
  DocumentViewName,
  ReturnType<typeof lintTab>,
  ReturnType<typeof headerFactsOf>
>({
  noun: 'document',
  json,
  textPlain,
  tabViews: TAB_VIEW_NAMES,
  itemViews: DOCUMENT_VIEW_NAMES,
  parameters: VIEW_PARAMETERS,
  required: VIEW_REQUIRED,
  diffAnswer: 'diff is computed by the CLI: liveknowledge tab diff',
  limits: {
    budget: VIEW_BUDGET_MAX,
    ref: REF_INPUT_MAX_LENGTH,
    find: FIND_QUERY_MAX_LENGTH,
    slowMs: VIEW_SLOW_MS,
    overviewBatch: OVERVIEW_TAB_BATCH,
  },
  lint: {
    run: (tab, document) =>
      lintTab(tab, { log: lintLog({ documentId: document.id, tabId: tab.id }) }),
    text: formatLintReport,
  },
  render: renderView,
  readForRender: null,
  isKnownElement,
  readSelections: readRoomSelections,
  getTab,
  tabBodiesInOrder,
  // A Community visitor's overview counts what they can read: no comment threads, no people
  // (docs/specs/025-community/community.md "Viewing a post's document").
  // A view reads the saved page: never a draft (docs/specs/030-knowledgebase/editing.md).
  overviewTab: (tab, community) => {
    const saved = withoutDraft(tab);
    return community ? redactPageForCommunity(saved) : saved;
  },
  factsOf: headerFactsOf,
  overview: overviewView,
  answerItemView: null,
  viewed: (env, view) => reportServerEvent(env, 'Agent', 'Viewed', TITLE_CASE[view]),
});
