// Offline pointers (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Offline pointers"): what lets the
// Explorer on liveworkspace.app list what each app keeps Offline, whose storage that origin can't read. Per browser per
// app, one short list, never content: an item's id, title and last change, with its app and kind beside them. Shared
// by the index (which keeps them in KV) and by the apps and the Explorer (which send and read them).

import { cutText } from '@liveworkspace/model-core/text-cut';
import { APP_KINDS, type App, type Kind } from './constants';

/** The most items one entry holds (one browser, one app): the newest changes. */
export const OFFLINE_POINTERS_MAX = 50;

/** A title is cut to this many characters. */
export const OFFLINE_POINTER_TITLE_MAX = 200;

/** The longest id an item may have. */
export const OFFLINE_POINTER_ID_MAX = 200;

/** How long an entry is kept after its last write: the guest token's 45 days (accounts' GUEST_TOKEN_TTL_SECONDS), so a
 *  person who keeps coming back never loses theirs. */
export const OFFLINE_POINTERS_TTL_SECONDS = 45 * 24 * 60 * 60;

/** One item as the app sends it. */
export type OfflinePointerItem = { id: string; title: string; updatedAt: number };

/** One item as the index keeps and answers it. */
export type OfflinePointer = OfflinePointerItem & { app: App; kind: Kind };

/** One item as the Explorer reads it: `here` when this browser sent it, else another of the person's browsers did. */
export type ListedOfflinePointer = OfflinePointer & { here: boolean };

/** The KV key of one browser's entry for one app. */
export const offlinePointerKey = (owner: string, browser: string, app: App) =>
  `${owner}:${browser}:${app}`;

/** The prefix every entry of one owner's shares. */
export const offlinePointerPrefix = (owner: string) => `${owner}:`;

/** The items a body names, cut and checked: null when anything in it is not an item (refused whole). The first of a
 *  repeated id is kept. */
export function readOfflinePointerItems(body: unknown, app: App): OfflinePointer[] | null {
  const items = (body as { items?: unknown } | null)?.items;
  if (!Array.isArray(items) || items.length > OFFLINE_POINTERS_MAX) return null;
  const seen = new Set<string>();
  const out: OfflinePointer[] = [];
  for (const raw of items) {
    const r = raw as Partial<Record<keyof OfflinePointerItem, unknown>> | null;
    if (!r || typeof r !== 'object') return null;
    const { id, title, updatedAt } = r;
    if (typeof id !== 'string' || id.length === 0 || id.length > OFFLINE_POINTER_ID_MAX)
      return null;
    if (typeof title !== 'string') return null;
    if (typeof updatedAt !== 'number' || !Number.isFinite(updatedAt)) return null;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      app,
      kind: APP_KINDS[app],
      title: cutText(title, OFFLINE_POINTER_TITLE_MAX),
      updatedAt,
    });
  }
  return out;
}
