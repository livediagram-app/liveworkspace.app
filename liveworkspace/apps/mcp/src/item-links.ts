// An item named by its address instead of its ref (liveworkspace/docs/specs/021-mcp/mcp.md "Items shared with the
// person"): which app's it is, and, for a picture read here rather than by an app's tool, what it opens. Every other
// verb hands the address on as the app tool's own id argument, which opens it (@liveworkspace/mcp-kit/item-link).
import { shareRefusalWords } from '@liveworkspace/agent-verbs/api-refusal';
import { ApiError, type ApiClient } from '@liveworkspace/api-client';
import { DEAD_LINK_WORDS, isAddress } from '@liveworkspace/mcp-kit/item-link';
import { APPS, type AppSpec, type Binding } from './apps';

export { isAddress };

/** Each app's editor origin where this server runs, by its binding name; an app left out is on its own hosts. */
export type AppOrigins = Partial<Record<Binding, string>>;

const plain = (origin: string) => origin.replace('://www.', '://');

/** The app an address is on: its configured origin, or its own site (`www.liveplanner.app`, `staging.liveplanner.app`);
 *  null for any other. */
export function appOfAddress(address: string, origins: AppOrigins = {}): AppSpec | null {
  let url: URL;
  try {
    url = new URL(address.trim());
  } catch {
    return null;
  }
  const configured = APPS.find((a) => {
    const origin = origins[a.binding];
    return origin && plain(new URL(origin).origin) === plain(url.origin);
  });
  const { hostname } = url;
  return (
    configured ??
    APPS.find((a) => hostname === `${a.app}.app` || hostname.endsWith(`.${a.app}.app`)) ??
    null
  );
}

export const NOT_AN_ITEM_ADDRESS =
  'That address isn’t an item’s in the person’s liveworkspace apps: give a share link (such as ' +
  'https://www.liveplanner.app/project/shared?s=...), or the item’s ref.';

/** What an address opens: the item's id, and the share code to read it with. `refused` says why it opens nothing. */
export async function openAddress(
  api: ApiClient,
  spec: AppSpec,
  address: string,
): Promise<{ id: string; code?: string } | { refused: string }> {
  const url = new URL(address.trim());
  const [noun, id] = url.pathname.split('/').filter(Boolean);
  if (noun !== spec.itemWord || !id) return { refused: NOT_AN_ITEM_ADDRESS };
  if (id !== 'shared') return { id };
  const code = url.searchParams.get('s');
  if (!code) return { refused: NOT_AN_ITEM_ADDRESS };
  try {
    // As @liveworkspace/mcp-kit/item-link reads it: under the app's word, or bare.
    const opened = await api.json<{ id: string } & Record<string, { id: string } | undefined>>(
      `/share/${encodeURIComponent(code)}`,
    );
    return { id: (opened[spec.itemWord] ?? opened).id, code };
  } catch (err) {
    if (!(err instanceof ApiError) || err.status >= 500) throw err;
    const words = shareRefusalWords({ noun: spec.itemWord, word: spec.kind })[err.code ?? ''];
    return { refused: words ? `The api refused it: ${words}` : DEAD_LINK_WORDS };
  }
}
