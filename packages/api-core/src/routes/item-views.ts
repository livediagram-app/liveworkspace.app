// Views over REST (each product's docs/specs/024-agents, its views spec's "Where views are made"):
// `?view=` on the tab GET and on the item GET, answered after the same gate and redaction as the plain read, as text or
// (`json=1`) as JSON. A product binds its views, how each renders, and what an overview may read of a tab.

import { personTagFor } from '@liveworkspace/api-kit/person-tag';
import type { HeldSelection } from '@liveworkspace/api-kit/changeset-plans';
import type { RefErrorBody } from '@liveworkspace/api-schema/ref-errors';

/** What a view is asked for, as every product's renderer takes it. */
export type ViewRequestOf<TabView extends string> = {
  view: TabView;
  budget?: number;
  door?: 'cli' | 'mcp';
  only?: string;
  ref?: string;
  q?: string;
  coarse?: boolean;
  style?: boolean;
  all?: boolean;
};
/** `item` names the item view asked for on the item GET, where that is what was asked. */
export type ParsedItemView<TabView extends string, ItemView extends string> = {
  request: ViewRequestOf<TabView>;
  json: boolean;
  item?: ItemView;
};
/** `view=lint`: answered by the lint, not by a renderer. */
export type ParsedLintView = { lint: true; json: boolean };

type Refusal = RefErrorBody | { error: 'invalid_value'; message: string };
/** What is counted as viewed: `lint` only for a product with one. */
type Counted<TabView, ItemView, Report> =
  TabView | ItemView | ([Report] extends [never] ? never : 'lint');
type Rendered<TabView> =
  | {
      ok: true;
      view: TabView;
      text: string;
      json: unknown;
      fit: { state: string; estimate: number };
      elements: number;
    }
  | { ok: false; refusal: Refusal };

type ViewTab = { id: string; rev: number; elements: { type: string }[] };
type ViewItem = { id: string; tabs: { id: string; outOfScope?: boolean }[] };
type ViewContext<Env> = { env: Env; waitUntil?: (promise: Promise<unknown>) => void };
type OverviewTab<Facts> =
  { id: string; outOfScope: true } | { id: string; outOfScope: false; facts: Facts };

export type ItemViewBindings<
  Env,
  Ctx extends ViewContext<Env>,
  Noun extends string,
  Item extends ViewItem,
  Tab extends ViewTab,
  TabView extends string,
  ItemView extends string,
  Report,
  Facts,
> = {
  noun: Noun;
  /** The product's answers, with its own headers. */
  json: (body: unknown, init?: ResponseInit) => Response;
  textPlain: (body: string, init?: ResponseInit) => Response;
  tabViews: readonly TabView[];
  itemViews: readonly ItemView[];
  /** The query parameters each view takes, and the one it needs beside its name. */
  parameters: Readonly<Record<TabView | ItemView, readonly string[]>>;
  required: Readonly<Partial<Record<TabView, string>>>;
  /** What `view=diff` is told: no api door serves it. */
  diffAnswer: string;
  limits: { budget: number; ref: number; find: number; slowMs: number; overviewBatch: number };
  /** The lint a tab view answers with `view=lint`; null for a product with none, where it is an unknown view. */
  lint: { run: (tab: Tab, item: Item) => Report; text: (report: Report) => string } | null;
  render: (
    request: ViewRequestOf<TabView>,
    tab: Tab,
    context: { rev: number; tabIds: string[]; selected?: readonly string[] | null },
  ) => Rendered<TabView>;
  /** What else a tab's render reads, given to it with the rest; null for a product whose tabs hold all of it. */
  readForRender: ((env: Env, tab: Tab) => Promise<object>) | null;
  isKnownElement: (element: Tab['elements'][number]) => boolean;
  readSelections: (
    env: Env,
    itemId: string,
    tabId: string,
    tag: string,
    where: 'views',
  ) => Promise<HeldSelection[] | null>;
  getTab: (env: Env, itemId: string, tabId: string) => Promise<Tab | null>;
  tabBodiesInOrder: (env: Env, itemId: string, offset: number, limit: number) => Promise<Tab[]>;
  /** A stored tab as the overview's reader may count it: a Community visitor's without its threads and people. */
  overviewTab: (tab: Tab, community: boolean) => Tab;
  factsOf: (tab: Tab, context: { rev: number; tabIds: string[] }) => Facts;
  overview: (
    item: Item,
    tabs: OverviewTab<Facts>[],
    options: { now: number; budget?: number; door?: 'cli' | 'mcp' },
  ) => { text: string; json: unknown };
  /** Answers an item view other than the overview; null for a product with none. */
  answerItemView:
    | ((
        ctx: Ctx,
        parsed: ParsedItemView<TabView, ItemView>,
        item: Item,
        tabScope: string | null,
      ) => Promise<Response>)
    | null;
  /** Counts a view as viewed. */
  viewed: (env: Env, view: Counted<TabView, ItemView, Report>) => Promise<unknown>;
};

const FLAGS: ReadonlySet<string> = new Set(['json', 'coarse', 'style', 'all']);

/** `text` where it is one of `names`. */
const oneOf = <Name extends string>(names: readonly Name[], text: string): Name | null =>
  names.find((name) => name === text) ?? null;

export function createItemViews<
  Env,
  Ctx extends ViewContext<Env>,
  Noun extends string,
  Item extends ViewItem,
  Tab extends ViewTab,
  TabView extends string,
  ItemView extends string,
  Report,
  Facts,
>(bind: ItemViewBindings<Env, Ctx, Noun, Item, Tab, TabView, ItemView, Report, Facts>) {
  type Parsed = ParsedItemView<TabView, ItemView>;
  type Scope = 'tab' | Noun;
  const { limits, json, textPlain } = bind;

  function refuse(parameter: string, message: string, error = 'invalid_value'): Response {
    console.info('[views] invalid request', { parameter, error });
    return json({ error, message }, { status: 400 });
  }

  function unknownView(view: string, scope: Scope): Response {
    const names = scope === 'tab' ? bind.tabViews : bind.itemViews;
    const message =
      view === 'diff'
        ? bind.diffAnswer
        : view === 'lint' && bind.lint
          ? 'the lint is a tab view: GET …/tabs/:tabId?view=lint'
          : `view takes ${names.join(', ')} here`;
    return refuse('view', message, 'unknown_view');
  }

  // `view=lint` takes only `json=1` (blueprint "Interfaces and contracts").
  function parseLintQuery(query: URLSearchParams): ParsedLintView | Response {
    for (const parameter of new Set(query.keys())) {
      if (parameter !== 'view' && parameter !== 'json')
        return refuse(parameter, `${parameter} does not apply to view lint`);
    }
    const jsonFlag = query.get('json');
    if (jsonFlag !== null && jsonFlag !== '1') return refuse('json', 'json takes 1');
    return { lint: true, json: jsonFlag === '1' };
  }

  // The view a request asks for, a 400 naming what is wrong, or null for the plain read. The lint is a tab view only.
  function parseViewQuery(url: URL, scope: Noun): Parsed | Response | null;
  function parseViewQuery(url: URL, scope: 'tab'): Parsed | ParsedLintView | Response | null;
  function parseViewQuery(url: URL, scope: Scope): Parsed | ParsedLintView | Response | null {
    const query = url.searchParams;
    const view = query.get('view');
    if (view === null) return null;
    if (scope === 'tab' && view === 'lint' && bind.lint) return parseLintQuery(query);
    const tabView = scope === 'tab' ? oneOf(bind.tabViews, view) : null;
    const itemView = scope === 'tab' ? null : oneOf(bind.itemViews, view);
    const name = tabView ?? itemView;
    if (name === null) return unknownView(view, scope);
    for (const parameter of new Set(query.keys())) {
      if (!bind.parameters[name].includes(parameter))
        return refuse(parameter, `${parameter} does not apply to view ${name}`);
      if (FLAGS.has(parameter) && query.get(parameter) !== '1')
        return refuse(parameter, `${parameter} takes 1`);
    }
    const budgetText = query.get('budget');
    const budget = budgetText === null ? undefined : Number(budgetText);
    if (
      budget !== undefined &&
      !(Number.isInteger(budget) && budget >= 1 && budget <= limits.budget)
    )
      return refuse('budget', `budget takes a whole number from 1 to ${limits.budget}`);
    const door = query.get('door') ?? 'cli';
    if (door !== 'cli' && door !== 'mcp') return refuse('door', 'door takes cli or mcp');
    for (const parameter of ['only', 'ref']) {
      const value = query.get(parameter);
      if (value !== null && (value === '' || value.length > limits.ref))
        return refuse(parameter, `${parameter} takes a ref of 1 to ${limits.ref} characters`);
    }
    const q = query.get('q');
    if (q !== null && (q === '' || Array.from(q).length > limits.find))
      return refuse('q', `q takes 1 to ${limits.find} characters`);
    const required = tabView === null ? undefined : bind.required[tabView];
    if (required !== undefined && query.get(required) === null)
      return refuse(required, `view ${name} needs ${required}`);
    const flag = (parameter: string) => (query.get(parameter) === '1' ? true : undefined);
    return {
      request: {
        // An item view's request rides the same shape; its answer reads only the budget and door.
        view: tabView ?? ('outline' as TabView),
        budget,
        door,
        only: query.get('only') ?? undefined,
        ref: query.get('ref') ?? undefined,
        q: q ?? undefined,
        coarse: flag('coarse'),
        style: flag('style'),
        all: flag('all'),
      },
      json: flag('json') === true,
      ...(itemView === null ? {} : { item: itemView }),
    };
  }

  const countViewed = (ctx: Ctx, view: TabView | ItemView | 'lint'): void =>
    void ctx.waitUntil?.(bind.viewed(ctx.env, view as Counted<TabView, ItemView, Report>));

  function logUnknownKinds(tab: Tab): void {
    const unknown = new Map<string, number>();
    for (const el of tab.elements) {
      if (bind.isKnownElement(el)) continue;
      const name = el.type === 'shape' ? `shape:${String(Reflect.get(el, 'shape'))}` : el.type;
      unknown.set(name, (unknown.get(name) ?? 0) + 1);
    }
    if (unknown.size > 0)
      console.info('[views] unknown kinds', { tab: tab.id, ...Object.fromEntries(unknown) });
  }

  // The lint of a tab, as text or (`json=1`) the report. One that throws answers 500 with `lint unavailable` and logs
  // `[lint] failed` (LN23).
  function answerLintView(ctx: Ctx, parsed: ParsedLintView, item: Item, tab: Tab): Response {
    const lint = bind.lint!;
    let report: Report;
    try {
      report = lint.run(tab, item);
    } catch (err) {
      console.error('[lint] failed', { where: 'view', tab: tab.id, error: String(err) });
      return json({ error: 'lint_failed', message: 'lint unavailable' }, { status: 500 });
    }
    countViewed(ctx, 'lint');
    const headers = { ETag: etagOf(tab) };
    return parsed.json ? json(report, { headers }) : textPlain(lint.text(report), { headers });
  }

  // What the caller has selected on the tab now, for `show selected` only: the `mine` selections of the room, as a
  // changeset's submit reads them; null when the room could not answer. No other view asks.
  async function ownerSelection(
    ctx: Ctx,
    request: ViewRequestOf<TabView>,
    itemId: string,
    tabId: string,
    owner: string,
  ): Promise<readonly string[] | null | undefined> {
    if (request.view !== 'show' || request.ref !== 'selected') return undefined;
    const tag = await personTagFor(itemId, owner);
    const selections = await bind.readSelections(ctx.env, itemId, tabId, tag, 'views');
    const selected = selections?.filter((s) => s.mine).flatMap((s) => [...s.elementIds]) ?? null;
    console.info('[views] selection', {
      doc: itemId,
      tab: tabId,
      read: selected !== null,
      count: selected?.length ?? 0,
    });
    return selected;
  }

  /** A tab view, after the tab GET's gate and redaction; `owner` is the caller the GET resolved. */
  async function answerTabView(
    ctx: Ctx,
    parsed: Parsed | ParsedLintView,
    item: Item,
    tab: Tab,
    owner: string,
  ): Promise<Response> {
    if ('lint' in parsed) return answerLintView(ctx, parsed, item, tab);
    const { request } = parsed;
    const [selected, more] = await Promise.all([
      ownerSelection(ctx, request, item.id, tab.id, owner),
      bind.readForRender?.(ctx.env, tab),
    ]);
    const started = Date.now();
    const rendered = bind.render(request, tab, {
      rev: tab.rev,
      tabIds: item.tabs.map((t) => t.id),
      selected,
      ...more,
    });
    if (!rendered.ok) {
      const { refusal } = rendered;
      if (refusal.error === 'invalid_value') return refuse('only', refusal.message);
      console.info('[views] ref refused', {
        error: refusal.error,
        stale: refusal.stale,
        candidates: refusal.candidates.length,
      });
      return json(refusal, { status: refusal.error === 'target_not_found' ? 404 : 400 });
    }
    const ms = Date.now() - started;
    console.info(`[views] rendered ${rendered.view}`, {
      doc: item.id,
      tab: tab.id,
      elements: rendered.elements,
      chars: rendered.text.length,
      ms,
    });
    if (request.budget !== undefined && rendered.fit.state !== 'full') {
      console.info(`[views] budget ${rendered.view}`, {
        budget: request.budget,
        estimate: rendered.fit.estimate,
        state: rendered.fit.state,
      });
    }
    if (ms > limits.slowMs)
      console.warn(`[views] slow ${rendered.view}`, { ms, elements: rendered.elements });
    logUnknownKinds(tab);
    countViewed(ctx, rendered.view);
    const headers = { ETag: etagOf(tab) };
    return parsed.json ? json(rendered.json, { headers }) : textPlain(rendered.text, { headers });
  }

  async function inScopeFacts(env: Env, item: Item, tabScope: string | null, community: boolean) {
    const tabIds = item.tabs.map((t) => t.id);
    const facts = new Map<string, Facts>();
    const take = (tab: Tab) =>
      facts.set(tab.id, bind.factsOf(bind.overviewTab(tab, community), { rev: tab.rev, tabIds }));
    if (tabScope !== null) {
      const tab = await bind.getTab(env, item.id, tabScope);
      if (tab) take(tab);
      return { facts, batches: 1 };
    }
    for (let batches = 1; ; batches++) {
      const offset = (batches - 1) * limits.overviewBatch;
      const page = await bind.tabBodiesInOrder(env, item.id, offset, limits.overviewBatch);
      page.forEach(take);
      if (page.length < limits.overviewBatch) return { facts, batches };
    }
  }

  /** An item view, after the item GET's gate and scope redaction. The overview: in-scope tab bodies are read a batch
   *  at a time and reduced to their header facts; out-of-scope tabs are never read. */
  async function answerOverview(
    ctx: Ctx,
    parsed: Parsed,
    item: Item,
    tabScope: string | null,
    community = false,
  ): Promise<Response> {
    if (bind.answerItemView && parsed.item !== undefined && parsed.item !== 'overview')
      return bind.answerItemView(ctx, parsed, item, tabScope);
    const started = Date.now();
    const { facts, batches } = await inScopeFacts(ctx.env, item, tabScope, community);
    const tabs = item.tabs.flatMap((summary): OverviewTab<Facts>[] => {
      if (summary.outOfScope) return [{ id: summary.id, outOfScope: true }];
      const tabFacts = facts.get(summary.id);
      return tabFacts === undefined ? [] : [{ id: summary.id, outOfScope: false, facts: tabFacts }];
    });
    const { budget, door } = parsed.request;
    const result = bind.overview(item, tabs, { now: Date.now(), budget, door });
    console.info('[views] overview', {
      doc: item.id,
      tabs: tabs.length,
      batches,
      ms: Date.now() - started,
    });
    countViewed(ctx, 'overview' as ItemView);
    return parsed.json ? json(result.json) : textPlain(result.text);
  }

  return { parseViewQuery, answerTabView, answerOverview };
}

/** The tab's revision as a weak ETag, as the plain read answers it. */
const etagOf = (tab: ViewTab) => `W/"${tab.rev}"`;
