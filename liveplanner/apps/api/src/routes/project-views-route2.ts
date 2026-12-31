// Project views over REST (docs/specs/024-agents/project-views.md "Where views are made";
// blueprint "REST"): `?view=` on the tab GET and on the project GET, answered after the same gate and
// redaction as the plain read, as text or (`json=1`) as JSON.
import {
  PROJECT_VIEW_NAMES,
  TAB_VIEW_NAMES,
  VIEW_PARAMETERS,
  VIEW_REQUIRED,
  type ProjectViewName,
  type TabViewName,
} from '@liveplanner/api-schema';
import { isKnownElement } from '@liveplanner/project';
import {
  FIND_QUERY_MAX_LENGTH,
  headerFactsOf,
  OVERVIEW_TAB_BATCH,
  overviewView,
  REF_INPUT_MAX_LENGTH,
  renderView,
  VIEW_BUDGET_MAX,
  VIEW_SLOW_MS,
} from '@liveplanner/project-views';
import { createItemViews, type ParsedItemView } from '@liveworkspace/api-core/routes/item-views';
import { redactPlanTabForCommunity } from '../community-redact';
import { getTab, tabBodiesInOrder } from '../db/tabs';
import { json, textPlain } from '../responses';
import { readRoomSelections } from '../room-client';
import { reportServerEvent } from '../server-telemetry';
import type { PlanEnv, ProjectDTO, TabDTO } from '../types';
import type { PlanRouteContext } from './context';

export type ParsedView = ParsedItemView<TabViewName, ProjectViewName>;

const TITLE_CASE: Record<ProjectViewName | TabViewName, string> = {
  overview: 'Overview',
  outline: 'Outline',
  comments: 'Comments',
  show: 'Show',
  find: 'Find',
};

export const { parseViewQuery, answerTabView, answerOverview } = createItemViews<
  PlanEnv,
  PlanRouteContext,
  'project',
  ProjectDTO,
  TabDTO,
  TabViewName,
  ProjectViewName,
  never,
  ReturnType<typeof headerFactsOf>
>({
  noun: 'project',
  json,
  textPlain,
  tabViews: TAB_VIEW_NAMES,
  itemViews: PROJECT_VIEW_NAMES,
  parameters: VIEW_PARAMETERS,
  required: VIEW_REQUIRED,
  diffAnswer: 'diff is computed by the CLI: liveplanner tab diff',
  limits: {
    budget: VIEW_BUDGET_MAX,
    ref: REF_INPUT_MAX_LENGTH,
    find: FIND_QUERY_MAX_LENGTH,
    slowMs: VIEW_SLOW_MS,
    overviewBatch: OVERVIEW_TAB_BATCH,
  },
  lint: null,
  render: renderView,
  readForRender: null,
  isKnownElement,
  readSelections: readRoomSelections,
  getTab,
  tabBodiesInOrder,
  // A Community visitor's overview counts what they can read: no comment threads, no people
  // (docs/specs/025-community/community.md "Viewing a post's plan").
  overviewTab: (tab, community) => (community ? redactPlanTabForCommunity(tab) : tab),
  factsOf: headerFactsOf,
  overview: overviewView,
  answerItemView: null,
  viewed: (env, view) => reportServerEvent(env, 'Agent', 'Viewed', TITLE_CASE[view]),
});
