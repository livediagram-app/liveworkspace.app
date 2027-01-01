// The index client's request plumbing (client.ts re-exports it): what a list's query looks like on the wire, the
// client's options, the bound on a read, and what a call or a read can carry.
import { SEARCH_MAX, SEARCH_WORDS_MAX } from './constants';
import type { ItemListQuery, SharedListQuery, ShareAccess } from './types';
import type { Query } from './index-error';

// A list's query on the wire: a filter's values as one comma list, `deep` as 1.
/**
 * What was typed, cut to the search the index takes (one-explorer-contracts.md "The lens's filters"): its first
 * SEARCH_WORDS_MAX distinct words, in at most SEARCH_MAX characters, so a pasted sentence narrows by its first
 * words rather than being refused. Every word past the cut only narrowed, so what the cut query finds holds what the
 * whole one would. A word longer than the cap is cut whole (never inside a surrogate pair).
 */
export function indexSearchText(q: string): string {
  const words = [...new Set(q.trim().split(/\s+/))].filter(Boolean).slice(0, SEARCH_WORDS_MAX);
  let out = '';
  for (const word of words) {
    const next = out ? `${out} ${word}` : word;
    if (next.length <= SEARCH_MAX) {
      out = next;
      continue;
    }
    if (!out) {
      const cut = /[\uD800-\uDBFF]/.test(word.charAt(SEARCH_MAX - 1)) ? SEARCH_MAX - 1 : SEARCH_MAX;
      out = word.slice(0, cut);
    }
    break;
  }
  return out;
}

export function listQuery(query: ItemListQuery | SharedListQuery): Query {
  const out: Query = {};
  for (const [key, value] of Object.entries(query)) {
    if (key === 'q' && typeof value === 'string') out[key] = indexSearchText(value) || undefined;
    else if (Array.isArray(value)) out[key] = value.length > 0 ? value.join(',') : undefined;
    else if (key === 'deep' || key === 'any' || key === 'dash' || key === 'counts')
      out[key] = value ? 1 : undefined;
    else out[key] = value as Query[string];
  }
  return out;
}

export type IndexClientOptions = {
  // The index API, e.g. `/api/index` on the app's own origin (the default), or a full URL.
  baseUrl?: string;
  // The person's access or guest token, or null for a link visitor with no identity.
  getToken: () => string | null | Promise<string | null>;
  // Sent on every call besides the token: an app's server acting for a person (createIndexDelegateClient).
  headers?: Record<string, string>;
  fetch?: typeof fetch;
  // A page that can ask its person for a default space (liveworkspace/docs/specs/003-accounts/ending-a-space.md "The
  // default space"): called when a file that names no place finds them out of theirs, and answers whether they picked
  // one. The file is then made; not picked, the create is refused as `pick_default_space`. Without it nobody is asked.
  pickSpace?: () => Promise<boolean>;
  // How long a read (a GET answered as JSON) may take before it fails as a TimeoutError; 0 for no limit.
  readTimeoutMs?: number;
};

// A read the index has not answered in this long is stalled (a router's fetch to another Worker's public route can
// hang, 2026-11-13 and 2026-11-15): it fails, so the Explorer shows Try again rather than its placeholders for good.
// Writes have no limit, since a write that timed out may still have landed.
export const INDEX_READ_TIMEOUT_MS = 15_000;

/** `signal`, bounded by `timeoutMs` (a TimeoutError when it runs out); `signal` alone where the browser can't. */
export function boundedSignal(signal: AbortSignal | undefined, timeoutMs: number) {
  if (timeoutMs <= 0 || typeof AbortSignal.timeout !== 'function') return signal;
  const timeout = AbortSignal.timeout(timeoutMs);
  if (!signal) return timeout;
  return typeof AbortSignal.any === 'function' ? AbortSignal.any([signal, timeout]) : signal;
}

export type CallOptions = {
  method?: string;
  body?: unknown;
  query?: Query;
  share?: ShareAccess | null;
  signal?: AbortSignal;
  // A grant the index signed for an item (X-Index-Grant): the connected tabs' doors take the host's.
  grant?: string;
  // A read bounded by the client's readTimeoutMs.
  bounded?: boolean;
};

// What a read can take besides its query: a signal, so a list superseded by a newer one (the Explorer's
// search as the person types) is cancelled rather than left to land late.
export type RequestOptions = { signal?: AbortSignal };
