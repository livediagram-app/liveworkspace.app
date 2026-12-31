// The editor's side of snapshots (liveworkspace/docs/specs/014-snapshots/blueprints/snapshots.md SN19 to SN21): the
// fence's browser half, which every app binds into its api core so every request about an item names the last
// generation it saw, the reload a revert asks for, and the calls the dialog makes.

import { errorMessage } from '@liveworkspace/ui/error-words';
import {
  SNAPSHOT_FENCED_HEADER,
  SNAPSHOT_GENERATION_HEADER,
  type SnapshotListResponse,
  type SnapshotReadResponse,
  type SnapshotRevertResponse,
  type SnapshotSummary,
  type SnapshotTakeResponse,
} from './wire';

export type SnapshotFence = {
  /** The request with the generation known for its item on it (unchanged when none is known). */
  stamp: (input: string, init: RequestInit | undefined) => RequestInit | undefined;
  /** Keeps the generation a response names for its item; reloads on a fenced write's refusal. */
  note: (response: Response) => void;
  /** The generation known for an item (0 for none). */
  generationOf: (itemId: string) => number;
};

/** The item id a URL path names under `/api/<collection>/<id>`, or null. */
export function itemIdOf(collection: string, url: string): string | null {
  let path: string;
  try {
    path = new URL(url, 'http://localhost').pathname;
  } catch {
    return null;
  }
  const parts = path.split('/');
  // '', 'api', collection, id, ...
  if (parts[1] !== 'api' || parts[2] !== collection) return null;
  const id = parts[3];
  return id ? decodeURIComponent(id) : null;
}

/** Whether a URL that names an item (`itemIdOf`, so it parses) is one of its snapshot routes:
 *  `/api/<collection>/<id>/snapshots…`. */
function isSnapshotRoute(url: string): boolean {
  return new URL(url, 'http://localhost').pathname.split('/')[4] === 'snapshots';
}

let reloading = false;

// What must finish before that reload (an editor keeping what was not saved): null for nothing to wait for, else false
// when the page must stay as it is.
type RevertHold = () => Promise<boolean> | null;
const holds = new Set<RevertHold>();

/** Runs as a revert is about to reload the page; returns the unregister. */
export function onBeforeRevertReload(hold: RevertHold): () => void {
  holds.add(hold);
  return () => void holds.delete(hold);
}

/** SN20: reload the page once, after someone reverted the item this editor shows. */
export function reloadAfterRevert(reload: () => void = () => window.location.reload()): void {
  if (reloading) return;
  reloading = true;
  const waits = [...holds].map((hold) => hold()).filter((wait) => wait !== null);
  if (waits.length === 0) return reload();
  // A hold that fails holds nothing up.
  void Promise.all(waits.map((wait) => wait.catch(() => true))).then((go) => {
    if (go.every(Boolean)) reload();
    else reloading = false;
  });
}

/** Tests only: allow another reload. */
export function resetRevertReload(): void {
  reloading = false;
}

/** SN19: the fence for one app's item collection (`projects`, `documents`, `designs`). */
export function createSnapshotFence(
  collection: string,
  onReverted: () => void = reloadAfterRevert,
): SnapshotFence {
  const known = new Map<string, number>();
  return {
    stamp(input, init) {
      const id = itemIdOf(collection, input);
      // Nothing until this page has read the item: its first answer says the generation, 0 before any revert.
      const generation = id === null ? undefined : known.get(id);
      if (generation === undefined) return init;
      const headers = new Headers(init?.headers);
      headers.set(SNAPSHOT_GENERATION_HEADER, String(generation));
      return { ...init, headers };
    },
    note(response) {
      const raw = response.headers.get(SNAPSHOT_GENERATION_HEADER);
      if (raw === null) return;
      const id = itemIdOf(collection, response.url);
      const generation = Number(raw);
      // A snapshot route's answer carries no content (SN19): the page that reverted still holds the item from before,
      // so learning the new generation from the revert's own answer would let a save it still owed pass the fence.
      if (id !== null && Number.isSafeInteger(generation) && !isSnapshotRoute(response.url)) {
        if (generation > (known.get(id) ?? -1)) known.set(id, generation);
      }
      // A write refused by the fence: this page holds the item from before a revert.
      if (response.status === 409 && response.headers.get(SNAPSHOT_FENCED_HEADER) === '1')
        onReverted();
    },
    generationOf: (itemId) => known.get(itemId) ?? 0,
  };
}

/** What the dialog's calls are made with: the app's api core. */
export type SnapshotsApiDeps = {
  apiFetch: (input: string, init?: RequestInit) => Promise<Response>;
  apiHeaders: (opts: { body?: boolean }) => Promise<HeadersInit>;
  /** The item's route, e.g. `https://…/api/projects/<id>`. */
  itemUrl: string;
};

/** A refusal, with the server's message for the dialog. */
export class SnapshotsApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  constructor(status: number, code: string | null, message: string) {
    super(message);
    this.name = 'SnapshotsApiError';
    this.status = status;
    this.code = code;
  }
}

async function refusalOf(res: Response): Promise<SnapshotsApiError> {
  let code: string | null = null;
  let message: string | null = null;
  try {
    const body = (await res.json()) as { error?: unknown; message?: unknown };
    if (typeof body.error === 'string') code = body.error;
    if (typeof body.message === 'string') message = body.message;
  } catch {
    // Not JSON: the words for its status.
  }
  // No message of the server's: what its status and code mean (liveworkspace/docs/specs/022-interface-design/error-words.md).
  return new SnapshotsApiError(
    res.status,
    code,
    message ?? errorMessage({ status: res.status, code }),
  );
}

export type SnapshotsApi = {
  list: () => Promise<SnapshotListResponse>;
  take: (name: string) => Promise<SnapshotSummary>;
  remove: (id: string) => Promise<void>;
  revert: (id: string) => Promise<SnapshotRevertResponse['reverted']>;
  /** SN46: one snapshot whole, for an app's compare view. */
  read: (id: string) => Promise<SnapshotReadResponse>;
};

/** SN21, SN46: the five calls. */
export function snapshotsApi(deps: SnapshotsApiDeps): SnapshotsApi {
  const base = `${deps.itemUrl}/snapshots`;
  async function call(path: string, method: string, body?: unknown): Promise<Response> {
    const res = await deps.apiFetch(`${base}${path}`, {
      method,
      headers: await deps.apiHeaders({ body: body !== undefined }),
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    if (!res.ok) throw await refusalOf(res);
    return res;
  }
  return {
    list: async () => (await (await call('', 'GET')).json()) as SnapshotListResponse,
    take: async (name) =>
      ((await (await call('', 'POST', { name })).json()) as SnapshotTakeResponse).snapshot,
    remove: async (id) => {
      await call(`/${encodeURIComponent(id)}`, 'DELETE');
    },
    revert: async (id) =>
      (
        (await (
          await call(`/${encodeURIComponent(id)}/revert`, 'POST', {})
        ).json()) as SnapshotRevertResponse
      ).reverted,
    read: async (id) =>
      (await (await call(`/${encodeURIComponent(id)}`, 'GET')).json()) as SnapshotReadResponse,
  };
}
