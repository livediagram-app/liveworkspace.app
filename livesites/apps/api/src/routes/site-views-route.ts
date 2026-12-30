// Site views over REST (docs/specs/024-agents/site-views.md "Where views are made"; blueprint "REST"): `?view=` on
// the tab GET (`comments`, its threads) and on the site GET (`overview`, a line a tab), answered after the same gate
// and redaction as the plain read, as text or (`json=1`) as JSON. The site itself is read as a view by the agents' own
// doors (@livesites/site-views siteView), from the plain read.
import {
  ELEMENT_VIEW_WORDS,
  INVALID_VIEW_VALUE_ERROR,
  isElementViewName,
  isSiteItemViewName,
  isTabViewName,
  isViewDoor,
  SITE_VIEW_NAMES,
  tabEtag,
  TAB_VIEW_NAMES,
  UNKNOWN_VIEW_ERROR,
  VIEW_BUDGET_MAX,
  VIEW_PARAMETERS,
  VIEW_QUERY,
  type ViewDoor,
  type ViewName,
} from '@livesites/api-schema';
import {
  buildViewModel,
  commentsView,
  headerFactsOf,
  OVERVIEW_TAB_BATCH,
  overviewView,
  VIEW_SLOW_MS,
  type OverviewTabInput,
} from '@livesites/site-views';
import { redactTabForCommunity } from '@liveworkspace/community/app';
import { getTab, tabBodiesInOrder } from '../db/tabs';
import { elementsRetired, json, textPlain } from '../responses';
import { reportServerEvent } from '../server-telemetry';
import type { SiteDTO, SiteEnv, TabDTO } from '../types';
import type { SiteRouteContext } from './context';

export type ParsedView = {
  options: { budget?: number; door: ViewDoor; all: boolean };
  json: boolean;
};

type Scope = 'tab' | 'site';

const FLAG_PARAMETERS: ReadonlySet<string> = new Set(['json', 'all']);

function viewsLog(
  level: 'info' | 'warn',
  fingerprint: string,
  fields: Record<string, unknown>,
): void {
  if (level === 'warn') console.warn(fingerprint, fields);
  else console.info(fingerprint, fields);
}

function refuse(parameter: string, error: string, message: string): Response {
  viewsLog('info', '[views] invalid request', { parameter, error });
  return json({ error, message }, { status: 400 });
}

// A view this door does not serve: one of a tab's drawn elements in words that say what to read instead, any other with
// the names it takes.
function unknownView(view: string, scope: Scope): Response {
  if (isElementViewName(view)) {
    viewsLog('info', '[views] elements-retired', { view });
    return elementsRetired(ELEMENT_VIEW_WORDS);
  }
  const names = scope === 'tab' ? TAB_VIEW_NAMES : SITE_VIEW_NAMES;
  return refuse('view', UNKNOWN_VIEW_ERROR, `view takes ${names.join(', ')} here`);
}

// The view a request asks for, a 400 naming what is wrong, or null for the plain read.
export function parseViewQuery(url: URL, scope: Scope): ParsedView | Response | null {
  const query = url.searchParams;
  const view = query.get(VIEW_QUERY.view);
  if (view === null) return null;
  const served = scope === 'tab' ? isTabViewName(view) : isSiteItemViewName(view);
  if (!served) return unknownView(view, scope);
  const allowed = VIEW_PARAMETERS[view as ViewName];
  for (const parameter of new Set(query.keys())) {
    if (!allowed.some((p) => p === parameter)) {
      return refuse(
        parameter,
        INVALID_VIEW_VALUE_ERROR,
        `${parameter} does not apply to view ${view}`,
      );
    }
    if (FLAG_PARAMETERS.has(parameter) && query.get(parameter) !== '1') {
      return refuse(parameter, INVALID_VIEW_VALUE_ERROR, `${parameter} takes 1`);
    }
  }
  const budgetText = query.get(VIEW_QUERY.budget);
  const budget = budgetText === null ? undefined : Number(budgetText);
  if (
    budget !== undefined &&
    !(Number.isInteger(budget) && budget >= 1 && budget <= VIEW_BUDGET_MAX)
  ) {
    return refuse(
      'budget',
      INVALID_VIEW_VALUE_ERROR,
      `budget takes a whole number from 1 to ${VIEW_BUDGET_MAX}`,
    );
  }
  const door = query.get(VIEW_QUERY.door) ?? 'cli';
  if (!isViewDoor(door)) return refuse('door', INVALID_VIEW_VALUE_ERROR, 'door takes cli or mcp');
  return {
    options: { budget, door, all: query.get(VIEW_QUERY.all) === '1' },
    json: query.get(VIEW_QUERY.json) === '1',
  };
}

function countViewed(ctx: SiteRouteContext, view: 'Comments' | 'Overview'): void {
  ctx.waitUntil?.(reportServerEvent(ctx.env, 'Agent', 'Viewed', view));
}

// A tab's comment threads, after the tab GET's gate and redaction.
export function answerTabView(
  ctx: SiteRouteContext,
  parsed: ParsedView,
  siteItem: SiteDTO,
  tab: TabDTO,
): Response {
  const started = Date.now();
  const model = buildViewModel(tab, { rev: tab.rev, tabIds: siteItem.tabs.map((t) => t.id) });
  const view = commentsView(model, parsed.options);
  const ms = Date.now() - started;
  const elements = tab.elements.length;
  viewsLog('info', '[views] rendered comments', {
    doc: siteItem.id,
    tab: tab.id,
    elements,
    chars: view.text.length,
    ms,
  });
  if (ms > VIEW_SLOW_MS) viewsLog('warn', '[views] slow comments', { ms, elements });
  countViewed(ctx, 'Comments');
  const headers = { ETag: tabEtag(tab.rev) };
  return parsed.json ? json(view.json, { headers }) : textPlain(view.text, { headers });
}

async function inScopeFacts(
  env: SiteEnv,
  siteItem: SiteDTO,
  tabScope: string | null,
  community: boolean,
) {
  const tabIds = siteItem.tabs.map((t) => t.id);
  const facts = new Map<string, ReturnType<typeof headerFactsOf>>();
  let batches = 0;
  const take = (tabs: readonly TabDTO[]) => {
    for (const tab of tabs) {
      // A Community visitor's overview counts what they can read: no comment threads, no people
      // (docs/specs/025-community/community.md "Viewing a post's design").
      const seen = community ? redactTabForCommunity(tab) : tab;
      facts.set(tab.id, headerFactsOf(seen, { rev: tab.rev, tabIds }));
    }
  };
  if (tabScope !== null) {
    const tab = await getTab(env, siteItem.id, tabScope);
    batches = 1;
    if (tab) take([tab]);
    return { facts, batches };
  }
  for (let offset = 0; ; offset += OVERVIEW_TAB_BATCH) {
    const page = await tabBodiesInOrder(env, siteItem.id, offset, OVERVIEW_TAB_BATCH);
    batches++;
    take(page);
    if (page.length < OVERVIEW_TAB_BATCH) return { facts, batches };
  }
}

// The overview, after the site GET's gate and scope redaction: in-scope tab bodies are read a batch at a time and
// reduced to their header facts; out-of-scope tabs are never read.
export async function answerOverview(
  ctx: SiteRouteContext,
  parsed: ParsedView,
  siteItem: SiteDTO,
  tabScope: string | null,
  community = false,
): Promise<Response> {
  const started = Date.now();
  const { facts, batches } = await inScopeFacts(ctx.env, siteItem, tabScope, community);
  const tabs: OverviewTabInput[] = siteItem.tabs.flatMap((summary): OverviewTabInput[] => {
    if (summary.outOfScope) return [{ id: summary.id, outOfScope: true }];
    const tabFacts = facts.get(summary.id);
    return tabFacts === undefined ? [] : [{ id: summary.id, outOfScope: false, facts: tabFacts }];
  });
  const result = overviewView(siteItem, tabs, {
    now: Date.now(),
    budget: parsed.options.budget,
    door: parsed.options.door,
  });
  viewsLog('info', '[views] overview', {
    doc: siteItem.id,
    tabs: tabs.length,
    batches,
    ms: Date.now() - started,
  });
  countViewed(ctx, 'Overview');
  return parsed.json ? json(result.json) : textPlain(result.text);
}
