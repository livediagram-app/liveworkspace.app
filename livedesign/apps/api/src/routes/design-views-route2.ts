// Design views over REST (docs/specs/024-agents/design-views.md "Where views are made";
// blueprint "REST"): `?view=` on the tab GET and on the design GET, answered after the same gate and
// redaction as the plain read, as text or (`json=1`) as JSON.
import {
  DESIGN_VIEW_NAMES,
  LINT_VIEW_NAME,
  TAB_VIEW_NAMES,
  VIEW_PARAMETERS,
  VIEW_REQUIRED,
  type DesignViewName,
  type TabViewName,
} from '@livedesign/api-schema';
import { formatLintReport, lintTab } from '@livedesign/page-lint';
import { componentRefIds, isKnownElement, type DesignComponent } from '@livedesign/design';
import {
  componentsView,
  FIND_QUERY_MAX_LENGTH,
  headerFactsOf,
  OVERVIEW_TAB_BATCH,
  overviewView,
  REF_INPUT_MAX_LENGTH,
  renderView,
  VIEW_BUDGET_MAX,
  VIEW_SLOW_MS,
} from '@livedesign/design-views';
import { createItemViews, type ParsedItemView } from '@liveworkspace/api-core/routes/item-views';
import { redactTabForCommunity } from '@liveworkspace/community/app';
import { lintLog } from '../changesets/lint';
import { readComponents } from '../db/components';
import { getTab, tabBodiesInOrder } from '../db/tabs';
import { json, textPlain } from '../responses';
import { readRoomSelections } from '../room-client';
import { reportServerEvent } from '../server-telemetry';
import type { DesignEnv, DesignDTO, TabDTO } from '../types';
import type { DesignRouteContext } from './context';

export type ParsedView = ParsedItemView<TabViewName, DesignViewName>;

const TITLE_CASE: Record<DesignViewName | TabViewName | typeof LINT_VIEW_NAME, string> = {
  lint: 'Lint',
  overview: 'Overview',
  components: 'Components',
  outline: 'Outline',
  graph: 'Graph',
  layout: 'Layout',
  comments: 'Comments',
  show: 'Show',
  find: 'Find',
  pages: 'Pages',
};

const viewed = (env: DesignEnv, view: keyof typeof TITLE_CASE) =>
  reportServerEvent(env, 'Agent', 'Viewed', TITLE_CASE[view]);

// The mains a tab's instances draw (docs/specs/024-agents/design-views.md "The outline"), read only when it holds an
// instance, so every other view costs no extra read. Only the mains this tab uses: what a tab-scoped reader may see.
// A read that fails leaves the instances named by id (`main not loaded`) rather than failing the view.
async function tabComponents(
  env: DesignEnv,
  tab: TabDTO,
): Promise<{ components?: DesignComponent[] }> {
  if (componentRefIds(tab.elements).length === 0) return {};
  try {
    return { components: await readComponents(env, { tabIds: [tab.id] }) };
  } catch (err) {
    console.warn('[views] components unavailable', { tab: tab.id, error: String(err) });
    return {};
  }
}

// The `components` view (docs/specs/024-agents/design-views.md "The views"): the design's library, after the design
// GET's gate and scope redaction; a tab-scoped reader gets only the mains their tab uses.
async function answerComponents(
  ctx: DesignRouteContext,
  parsed: ParsedView,
  design: DesignDTO,
  tabScope: string | null,
): Promise<Response> {
  const started = Date.now();
  const components = await readComponents(ctx.env, tabScope === null ? {} : { tabIds: [tabScope] });
  const result = componentsView(design, components, {
    budget: parsed.request.budget,
    door: parsed.request.door,
  });
  console.info('[views] components', {
    doc: design.id,
    components: components.length,
    scoped: tabScope !== null,
    ms: Date.now() - started,
  });
  ctx.waitUntil?.(viewed(ctx.env, 'components'));
  return parsed.json ? json(result.json) : textPlain(result.text);
}

export const { parseViewQuery, answerTabView, answerOverview } = createItemViews<
  DesignEnv,
  DesignRouteContext,
  'design',
  DesignDTO,
  TabDTO,
  TabViewName,
  DesignViewName,
  ReturnType<typeof lintTab>,
  ReturnType<typeof headerFactsOf>
>({
  noun: 'design',
  json,
  textPlain,
  tabViews: TAB_VIEW_NAMES,
  itemViews: DESIGN_VIEW_NAMES,
  parameters: VIEW_PARAMETERS,
  required: VIEW_REQUIRED,
  diffAnswer: 'diff is computed by the CLI: livedesign tab diff',
  limits: {
    budget: VIEW_BUDGET_MAX,
    ref: REF_INPUT_MAX_LENGTH,
    find: FIND_QUERY_MAX_LENGTH,
    slowMs: VIEW_SLOW_MS,
    overviewBatch: OVERVIEW_TAB_BATCH,
  },
  lint: {
    run: (tab, design) => lintTab(tab, { log: lintLog({ designId: design.id, tabId: tab.id }) }),
    text: formatLintReport,
  },
  render: renderView,
  readForRender: tabComponents,
  isKnownElement,
  readSelections: readRoomSelections,
  getTab,
  tabBodiesInOrder,
  // A Community visitor's overview counts what they can read: no comment threads, no people
  // (docs/specs/025-community/community.md "Viewing a post's design").
  overviewTab: (tab, community) => (community ? redactTabForCommunity(tab) : tab),
  factsOf: headerFactsOf,
  overview: overviewView,
  answerItemView: answerComponents,
  viewed,
});
