// An item named by its address (liveworkspace/docs/specs/021-mcp/mcp.md "Items shared with the person"): wherever a tool
// takes the item's id it takes a share link's address, or the item's own. A share link is opened through the api's
// share door, the one the editor opens it with, and everything the tool then asks carries its code, so the api's answer
// is the link's: its level, its tab, its refusals. Nothing here decides who may open what.
import { AddressError, type FileUrl } from '@liveworkspace/agent-verbs/addressing';
import { wordOf, type AgentProduct } from '@liveworkspace/agent-verbs/product';
import { ApiError } from '@liveworkspace/api-client';
import type { Env } from './env';
import { openedTab, runWithOneTab } from './one-tab';
import { runThroughShare } from './share-scope';
import { requireToken, ToolInputError, type Extra } from './tool-result';

const ADDRESS = /^\s*https?:\/\//i;

/** Whether an id argument is an address rather than an id. */
export const isAddress = (value: unknown): value is string =>
  typeof value === 'string' && ADDRESS.test(value);

/** A share link that opens nothing, in words. */
export const DEAD_LINK_WORDS =
  'That share link doesn’t open anything: it was turned off, has run out, or was mistyped. Ask whoever sent it for a new one.';

export type ItemLinks = {
  product: AgentProduct;
  /** The argument every one of the product's item tools names the item by: `projectId`. */
  idKey: string;
  /** The editor's origin, which its links are on. */
  hostOf: (env: Env) => string;
  /** The product's addressing (`parseFileUrl`). */
  parseUrl: (input: string, host: string) => FileUrl | null;
  apiJson: <T>(env: Env, token: string, path: string) => Promise<T>;
};

/** Runs a tool with an address in its id argument turned into the id it names; any other call as it came. */
export function createItemLinks({ product, idKey, hostOf, parseUrl, apiJson }: ItemLinks) {
  const word = wordOf(product);

  function linkOf(env: Env, address: string): FileUrl {
    const host = hostOf(env);
    try {
      const link = parseUrl(address, host);
      if (link) return link;
    } catch (err) {
      if (!(err instanceof AddressError)) throw err;
    }
    throw new ToolInputError(
      `"${address}" isn’t the address of a ${word} here. Give the ${word}’s id, or a share link (${host}/${product.noun}/shared?s=...).`,
    );
  }

  return (
    env: Env,
    args: readonly unknown[],
    run: (...args: unknown[]) => unknown,
  ): Promise<unknown> => runWithOneTab(() => withItemLink(env, args, run));

  async function withItemLink(
    env: Env,
    // A tool's own arguments: its input, then the SDK's `extra`. A tool without an input is handed `extra` alone.
    args: readonly unknown[],
    run: (...args: unknown[]) => unknown,
  ): Promise<unknown> {
    const [input, ...rest] = args;
    const given = (input as Record<string, unknown> | null | undefined)?.[idKey];
    if (!isAddress(given)) return run(...args);
    const address = given.trim();
    const link = linkOf(env, address);
    const withId = (id: string) => run({ ...(input as object), [idKey]: id }, ...rest);
    if ('id' in link) return withId(link.id);
    const token = requireToken(rest[0] as Extra);
    // The item under its noun, as most apps answer it; livemanage's api answers it bare.
    let opened: { id: string; tabId?: string | null } & Partial<Record<string, { id: string }>>;
    try {
      opened = await apiJson(env, token, `/share/${encodeURIComponent(link.shareCode)}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) throw new ToolInputError(DEAD_LINK_WORDS);
      throw err;
    }
    const { id } = opened[product.noun] ?? opened;
    openedTab(id, opened.tabId ?? null);
    return runThroughShare(link.shareCode, () => withId(id));
  }
}
