// oxlint-disable-next-line typescript/triple-slash-reference -- an ambient module declaration has nothing to import; the reference makes every Worker compiling this module see it
/// <reference path="./async-hooks.d.ts" />
// A share link to one tab (liveworkspace/docs/specs/021-mcp/mcp.md "A link to one tab"): the client every tool calls its
// api with finds that tab and names it to the api, which keeps asking for it, and drops the item's other tabs from what
// a tool reads, so a tool needn't know how the item was shared. What a call learns is kept for that call alone.
import { AsyncLocalStorage } from 'node:async_hooks';
import { ApiError, type ApiClient } from '@liveworkspace/api-client';

// An item's one tab: `seen` in a read of the item, which names it on every call after; else only offered by the link
// that was opened (whoever holds the whole item opens one too), and named once the api asks for it.
type Known = { seen: boolean; tab: Promise<string | null> };

const scope = new AsyncLocalStorage<Map<string, Known>>();

/** Runs one tool call, keeping what it learns of an item's one tab. */
export const runWithOneTab = <T>(fn: () => T): T => scope.run(new Map(), fn);

/** The tab a share link the running call opened is for; null for one that opens every tab. */
export function openedTab(itemId: string, tab: string | null): void {
  if (tab) scope.getStore()?.set(itemId, { seen: false, tab: Promise.resolve(tab) });
}

export type OneTabItem = {
  noun: string;
  collection: string;
  /** The api's routes about the whole item that ask a one-tab grant for `?tabId=` (`/projects/<id>/sheets`). */
  tabRoutes?: readonly string[];
};

type Tab = { id: string; outOfScope?: boolean };
type ItemAnswer = { id: string; tabs: Tab[] };

// The refusal a one-tab grant gets from a route that wasn't told its tab: the bare 404, before anything is written.
const ASKED = { status: 404, code: 'not_found' };

/** `client` for a person who may hold one tab of an item. */
export function oneTabClient(client: ApiClient, item: OneTabItem): ApiClient {
  const own = new Map<string, Known>();
  const known = () => scope.getStore() ?? own;
  // One of those routes, the item's id captured.
  const asksForTab = item.tabRoutes
    ? new RegExp(`^/${item.collection}/([^/?]+)/(?:${item.tabRoutes.join('|')})(?:[/?]|$)`)
    : null;

  // The item in an answer, without the tabs the link keeps back.
  function reachable<T>(answer: T): T {
    const read = (answer as Record<string, ItemAnswer | undefined> | null)?.[item.noun];
    if (!Array.isArray(read?.tabs) || !read.tabs.some((t) => t.outOfScope)) return answer;
    const tabs = read.tabs.filter((t) => !t.outOfScope);
    if (tabs.length === 1) known().set(read.id, { seen: true, tab: Promise.resolve(tabs[0]!.id) });
    return { ...answer, [item.noun]: { ...read, tabs } };
  }

  async function readTab(itemId: string): Promise<string | null> {
    try {
      const answer = await client.json<Record<string, ItemAnswer>>(`/${item.collection}/${itemId}`);
      const open = answer[item.noun]!.tabs.filter((t) => !t.outOfScope);
      return open.length === 1 ? open[0]!.id : null;
    } catch {
      // The item can't be read either: the refusal it was asked about stands.
      return null;
    }
  }

  function tabOf(itemId: string): Promise<string | null> {
    const held = known().get(itemId);
    if (held) return held.tab;
    const tab = readTab(itemId);
    known().set(itemId, { seen: false, tab });
    return tab;
  }

  // One call, made again with the item's one tab when the api asked for it. `asked` says so of what `send` gave.
  async function named<T>(
    path: string,
    send: (path: string) => Promise<T>,
    asked: (outcome: { value: T } | { error: unknown }) => Promise<boolean> | boolean,
  ): Promise<T> {
    const segment = asksForTab?.exec(path)?.[1];
    if (segment === undefined || /[?&]tabId=/.test(path)) return send(path);
    const itemId = decodeURIComponent(segment);
    const withTab = (tab: string) =>
      send(`${path}${path.includes('?') ? '&' : '?'}tabId=${encodeURIComponent(tab)}`);
    const held = known().get(itemId);
    const seen = held?.seen ? await held.tab : null;
    if (seen !== null) return withTab(seen);
    let outcome: { value: T } | { error: unknown };
    try {
      outcome = { value: await send(path) };
    } catch (error) {
      outcome = { error };
    }
    const tab = (await asked(outcome)) ? await tabOf(itemId) : null;
    if (tab !== null) {
      known().set(itemId, { seen: true, tab: Promise.resolve(tab) });
      return withTab(tab);
    }
    if ('error' in outcome) throw outcome.error;
    return outcome.value;
  }

  const refusedError = (outcome: object) =>
    'error' in outcome &&
    outcome.error instanceof ApiError &&
    outcome.error.status === ASKED.status &&
    outcome.error.code === ASKED.code;

  return {
    fetch: (path, init) =>
      named(
        path,
        (p) => client.fetch(p, init),
        async (outcome) => {
          if (!('value' in outcome) || outcome.value.status !== ASKED.status) return false;
          const body: unknown = await outcome.value
            .clone()
            .json()
            .catch(() => null);
          return (body as { error?: unknown } | null)?.error === ASKED.code;
        },
      ),
    json: async <T>(path: string, init?: RequestInit) =>
      reachable(await named(path, (p) => client.json<T>(p, init), refusedError)),
    text: (path, init) => named(path, (p) => client.text(p, init), refusedError),
  };
}
