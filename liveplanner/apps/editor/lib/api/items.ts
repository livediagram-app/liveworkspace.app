// The item store's client (docs/specs/026-plan/items.md, blueprint item-store.md "Editor slice").
// Each call dispatches an offline project to its local store (../offline/offline-items) and a
// cloud project to the api. A session on a tab-scoped link names its tab on every call.

import { whileItStays } from '@liveworkspace/workbench/lib/offline/item-moves';
import type { ItemResponse, ItemsImportStaged, ItemsResponse } from '@liveplanner/api-schema';
import {
  createBatches,
  importParts,
  nextCardNumber,
  readFieldLimit,
  type FieldLimit,
  type Item,
  type ItemCreate,
  type ItemPerson,
  type ItemStoreState,
  type PullRequestStatus,
  type ItemWrite,
} from '@liveplanner/items';
import { isOfflineId } from '../offline/offline-store';
import { refusedFieldOf, type RefusedField } from './refused-field';
import { heldWhyOf, type HeldWhy } from '../offline-queue/removal-held';
import { offlineFetchItems, offlineWriteItem } from '../offline/offline-items';
import { API_BASE, apiDelete, apiFetch, apiHeaders, expectOk, saveTimeoutSignal } from './core';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { outliving } from '@liveworkspace/workbench/lib/page-leave';

// A time write sent this long after it was made says so (`ago`); sooner, the moment it lands is the moment it was made.
// Safe range 1..30 seconds: entries and timers count whole minutes.
const TIME_WAITED_MS = 5000;

export type ItemsScope = {
  ownerId: string;
  projectId: string;
  shareCode: string | null;
  // The tab a tab-scoped link confines this session to; null for the whole project.
  tabId: string | null;
};

// What a write changed: the items as stored, the removed ids, and the store's rev (-1 when the
// answer does not say; the room's op carries it).
export type ItemWriteAnswer = { upserts: Item[]; removed: string[]; rev: number };

// `confirmRemoval`: a held removal the person confirmed. `sendId`: the write's name, the same each time it is sent, so
// the api takes it once (docs/specs/015-api/api.md "Storage"); a write without one is never sent again where that
// would count twice (a tally).
export type ItemSendOptions = { confirmRemoval?: boolean; sendId?: string };

// A write that failed after part of it landed (a many-item change, docs/specs/026-plan/blueprints/item-store.md
// "Interfaces and contracts: REST"): what landed, so the editor keeps it and can undo it. `code` is the refusal's.
export class ItemWritePartlyLanded extends Error {
  readonly code: string | null;
  readonly landed: ItemWriteAnswer;
  readonly field?: string;
  readonly limit?: FieldLimit;
  // Why the rest did not land, where all of it may be sent again (a later part that got no answer waits for the
  // connection, docs/specs/007-editor/offline-changes.md "What waits"); absent for a tally with no name (`sendId`),
  // which would count twice.
  readonly resendable?: unknown;
  constructor(landed: ItemWriteAnswer, failure: unknown, resendable = false) {
    super(failure instanceof Error ? failure.message : String(failure));
    this.name = 'ItemWritePartlyLanded';
    this.code = (failure as { code?: string } | null)?.code ?? null;
    this.landed = landed;
    if (resendable) this.resendable = failure;
    Object.assign(this, refusedFieldOf(failure));
  }
}

// expectOk, with a refusal's field and limit from its body on the error it throws.
async function expectItemsOk<T>(res: Response, action: string): Promise<T> {
  if (res.ok) return expectOk<T>(res, action);
  let named: RefusedField & HeldWhy = {};
  try {
    const body = (await res.clone().json()) as { field?: unknown; limit?: unknown };
    const limit = readFieldLimit(body.limit);
    // A held mass removal names its reason and board (offline-changes.md "Held for review").
    named = {
      ...refusedFieldOf({ field: body.field, ...(limit ? { limit } : {}) }),
      ...heldWhyOf(body),
    };
  } catch {
    // Not JSON: the code alone, as before.
  }
  try {
    return await expectOk<T>(res, action);
  } catch (err) {
    throw Object.assign(err as Error, named);
  }
}

// `confirm`: a card removal the person confirmed after the server held it (docs/specs/007-editor/offline-changes.md
// "Held for review"), which the server does not judge again.
function itemsUrl(scope: ItemsScope, rest = '', confirm = false): string {
  const params = new URLSearchParams();
  if (scope.tabId) params.set('tabId', scope.tabId);
  if (confirm) params.set('confirmRemoval', '1');
  const q = params.size > 0 ? `?${params.toString()}` : '';
  return `${API_BASE}/projects/${encodeURIComponent(scope.projectId)}/items${rest}${q}`;
}

// A read's cards, and the states of the pull requests they link for a plan connected to GitHub
// (docs/specs/026-plan/github-pull-requests.md "Pull request state on cards"); absent for none.
type FetchedItems = ItemStoreState & { pullRequests?: PullRequestStatus[] };

export async function fetchItems(scope: ItemsScope): Promise<FetchedItems> {
  if (await isOfflineId(scope.projectId)) return offlineFetchItems(scope.projectId);
  return fetchCloudItems(scope);
}

// The server's item store, even while the id is still registered offline: Sync Project checks
// the cloud copy holds every card before it removes the local one (docs/specs/006-project/offline-mode.md).
export async function fetchCloudItems(scope: ItemsScope): Promise<FetchedItems> {
  const res = await apiFetch(itemsUrl(scope), {
    headers: await apiHeaders(scope.ownerId, { share: scope.shareCode }),
  });
  const body = await expectOk<ItemsResponse>(res, 'items');
  return {
    items: body.items,
    rev: body.rev,
    nextKey: nextCardNumber(body.items),
    ...(body.pullRequests ? { pullRequests: body.pullRequests } : {}),
  };
}

// A write the store answered `item_busy` (a burst of writes racing for its keys or revs, the api's own retries
// spent, nothing landed) is sent again after a short, jittered pause, so a quick run of new cards keeps every
// one (docs/specs/026-plan/items.md "Changing items").
export const ITEM_BUSY_RETRIES = 3;
const ITEM_BUSY_PAUSE_MS = 80;

async function refusalCode(res: Response): Promise<string | null> {
  try {
    const body = (await res.clone().json()) as { error?: unknown };
    return typeof body.error === 'string' ? body.error : null;
  } catch {
    return null;
  }
}

async function busyPause(action: string, attempt: number): Promise<void> {
  debugLog('[items] items.write.busy-retry', { action, attempt });
  await new Promise((r) => setTimeout(r, ITEM_BUSY_PAUSE_MS * attempt * (0.5 + Math.random())));
}

async function post<T>(
  scope: ItemsScope,
  rest: string,
  body: unknown,
  action: string,
  confirm = false,
  // An import's parts take as long as they take: the last one lands every card at once.
  bounded = true,
): Promise<T> {
  const text = JSON.stringify(body);
  for (let attempt = 1; ; attempt += 1) {
    const res = await apiFetch(itemsUrl(scope, rest, confirm), {
      method: 'POST',
      headers: await apiHeaders(scope.ownerId, { share: scope.shareCode, body: true }),
      body: text,
      // A write left hanging on a stalled connection says nothing and holds its card's later writes: given up, it
      // waits in the queue as any other with no answer does (offline-changes.md "What waits").
      ...(bounded ? { signal: saveTimeoutSignal(text) } : {}),
      ...outliving(text),
    });
    if (
      res.status === 409 &&
      attempt <= ITEM_BUSY_RETRIES &&
      (await refusalCode(res)) === 'item_busy'
    ) {
      await busyPause(action, attempt);
      continue;
    }
    return expectItemsOk<T>(res, action);
  }
}

// The items a refused many-item request still landed (its body's `items`, the api's partial answer), or none.
async function landedOf(res: Response): Promise<ItemsResponse | null> {
  try {
    const body = (await res.clone().json()) as Partial<ItemsResponse>;
    return Array.isArray(body.items) && typeof body.rev === 'number'
      ? { items: body.items, rev: body.rev }
      : null;
  } catch {
    return null;
  }
}

// What of a many-item request to send again when the store answered it busy: the items it did not land, which wrote
// nothing. Null for any other answer, for one with nothing left, and for a merge that landed in part (its first request
// names the cards it holds, so a shorter one is another merge).
async function busyLeft(
  res: Response,
  items: readonly object[],
  partial: ItemsResponse | null,
  own: Record<string, unknown>,
): Promise<readonly object[] | null> {
  if (res.status !== 409 || (await refusalCode(res)) !== 'item_busy') return null;
  if (!partial?.items.length) return items;
  if (Object.keys(own).length > 0) return null;
  const landed = new Set(partial.items.map((i) => i.id));
  const left = items.filter((i) => !landed.has((i as { id: string }).id));
  return left.length ? left : null;
}

// Sends a change of many items, a request per ITEM_BULK_MAX of them, each under the api's request cap (a card's fields
// may hold 64 KB, so 200 full ones would pass it: createBatches cuts by size too). A failure after any of them landed
// (an earlier request, or the failed one's partial answer) throws ItemWritePartlyLanded with what landed.
async function postInChunks(
  scope: ItemsScope,
  path: '/patches' | '/moves' | '/tally',
  entries: readonly object[],
  action: string,
  undo?: true,
  // What every request carries beside its items (a tally's Votes field).
  extra: Record<string, unknown> = {},
  confirm = false,
  // What only the first request carries (a merge, which names the cards its first part holds).
  firstExtra: Record<string, unknown> = {},
  sendId?: string,
): Promise<ItemWriteAnswer> {
  const answer: ItemWriteAnswer = { upserts: [], removed: [], rev: -1 };
  // A tally adds what it is sent, so one with no name is never sent again.
  const resendable = path !== '/tally' || sendId !== undefined;
  const named = sendId ? entries.map((e) => ({ sendId, ...e })) : entries;
  let first = true;
  for (const batch of createBatches(named)) {
    const own = first ? firstExtra : {};
    first = false;
    let items: readonly object[] = batch;
    for (let attempt = 1; ; attempt += 1) {
      const text = JSON.stringify(undoBody({ items, ...extra, ...own }, undo));
      let partial: ItemsResponse | null = null;
      try {
        const res = await apiFetch(itemsUrl(scope, path, confirm), {
          method: 'POST',
          headers: await apiHeaders(scope.ownerId, { share: scope.shareCode, body: true }),
          body: text,
          ...(resendable ? { signal: saveTimeoutSignal(text) } : {}),
          ...outliving(text),
        });
        partial = res.ok ? null : await landedOf(res);
        const left = attempt <= ITEM_BUSY_RETRIES ? await busyLeft(res, items, partial, own) : null;
        if (left) {
          answer.upserts.push(...(partial?.items ?? []));
          if (partial) answer.rev = partial.rev;
          items = left;
          await busyPause(action, attempt);
          continue;
        }
        const r = await expectItemsOk<ItemsResponse>(res, action);
        answer.upserts.push(...r.items);
        answer.rev = r.rev;
        break;
      } catch (err) {
        if (partial) {
          answer.upserts.push(...partial.items);
          answer.rev = partial.rev;
        }
        if (answer.upserts.length === 0) throw err;
        throw new ItemWritePartlyLanded(answer, err, resendable);
      }
    }
  }
  return answer;
}

const one = (r: ItemResponse): ItemWriteAnswer => ({ upserts: [r.item], removed: [], rev: r.rev });

// An import's cards, landed whole (docs/specs/026-plan/tracker-import.md "The import"): sent as the parts of one
// import, which the plan holds aside until the last lands them all in one transaction. A failure at any part
// throws with nothing landed, so the store's reload shows none of them.
async function importWhole(
  scope: ItemsScope,
  creates: readonly ItemCreate[],
): Promise<ItemWriteAnswer> {
  const answer: ItemWriteAnswer = { upserts: [], removed: [], rev: -1 };
  for (const part of importParts(crypto.randomUUID(), creates)) {
    const r = await post<ItemsResponse | ItemsImportStaged>(
      scope,
      '/import',
      part,
      'items import',
      false,
      false,
    );
    if ('items' in r) {
      answer.upserts = r.items;
      answer.rev = r.rev;
    }
  }
  return answer;
}

// Sends one write. `by` signs an offline write; the api signs a cloud one itself.
// A patch or move body, flagged `undo: true` when it is an undo or redo (the api then lets it into a status the
// card's type leaves out, docs/specs/026-plan/item-types.md "An item type").
function undoBody<T extends object>(body: T, undo: true | undefined): T | (T & { undo: true }) {
  return undo ? { ...body, undo: true } : body;
}

export const writeItem = (
  ...args: Parameters<typeof writeItemWhereItIs>
): ReturnType<typeof writeItemWhereItIs> =>
  whileItStays(args[0].projectId, () => writeItemWhereItIs(...args));

async function writeItemWhereItIs(
  scope: ItemsScope,
  write: ItemWrite,
  by: ItemPerson,
  opts: ItemSendOptions = {},
): Promise<ItemWriteAnswer> {
  if (await isOfflineId(scope.projectId)) return offlineWriteItem(scope.projectId, write, by);
  const id = 'id' in write ? `/${encodeURIComponent(write.id)}` : '';
  const confirm = opts.confirmRemoval === true;
  const { sendId } = opts;
  const name = sendId ? { sendId } : {};
  switch (write.kind) {
    case 'create': {
      if (write.whole) return importWhole(scope, write.creates);
      if (write.creates.length === 1)
        return one(await post(scope, '', write.creates[0], 'item create'));
      const answer: ItemWriteAnswer = { upserts: [], removed: [], rev: -1 };
      // A request per ITEM_BULK_MAX cards, each under the api's request cap (an import's cards carry their threads).
      let there: Error | null = null;
      for (const items of createBatches(write.creates)) {
        try {
          const r = await post<ItemsResponse>(scope, '/bulk', { items }, 'items create');
          answer.upserts.push(...r.items);
          answer.rev = r.rev;
        } catch (err) {
          // Sent again after a later part got no answer: this part is there already, the ones after it may not be.
          if ((err as { code?: unknown } | null)?.code !== 'item_exists') {
            // An earlier part's cards are made: named with the failure, so they are kept and can be undone.
            if (answer.upserts.length > 0) throw new ItemWritePartlyLanded(answer, err, true);
            throw err;
          }
          there = err as Error;
        }
      }
      if (there && answer.upserts.length === 0) throw there;
      return answer;
    }
    case 'patch':
      return one(
        await post(
          scope,
          id,
          { ...undoBody(write.patch, write.undo), ...name },
          'item change',
          confirm,
        ),
      );
    case 'tally':
      // A session vote's tally, as its host ends it, in the Votes field it counts in (session-tools.md "Count In").
      return postInChunks(
        scope,
        '/tally',
        write.tallies,
        'items tally',
        undefined,
        write.field ? { field: write.field } : {},
        false,
        {},
        sendId,
      );
    case 'patches':
      // A type's or a removed column's cards to the Trash.
      return postInChunks(
        scope,
        '/patches',
        write.patches.map(({ id: itemId, patch, sendId: own }) => ({
          id: itemId,
          ...patch,
          ...(own ? { sendId: own } : {}),
        })),
        'items change',
        write.undo,
        {},
        confirm,
        // A merge (docs/specs/026-plan/items.md "Merging cards"): the api moves the threads and records it.
        write.merge ? { merge: write.merge } : {},
        sendId,
      );
    case 'move':
      return one(
        await post(
          scope,
          `${id}/move`,
          { ...undoBody(write.move, write.undo), ...name },
          'item move',
          confirm,
        ),
      );
    case 'moves':
      // A group of cards moved together, in order (docs/specs/026-plan/items.md "Move many"): a chunk's first move names
      // the last card of the chunk before, which has landed.
      return postInChunks(
        scope,
        '/moves',
        write.moves.map(({ id: itemId, move }) => ({ id: itemId, ...move })),
        'items move',
        write.undo,
        {},
        confirm,
        {},
        sendId,
      );
    // A time write to a Time Spent field (docs/specs/026-plan/item-types.md "Time Spent"); a no-op answers rev -1.
    // One that waited to be sent (offline) says how long ago it was made, so a timer stopped offline stops then.
    case 'time': {
      const ago = Math.round(Date.now() - (write.at ?? Date.now()));
      const waited = ago >= TIME_WAITED_MS ? { ago } : {};
      return one(
        await post(
          scope,
          `${id}/time`,
          { field: write.field, ...write.op, ...waited, ...name },
          'item time',
        ),
      );
    }
    case 'delete': {
      await apiDelete(itemsUrl(scope, id, confirm), scope.ownerId, {
        action: 'item delete',
        share: scope.shareCode,
        allow404: false,
        signal: saveTimeoutSignal(''),
      });
      return { upserts: [], removed: [write.id], rev: -1 };
    }
  }
}
