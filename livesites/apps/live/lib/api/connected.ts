// Connected content's doors from the editor (docs/specs/050-connected-content/blueprints/editor.md): the person's
// items of a kind, a plan's forms, a design's pages, one source read for drawing, an article's cover and a wireframe
// page's elements, each through `/api/connected/*` with the person's own token. A refusal rejects with a
// ConnectedError whose message is the api's own words, fit to show.
import type {
  ConnectedContent,
  ConnectedKind,
  DesignPageChoice,
  FormChoice,
  CardTargetChoice,
  ListedSource,
  SourceRef,
} from '@liveworkspace/connected-content';
import { shownUrl } from '@liveworkspace/workbench/lib/image-display';
import { API_BASE, apiFetch, apiHeaders } from './core';

const FAILED = "Couldn't reach livesites. Check your connection and try again.";

export class ConnectedError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(message: string, code: string, status: number) {
    super(message);
    this.name = 'ConnectedError';
    this.code = code;
    this.status = status;
  }
}

async function call<T>(
  ownerId: string,
  path: string,
  init: { method?: 'GET' | 'POST'; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await apiFetch(`${API_BASE}/connected/${path}`, {
      method: init.method ?? 'GET',
      headers: await apiHeaders(ownerId, init.body === undefined ? undefined : { body: true }),
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
      ...(init.signal ? { signal: init.signal } : {}),
    });
  } catch (e) {
    if (init.signal?.aborted) throw e;
    throw new ConnectedError(FAILED, 'offline', 0);
  }
  const data = (await res.json().catch(() => null)) as
    (T & { error?: unknown; message?: unknown }) | null;
  if (!res.ok || !data) {
    const message = typeof data?.message === 'string' && data.message ? data.message : FAILED;
    throw new ConnectedError(
      message,
      typeof data?.error === 'string' ? data.error : 'failed',
      res.status,
    );
  }
  return data;
}

export const connectedApi = {
  items: (ownerId: string, kind: ConnectedKind, q: string, signal?: AbortSignal) =>
    call<{ items: ListedSource[] }>(
      ownerId,
      `items?${new URLSearchParams({ kind, ...(q.trim() ? { q: q.trim() } : {}) }).toString()}`,
      { ...(signal ? { signal } : {}) },
    ).then((b) => b.items),
  forms: (ownerId: string, planId: string, signal?: AbortSignal) =>
    call<{ forms: FormChoice[] }>(ownerId, `forms?planId=${encodeURIComponent(planId)}`, {
      ...(signal ? { signal } : {}),
    }).then((b) => b.forms),
  cardTargets: (ownerId: string, planId: string, signal?: AbortSignal) =>
    call<{ types: CardTargetChoice[] }>(
      ownerId,
      `card-targets?planId=${encodeURIComponent(planId)}`,
      { ...(signal ? { signal } : {}) },
    ).then((b) => b.types),
  designPages: (ownerId: string, designId: string, signal?: AbortSignal) =>
    call<{ tabId: string; pages: DesignPageChoice[] }>(
      ownerId,
      `design-pages?designId=${encodeURIComponent(designId)}`,
      { ...(signal ? { signal } : {}) },
    ),
  read: (ownerId: string, source: SourceRef & { name?: string }, signal?: AbortSignal) =>
    call<{ content: ConnectedContent }>(ownerId, 'read', {
      method: 'POST',
      body: { source },
      ...(signal ? { signal } : {}),
    }).then((b) => b.content),
  wireframe: (ownerId: string, designId: string, pageId: string, signal?: AbortSignal) =>
    call<{ elements: unknown[] }>(
      ownerId,
      `wireframe?${new URLSearchParams({ designId, pageId }).toString()}`,
      { ...(signal ? { signal } : {}) },
    ).then((b) => b.elements),
};

/** An article's cover for the canvas, fetched with the person's token: a blob address, or null when it can't be. */
export async function connectedPictureUrl(
  ownerId: string,
  item: string,
  image: string,
  tab?: string,
): Promise<string | null> {
  try {
    const query = new URLSearchParams({ item, image, ...(tab ? { tab } : {}) });
    const res = await apiFetch(`${API_BASE}/connected/picture?${query.toString()}`, {
      headers: await apiHeaders(ownerId),
    });
    if (!res.ok) return null;
    return shownUrl(await res.blob());
  } catch {
    return null;
  }
}
